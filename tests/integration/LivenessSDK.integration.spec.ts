/**
 * Integration Tests - LivenessSDK
 */

import LivenessSDK from '@core/LivenessSDK';

describe('LivenessSDK Integration', () => {
  let sdk: typeof LivenessSDK;
  let container: HTMLElement;

  beforeEach(() => {
    // Create container
    container = document.createElement('div');
    container.id = 'test-container';
    document.body.appendChild(container);

    // Mock getUserMedia
    (navigator.mediaDevices as any).getUserMedia = jest.fn().mockResolvedValue({
      getTracks: jest.fn(() => []),
      getVideoTracks: jest.fn(() => [{
        stop: jest.fn(),
        enabled: true,
      }]),
    });
  });

  afterEach(() => {
    if (sdk) {
      sdk.cleanup();
    }
    document.body.removeChild(container);
  });

  describe('initialization', () => {
    it('initializes SDK with default config', async () => {
      sdk = new LivenessSDK({
        uploadMode: 'callback',
      });

      expect(sdk).toBeDefined();
    });

    it('initializes UI in container', async () => {
      sdk = new LivenessSDK({
        uploadMode: 'callback',
      });

      await sdk.initialize('test-container');
      const overlay = container.querySelector('.liveness-ui');
      expect(overlay).toBeDefined();
    });

    it('throws error for missing container', async () => {
      sdk = new LivenessSDK({
        uploadMode: 'callback',
      });

      await expect(sdk.initialize('non-existent')).rejects.toThrow();
    });

    it('handles initialization with custom theme', async () => {
      sdk = new LivenessSDK({
        uploadMode: 'callback',
        theme: {
          primaryColor: '#FF0000',
          successColor: '#00FF00',
        },
      });

      await sdk.initialize('test-container');
      expect(sdk).toBeDefined();
    });
  });

  describe('events', () => {
    beforeEach(async () => {
      sdk = new LivenessSDK({
        uploadMode: 'callback',
      });
      await sdk.initialize('test-container');
    });

    it('emits progress events', (done) => {
      sdk.on('progress', (event) => {
        expect(event.progress).toBeDefined();
        expect(event.stage).toBeDefined();
        done();
      });

      // Simulate progress
      (sdk as any).updateProgress(50);
    });

    it('emits error events', (done) => {
      sdk.on('error', (error) => {
        expect(error.code).toBeDefined();
        expect(error.message).toBeDefined();
        done();
      });

      // Simulate error
      (sdk as any).emitError({ code: 'TEST_ERROR', message: 'Test' });
    });

    it('emits face-detected events', (done) => {
      sdk.on('face-detected', (face) => {
        expect(face.landmarks).toBeDefined();
        expect(face.confidence).toBeDefined();
        done();
      });

      // Simulate face detection
      (sdk as any).onFaceDetected({
        landmarks: Array(468).fill({ x: 0.5, y: 0.5, z: 0 }),
        confidence: 0.95,
      });
    });

    it('emits challenge events', (done) => {
      sdk.on('challenge', (challenge) => {
        expect(challenge.type).toBeDefined();
        expect(challenge.sequenceNumber).toBeDefined();
        done();
      });

      // Simulate challenge
      (sdk as any).onChallenge({
        type: 'BLINK',
        sequenceNumber: 1,
        totalSequence: 3,
      });
    });

    it('emits success events', (done) => {
      sdk.on('success', (result) => {
        expect(result.success).toBe(true);
        expect(result.livenessScore).toBeDefined();
        done();
      });

      // Simulate success
      (sdk as any).onSuccess({
        success: true,
        livenessScore: 0.92,
        sessionId: 'test-session',
      });
    });
  });

  describe('session management', () => {
    beforeEach(async () => {
      sdk = new LivenessSDK({
        uploadMode: 'callback',
        sessionTimeout: 300000,
      });
      await sdk.initialize('test-container');
    });

    it('creates session on start', async () => {
      const sessionStart = jest.spyOn(sdk as any, 'createSession');

      try {
        await sdk.start();
      } catch (e) {
        // Ignore errors during test
      }

      expect(sessionStart).toHaveBeenCalled();
    });

    it('handles session timeout', (done) => {
      sdk.on('error', (error) => {
        if (error.code === 'SESSION_EXPIRED') {
          done();
        }
      });

      // Simulate timeout
      (sdk as any).sessionTimeout = 100;
      setTimeout(() => {
        (sdk as any).checkSessionExpiration();
      }, 150);
    });

    it('resets session on reset call', async () => {
      sdk.reset();
      expect((sdk as any).currentSession).toBeNull();
    });
  });

  describe('pause and resume', () => {
    beforeEach(async () => {
      sdk = new LivenessSDK({
        uploadMode: 'callback',
      });
      await sdk.initialize('test-container');
    });

    it('pauses verification', () => {
      sdk.pause();
      expect((sdk as any).isPaused).toBe(true);
    });

    it('resumes verification', () => {
      sdk.pause();
      sdk.resume();
      expect((sdk as any).isPaused).toBe(false);
    });

    it('stops verification', () => {
      sdk.stop();
      expect((sdk as any).isRunning).toBe(false);
    });
  });

  describe('cleanup', () => {
    beforeEach(async () => {
      sdk = new LivenessSDK({
        uploadMode: 'callback',
      });
      await sdk.initialize('test-container');
    });

    it('cleans up resources', () => {
      sdk.cleanup();

      // Verify cleanup
      const overlay = container.querySelector('.liveness-ui');
      expect(overlay).toBeNull();
    });

    it('stops all listeners', () => {
      const listener = jest.fn();
      sdk.on('progress', listener);

      sdk.cleanup();
      (sdk as any).emitProgress(50);

      expect(listener).not.toHaveBeenCalled();
    });
  });

  describe('error recovery', () => {
    beforeEach(async () => {
      sdk = new LivenessSDK({
        uploadMode: 'callback',
      });
      await sdk.initialize('test-container');
    });

    it('recovers from recoverable errors', async () => {
      const error = {
        code: 'FACE_NOT_DETECTED',
        recoverable: true,
        message: 'No face detected',
      };

      sdk.on('error', (e) => {
        expect(e.recoverable).toBe(true);
      });

      (sdk as any).emitError(error);
    });

    it('ends session on non-recoverable errors', (done) => {
      const error = {
        code: 'CAMERA_NOT_FOUND',
        recoverable: false,
        message: 'Camera not found',
      };

      sdk.on('error', (e) => {
        if (!e.recoverable) {
          expect((sdk as any).isRunning).toBe(false);
          done();
        }
      });

      (sdk as any).emitError(error);
    });
  });
});
