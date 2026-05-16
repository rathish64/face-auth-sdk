# Advanced Liveness SDK - API Reference

## LivenessSDK Class

Main SDK class for face liveness verification.

### Constructor

```typescript
const sdk = new LivenessSDK(config: SDKConfig);
```

### Configuration

```typescript
interface SDKConfig {
  // Upload
  apiUrl?: string;                    // API endpoint for direct upload
  uploadMode: 'direct' | 'callback';  // Upload mode
  headers?: Record<string, string>;   // Custom headers
  method?: 'POST' | 'PUT';           // HTTP method
  timeout?: number;                   // Request timeout (ms)
  retries?: number;                   // Retry attempts
  backoffMultiplier?: number;         // Backoff multiplier (default: 2)
  
  // Features
  enableActiveMode?: boolean;         // Active liveness (challenges)
  enablePassiveMode?: boolean;        // Passive liveness
  enableAntiSpoof?: boolean;          // Anti-spoofing detection
  enableGeolocation?: boolean;        // Geolocation collection
  enableDeviceFingerprint?: boolean;  // Device fingerprinting
  
  // Liveness
  challengeCount?: number;            // Number of challenges (default: 3)
  passiveDuration?: number;           // Passive detection duration (ms)
  sessionTimeout?: number;            // Session timeout (ms)
  confidenceThreshold?: number;       // Confidence threshold (0-1)
  
  // Camera
  videoWidth?: number;                // Video width (default: 1280)
  videoHeight?: number;               // Video height (default: 720)
  frameRate?: number;                 // Frame rate (default: 30)
  facingMode?: 'user' | 'environment'; // Camera mode
  
  // UI
  theme?: ThemeConfig;                // UI theme
  hideUI?: boolean;                   // Hide UI controls
  
  // Logging
  debug?: boolean;                    // Debug mode
  logLevel?: 'debug' | 'info' | 'warn' | 'error'; // Log level
}
```

### Theme Configuration

```typescript
interface ThemeConfig {
  primaryColor?: string;     // Main color (default: #007AFF)
  secondaryColor?: string;   // Secondary color (default: #5AC8FA)
  successColor?: string;     // Success color (default: #34C759)
  errorColor?: string;       // Error color (default: #FF3B30)
  accentColor?: string;      // Accent color (default: #FF9500)
  borderRadius?: string;     // Border radius (default: 12px)
  fontFamily?: string;       // Font family
}
```

## Methods

### initialize(container, videoElement?)

Initialize the SDK in a container element.

```typescript
async initialize(
  containerId: string,
  videoElement?: HTMLVideoElement
): Promise<void>
```

**Parameters:**
- `containerId` (string): HTML element ID for SDK UI
- `videoElement` (HTMLVideoElement, optional): Existing video element

**Throws:**
- `Error` if container not found
- `Error` if initialization fails

**Example:**
```typescript
await sdk.initialize('liveness-container');
```

### start()

Start liveness verification session.

```typescript
async start(): Promise<LivenessResult>
```

**Returns:**
- `LivenessResult` containing verification data

**Throws:**
- `Error` if SDK not initialized
- `Error` if verification fails

**Example:**
```typescript
try {
  const result = await sdk.start();
  console.log('Verification score:', result.livenessScore);
} catch (error) {
  console.error('Verification failed:', error);
}
```

### pause()

Pause verification session.

```typescript
pause(): void
```

### resume()

Resume paused verification session.

```typescript
resume(): void
```

### stop()

Stop verification session.

```typescript
stop(): void
```

### cleanup()

Cleanup resources and destroy SDK.

```typescript
cleanup(): void
```

### reset()

Reset SDK state for new session.

```typescript
reset(): void
```

## Events

### progress

Emitted during verification progress.

```typescript
sdk.on('progress', (event: ProgressEvent) => {
  console.log('Progress:', event.progress); // 0-100
  console.log('Stage:', event.stage);       // 'initializing' | 'camera_setup' | 'liveness_detection' | 'upload'
});
```

### challenge

Emitted when new challenge is presented.

```typescript
sdk.on('challenge', (challenge: Challenge) => {
  console.log('Challenge type:', challenge.type);           // 'blink' | 'smile' | etc
  console.log('Current:', challenge.sequenceNumber);        // 1
  console.log('Total:', challenge.totalSequence);           // 3
  console.log('Timeout:', challenge.timeoutMs);             // 10000
});
```

### face-detected

Emitted when face is detected.

```typescript
sdk.on('face-detected', (face: FaceData) => {
  console.log('Face landmarks:', face.landmarks);    // 468 points
  console.log('Confidence:', face.confidence);       // 0-1
  console.log('Box:', face.boundingBox);            // { x, y, width, height }
});
```

### validation-error

Emitted when face validation fails.

```typescript
sdk.on('validation-error', (errors: ValidationError[]) => {
  errors.forEach(error => {
    console.log('Error:', error.code);              // 'FACE_TOO_SMALL' | etc
    console.log('Message:', error.message);
  });
});
```

### spoofing-detected

Emitted when spoofing is detected.

```typescript
sdk.on('spoofing-detected', (spoof: SpoofResult) => {
  console.log('Spoof type:', spoof.spoofType);       // 'printed_photo' | etc
  console.log('Confidence:', spoof.confidence);      // 0-1
  console.log('Algorithm:', spoof.detectedBy);      // Algorithm name
});
```

### error

Emitted on errors.

```typescript
sdk.on('error', (error: LivenessError) => {
  console.log('Code:', error.code);
  console.log('Message:', error.message);
  console.log('Recoverable:', error.recoverable);
});
```

### success

Emitted on successful verification.

```typescript
sdk.on('success', (result: LivenessResult) => {
  console.log('Success:', result.success);
  console.log('Score:', result.livenessScore);
  console.log('Session ID:', result.sessionId);
  console.log('Timestamp:', result.timestamp);
});
```

### upload-progress

Emitted during upload.

```typescript
sdk.on('upload-progress', (event: UploadProgressEvent) => {
  console.log('Uploaded:', event.loaded, 'bytes');
  console.log('Total:', event.total, 'bytes');
  console.log('Percentage:', event.percentage);
});
```

## Types

### LivenessResult

```typescript
interface LivenessResult {
  sessionId: string;                    // Unique session ID
  success: boolean;                     // Overall success
  livenessScore: number;                // Combined score (0-1)
  activeScore?: number;                 // Active liveness score
  passiveScore?: number;                // Passive liveness score
  spoofScore?: number;                  // Spoof confidence
  timestamp: string;                    // ISO timestamp
  duration: number;                     // Session duration (ms)
  detailedResults?: {
    activeLiveness?: ActiveResult;
    passiveLiveness?: PassiveResult;
    antiSpoof?: SpoofResult[];
    geolocation?: GeolocationData;
    deviceFingerprint?: DeviceFingerprint;
  };
}
```

### Challenge

```typescript
interface Challenge {
  id: string;                    // Challenge ID
  type: ChallengeType;          // Challenge type
  nonce: string;                // Nonce for replay prevention
  sequenceNumber: number;       // Current position (1-indexed)
  totalSequence: number;        // Total challenges
  timeoutMs: number;            // Timeout in milliseconds
  createdAt: string;            // ISO timestamp
}
```

### FaceData

```typescript
interface FaceData {
  landmarks: Point3D[];          // 468 facial landmarks
  confidence: number;            // 0-1
  boundingBox: BoundingBox;      // Face bounding box
  eulerAngles: {
    pitch: number;               // Rotation X (degrees)
    yaw: number;                 // Rotation Y (degrees)
    roll: number;                // Rotation Z (degrees)
  };
  brightness: 'TOO_DARK' | 'DARK' | 'OPTIMAL' | 'BRIGHT' | 'OVEREXPOSED';
  timestamp: number;             // Milliseconds
}
```

### LivenessError

```typescript
interface LivenessError extends Error {
  code: string;                  // Error code
  message: string;               // Human readable message
  recoverable: boolean;          // Can be recovered
  context?: Record<string, any>; // Additional context
}
```

### UploadPayload

```typescript
interface UploadPayload {
  sessionId: string;             // Session ID
  face_image: Blob | string;     // Face image
  liveness_video?: Blob | string; // Liveness video
  metadata: {
    timestamp: string;
    userAgent: string;
    location?: GeolocationData;
    deviceFingerprint?: DeviceFingerprint;
    activeLivenessResult?: ActiveResult;
    passiveLivenessResult?: PassiveResult;
    antiSpoofResult?: SpoofResult[];
  };
}
```

## Error Codes

```typescript
// Camera & Permission
'CAMERA_PERMISSION_DENIED'     // User denied camera access
'CAMERA_NOT_FOUND'             // No camera device found
'CAMERA_NOT_ACCESSIBLE'        // Camera access denied
'CAMERA_STREAM_ERROR'          // Stream initialization failed

// Face Detection
'FACE_NOT_DETECTED'            // No face in frame
'MULTIPLE_FACES_DETECTED'      // More than one face
'FACE_TOO_SMALL'               // Face too small in frame
'FACE_TOO_LARGE'               // Face too large
'FACE_NOT_CENTERED'            // Face not centered
'FACE_ANGLE_INVALID'           // Face tilt > 25 degrees
'FACE_BRIGHTNESS_INVALID'      // Lighting issue
'FACE_BLURRY'                  // Image too blurry

// Liveness
'CHALLENGE_TIMEOUT'            // Action not completed in time
'INVALID_ACTION'               // Action doesn't match challenge
'LOW_CONFIDENCE'               // Confidence below threshold
'REPLAY_DETECTED'              // Possible replay attack

// Upload
'NETWORK_ERROR'                // Network connectivity issue
'UPLOAD_FAILED'                // Upload failed
'INVALID_CONFIG'               // Invalid configuration
'SESSION_EXPIRED'              // Session timeout

// General
'UNKNOWN_ERROR'                // Unknown error
```

## Examples

### Basic Usage

```typescript
const sdk = new LivenessSDK({
  apiUrl: 'https://api.example.com/verify',
  uploadMode: 'direct',
});

await sdk.initialize('liveness-container');
const result = await sdk.start();

if (result.success) {
  console.log('Verified:', result.livenessScore);
} else {
  console.log('Failed:', result.livenessScore);
}
```

### With Event Handlers

```typescript
const sdk = new LivenessSDK({ apiUrl: '/api/verify' });

sdk.on('progress', (event) => {
  console.log(`Progress: ${event.progress}%`);
});

sdk.on('challenge', (challenge) => {
  console.log(`Challenge: ${challenge.type} (${challenge.sequenceNumber}/${challenge.totalSequence})`);
});

sdk.on('error', (error) => {
  console.error(`Error: ${error.message}`);
});

sdk.on('success', (result) => {
  console.log('Verification successful');
});

await sdk.initialize('liveness-container');
await sdk.start();
```

### Callback Upload Mode

```typescript
const sdk = new LivenessSDK({
  uploadMode: 'callback',  // Don't upload automatically
});

const result = await sdk.start();
if (result.success) {
  // Send payload to your server
  const payload = result.detailedResults;
  await fetch('/api/verify', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
```

### Custom Theme

```typescript
const sdk = new LivenessSDK({
  theme: {
    primaryColor: '#FF6B6B',
    successColor: '#51CF66',
    errorColor: '#FF6B6B',
    borderRadius: '8px',
  },
});
```

## Browser Support

| Feature | Chrome | Safari | Firefox | Edge |
|---------|--------|--------|---------|------|
| Camera | 90+ | 14+ | 88+ | 90+ |
| Face Detection | 90+ | 14+ | 88+ | 90+ |
| Web Crypto | 90+ | 14+ | 88+ | 90+ |
| MediaRecorder | 90+ | 14+ | 88+ | 90+ |
| Geolocation | All | All | All | All |
