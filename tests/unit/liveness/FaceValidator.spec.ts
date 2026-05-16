/**
 * Unit Tests - Face Validator
 */

import { FaceValidator } from '@liveness/FaceValidator';

describe('FaceValidator', () => {
  let validator: FaceValidator;

  beforeEach(() => {
    validator = new FaceValidator();
  });

  describe('distance validation', () => {
    it('accepts face with valid width/height ratio', () => {
      const face = {
        landmarks: Array(468).fill({ x: 0.5, y: 0.5, z: 0 }),
        boundingBox: {
          width: 0.4,
          height: 0.5,
          x: 0.3,
          y: 0.25,
        },
      };

      const errors = validator.validate(face, {});
      const distanceError = errors.find(e => e.code === 'FACE_TOO_SMALL');
      expect(distanceError).toBeUndefined();
    });

    it('rejects face too small', () => {
      const face = {
        landmarks: Array(468).fill({ x: 0.5, y: 0.5, z: 0 }),
        boundingBox: {
          width: 0.1,
          height: 0.1,
          x: 0.45,
          y: 0.45,
        },
      };

      const errors = validator.validate(face, {});
      expect(errors.some(e => e.code === 'FACE_TOO_SMALL')).toBe(true);
    });

    it('rejects face too large', () => {
      const face = {
        landmarks: Array(468).fill({ x: 0.5, y: 0.5, z: 0 }),
        boundingBox: {
          width: 1.0,
          height: 1.0,
          x: 0,
          y: 0,
        },
      };

      const errors = validator.validate(face, {});
      expect(errors.some(e => e.code === 'FACE_TOO_LARGE')).toBe(true);
    });
  });

  describe('centering validation', () => {
    it('accepts centered face', () => {
      const face = {
        landmarks: Array(468).fill({ x: 0.5, y: 0.5, z: 0 }),
        boundingBox: {
          width: 0.4,
          height: 0.5,
          x: 0.3,
          y: 0.25,
        },
      };

      const errors = validator.validate(face, {});
      const centerError = errors.find(e => e.code === 'FACE_NOT_CENTERED');
      expect(centerError).toBeUndefined();
    });

    it('rejects off-center face', () => {
      const face = {
        landmarks: Array(468).fill({ x: 0.1, y: 0.1, z: 0 }),
        boundingBox: {
          width: 0.4,
          height: 0.5,
          x: 0,
          y: 0,
        },
      };

      const errors = validator.validate(face, {});
      expect(errors.some(e => e.code === 'FACE_NOT_CENTERED')).toBe(true);
    });
  });

  describe('brightness validation', () => {
    it('accepts optimal brightness', () => {
      const face = {
        landmarks: Array(468).fill({ x: 0.5, y: 0.5, z: 0 }),
        boundingBox: { width: 0.4, height: 0.5, x: 0.3, y: 0.25 },
      };

      const errors = validator.validate(face, { brightness: 150 });
      const brightnessError = errors.find(e => e.code === 'FACE_BRIGHTNESS_INVALID');
      expect(brightnessError).toBeUndefined();
    });

    it('rejects too dark', () => {
      const face = {
        landmarks: Array(468).fill({ x: 0.5, y: 0.5, z: 0 }),
        boundingBox: { width: 0.4, height: 0.5, x: 0.3, y: 0.25 },
      };

      const errors = validator.validate(face, { brightness: 30 });
      expect(errors.some(e => e.code === 'FACE_BRIGHTNESS_INVALID')).toBe(true);
    });

    it('rejects too bright', () => {
      const face = {
        landmarks: Array(468).fill({ x: 0.5, y: 0.5, z: 0 }),
        boundingBox: { width: 0.4, height: 0.5, x: 0.3, y: 0.25 },
      };

      const errors = validator.validate(face, { brightness: 240 });
      expect(errors.some(e => e.code === 'FACE_BRIGHTNESS_INVALID')).toBe(true);
    });
  });

  describe('tilt validation', () => {
    it('accepts minimal tilt', () => {
      const face = {
        landmarks: Array(468).fill({ x: 0.5, y: 0.5, z: 0 }),
        boundingBox: { width: 0.4, height: 0.5, x: 0.3, y: 0.25 },
      };

      const errors = validator.validate(face, {
        eulerAngles: { pitch: 5, yaw: 5, roll: 5 },
      });
      const tiltError = errors.find(e => e.code === 'FACE_ANGLE_INVALID');
      expect(tiltError).toBeUndefined();
    });

    it('rejects excessive tilt', () => {
      const face = {
        landmarks: Array(468).fill({ x: 0.5, y: 0.5, z: 0 }),
        boundingBox: { width: 0.4, height: 0.5, x: 0.3, y: 0.25 },
      };

      const errors = validator.validate(face, {
        eulerAngles: { pitch: 35, yaw: 10, roll: 10 },
      });
      expect(errors.some(e => e.code === 'FACE_ANGLE_INVALID')).toBe(true);
    });
  });

  describe('blur detection', () => {
    it('accepts sharp image', () => {
      const face = {
        landmarks: Array(468).fill({ x: 0.5, y: 0.5, z: 0 }),
        boundingBox: { width: 0.4, height: 0.5, x: 0.3, y: 0.25 },
      };

      const errors = validator.validate(face, { blurVariance: 150 });
      const blurError = errors.find(e => e.code === 'FACE_BLURRY');
      expect(blurError).toBeUndefined();
    });

    it('rejects blurry image', () => {
      const face = {
        landmarks: Array(468).fill({ x: 0.5, y: 0.5, z: 0 }),
        boundingBox: { width: 0.4, height: 0.5, x: 0.3, y: 0.25 },
      };

      const errors = validator.validate(face, { blurVariance: 50 });
      expect(errors.some(e => e.code === 'FACE_BLURRY')).toBe(true);
    });
  });

  describe('visibility check', () => {
    it('validates landmark visibility', () => {
      const landmarks = Array(468).fill({ x: 0.5, y: 0.5, z: 0 });
      // Mark some landmarks as invisible (presence < 0.5)
      landmarks.slice(0, 50).forEach((l: any) => {
        l.presence = 0.3;
      });

      const face = {
        landmarks,
        boundingBox: { width: 0.4, height: 0.5, x: 0.3, y: 0.25 },
      };

      const errors = validator.validate(face, {});
      // Should not have visibility error if >= 85% visible
      const visibilityError = errors.find(e => e.code === 'FACE_NOT_VISIBLE');
      // 418/468 visible = 89% > 85% threshold
      expect(visibilityError).toBeUndefined();
    });
  });
});
