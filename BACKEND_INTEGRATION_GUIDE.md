# Backend Integration Guide - Advanced Liveness SDK

## Overview

This guide covers server-side implementation for processing and validating liveness verification results from the Advanced Liveness SDK.

## Node.js / Express

### Setup

```bash
npm install express body-parser multer cors dotenv
```

### Basic Handler

```typescript
// routes/liveness.ts
import express from 'express';
import crypto from 'crypto';
import multer from 'multer';

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

const SHARED_SECRET = process.env.LIVENESS_SECRET || 'your-secret';

// Verify HMAC-SHA256 signature
function verifySignature(payload: string, signature: string): boolean {
  const expected = crypto
    .createHmac('sha256', SHARED_SECRET)
    .update(payload)
    .digest('hex');
  
  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(expected)
  );
}

// Verify timestamp freshness
function verifyTimestamp(timestamp: string, maxAge: number = 300): boolean {
  const ts = new Date(timestamp).getTime();
  const now = Date.now();
  return Math.abs(now - ts) < maxAge * 1000;
}

// Session management
const activeSessions = new Map();

function createSession(userId: string) {
  const sessionId = crypto.randomBytes(16).toString('hex');
  activeSessions.set(sessionId, {
    userId,
    createdAt: Date.now(),
    usedNonces: new Set(),
    verified: false,
  });
  return sessionId;
}

function getSession(sessionId: string) {
  const session = activeSessions.get(sessionId);
  if (!session) return null;
  
  // Check expiration (5 minutes)
  if (Date.now() - session.createdAt > 5 * 60 * 1000) {
    activeSessions.delete(sessionId);
    return null;
  }
  
  return session;
}

// POST handler
router.post(
  '/verify-liveness',
  upload.fields([
    { name: 'face_image', maxCount: 1 },
    { name: 'liveness_video', maxCount: 1 },
    { name: 'payload', maxCount: 1 },
  ]),
  async (req, res) => {
    try {
      const signature = req.headers['x-signature'] as string;
      const sessionToken = req.headers['x-session-token'] as string;
      
      // 1. Get payload
      const payloadStr = (req.files?.payload?.[0]?.buffer || req.body.payload).toString();
      const payload = JSON.parse(payloadStr);
      
      // 2. Verify signature
      if (!verifySignature(payloadStr, signature)) {
        return res.status(401).json({ error: 'Invalid signature' });
      }
      
      // 3. Verify timestamp
      if (!verifyTimestamp(payload.timestamp)) {
        return res.status(401).json({ error: 'Expired payload' });
      }
      
      // 4. Verify session
      const session = getSession(sessionToken);
      if (!session) {
        return res.status(401).json({ error: 'Invalid session' });
      }
      
      // 5. Verify nonce (replay prevention)
      if (session.usedNonces.has(payload.nonce)) {
        return res.status(401).json({ error: 'Nonce already used' });
      }
      session.usedNonces.add(payload.nonce);
      
      // 6. Verify geolocation (optional)
      if (payload.geolocation) {
        if (isMockLocation(payload.geolocation)) {
          return res.status(401).json({ 
            error: 'Suspicious location detected',
            riskFlags: payload.geolocation.riskFlags,
          });
        }
      }
      
      // 7. Process images/video
      const faceImage = req.files?.face_image?.[0];
      const livenessVideo = req.files?.liveness_video?.[0];
      
      // Save to storage (S3, local, etc)
      const imageKey = await saveToStorage(faceImage, `liveness/${sessionToken}/face.jpg`);
      const videoKey = livenessVideo 
        ? await saveToStorage(livenessVideo, `liveness/${sessionToken}/video.webm`)
        : null;
      
      // 8. Calculate liveness score
      const score = calculateLivenessScore(payload);
      
      // 9. Store verification record
      const verification = await VerificationRecord.create({
        sessionId: sessionToken,
        userId: session.userId,
        score,
        success: score >= 0.85,
        faceImageUrl: imageKey,
        videoUrl: videoKey,
        metadata: payload,
        timestamp: new Date(),
      });
      
      // 10. Update session
      session.verified = true;
      session.verificationId = verification.id;
      
      // 11. Return result
      return res.json({
        success: true,
        verificationId: verification.id,
        score: score,
        timestamp: new Date().toISOString(),
      });
      
    } catch (error) {
      console.error('Verification error:', error);
      return res.status(500).json({ error: 'Verification failed' });
    }
  }
);

export default router;
```

### Liveness Score Calculation

```typescript
function calculateLivenessScore(payload: any): number {
  const weights = {
    activeScore: 0.4,
    passiveScore: 0.3,
    spoofScore: 0.2,
    geolocationScore: 0.1,
  };
  
  let score = 0;
  
  // Active liveness (challenge-response)
  if (payload.activeLiveness) {
    score += payload.activeLiveness.score * weights.activeScore;
  }
  
  // Passive liveness
  if (payload.passiveLiveness) {
    score += payload.passiveLiveness.score * weights.passiveScore;
  }
  
  // Anti-spoofing (higher = less spoof)
  if (payload.antiSpoof) {
    const spoofConfidence = payload.antiSpoof.confidence || 0;
    score += (1 - spoofConfidence) * weights.spoofScore;
  }
  
  // Geolocation (optional penalty for risky locations)
  if (payload.geolocation) {
    const locationScore = 1 - (payload.geolocation.riskScore || 0);
    score += locationScore * weights.geolocationScore;
  }
  
  return Math.min(1, Math.max(0, score));
}
```

## Python / Django

### Setup

```bash
pip install django djangorestframework pillow cryptography python-dotenv
```

### Views

```python
# liveness/views.py
import json
import hmac
import hashlib
from datetime import datetime, timedelta
from django.http import JsonResponse
from django.views.decorators.http import require_POST
from django.views.decorators.csrf import csrf_exempt
from django.core.files.storage import default_storage
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from .models import VerificationRecord, LivenessSession

SHARED_SECRET = os.getenv('LIVENESS_SECRET', 'your-secret')

def verify_signature(payload_str, signature):
    """Verify HMAC-SHA256 signature"""
    expected = hmac.new(
        SHARED_SECRET.encode(),
        payload_str.encode(),
        hashlib.sha256
    ).hexdigest()
    return hmac.compare_digest(expected, signature)

def verify_timestamp(timestamp_str, max_age=300):
    """Verify timestamp freshness"""
    try:
        ts = datetime.fromisoformat(timestamp_str.replace('Z', '+00:00'))
        age = (datetime.now(timezone.utc) - ts).total_seconds()
        return age < max_age
    except:
        return False

@csrf_exempt
@require_POST
def verify_liveness(request):
    """Handle liveness verification"""
    try:
        # 1. Get headers
        signature = request.META.get('HTTP_X_SIGNATURE')
        session_token = request.META.get('HTTP_X_SESSION_TOKEN')
        
        if not signature or not session_token:
            return JsonResponse({'error': 'Missing headers'}, status=401)
        
        # 2. Get payload
        payload_str = request.POST.get('payload')
        if not payload_str:
            return JsonResponse({'error': 'Missing payload'}, status=400)
        
        payload = json.loads(payload_str)
        
        # 3. Verify signature
        if not verify_signature(payload_str, signature):
            return JsonResponse({'error': 'Invalid signature'}, status=401)
        
        # 4. Verify timestamp
        if not verify_timestamp(payload['timestamp']):
            return JsonResponse({'error': 'Expired'}, status=401)
        
        # 5. Get session
        try:
            session = LivenessSession.objects.get(
                session_token=session_token,
                created_at__gte=datetime.now() - timedelta(minutes=5)
            )
        except LivenessSession.DoesNotExist:
            return JsonResponse({'error': 'Invalid session'}, status=401)
        
        # 6. Verify nonce
        if payload['nonce'] in session.used_nonces:
            return JsonResponse({'error': 'Replay detected'}, status=401)
        
        session.used_nonces.append(payload['nonce'])
        session.save()
        
        # 7. Save files
        face_image = request.FILES.get('face_image')
        video = request.FILES.get('liveness_video')
        
        face_path = default_storage.save(
            f'liveness/{session_token}/face.jpg',
            face_image
        )
        
        video_path = None
        if video:
            video_path = default_storage.save(
                f'liveness/{session_token}/video.webm',
                video
            )
        
        # 8. Calculate score
        score = calculate_liveness_score(payload)
        
        # 9. Store verification
        verification = VerificationRecord.objects.create(
            session=session,
            user=session.user,
            score=score,
            success=score >= 0.85,
            face_image_url=face_path,
            video_url=video_path,
            metadata=payload,
        )
        
        # 10. Update session
        session.verified = True
        session.verification = verification
        session.save()
        
        return JsonResponse({
            'success': True,
            'verification_id': verification.id,
            'score': score,
        })
        
    except Exception as e:
        logger.error(f'Verification error: {e}')
        return JsonResponse({'error': 'Verification failed'}, status=500)

def calculate_liveness_score(payload):
    """Calculate combined liveness score"""
    score = 0
    weights = {
        'active': 0.4,
        'passive': 0.3,
        'spoof': 0.2,
        'geolocation': 0.1,
    }
    
    if 'active_liveness' in payload:
        score += payload['active_liveness']['score'] * weights['active']
    
    if 'passive_liveness' in payload:
        score += payload['passive_liveness']['score'] * weights['passive']
    
    if 'anti_spoof' in payload:
        spoof_conf = payload['anti_spoof'].get('confidence', 0)
        score += (1 - spoof_conf) * weights['spoof']
    
    if 'geolocation' in payload:
        location_score = 1 - payload['geolocation'].get('risk_score', 0)
        score += location_score * weights['geolocation']
    
    return min(1, max(0, score))
```

### Models

```python
# liveness/models.py
from django.db import models
from django.contrib.auth.models import User

class LivenessSession(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    session_token = models.CharField(max_length=64, unique=True)
    used_nonces = models.JSONField(default=list)
    verified = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()
    
    def is_expired(self):
        from django.utils import timezone
        return timezone.now() > self.expires_at

class VerificationRecord(models.Model):
    SCORE_CHOICES = [
        ('high', 'High Confidence'),
        ('medium', 'Medium Confidence'),
        ('low', 'Low Confidence'),
    ]
    
    session = models.OneToOneField(LivenessSession, on_delete=models.CASCADE)
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    score = models.FloatField()
    success = models.BooleanField()
    confidence_level = models.CharField(max_length=10, choices=SCORE_CHOICES)
    face_image_url = models.CharField(max_length=256)
    video_url = models.CharField(max_length=256, blank=True)
    metadata = models.JSONField()
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        indexes = [
            models.Index(fields=['user', 'created_at']),
            models.Index(fields=['success']),
        ]
```

## PHP / Laravel

### Setup

```bash
composer require illuminate/encryption illuminate/support
```

### Controller

```php
<?php
// app/Http/Controllers/LivenessController.php
namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use App\Models\VerificationRecord;
use Hash;

class LivenessController extends Controller
{
    protected $sharedSecret;
    
    public function __construct()
    {
        $this->sharedSecret = env('LIVENESS_SECRET', 'your-secret');
    }
    
    public function verify(Request $request)
    {
        try {
            // 1. Get headers
            $signature = $request->header('X-Signature');
            $sessionToken = $request->header('X-Session-Token');
            
            if (!$signature || !$sessionToken) {
                return response()->json(['error' => 'Missing headers'], 401);
            }
            
            // 2. Get payload
            $payloadStr = $request->input('payload');
            $payload = json_decode($payloadStr, true);
            
            // 3. Verify signature
            $expected = hash_hmac('sha256', $payloadStr, $this->sharedSecret);
            if (!hash_equals($expected, $signature)) {
                return response()->json(['error' => 'Invalid signature'], 401);
            }
            
            // 4. Verify timestamp
            $ts = strtotime($payload['timestamp']);
            if (time() - $ts > 300) {
                return response()->json(['error' => 'Expired'], 401);
            }
            
            // 5. Verify session
            $session = \App\Models\LivenessSession::where('token', $sessionToken)
                ->where('created_at', '>', now()->subMinutes(5))
                ->first();
            
            if (!$session) {
                return response()->json(['error' => 'Invalid session'], 401);
            }
            
            // 6. Verify nonce
            $usedNonces = json_decode($session->used_nonces ?? '[]', true);
            if (in_array($payload['nonce'], $usedNonces)) {
                return response()->json(['error' => 'Replay detected'], 401);
            }
            
            $usedNonces[] = $payload['nonce'];
            $session->update(['used_nonces' => json_encode($usedNonces)]);
            
            // 7. Save files
            $faceImage = $request->file('face_image');
            $videoFile = $request->file('liveness_video');
            
            $facePath = Storage::disk('s3')->put(
                "liveness/{$sessionToken}/face.jpg",
                $faceImage
            );
            
            $videoPath = $videoFile ? Storage::disk('s3')->put(
                "liveness/{$sessionToken}/video.webm",
                $videoFile
            ) : null;
            
            // 8. Calculate score
            $score = $this->calculateScore($payload);
            
            // 9. Store verification
            $verification = VerificationRecord::create([
                'session_id' => $session->id,
                'user_id' => auth()->id(),
                'score' => $score,
                'success' => $score >= 0.85,
                'face_image_url' => $facePath,
                'video_url' => $videoPath,
                'metadata' => json_encode($payload),
            ]);
            
            $session->update(['verified' => true]);
            
            return response()->json([
                'success' => true,
                'verification_id' => $verification->id,
                'score' => $score,
            ]);
            
        } catch (\Exception $e) {
            \Log::error('Liveness verification error: ' . $e->getMessage());
            return response()->json(['error' => 'Verification failed'], 500);
        }
    }
    
    private function calculateScore(array $payload): float
    {
        $weights = [
            'active' => 0.4,
            'passive' => 0.3,
            'spoof' => 0.2,
            'geolocation' => 0.1,
        ];
        
        $score = 0;
        
        if (isset($payload['active_liveness'])) {
            $score += $payload['active_liveness']['score'] * $weights['active'];
        }
        
        if (isset($payload['passive_liveness'])) {
            $score += $payload['passive_liveness']['score'] * $weights['passive'];
        }
        
        if (isset($payload['anti_spoof'])) {
            $spoofConf = $payload['anti_spoof']['confidence'] ?? 0;
            $score += (1 - $spoofConf) * $weights['spoof'];
        }
        
        return min(1, max(0, $score));
    }
}
```

## Database Schema

### PostgreSQL

```sql
-- Liveness sessions
CREATE TABLE liveness_sessions (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL,
    session_token VARCHAR(64) UNIQUE NOT NULL,
    used_nonces JSONB DEFAULT '[]',
    verified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE INDEX idx_liveness_sessions_user_id ON liveness_sessions(user_id);
CREATE INDEX idx_liveness_sessions_token ON liveness_sessions(session_token);

-- Verification records
CREATE TABLE verification_records (
    id SERIAL PRIMARY KEY,
    session_id INTEGER UNIQUE NOT NULL,
    user_id INTEGER NOT NULL,
    score DECIMAL(3, 2) NOT NULL,
    success BOOLEAN NOT NULL,
    face_image_url VARCHAR(256),
    video_url VARCHAR(256),
    metadata JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (session_id) REFERENCES liveness_sessions(id),
    FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE INDEX idx_verification_records_user_id ON verification_records(user_id);
CREATE INDEX idx_verification_records_created_at ON verification_records(created_at);
CREATE INDEX idx_verification_records_success ON verification_records(success);
```

## Monitoring & Logging

```typescript
// Monitoring integration
interface VerificationEvent {
  type: 'success' | 'failure' | 'error';
  sessionId: string;
  userId: string;
  score: number;
  timestamp: string;
  details?: Record<string, any>;
}

function logVerificationEvent(event: VerificationEvent) {
  // Send to monitoring service (DataDog, New Relic, etc)
  metrics.increment('liveness.verification', {
    type: event.type,
    score_range: Math.floor(event.score * 10) * 10,
  });
  
  if (event.type === 'failure') {
    alerts.warn('Liveness verification failed', { event });
  }
}
```

## Rate Limiting

```python
# Django
from django.views.decorators.cache import cache_page
from django_ratelimit.decorators import ratelimit

@ratelimit(key='user', rate='60/m')
@csrf_exempt
@require_POST
def verify_liveness(request):
    # Implementation
    pass
```

## Data Retention

```typescript
// Clean up old sessions after 7 days
const OLD_SESSION_AGE = 7 * 24 * 60 * 60 * 1000; // 7 days

async function cleanupOldSessions() {
  const cutoff = Date.now() - OLD_SESSION_AGE;
  await VerificationRecord.deleteMany({
    created_at: { $lt: new Date(cutoff) }
  });
}

// Run daily
schedule.scheduleJob('0 2 * * *', cleanupOldSessions);
```
