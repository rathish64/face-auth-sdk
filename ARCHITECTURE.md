# Advanced Liveness SDK - Architecture Overview

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                      LivenessSDK (Main Entry)                    │
├─────────────────────────────────────────────────────────────────┤
│  Session Management | Configuration | Progress Events            │
└──────────────┬──────────────────────────────────────────────────┘
               │
     ┌─────────┼─────────────────────────────────────────┐
     │         │                                         │
┌────▼──┐  ┌──▼────────┐  ┌──────────┐  ┌──────────────┐
│Camera │  │ Face      │  │ Liveness │  │ AntiSpoof    │
│Module │  │ Detection │  │ Detection│  │ Detection    │
└────┬──┘  └──┬────────┘  └──┬───────┘  └──┬───────────┘
     │        │              │            │
     │        │              └────┬───────┘
     │        │                   │
┌────▼───────┴──────┬────────────┴─────────────────┐
│                   │                              │
│  ┌────────────────▼──────────────────┐          │
│  │  Capture Module                   │          │
│  │  ├─ Image Capture                 │          │
│  │  └─ Video Recording               │          │
│  └────────────────┬───────────────────┘          │
│                   │                              │
│  ┌────────────────▼──────────────────┐          │
│  │  Intelligence Module              │          │
│  │  ├─ Geolocation Collector         │          │
│  │  └─ Device Fingerprinter          │          │
│  └────────────────┬───────────────────┘          │
│                   │                              │
│  ┌────────────────▼──────────────────┐          │
│  │  Security Module                  │          │
│  │  ├─ Payload Signing               │          │
│  │  └─ Integrity Validation          │          │
│  └────────────────┬───────────────────┘          │
│                   │                              │
└───────────────────┼──────────────────────────────┘
                    │
         ┌──────────▼──────────┐
         │  Upload Manager     │
         ├─ Direct Upload      │
         └─ Callback Mode      │
```

## Module Breakdown

### 1. Core Module (`src/core/`)
- **LivenessSDK**: Main orchestration class
- **SDKConfig**: Configuration validation and merging
- **Responsibilities**: Session lifecycle, progress tracking, error handling

### 2. Camera Module (`src/camera/`)
- **CameraManager**: Camera access and stream management
- **Responsibilities**: getUserMedia, constraints, permissions

### 3. Liveness Detection (`src/liveness/`)
- **FaceDetector**: Real-time face detection and landmark tracking
- **ActiveLivenessDetector**: Challenge-response verification
- **PassiveLivenessDetector**: Passive movement detection
- **Responsibilities**: Face validation, action detection, confidence scoring

### 4. Anti-Spoofing (`src/antiSpoof/`)
- **SpoofDetector**: Advanced spoofing detection algorithms
- **Responsibilities**: Texture analysis, replay detection, moire patterns

### 5. Capture Module (`src/capture/`)
- **ImageCapture**: High-quality image extraction
- **VideoRecorder**: Liveness session video recording
- **Responsibilities**: Frame quality validation, compression, blob generation

### 6. Intelligence Module (`src/intelligence/`)
- **GeolocationCollector**: GPS data and location risk analysis
- **DeviceFingerprintCollector**: Device and network metadata
- **Responsibilities**: Risk scoring, fraud indicators

### 7. Upload Module (`src/upload/`)
- **UploadManager**: Direct and callback upload modes
- **Responsibilities**: Payload assembly, network requests

### 8. Security Module (`src/security/`)
- **SecurityManager**: Cryptographic operations
- **Responsibilities**: Signing, nonce generation, integrity validation

### 9. UI Module (`src/ui/`)
- **UIRenderer**: Framework-independent UI rendering
- **Responsibilities**: Camera overlay, challenges, progress, error messages

### 10. Utilities (`src/utils/`)
- **Logger**: Structured logging system
- **ErrorFactory**: Centralized error creation
- **Responsibilities**: Debug output, error consistency

## Data Flow

```
START VERIFICATION
      │
      ▼
Request Camera Permission
      │
      ▼
Validate Environment
      │
      ├─ Check Browser Support
      ├─ Check Camera FPS/Quality
      └─ Check Lighting
      │
      ▼
Initialize Face Detection
      │
      ▼
Main Loop:
  1. Capture Frame
  2. Detect Face
  3. Validate Face
     ├─ Distance ✓
     ├─ Centering ✓
     ├─ Brightness ✓
     └─ Visibility ✓
  │
  ├─ Run Active Liveness (if enabled)
  │   ├─ Generate Challenge
  │   ├─ Wait for Action
  │   └─ Validate Confidence
  │
  ├─ Run Passive Liveness (if enabled)
  │   └─ Detect Natural Movement
  │
  └─ Run Anti-Spoofing (if enabled)
      └─ Analyze Texture & Motion
      │
      ▼
Capture Best Image
      │
      ▼
Record Video
      │
      ▼
Collect Geolocation
      │
      ▼
Collect Device Fingerprint
      │
      ▼
Analyze Risk
      │
      ▼
Build Payload
      │
      ├─ Face Image (JPEG/PNG)
      ├─ Liveness Video (WebM/MP4)
      ├─ Geolocation Data
      ├─ Device Fingerprint
      ├─ Risk Analysis
      └─ Integrity Hash/Signature
      │
      ▼
Upload (Direct/Callback)
      │
      ▼
Return Result
      │
COMPLETE
```

## Configuration Flow

```
User Config (Optional)
      │
      ▼
SDKConfig.mergeConfig()
      │
      ▼
SDKConfig.validate()
      │
      ├─ Check Required Fields
      ├─ Validate Ranges
      ├─ Apply Defaults
      └─ Log Warnings
      │
      ▼
Final Configuration
(used throughout SDK)
```

## Error Handling Strategy

```
Error Occurs
      │
      ├─ Create LivenessError (with code, message, recoverable flag)
      │
      ├─ Log Error (including context)
      │
      ├─ Emit to onError Callback
      │
      └─ Cleanup Resources
```

## Performance Considerations

### Memory Management
- Worker threads for heavy computation (Phase 10)
- Stream cleanup on stop
- Blob recycling
- Garbage collection optimization

### CPU Optimization
- Throttled face detection
- Canvas memory pooling
- Efficient image processing
- WebGL acceleration (where available)

### Network Optimization
- Video compression before upload
- Chunked uploads for large files
- Retry logic with exponential backoff
- Bandwidth detection

## Security Architecture

### Input Validation
- Configuration validation in SDKConfig
- Payload integrity checking
- Signed payloads for sensitive data

### Output Protection
- Signed upload payloads
- Nonce-based replay prevention
- Timestamp validation
- Session token management

### Runtime Security
- Devtools detection (optional)
- Emulator detection
- Browser automation detection
- VPN/Proxy indicators

## Browser Compatibility

### Supported Features
```javascript
{
  mediaStream: true,      // getUserMedia API
  canvas: true,           // Canvas 2D
  worker: true,           // Web Workers
  webgl: true,            // WebGL
  mediaRecorder: true,    // MediaRecorder
  geolocation: true,      // Geolocation API
  indexeddb: true,        // IndexedDB (optional)
  serviceworker: true,    // Service Workers (optional)
}
```

### Browser Requirements
- Chrome 90+ / Edge 90+
- Safari 14+
- Firefox 88+
- Mobile browsers (iOS Safari 14+, Android Chrome 90+)

## Extensibility

### Plugin Architecture (Future)
```typescript
interface VerificationPlugin {
  name: string;
  version: string;
  execute(context: VerificationContext): Promise<any>;
}

sdk.registerPlugin(customPlugin);
```

### Custom Callbacks
```typescript
config.onChallengeStart = (challenge) => { /* custom handling */ };
config.onChallengeComplete = (challenge, passed) => { /* custom UI */ };
```

### Custom Upload Backend
```typescript
config.uploadMode = 'callback';
config.onUploadNeeded = async (payload) => { /* custom upload */ };
```

## Testing Strategy (Phase 10)

### Unit Tests
- SDK configuration validation
- Error factory
- Logger functionality
- Type safety

### Integration Tests
- Camera initialization
- Face detection
- Challenge-response flow
- Upload process

### E2E Tests
- Complete verification flow
- Multi-browser compatibility
- Mobile device testing

### Spoof Simulation Tests
- Printed photo detection
- Screen replay detection
- Deepfake detection
- Mask detection

## Performance Targets

- **Initialization**: < 500ms
- **Face Detection**: 15+ FPS on mobile
- **Challenge Response**: 2-5 seconds per action
- **Total Session**: < 60 seconds
- **Upload**: < 5 seconds (for typical payload)
- **Memory**: < 50MB on mobile
- **Bundle Size**: < 100KB gzipped

---

**Architecture Version**: 1.0
**Last Updated**: Phase 1 Complete
