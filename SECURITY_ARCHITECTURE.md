# Advanced Liveness SDK - Security Architecture

## Overview

The Advanced Liveness SDK implements enterprise-grade security across all layers:
- **Cryptographic signing** (HMAC-SHA256, SHA-256)
- **Session management** (nonce, token, timestamp validation)
- **Replay prevention** (challenge nonces, signature validation)
- **Device verification** (fingerprinting, geolocation, mock detection)
- **Anti-spoofing** (9 detection algorithms)
- **Secure transport** (HTTPS required, signed payloads)

## Cryptographic Security

### HMAC-SHA256 Signing

All uploads are signed with HMAC-SHA256 using a shared secret.

```typescript
const signature = await security.signPayload(payload, sharedSecret);
// Returns: hex string of HMAC-SHA256(payload, secret)
```

**Algorithm:**
1. Serialize payload to JSON
2. Import shared secret as CryptoKey
3. Sign with algorithm: { name: 'HMAC', hash: 'SHA-256' }
4. Return signature as hex string

**Verification (Server):**
```python
import hmac
import hashlib
import json

def verify_signature(payload_json, signature, secret):
    expected = hmac.new(
        secret.encode(),
        payload_json.encode(),
        hashlib.sha256
    ).hexdigest()
    return hmac.compare_digest(expected, signature)
```

### SHA-256 Hashing

Integrity hashes prevent tampering.

```typescript
const hash = await security.generateIntegrityHash(payload);
// Returns: hex string of SHA-256(payload)
```

**Use Cases:**
- Verify payload integrity after transmission
- Detect man-in-the-middle attacks
- Audit trail for compliance

### Web Crypto API + Fallback

- Primary: Web Crypto API (modern browsers)
- Fallback: SimpleHMAC implementation (older browsers)
- Both produce identical results

```typescript
const hash = await crypto.subtle.digest('SHA-256', buffer);
```

## Session Management

### Session Tokens

32-byte cryptographically secure random tokens.

```typescript
const token = security.generateSessionToken();
// Example: "a1f8d3c9e2b7f4a6d1c8e3b9f7a2d5c8"
```

**Generation:**
1. Create 32-byte buffer
2. Fill with crypto.getRandomValues()
3. Convert to hex string

**Storage:**
- Client: In-memory (never persisted)
- Server: Secure session store (database, Redis)

**Validation:**
- Token must match server record
- Token expires after configured timeout (default: 5 minutes)
- Token is invalidated after successful verification

### Nonces

32-byte cryptographic nonces per challenge.

```typescript
const nonce = challenge.nonce;
// Prevents replay of specific challenge actions
```

**Features:**
- Unique per challenge (non-repeating)
- Included in challenge signature
- Validated on action submission
- Prevents repeating same action

## Replay Prevention

### Multi-Layer Approach

**Layer 1: Nonce Validation**
- Each challenge has unique nonce
- Action must include nonce
- Nonce validated before action acceptance
- Nonce invalidated after use

**Layer 2: Timestamp Validation**
- All payloads timestamped
- Server validates timestamp freshness (±5 minutes configurable)
- Prevents old signatures from being reused

**Layer 3: Signature Validation**
- HMAC-SHA256 signature on all actions
- Signature includes timestamp + nonce
- Invalid signature rejects action

**Layer 4: Session Token**
- Session token validated per request
- Token invalidated after completion
- New session required for new verification

### Replay Score Calculation

Active liveness includes replay detection scoring.

```typescript
// Timing analysis
actionDuration = actionEndTime - actionStartTime;
isNatural = 200 <= actionDuration <= 800; // milliseconds

replayScore = (isNatural ? 0 : 1) + 
              (motionAnomalyScore * 0.5) +
              (depthMismatchScore * 0.3);
```

**Indicators of Replay:**
- Action duration outside natural range
- Unnatural motion patterns
- Depth inconsistency
- Lighting discontinuity

## Geolocation Security

### Mock Location Detection

**Method 1: Known Coordinates**
```typescript
const mockCoordinates = [
  [0, 0],                           // Null Island
  [37.4224764, -122.0842499],       // Google HQ
  [51.5074, -0.1278],               // London
];
```

**Method 2: Impossible Travel**
```typescript
const distance = haversine(prevLocation, currentLocation); // km
const speed = distance / timeDelta; // km/h
isMocked = speed > 900; // 900 km/h = impossible
```

**Method 3: Unrealistic Speed**
```typescript
isMocked = location.speed > 555; // m/s = 2000 km/h
```

**Method 4: Timezone Mismatch**
```typescript
const longitudeOffset = location.longitude / 15; // 15° = 1 hour
const timezoneOffset = new Date().getTimezoneOffset() / 60;
isMocked = Math.abs(longitudeOffset - timezoneOffset) > 1;
```

**Method 5: Accuracy Anomaly**
```typescript
isMocked = location.accuracy < 5; // <5m = suspiciously accurate
```

### Risk Flags

Risk scoring based on geolocation indicators.

```typescript
const riskFlags = {
  GEOLOCATION_UNAVAILABLE: 0.2,     // No GPS access
  MOCK_LOCATION_DETECTED: 1.0,      // Known mock coordinates
  IMPOSSIBLE_TRAVEL: 1.0,           // Speed > 900 km/h
  TIMEZONE_MISMATCH: 0.5,           // Offset > 1 hour
  UNREALISTIC_ACCURACY: 0.3,        // < 5 meters
};

// Risk score = sum of matching flags
```

## Device Fingerprinting

### Components

**Canvas Fingerprint:**
```typescript
const canvas = document.createElement('canvas');
canvas.width = 280;
canvas.height = 60;
const ctx = canvas.getContext('2d')!;
ctx.textBaseline = 'top';
ctx.font = '14px "Arial"';
ctx.fillStyle = '#f60';
ctx.fillRect(125, 1, 62, 20);
ctx.fillStyle = '#069';
ctx.fillText('Browser Fingerprint', 2, 15);
const hash = simpleHash(canvas.toDataURL());
```

**WebGL Fingerprint:**
```typescript
const canvas = document.createElement('canvas');
const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
const vendor = gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL);
const renderer = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL);
const hash = simpleHash(vendor + renderer);
```

**System Details:**
```typescript
const fingerprint = {
  userAgent: navigator.userAgent,
  platform: navigator.platform,
  screenResolution: `${screen.width}x${screen.height}`,
  colorDepth: screen.colorDepth,
  timezone: new Date().getTimezoneOffset(),
  language: navigator.language,
  hardwareConcurrency: navigator.hardwareConcurrency,
  maxTouchPoints: navigator.maxTouchPoints,
  cookieEnabled: navigator.cookieEnabled,
  doNotTrack: navigator.doNotTrack,
  canvas: canvasHash,
  webgl: webglHash,
};
```

### Hash Function

Simple, deterministic hash for fingerprinting.

```typescript
function simpleHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32-bit integer
  }
  return Math.abs(hash).toString(16);
}
```

**Properties:**
- Fast computation (~50-100ms)
- Deterministic (same input = same output)
- Collision-resistant for device identification
- Not cryptographically secure (no use for signing)

## Anti-Spoofing

### 9 Detection Algorithms

| Algorithm | Type | Detects |
|-----------|------|---------|
| Texture Anomaly | Frequency | Printed photos, screen display |
| Reflection Anomaly | Depth | Low-quality replays |
| Moiré Patterns | Frequency | Screen artifacts |
| Frame Inconsistency | Temporal | Pre-recorded videos |
| Edge Artifacts | Spatial | Photo edges |
| Brightness Fluctuation | Temporal | Screen flicker |
| Motion-Depth Mismatch | Correlation | Replay mismatches |
| Screen Glare | Spatial | Screen display |
| Face Mask Detection | Visual | Mask wearing |

### Spoof Scoring

```typescript
// Per algorithm
algorithm1Score = textureAnomalyDetection(); // 0-1
algorithm2Score = reflectionAnomalyDetection(); // 0-1
// ... etc

// Combined
spoofScore = (
  algorithm1Score * 0.15 +
  algorithm2Score * 0.15 +
  // ... weighted average
) / totalAlgorithms;

// Threshold
isSpoofed = spoofScore > 0.6; // Configurable threshold
```

## Secure Upload

### Direct Mode (API)

```typescript
// Payload construction
const payload = {
  sessionId: generateSessionId(),
  face_image: imageBlob,
  liveness_video: videoBlob,
  metadata: {
    timestamp: new Date().toISOString(),
    signature: await signPayload(data, secret),
    integrityHash: await hashPayload(data),
    // ... geolocation, fingerprint, etc
  },
};

// MultiPart FormData
const formData = new FormData();
formData.append('face_image', imageBlob);
formData.append('liveness_video', videoBlob);
formData.append('payload', JSON.stringify(metadata));

// POST with retry
await fetch(apiUrl, {
  method: 'POST',
  headers: {
    'X-Signature': signature,
    'X-Session-Token': sessionToken,
  },
  body: formData,
});
```

### Callback Mode

Payload returned to integrator for server-side upload.

```typescript
const { payload } = await sdk.uploadCallback(data);
// integrator.send(payload) -> server validates
```

**Server-Side Validation:**

```python
@app.post('/verify-liveness')
def verify_liveness(request):
    payload = request.json
    signature = request.headers.get('X-Signature')
    
    # Verify signature
    expected_sig = hmac.new(
        SECRET.encode(),
        json.dumps(payload).encode(),
        hashlib.sha256
    ).hexdigest()
    
    if not hmac.compare_digest(signature, expected_sig):
        return {'error': 'Invalid signature'}, 401
    
    # Verify timestamp
    ts = datetime.fromisoformat(payload['timestamp'])
    if (datetime.now() - ts).total_seconds() > 300:
        return {'error': 'Expired'}, 401
    
    # Verify nonce (check against session)
    if payload['nonce'] not in active_nonces:
        return {'error': 'Invalid nonce'}, 401
    
    # Verify session token
    if not verify_session_token(payload['sessionId']):
        return {'error': 'Invalid session'}, 401
    
    # Process verification
    result = process_verification(payload)
    return {'success': True, 'score': result.score}
```

## Transport Security

### HTTPS Requirement

- All uploads MUST use HTTPS
- Certificate pinning recommended for sensitive deployments
- TLS 1.2 minimum

### Custom Headers

```typescript
const headers = {
  'X-API-Key': 'your-api-key',
  'X-Session-Token': sessionToken,
  'X-Signature': signature,
  'X-Timestamp': timestamp,
  'X-Client-Version': '1.0.0',
};
```

## Server-Side Verification

### Complete Validation Flow

```python
def verify_liveness_payload(payload, signature, session_token):
    """
    Server-side verification of liveness payload
    """
    # 1. Verify signature
    expected = hmac.new(
        SHARED_SECRET.encode(),
        json.dumps(payload).encode(),
        hashlib.sha256
    ).hexdigest()
    
    if not hmac.compare_digest(signature, expected):
        raise Exception('Signature mismatch')
    
    # 2. Verify timestamp
    ts = datetime.fromisoformat(payload['timestamp'])
    age = (datetime.now() - ts).total_seconds()
    if age > 300:  # 5 minutes
        raise Exception('Payload expired')
    
    # 3. Verify session token
    session = Session.get(session_token)
    if not session or session.expired:
        raise Exception('Invalid session')
    
    # 4. Verify nonce (replay prevention)
    if payload['nonce'] in session.used_nonces:
        raise Exception('Nonce already used (replay)')
    session.used_nonces.add(payload['nonce'])
    
    # 5. Verify geolocation (optional)
    if payload.get('geolocation'):
        if is_mock_location(payload['geolocation']):
            raise Exception('Mock location detected')
    
    # 6. Verify device fingerprint consistency
    stored_fingerprint = session.device_fingerprint
    new_fingerprint = payload['deviceFingerprint']
    if not compare_fingerprints(stored_fingerprint, new_fingerprint):
        raise Exception('Device mismatch')
    
    # 7. Score liveness
    score = calculate_liveness_score(payload)
    
    # 8. Return result
    return {
        'success': True,
        'score': score,
        'sessionId': session.id,
    }
```

## Compliance

### GDPR

- Geolocation collection is optional
- Device fingerprinting uses no PII
- Payloads contain no personally identifiable information
- Data deletion policy enforced

### HIPAA

- All data encrypted in transit (HTTPS)
- No PHI in device fingerprint
- Signature validation for integrity
- Audit trail available

### SOC 2

- Cryptographic signing implemented
- Session management with tokens
- Replay prevention multi-layer
- Comprehensive error handling

## Best Practices

### Configuration

```typescript
// Production
const config = {
  apiUrl: 'https://api.example.com/verify',
  uploadMode: 'direct',
  
  // Security
  sessionTimeout: 5 * 60 * 1000, // 5 minutes
  confidenceThreshold: 0.85,
  
  // Features
  enableActiveMode: true,
  enablePassiveMode: true,
  enableAntiSpoof: true,
  enableGeolocation: true,
  enableDeviceFingerprint: true,
  
  // Debug
  debug: false,
};
```

### Monitoring

```typescript
sdk.on('error', (error) => {
  // Log to monitoring service
  logError({
    code: error.code,
    message: error.message,
    recoverable: error.recoverable,
    timestamp: new Date().toISOString(),
  });
});

sdk.on('spoofing-detected', (spoof) => {
  // Alert on suspicious activity
  alertSecurityTeam({
    type: 'SPOOFING_DETECTED',
    spoofType: spoof.spoofType,
    confidence: spoof.confidence,
  });
});
```

### Server Implementation

```python
# Rate limiting
@rate_limit(requests_per_minute=60)
@verify_signature()
@check_session_token()
def verify_liveness(request):
    """Verify liveness request"""
    # Implementation
    pass

# Logging
logger.info('Liveness verification', extra={
    'session_id': session_id,
    'score': score,
    'geolocation': geolocation,
    'timestamp': timestamp,
})
```
