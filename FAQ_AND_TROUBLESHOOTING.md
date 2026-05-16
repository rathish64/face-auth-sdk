# FAQ & Troubleshooting - Advanced Liveness SDK

## General Questions

### Q: What is face liveness detection?
Face liveness detection verifies that a real, living person is present and interacting with the camera, preventing spoofed attempts using photos, videos, or masks.

### Q: How is it different from face recognition?
**Face Recognition:** Identifies who someone is (matches against database)
**Face Liveness:** Confirms someone is real and present (doesn't identify)

The SDK focuses solely on liveness verification.

### Q: What devices are supported?
Desktop: Chrome 90+, Safari 14+, Firefox 88+, Edge 90+
Mobile: iOS 14+, Android Chrome 90+
Both require: Camera, modern JavaScript engine, HTTPS

### Q: Can it run offline?
Partially. Face detection and liveness verification run locally in the browser. Upload requires internet connection (or callback mode for server-side upload).

### Q: How long does verification take?
Typical session: 60-120 seconds
- Camera setup: 5-10s
- Active liveness: 20-40s (3 challenges × 8s each)
- Passive liveness: 10-30s (parallel detection)
- Upload: 5-15s (varies by image/video size)

---

## Installation & Setup

### Q: How do I install the SDK?
```bash
npm install advanced-liveness-sdk
```

Then import:
```typescript
import LivenessSDK from 'advanced-liveness-sdk';
```

### Q: What about UMD for browser globals?
```html
<script src="path/to/advanced-liveness-sdk.umd.js"></script>
<script>
  const sdk = new window.LivenessSDK({...});
</script>
```

### Q: Which bundler should I use?
The SDK works with any bundler (Webpack, Rollup, Vite, Parcel). No special configuration needed.

### Q: Can I use it with older browsers?
Not officially. Requires modern JavaScript (ES2020+) and modern Web APIs. Polyfills available for some older browsers, but not tested.

---

## Configuration

### Q: What's the minimum configuration?
```typescript
const sdk = new LivenessSDK({
  uploadMode: 'callback', // No apiUrl needed
});
```

### Q: How do I customize the UI colors?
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

### Q: Can I disable certain features?
```typescript
const sdk = new LivenessSDK({
  enableActiveMode: false,      // Skip challenge-response
  enablePassiveMode: false,     // Skip passive analysis
  enableAntiSpoof: false,       // Skip anti-spoofing
  enableGeolocation: false,     // Skip geolocation
  enableDeviceFingerprint: false, // Skip fingerprinting
});
```

### Q: What's the recommended timeout?
- Session timeout: 5 minutes (default)
- Challenge timeout: 10 seconds (default)
- Upload timeout: 30 seconds (default)

Adjust based on network conditions and user experience.

---

## Camera & Permissions

### Q: Why is camera permission denied?
**Desktop:**
- User clicked "Deny"
- Browser blocked camera (check settings)
- Site not served over HTTPS
- Camera in use by another app

**Mobile:**
- User clicked "Deny"
- App doesn't have camera permission in OS settings
- Camera is broken/unavailable

**Solution:** Inform user, offer retry, provide fallback if needed.

### Q: Can I use a pre-existing video element?
Yes:
```typescript
const videoElement = document.getElementById('my-video');
await sdk.initialize('container-id', videoElement);
```

### Q: What video constraints are applied?
```typescript
{
  width: { ideal: 1280 },
  height: { ideal: 720 },
  frameRate: { ideal: 30 },
  facingMode: 'user',
}
```

Adjust in config:
```typescript
const sdk = new LivenessSDK({
  videoWidth: 1920,
  videoHeight: 1080,
  frameRate: 60,
});
```

### Q: Can I use environment camera (selfie)?
```typescript
const sdk = new LivenessSDK({
  facingMode: 'environment', // Back camera on mobile
});
```

---

## Face Detection

### Q: Why does it say "No face detected"?
Check:
- Face is visible in frame
- Lighting is adequate (not too dark)
- Face is at normal angle (not tilted >25°)
- Face fills 20-80% of frame
- No obstructions (hands, masks, sunglasses)

### Q: What if multiple people are in the frame?
The SDK rejects multiple faces. Only one person can verify per session.

### Q: Can it detect faces from photos?
No, it requires a live video stream. Photos will be rejected as "likely spoofed".

### Q: Why are my glasses detected as a problem?
Eyeglasses aren't inherently a problem. Issues occur when:
- Reflections hide eyes
- Tinted lenses obscure eye landmarks
- Frames block face area

Try adjusting lighting or removing tinted glasses.

---

## Liveness Verification

### Q: What are the 8 active challenges?
1. Blink
2. Smile
3. Head Left
4. Head Right
5. Look Up
6. Look Down
7. Nod
8. Mouth Open

Each challenge appears randomly (non-repeating).

### Q: Why was my action not recognized?
Possible causes:
- Action too fast or too slow (200-800ms optimal)
- Action incomplete (blink not fully closed)
- Lighting changed during action
- Face moved out of frame
- Camera didn't capture motion clearly

**Solution:** Ensure good lighting, clear framing, and deliberate movements.

### Q: What happens if I fail a challenge?
The challenge is retried (up to 3 times configurable). If all retries fail, the session ends with "CHALLENGE_TIMEOUT" error.

### Q: How is the liveness score calculated?
Weighted average of:
- Active challenges: 40% (average confidence)
- Passive indicators: 30% (eye movement, micro-expressions)
- Anti-spoofing: 20% (1 - spoof confidence)
- Geolocation: 10% (risk score)

Threshold: Default 0.85 (85%)

---

## Anti-Spoofing

### Q: What types of spoofs are detected?
- Printed photos
- Mobile/tablet screen replays
- Pre-recorded videos
- Static images
- Deepfakes
- Virtual cameras
- Face masks
- Moire patterns (screen artifacts)
- Screen glare

### Q: Can I spoof with a mask?
Unlikely. SDK detects:
- Texture differences
- Lack of micro-expressions
- Breathing patterns
- Eye movement inconsistency

### Q: What if I'm wearing glasses/contacts?
Not a spoof indicator. Landmarks are detected behind glasses.

### Q: How accurate is anti-spoofing?
Very high (>99% for common spoofs). However:
- High-quality deepfakes may pass
- Sophisticated attacks may bypass
- Server-side verification recommended

### Q: Can I disable anti-spoofing?
```typescript
const sdk = new LivenessSDK({
  enableAntiSpoof: false,
});
```

Not recommended for production use.

---

## Upload & Storage

### Q: What's the difference between direct and callback modes?
**Direct:** SDK uploads to your API automatically
**Callback:** SDK returns payload; you handle upload

```typescript
// Direct
const sdk = new LivenessSDK({
  uploadMode: 'direct',
  apiUrl: 'https://api.example.com/verify',
});

// Callback
const sdk = new LivenessSDK({
  uploadMode: 'callback',
});
const result = await sdk.start();
const { payload } = result;
// Send payload to server yourself
```

### Q: How large are the uploads?
Typical sizes:
- Face image: 50-150 KB
- Liveness video: 200-500 KB
- Metadata: 5-10 KB
- **Total: 250-650 KB**

### Q: Can I compress uploads?
Images are JPEG (already compressed).
Videos are WebM (VP8/VP9 codec, compressed).

Further compression possible on server:
```python
# Server-side
image = Image.open(face_image)
image.thumbnail((640, 480))
image.save(output, quality=80, optimize=True)
```

### Q: What happens on upload failure?
Automatic retry with exponential backoff:
- Attempt 1: Immediate
- Attempt 2: 1 second delay
- Attempt 3: 2 second delay
- Attempt 4: 4 second delay (default max)

Configurable:
```typescript
const sdk = new LivenessSDK({
  retries: 5,
  backoffMultiplier: 3,
});
```

### Q: Can uploads be resumed?
No. Each upload is independent. Failed uploads don't resume; they retry from scratch.

---

## Security

### Q: Is my data encrypted?
**In transit:** Yes (HTTPS required)
**At rest:** Depends on your server implementation
**Signing:** Yes (HMAC-SHA256)

### Q: How is replay prevented?
Multi-layer approach:
1. Nonce per challenge (non-reusable)
2. Timestamp validation (5 min expiration)
3. Session token (invalidated after use)
4. Signature validation (HMAC-SHA256)

### Q: How is the shared secret configured?
Server-side only:
```typescript
// Client (not needed)
// SDK signs with internally generated credentials

// Server
const SHARED_SECRET = process.env.LIVENESS_SECRET;
hmac.createHmac('sha256', SHARED_SECRET);
```

### Q: What if my API key is compromised?
Signatures become invalid. Rotate the shared secret immediately on server.

### Q: Is device fingerprinting PII?
No. Device fingerprinting contains:
- Hardware details (screen resolution, CPU count)
- Browser info (user agent, platform)
- NO personally identifiable information

---

## Troubleshooting

### Error: "CAMERA_PERMISSION_DENIED"
```
User didn't grant camera access
→ Ask for permission again
→ Check browser/OS settings
→ Ensure HTTPS
→ Try different browser
```

### Error: "FACE_NOT_DETECTED"
```
Face not visible in frame
→ Ensure good lighting
→ Center face in frame
→ Remove obstructions
→ Check camera quality
→ Try repositioning
```

### Error: "CHALLENGE_TIMEOUT"
```
Action not completed in time
→ Clearer movements
→ Better lighting
→ Less distraction
→ Slower actions (not too slow)
```

### Error: "NETWORK_ERROR"
```
Upload failed
→ Check internet connection
→ Verify API URL is correct
→ Check CORS headers
→ Verify HTTPS certificate
→ Check firewall rules
→ Retry automatically (SDK does this)
```

### Error: "UPLOAD_FAILED"
```
After all retries
→ Check API server logs
→ Verify shared secret
→ Check signature validation
→ Verify timestamp
→ Check session token
```

### Error: "SESSION_EXPIRED"
```
Session timeout exceeded
→ Re-initialize SDK
→ Start new session
→ Check session timeout setting
```

### Issue: Face guide shows red (invalid)
**Causes:**
- Face too small/large
- Face tilted >25°
- Lighting too bright/dark
- Face not centered
- Blur detected

**Solutions:** Fix the specific issue shown in console logs.

### Issue: Video not recording
**Causes:**
- Browser doesn't support MediaRecorder
- Codec not supported
- Insufficient permissions

**Solution:** Check browser console for specific error.

### Issue: Slow performance
**Causes:**
- Heavy CPU load
- Low RAM
- Old device
- Browser issues

**Solutions:**
- Close other apps
- Use modern browser
- Reduce camera resolution
- Disable passive mode temporarily

---

## Performance Tuning

### Q: How can I optimize for slow networks?
```typescript
const sdk = new LivenessSDK({
  // Smaller video size
  videoWidth: 640,
  videoHeight: 480,
  frameRate: 15,
  
  // Longer timeout
  timeout: 60000,
  
  // Fewer retries
  retries: 2,
});
```

### Q: How do I reduce CPU usage?
```typescript
const sdk = new LivenessSDK({
  // Disable passive mode
  enablePassiveMode: false,
  
  // Disable geolocation
  enableGeolocation: false,
  
  // Disable fingerprinting
  enableDeviceFingerprint: false,
});
```

### Q: What's the memory footprint?
Typical: 25-35 MB
- MediaPipe model: 8-12 MB
- Video stream: 5-10 MB
- UI system: 2-3 MB
- Buffers: 5-8 MB

Peak: 50 MB (during recording/upload)

---

## Advanced Usage

### Q: Can I customize challenge sequence?
Not directly. Challenges are randomized for security. Customization requires SDK modification.

### Q: Can I use a custom theme?
Yes:
```typescript
const sdk = new LivenessSDK({
  theme: {
    primaryColor: '#custom',
    // ... more options
  },
});
```

### Q: Can I hide the SDK UI?
```typescript
const sdk = new LivenessSDK({
  hideUI: true, // Manage UI yourself
});
```

### Q: Can I get raw landmark data?
Yes, via events:
```typescript
sdk.on('face-detected', (faceData) => {
  console.log(faceData.landmarks); // 468 points
});
```

### Q: Can I integrate with other libraries?
Yes. The SDK is framework-independent and works with any JavaScript library/framework.

---

## Support & Contact

### Where do I report bugs?
- GitHub Issues: [link]
- Email: [support email]
- Community Forum: [link]

### How do I get help?
1. Check this FAQ
2. Search community forum
3. Check GitHub issues
4. Contact support

### What's the SLA?
- Critical bugs: 4 hours
- Standard support: 24 hours
- Feature requests: Reviewed monthly
