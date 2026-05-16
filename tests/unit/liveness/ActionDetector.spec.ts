/**
 * Unit Tests - Action Detector
 */

import { ActionDetector, ChallengeType } from '@liveness/ActionDetector';

describe('ActionDetector', () => {
  let detector: ActionDetector;

  beforeEach(() => {
    detector = new ActionDetector();
  });

  describe('blink detection', () => {
    it('detects blink action', () => {
      // Open eyes: EAR > 0.2
      const openEyes = {
        landmarks: createLandmarksWithEAR(0.3),
      };

      // Closed eyes: EAR < 0.2
      const closedEyes = {
        landmarks: createLandmarksWithEAR(0.1),
      };

      let result = detector.detectAction(openEyes, 'BLINK', 0);
      expect(result.isDetected).toBe(false);

      result = detector.detectAction(closedEyes, 'BLINK', 100);
      expect(result.isDetected).toBe(true);
      expect(result.confidence).toBeGreaterThan(0);
    });

    it('validates blink duration', () => {
      const face = {
        landmarks: createLandmarksWithEAR(0.1),
      };

      // Too short blink (< 50ms)
      let result = detector.detectAction(face, 'BLINK', 20);
      expect(result.isValid).toBe(false);

      // Valid blink duration
      result = detector.detectAction(face, 'BLINK', 200);
      expect(result.isValid).toBe(true);

      // Too long blink (> 500ms)
      result = detector.detectAction(face, 'BLINK', 700);
      expect(result.isValid).toBe(false);
    });
  });

  describe('smile detection', () => {
    it('detects smile action', () => {
      const smiling = {
        landmarks: createLandmarksWithSmile(0.5),
      };

      const result = detector.detectAction(smiling, 'SMILE', 0);
      expect(result.isDetected).toBe(true);
      expect(result.confidence).toBeGreaterThan(0.5);
    });

    it('rejects false smiles', () => {
      const notSmiling = {
        landmarks: createLandmarksWithSmile(0.1),
      };

      const result = detector.detectAction(notSmiling, 'SMILE', 0);
      expect(result.isDetected).toBe(false);
    });
  });

  describe('head movement detection', () => {
    it('detects head left movement', () => {
      const face = {
        landmarks: Array(468).fill({ x: 0.5, y: 0.5, z: 0 }),
        eulerAngles: { pitch: 0, yaw: -25, roll: 0 },
      };

      const result = detector.detectAction(face, 'HEAD_LEFT', 0);
      expect(result.isDetected).toBe(true);
    });

    it('detects head right movement', () => {
      const face = {
        landmarks: Array(468).fill({ x: 0.5, y: 0.5, z: 0 }),
        eulerAngles: { pitch: 0, yaw: 25, roll: 0 },
      };

      const result = detector.detectAction(face, 'HEAD_RIGHT', 0);
      expect(result.isDetected).toBe(true);
    });

    it('detects look up', () => {
      const face = {
        landmarks: Array(468).fill({ x: 0.5, y: 0.5, z: 0 }),
        eulerAngles: { pitch: 25, yaw: 0, roll: 0 },
      };

      const result = detector.detectAction(face, 'LOOK_UP', 0);
      expect(result.isDetected).toBe(true);
    });

    it('detects look down', () => {
      const face = {
        landmarks: Array(468).fill({ x: 0.5, y: 0.5, z: 0 }),
        eulerAngles: { pitch: -25, yaw: 0, roll: 0 },
      };

      const result = detector.detectAction(face, 'LOOK_DOWN', 0);
      expect(result.isDetected).toBe(true);
    });
  });

  describe('nod detection', () => {
    it('detects nod action', () => {
      const face = {
        landmarks: Array(468).fill({ x: 0.5, y: 0.5, z: 0 }),
        eulerAngles: { pitch: 20, yaw: 0, roll: 0 },
      };

      const result = detector.detectAction(face, 'NOD', 0);
      expect(result.isDetected).toBe(true);
    });

    it('requires sufficient pitch change', () => {
      const face = {
        landmarks: Array(468).fill({ x: 0.5, y: 0.5, z: 0 }),
        eulerAngles: { pitch: 5, yaw: 0, roll: 0 },
      };

      const result = detector.detectAction(face, 'NOD', 0);
      expect(result.isDetected).toBe(false);
    });
  });

  describe('mouth open detection', () => {
    it('detects open mouth', () => {
      const face = {
        landmarks: createLandmarksWithMouthOpen(0.7),
      };

      const result = detector.detectAction(face, 'MOUTH_OPEN', 0);
      expect(result.isDetected).toBe(true);
    });

    it('rejects closed mouth', () => {
      const face = {
        landmarks: createLandmarksWithMouthOpen(0.2),
      };

      const result = detector.detectAction(face, 'MOUTH_OPEN', 0);
      expect(result.isDetected).toBe(false);
    });
  });

  describe('action history', () => {
    it('maintains action history', () => {
      const face = {
        landmarks: Array(468).fill({ x: 0.5, y: 0.5, z: 0 }),
        eulerAngles: { pitch: 0, yaw: 0, roll: 0 },
      };

      detector.detectAction(face, 'BLINK', 0);
      detector.detectAction(face, 'BLINK', 100);
      detector.detectAction(face, 'BLINK', 200);

      const history = detector.getActionHistory('BLINK');
      expect(history.length).toBeGreaterThan(0);
    });

    it('calculates action statistics', () => {
      const face = {
        landmarks: Array(468).fill({ x: 0.5, y: 0.5, z: 0 }),
      };

      for (let i = 0; i < 5; i++) {
        detector.detectAction(face, 'SMILE', i * 100);
      }

      const stats = detector.getActionStats('SMILE');
      expect(stats.count).toBe(5);
      expect(stats.averageConfidence).toBeGreaterThan(0);
    });
  });
});

// Helper functions
function createLandmarksWithEAR(ear: number) {
  const landmarks = Array(468).fill({ x: 0.5, y: 0.5, z: 0 });

  // Left eye landmarks (indices 33, 160, 158, 133, 153, 144)
  const eyeMargin = (1 - ear) * 0.05;
  landmarks[33] = { x: 0.35, y: 0.35, z: 0 };
  landmarks[160] = { x: 0.4, y: 0.35 + eyeMargin, z: 0 };
  landmarks[158] = { x: 0.4, y: 0.35 - eyeMargin, z: 0 };

  return landmarks;
}

function createLandmarksWithSmile(smileRatio: number) {
  const landmarks = Array(468).fill({ x: 0.5, y: 0.5, z: 0 });

  // Mouth landmarks
  landmarks[78] = { x: 0.35, y: 0.55, z: 0 };
  landmarks[308] = { x: 0.65, y: 0.55, z: 0 };
  landmarks[13] = { x: 0.5, y: 0.5 + (0.1 * smileRatio), z: 0 };

  return landmarks;
}

function createLandmarksWithMouthOpen(openRatio: number) {
  const landmarks = Array(468).fill({ x: 0.5, y: 0.5, z: 0 });

  // Mouth open landmarks
  landmarks[13] = { x: 0.5, y: 0.45, z: 0 };
  landmarks[14] = { x: 0.5, y: 0.55 + (0.15 * openRatio), z: 0 };

  return landmarks;
}
