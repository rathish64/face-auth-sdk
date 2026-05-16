/**
 * Passive Liveness Detection - Phase 4
 * Passive detection without explicit user interaction
 */

import { PassiveLivenessResult, PassiveIndicator, PassiveIndicatorType, FaceLandmarks } from '@sdk-types/index';
import { Logger } from '@utils/logger';

interface LandmarkHistory {
  landmarks: FaceLandmarks[];
  timestamps: number[];
  maxSize: number;
}

export class PassiveLivenessDetector {
  private logger: Logger;
  private landmarkHistory: LandmarkHistory;
  private startTime: number = 0;
  private minDurationMs: number = 2000; // Minimum 2 seconds of observation

  constructor(historySize: number = 10) {
    this.logger = Logger.getInstance();
    this.landmarkHistory = {
      landmarks: [],
      timestamps: [],
      maxSize: historySize,
    };
  }

  /**
   * Add landmark to history and check for passive indicators
   */
  addLandmark(landmarks: FaceLandmarks, timestamp: number = Date.now()): void {
    if (this.landmarkHistory.landmarks.length === 0) {
      this.startTime = timestamp;
    }

    this.landmarkHistory.landmarks.push(landmarks);
    this.landmarkHistory.timestamps.push(timestamp);

    // Keep only recent landmarks
    if (this.landmarkHistory.landmarks.length > this.landmarkHistory.maxSize) {
      this.landmarkHistory.landmarks.shift();
      this.landmarkHistory.timestamps.shift();
    }
  }

  /**
   * Detect passive liveness indicators
   */
  async detect(): Promise<PassiveLivenessResult> {
    try {
      if (this.landmarkHistory.landmarks.length < 2) {
        return {
          passed: false,
          score: 0,
          indicators: [],
          timestamp: Date.now(),
        };
      }

      // Check minimum observation time
      const elapsedTime = Date.now() - this.startTime;
      if (elapsedTime < this.minDurationMs) {
        return {
          passed: false,
          score: 0,
          indicators: [],
          timestamp: Date.now(),
        };
      }

      const indicators: PassiveIndicator[] = [];

      // Detect eye movement
      const eyeMovement = this.detectEyeMovement();
      if (eyeMovement) indicators.push(eyeMovement);

      // Detect micro expressions
      const microExpressions = this.detectMicroExpressions();
      if (microExpressions) indicators.push(microExpressions);

      // Detect skin texture
      const skinTexture = this.detectSkinTexture();
      if (skinTexture) indicators.push(skinTexture);

      // Detect depth variation
      const depthVariation = this.detectDepthVariation();
      if (depthVariation) indicators.push(depthVariation);

      // Detect lighting response
      const lightingResponse = this.detectLightingResponse();
      if (lightingResponse) indicators.push(lightingResponse);

      // Detect motion consistency
      const motionConsistency = this.detectMotionConsistency();
      if (motionConsistency) indicators.push(motionConsistency);

      // Detect reflection patterns
      const reflectionPattern = this.detectReflectionPattern();
      if (reflectionPattern) indicators.push(reflectionPattern);

      // Detect perspective consistency
      const perspectiveConsistency = this.detectPerspectiveConsistency();
      if (perspectiveConsistency) indicators.push(perspectiveConsistency);

      // Calculate overall score
      const score = this.calculateLivenessScore(indicators);
      const passed = score >= 0.6 && indicators.length >= 4;

      this.logger.info('PassiveLivenessDetector', 'Passive detection complete', {
        score,
        passed,
        indicatorCount: indicators.length,
      });

      return {
        passed,
        score,
        indicators,
        timestamp: Date.now(),
      };
    } catch (error) {
      this.logger.error('PassiveLivenessDetector', 'Detection error', error);
      return {
        passed: false,
        score: 0,
        indicators: [],
        timestamp: Date.now(),
      };
    }
  }

  /**
   * Detect eye movement patterns
   */
  private detectEyeMovement(): PassiveIndicator | null {
    if (this.landmarkHistory.landmarks.length < 5) return null;

    const recent = this.landmarkHistory.landmarks.slice(-5);
    let eyeVariation = 0;

    for (let i = 1; i < recent.length; i++) {
      const prev = recent[i - 1];
      const curr = recent[i];

      if (prev.leftEye && curr.leftEye) {
        const dx = Math.abs(curr.leftEye[2].x - prev.leftEye[2].x);
        const dy = Math.abs(curr.leftEye[2].y - prev.leftEye[2].y);
        eyeVariation += dx + dy;
      }
    }

    const avgVariation = eyeVariation / (recent.length - 1);
    const detected = avgVariation > 0.01; // Some variation detected

    return {
      type: PassiveIndicatorType.EYE_MOVEMENT,
      detected,
      confidence: Math.min(1, avgVariation / 0.1),
      value: avgVariation,
    };
  }

  /**
   * Detect micro expressions
   */
  private detectMicroExpressions(): PassiveIndicator | null {
    if (this.landmarkHistory.landmarks.length < 3) return null;

    const recent = this.landmarkHistory.landmarks.slice(-3);
    let mouthVariation = 0;

    for (let i = 1; i < recent.length; i++) {
      const prev = recent[i - 1];
      const curr = recent[i];

      if (prev.mouth && curr.mouth && prev.mouth.length === curr.mouth.length) {
        for (let j = 0; j < prev.mouth.length; j++) {
          const dx = Math.abs(curr.mouth[j].x - prev.mouth[j].x);
          const dy = Math.abs(curr.mouth[j].y - prev.mouth[j].y);
          mouthVariation += dx + dy;
        }
      }
    }

    const avgVariation = mouthVariation / (recent.length - 1) / Math.max(1, recent[0].mouth?.length || 1);
    const detected = avgVariation > 0.005; // Subtle variation detected

    return {
      type: PassiveIndicatorType.MICRO_EXPRESSION,
      detected,
      confidence: Math.min(1, avgVariation / 0.05),
      value: avgVariation,
    };
  }

  /**
   * Detect skin texture consistency
   */
  private detectSkinTexture(): PassiveIndicator | null {
    // In a real implementation, this would analyze pixel-level texture
    // For now, use landmark consistency as proxy
    if (this.landmarkHistory.landmarks.length < 2) return null;

    const current = this.landmarkHistory.landmarks[this.landmarkHistory.landmarks.length - 1];
    const textureConsistency = current.points.length > 100 ? 0.8 : 0.5;

    return {
      type: PassiveIndicatorType.SKIN_TEXTURE,
      detected: textureConsistency > 0.6,
      confidence: textureConsistency,
    };
  }

  /**
   * Detect depth variation
   */
  private detectDepthVariation(): PassiveIndicator | null {
    if (this.landmarkHistory.landmarks.length < 3) return null;

    const recent = this.landmarkHistory.landmarks.slice(-3);
    let zVariation = 0;

    for (let i = 1; i < recent.length; i++) {
      const prev = recent[i - 1];
      const curr = recent[i];

      if (prev.points && curr.points) {
        const sampleSize = Math.min(prev.points.length, curr.points.length);
        for (let j = 0; j < sampleSize; j++) {
          zVariation += Math.abs(curr.points[j].z - prev.points[j].z);
        }
      }
    }

    const avgVariation = zVariation / (recent.length - 1) / 468; // 468 = MediaPipe landmarks
    const detected = avgVariation > 0.01; // Some depth change

    return {
      type: PassiveIndicatorType.DEPTH_VARIATION,
      detected,
      confidence: Math.min(1, avgVariation / 0.05),
      value: avgVariation,
    };
  }

  /**
   * Detect lighting response
   */
  private detectLightingResponse(): PassiveIndicator | null {
    // Simplified: detect if face is consistently visible and not over/underexposed
    const current = this.landmarkHistory.landmarks[this.landmarkHistory.landmarks.length - 1];
    const detectionConfidence = current.points.length > 400 ? 0.85 : 0.5;
    const detected = detectionConfidence > 0.7;

    return {
      type: PassiveIndicatorType.LIGHTING_RESPONSE,
      detected,
      confidence: detectionConfidence,
    };
  }

  /**
   * Detect motion consistency
   */
  private detectMotionConsistency(): PassiveIndicator | null {
    if (this.landmarkHistory.landmarks.length < 5) return null;

    const recent = this.landmarkHistory.landmarks.slice(-5);
    const motions: number[] = [];

    for (let i = 1; i < recent.length; i++) {
      const prev = recent[i - 1];
      const curr = recent[i];

      let motion = 0;
      if (prev.points && curr.points) {
        const sampleSize = Math.min(prev.points.length, curr.points.length, 100);
        for (let j = 0; j < sampleSize; j++) {
          const dx = curr.points[j].x - prev.points[j].x;
          const dy = curr.points[j].y - prev.points[j].y;
          motion += Math.sqrt(dx * dx + dy * dy);
        }
      }
      motions.push(motion);
    }

    // Check if motions are consistent (natural)
    const avgMotion = motions.reduce((a, b) => a + b, 0) / motions.length;
    const motionVariance =
      motions.reduce((sum, m) => sum + Math.pow(m - avgMotion, 2), 0) / motions.length;

    // Natural motion has low variance (smooth movement)
    const consistency = 1 / (1 + motionVariance);
    const detected = consistency > 0.6;

    return {
      type: PassiveIndicatorType.MOTION_CONSISTENCY,
      detected,
      confidence: consistency,
      value: consistency,
    };
  }

  /**
   * Detect reflection patterns
   */
  private detectReflectionPattern(): PassiveIndicator | null {
    // Detect eye shine/reflection patterns
    const current = this.landmarkHistory.landmarks[this.landmarkHistory.landmarks.length - 1];

    if (!current.leftEye || !current.rightEye) {
      return null;
    }

    // Natural eyes have pupil/iris reflections
    // This is a simplified check
    const hasReflections = current.leftEye.length > 4 && current.rightEye.length > 4;

    return {
      type: PassiveIndicatorType.REFLECTION_PATTERN,
      detected: hasReflections,
      confidence: hasReflections ? 0.8 : 0.3,
    };
  }

  /**
   * Detect perspective consistency
   */
  private detectPerspectiveConsistency(): PassiveIndicator | null {
    if (this.landmarkHistory.landmarks.length < 2) return null;

    const current = this.landmarkHistory.landmarks[this.landmarkHistory.landmarks.length - 1];
    const prev = this.landmarkHistory.landmarks[this.landmarkHistory.landmarks.length - 2];

    if (!current.eulerAngles || !prev.eulerAngles) {
      return null;
    }

    // Check if angle changes are realistic (< 30 degrees per frame)
    const pitchChange = Math.abs(current.eulerAngles.pitch - prev.eulerAngles.pitch);
    const yawChange = Math.abs(current.eulerAngles.yaw - prev.eulerAngles.yaw);
    const rollChange = Math.abs(current.eulerAngles.roll - prev.eulerAngles.roll);

    const maxChange = Math.max(pitchChange, yawChange, rollChange);
    const isConsistent = maxChange < 30; // Max 30 degree change per frame

    return {
      type: PassiveIndicatorType.PERSPECTIVE_CONSISTENCY,
      detected: isConsistent,
      confidence: 1 - maxChange / 60,
    };
  }

  /**
   * Calculate overall liveness score
   */
  private calculateLivenessScore(indicators: PassiveIndicator[]): number {
    if (indicators.length === 0) return 0;

    const detectedCount = indicators.filter((i) => i.detected).length;
    const avgConfidence = indicators.reduce((sum, i) => sum + i.confidence, 0) / indicators.length;

    // Score based on detection rate and confidence
    const detectionRate = detectedCount / indicators.length;
    return (detectionRate + avgConfidence) / 2;
  }

  /**
   * Reset detector
   */
  reset(): void {
    this.landmarkHistory.landmarks = [];
    this.landmarkHistory.timestamps = [];
    this.startTime = 0;
    this.logger.info('PassiveLivenessDetector', 'Detector reset');
  }

  /**
   * Cleanup resources
   */
  destroy(): void {
    this.reset();
    this.logger.info('PassiveLivenessDetector', 'Detector destroyed');
  }
}

