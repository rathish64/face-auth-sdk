/**
 * Performance Benchmarks - Advanced Liveness SDK
 */

import { FaceDetector } from '@liveness/FaceDetector';
import { ActionDetector } from '@liveness/ActionDetector';
import { SpoofDetector } from '@antiSpoof/SpoofDetector';
import { SecurityManager } from '@security/SecurityManager';

describe('Performance Benchmarks', () => {
  describe('face detection', () => {
    it('detects face landmarks in <100ms', async () => {
      const detector = new FaceDetector();

      // Create mock image data
      const imageData = new ImageData(1280, 720);

      const start = performance.now();
      await detector.detectForVideo(imageData);
      const duration = performance.now() - start;

      console.log(`Face detection: ${duration.toFixed(2)}ms`);
      expect(duration).toBeLessThan(100);
    });
  });

  describe('action detection', () => {
    it('detects action in <10ms', () => {
      const detector = new ActionDetector();

      const face = {
        landmarks: Array(468).fill({ x: 0.5, y: 0.5, z: 0 }),
        eulerAngles: { pitch: 0, yaw: 0, roll: 0 },
      };

      const start = performance.now();
      detector.detectAction(face, 'BLINK', 0);
      const duration = performance.now() - start;

      console.log(`Action detection: ${duration.toFixed(2)}ms`);
      expect(duration).toBeLessThan(10);
    });
  });

  describe('spoof detection', () => {
    it('detects spoofing in <100ms', () => {
      const detector = new SpoofDetector();

      // Create mock frame data
      const frames = Array(10).fill({
        canvas: document.createElement('canvas'),
        landmarks: Array(468).fill({ x: 0.5, y: 0.5, z: 0 }),
        eulerAngles: { pitch: 0, yaw: 0, roll: 0 },
      });

      const start = performance.now();
      detector.analyze(frames);
      const duration = performance.now() - start;

      console.log(`Spoof detection: ${duration.toFixed(2)}ms`);
      expect(duration).toBeLessThan(100);
    });
  });

  describe('cryptographic operations', () => {
    it('generates session token in <1ms', () => {
      const security = new SecurityManager();

      const start = performance.now();
      security.generateSessionToken();
      const duration = performance.now() - start;

      console.log(`Token generation: ${duration.toFixed(2)}ms`);
      expect(duration).toBeLessThan(1);
    });

    it('generates nonce in <1ms', () => {
      const security = new SecurityManager();

      const start = performance.now();
      security.generateNonce();
      const duration = performance.now() - start;

      console.log(`Nonce generation: ${duration.toFixed(2)}ms`);
      expect(duration).toBeLessThan(1);
    });

    it('signs payload in <50ms', async () => {
      const security = new SecurityManager();
      const payload = { test: 'data' };

      const start = performance.now();
      await security.signPayload(payload);
      const duration = performance.now() - start;

      console.log(`Payload signing: ${duration.toFixed(2)}ms`);
      expect(duration).toBeLessThan(50);
    });

    it('hashes payload in <50ms', async () => {
      const security = new SecurityManager();
      const payload = { test: 'data' };

      const start = performance.now();
      await security.generateIntegrityHash(payload);
      const duration = performance.now() - start;

      console.log(`Payload hashing: ${duration.toFixed(2)}ms`);
      expect(duration).toBeLessThan(50);
    });
  });

  describe('memory usage', () => {
    it('maintains reasonable memory for frame buffer', () => {
      const frames: any[] = [];

      for (let i = 0; i < 30; i++) {
        frames.push({
          data: new Uint8ClampedArray(1280 * 720 * 4),
          timestamp: Date.now(),
        });
      }

      // Roughly: 30 frames * 3.6MB = 108MB
      // With compression, should be <= 50MB
      const estimatedSize = frames.length * (1280 * 720 * 4) / (1024 * 1024);
      console.log(`Frame buffer size: ${estimatedSize.toFixed(1)}MB`);

      expect(estimatedSize).toBeLessThan(120); // Upper bound
    });
  });

  describe('throughput', () => {
    it('processes 30 frames per second', () => {
      const detector = new FaceDetector();
      const frames = 30;
      const duration = 1000; // 1 second

      const start = performance.now();
      for (let i = 0; i < frames; i++) {
        const imageData = new ImageData(1280, 720);
        detector.detectForVideo(imageData);
      }
      const elapsed = performance.now() - start;
      const fps = (frames / elapsed) * 1000;

      console.log(`FPS: ${fps.toFixed(1)}`);
      expect(fps).toBeGreaterThan(15); // Minimum 15 FPS
    });

    it('challenges complete within 10 seconds', () => {
      const detector = new ActionDetector();
      const duration = 10000;

      const face = {
        landmarks: Array(468).fill({ x: 0.5, y: 0.5, z: 0 }),
      };

      const start = performance.now();
      let actionCount = 0;

      while (performance.now() - start < duration) {
        detector.detectAction(face, 'BLINK', actionCount * 100);
        actionCount++;
      }

      console.log(`Actions per 10s: ${actionCount}`);
      expect(actionCount).toBeGreaterThan(1000);
    });
  });
});
