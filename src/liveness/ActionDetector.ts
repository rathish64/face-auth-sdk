/**
 * Action Detector - Phase 3
 * Detects actions (blink, smile, head movement) from face landmarks
 */

import { FaceLandmarks, ChallengeType, EulerAngles } from '@sdk-types/index';
import { Logger } from '@utils/logger';

export interface ActionResult {
  detected: boolean;
  confidence: number;
  details: Record<string, any>;
}

export class ActionDetector {
  private logger: Logger;
  private previousLandmarks: FaceLandmarks | null = null;
  private previousEulerAngles: EulerAngles | null = null;
  private blinkStartTime: number | null = null;
  private isBlinking: boolean = false;

  // Thresholds
  private readonly EYE_CLOSURE_THRESHOLD = 0.2; // 20% closure = blink
  private readonly SMILE_THRESHOLD = 0.3; // Mouth corner distance ratio
  private readonly HEAD_TURN_ANGLE = 20; // 20 degrees min turn
  private readonly NOD_ANGLE = 15; // 15 degrees min pitch
  private readonly LOOK_ANGLE = 25; // 25 degrees min pitch/yaw
  private readonly MOUTH_OPEN_THRESHOLD = 0.5; // Mouth height ratio

  constructor() {
    this.logger = Logger.getInstance();
  }

  /**
   * Detect if action matches challenge
   */
  detectAction(
    landmarks: FaceLandmarks,
    challengeType: ChallengeType,
  ): ActionResult {
    try {
      const result = this.performActionDetection(landmarks, challengeType);

      this.previousLandmarks = landmarks;
      if (landmarks.eulerAngles) {
        this.previousEulerAngles = landmarks.eulerAngles;
      }

      this.logger.debug('ActionDetector', `${challengeType} detection`, {
        detected: result.detected,
        confidence: result.confidence,
        details: result.details,
      });

      return result;
    } catch (error) {
      this.logger.error('ActionDetector', 'Action detection error', error);
      return {
        detected: false,
        confidence: 0,
        details: { error: error instanceof Error ? error.message : 'Unknown error' },
      };
    }
  }

  /**
   * Perform action detection
   */
  private performActionDetection(landmarks: FaceLandmarks, type: ChallengeType): ActionResult {
    switch (type) {
      case ChallengeType.BLINK:
        return this.detectBlink(landmarks);
      case ChallengeType.SMILE:
        return this.detectSmile(landmarks);
      case ChallengeType.HEAD_LEFT:
        return this.detectHeadLeft(landmarks);
      case ChallengeType.HEAD_RIGHT:
        return this.detectHeadRight(landmarks);
      case ChallengeType.LOOK_UP:
        return this.detectLookUp(landmarks);
      case ChallengeType.LOOK_DOWN:
        return this.detectLookDown(landmarks);
      case ChallengeType.NOD:
        return this.detectNod(landmarks);
      case ChallengeType.MOUTH_OPEN:
        return this.detectMouthOpen(landmarks);
      default:
        return {
          detected: false,
          confidence: 0,
          details: { unknown: true },
        };
    }
  }

  /**
   * Detect blink action
   */
  private detectBlink(landmarks: FaceLandmarks): ActionResult {
    if (!landmarks.leftEye || !landmarks.rightEye) {
      return { detected: false, confidence: 0, details: {} };
    }

    // Calculate eye aspect ratio (EAR)
    const leftEAR = this.calculateEyeAspectRatio(landmarks.leftEye);
    const rightEAR = this.calculateEyeAspectRatio(landmarks.rightEye);
    const avgEAR = (leftEAR + rightEAR) / 2;

    // Blink detected if eyes are closed
    const isClosed = avgEAR < this.EYE_CLOSURE_THRESHOLD;

    if (isClosed && !this.isBlinking) {
      // Blink started
      this.isBlinking = true;
      this.blinkStartTime = Date.now();
      return {
        detected: false, // Wait for blink completion
        confidence: 0.3,
        details: { state: 'blinking', ear: avgEAR },
      };
    }

    if (!isClosed && this.isBlinking) {
      // Blink completed
      this.isBlinking = false;
      const blinkDuration = this.blinkStartTime ? Date.now() - this.blinkStartTime : 0;

      // Blinks typically last 100-400ms
      const isValidBlink = blinkDuration > 50 && blinkDuration < 500;
      const confidence = isValidBlink ? 0.95 : 0.5;

      this.blinkStartTime = null;
      return {
        detected: isValidBlink,
        confidence,
        details: { duration: blinkDuration, ear: avgEAR, valid: isValidBlink },
      };
    }

    return {
      detected: false,
      confidence: 0,
      details: { state: 'open', ear: avgEAR },
    };
  }

  /**
   * Detect smile action
   */
  private detectSmile(landmarks: FaceLandmarks): ActionResult {
    if (!landmarks.mouth) {
      return { detected: false, confidence: 0, details: {} };
    }

    // Get mouth corners (indices 48, 54 in MediaPipe)
    const leftCorner = landmarks.mouth[0];
    const rightCorner = landmarks.mouth[landmarks.mouth.length - 1];

    if (!leftCorner || !rightCorner) {
      return { detected: false, confidence: 0, details: {} };
    }

    // Calculate mouth width
    const mouthWidth = Math.abs(rightCorner.x - leftCorner.x);

    // Get mouth top and bottom for height
    const mouthTop = Math.min(...landmarks.mouth.map((p) => p.y));
    const mouthBottom = Math.max(...landmarks.mouth.map((p) => p.y));
    const mouthHeight = mouthBottom - mouthTop;

    // Smile detected if mouth is wide and corners are raised
    const smileRatio = mouthWidth / mouthHeight;
    const isSmiling = smileRatio > this.SMILE_THRESHOLD;
    const confidence = Math.min(1, smileRatio / (this.SMILE_THRESHOLD + 0.2));

    return {
      detected: isSmiling,
      confidence,
      details: { smileRatio, width: mouthWidth, height: mouthHeight },
    };
  }

  /**
   * Detect head left turn
   */
  private detectHeadLeft(landmarks: FaceLandmarks): ActionResult {
    if (!landmarks.eulerAngles) {
      return { detected: false, confidence: 0, details: {} };
    }

    const yaw = landmarks.eulerAngles.yaw;
    const isHeadLeft = yaw < -this.HEAD_TURN_ANGLE;
    const confidence = Math.min(1, Math.abs(yaw) / (this.HEAD_TURN_ANGLE + 30));

    return {
      detected: isHeadLeft,
      confidence,
      details: { yaw, threshold: -this.HEAD_TURN_ANGLE },
    };
  }

  /**
   * Detect head right turn
   */
  private detectHeadRight(landmarks: FaceLandmarks): ActionResult {
    if (!landmarks.eulerAngles) {
      return { detected: false, confidence: 0, details: {} };
    }

    const yaw = landmarks.eulerAngles.yaw;
    const isHeadRight = yaw > this.HEAD_TURN_ANGLE;
    const confidence = Math.min(1, Math.abs(yaw) / (this.HEAD_TURN_ANGLE + 30));

    return {
      detected: isHeadRight,
      confidence,
      details: { yaw, threshold: this.HEAD_TURN_ANGLE },
    };
  }

  /**
   * Detect look up
   */
  private detectLookUp(landmarks: FaceLandmarks): ActionResult {
    if (!landmarks.eulerAngles) {
      return { detected: false, confidence: 0, details: {} };
    }

    const pitch = landmarks.eulerAngles.pitch;
    const isLookingUp = pitch < -this.LOOK_ANGLE;
    const confidence = Math.min(1, Math.abs(pitch) / (this.LOOK_ANGLE + 30));

    return {
      detected: isLookingUp,
      confidence,
      details: { pitch, threshold: -this.LOOK_ANGLE },
    };
  }

  /**
   * Detect look down
   */
  private detectLookDown(landmarks: FaceLandmarks): ActionResult {
    if (!landmarks.eulerAngles) {
      return { detected: false, confidence: 0, details: {} };
    }

    const pitch = landmarks.eulerAngles.pitch;
    const isLookingDown = pitch > this.LOOK_ANGLE;
    const confidence = Math.min(1, Math.abs(pitch) / (this.LOOK_ANGLE + 30));

    return {
      detected: isLookingDown,
      confidence,
      details: { pitch, threshold: this.LOOK_ANGLE },
    };
  }

  /**
   * Detect nod (vertical head movement)
   */
  private detectNod(landmarks: FaceLandmarks): ActionResult {
    if (!landmarks.eulerAngles || !this.previousEulerAngles) {
      return { detected: false, confidence: 0, details: {} };
    }

    const pitchChange = Math.abs(landmarks.eulerAngles.pitch - this.previousEulerAngles.pitch);
    const isNodding = pitchChange > this.NOD_ANGLE;
    const confidence = Math.min(1, pitchChange / (this.NOD_ANGLE + 20));

    return {
      detected: isNodding,
      confidence,
      details: { pitchChange, threshold: this.NOD_ANGLE },
    };
  }

  /**
   * Detect mouth open
   */
  private detectMouthOpen(landmarks: FaceLandmarks): ActionResult {
    if (!landmarks.mouth) {
      return { detected: false, confidence: 0, details: {} };
    }

    const mouthTop = Math.min(...landmarks.mouth.map((p) => p.y));
    const mouthBottom = Math.max(...landmarks.mouth.map((p) => p.y));
    const mouthHeight = mouthBottom - mouthTop;

    const leftCorner = landmarks.mouth[0];
    const rightCorner = landmarks.mouth[landmarks.mouth.length - 1];
    const mouthWidth = Math.abs(rightCorner.x - leftCorner.x);

    const openRatio = mouthHeight / (mouthWidth + 0.001);
    const isMouthOpen = openRatio > this.MOUTH_OPEN_THRESHOLD;
    const confidence = Math.min(1, openRatio / (this.MOUTH_OPEN_THRESHOLD + 0.3));

    return {
      detected: isMouthOpen,
      confidence,
      details: { openRatio, width: mouthWidth, height: mouthHeight },
    };
  }

  /**
   * Calculate eye aspect ratio (EAR)
   * Based on Soukupová & Terzopoulos method
   */
  private calculateEyeAspectRatio(eyeLandmarks: any[]): number {
    if (eyeLandmarks.length < 6) return 0;

    // Distance between eye points
    const p1 = eyeLandmarks[1];
    const p2 = eyeLandmarks[5];
    const p3 = eyeLandmarks[2];
    const p4 = eyeLandmarks[4];
    const p5 = eyeLandmarks[0];
    const p6 = eyeLandmarks[3];

    if (!p1 || !p2 || !p3 || !p4 || !p5 || !p6) return 0;

    // Calculate distances
    const verticalDist1 = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    const verticalDist2 = Math.hypot(p4.x - p3.x, p4.y - p3.y);
    const horizontalDist = Math.hypot(p6.x - p5.x, p6.y - p5.y);

    // EAR = (||p2 - p1|| + ||p4 - p3||) / (2 * ||p6 - p5||)
    return (verticalDist1 + verticalDist2) / (2 * horizontalDist);
  }

  /**
   * Reset detector state
   */
  reset(): void {
    this.previousLandmarks = null;
    this.previousEulerAngles = null;
    this.blinkStartTime = null;
    this.isBlinking = false;
    this.logger.info('ActionDetector', 'Detector reset');
  }
}

