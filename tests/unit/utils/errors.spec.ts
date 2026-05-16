/**
 * Unit Tests - Error Factory
 */

import { ErrorFactory } from '@utils/errors';

describe('ErrorFactory', () => {
  describe('camera errors', () => {
    it('creates permission denied error', () => {
      const error = ErrorFactory.cameraPermissionDenied();
      expect(error.code).toBe('CAMERA_PERMISSION_DENIED');
      expect(error.recoverable).toBe(true);
    });

    it('creates camera not found error', () => {
      const error = ErrorFactory.cameraNotFound();
      expect(error.code).toBe('CAMERA_NOT_FOUND');
      expect(error.recoverable).toBe(false);
    });

    it('creates stream error', () => {
      const error = ErrorFactory.cameraStreamError(new Error('test'));
      expect(error.code).toBe('CAMERA_STREAM_ERROR');
      expect(error.recoverable).toBe(true);
    });
  });

  describe('face detection errors', () => {
    it('creates face not detected error', () => {
      const error = ErrorFactory.faceNotDetected();
      expect(error.code).toBe('FACE_NOT_DETECTED');
      expect(error.recoverable).toBe(true);
    });

    it('creates multiple faces error', () => {
      const error = ErrorFactory.multipleFacesDetected();
      expect(error.code).toBe('MULTIPLE_FACES_DETECTED');
      expect(error.recoverable).toBe(true);
    });

    it('creates validation error with details', () => {
      const error = ErrorFactory.faceValidationFailed([
        { code: 'FACE_TOO_SMALL', message: 'Face too small' },
      ]);
      expect(error.code).toBe('FACE_VALIDATION_FAILED');
      expect(error.context?.validationErrors).toBeDefined();
    });
  });

  describe('liveness errors', () => {
    it('creates challenge timeout error', () => {
      const error = ErrorFactory.challengeTimeout(5000);
      expect(error.code).toBe('CHALLENGE_TIMEOUT');
      expect(error.context?.timeoutMs).toBe(5000);
    });

    it('creates low confidence error', () => {
      const error = ErrorFactory.lowConfidence(0.6, 0.85);
      expect(error.code).toBe('LOW_CONFIDENCE');
      expect(error.context?.score).toBe(0.6);
    });
  });

  describe('upload errors', () => {
    it('creates upload failed error', () => {
      const error = ErrorFactory.uploadFailed({
        attempts: 3,
        lastError: 'Network error',
      });
      expect(error.code).toBe('UPLOAD_FAILED');
      expect(error.recoverable).toBe(true);
    });

    it('creates network error', () => {
      const error = ErrorFactory.networkError(new Error('test'));
      expect(error.code).toBe('NETWORK_ERROR');
      expect(error.recoverable).toBe(true);
    });
  });

  describe('configuration errors', () => {
    it('creates invalid config error', () => {
      const error = ErrorFactory.invalidConfig({
        message: 'Missing apiUrl',
      });
      expect(error.code).toBe('INVALID_CONFIG');
      expect(error.recoverable).toBe(false);
    });
  });
});
