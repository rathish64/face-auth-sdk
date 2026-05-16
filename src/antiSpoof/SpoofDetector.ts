/**
 * Anti-Spoofing Module - Phase 4
 * Advanced spoofing detection with multiple algorithms
 */

import { SpoofDetectionResult, SpoofIndicator, SpoofIndicatorType, SpoofType, FaceLandmarks } from '@sdk-types/index';
import { Logger } from '@utils/logger';

export class SpoofDetector {
  private logger: Logger;
  private frameHistory: ImageData[] = [];
  private maxHistorySize: number = 10;

  constructor() {
    this.logger = Logger.getInstance();
  }

  /**
   * Detect spoofing attempts
   */
  async detect(
    imageData: ImageData,
    landmarks: FaceLandmarks,
  ): Promise<SpoofDetectionResult> {
    try {
      // Store frame for analysis
      this.addFrameToHistory(imageData);

      const indicators: SpoofIndicator[] = [];

      // Run multiple spoof detection algorithms
      const textureAnomaly = this.detectTextureAnomaly(imageData);
      if (textureAnomaly) indicators.push(textureAnomaly);

      const reflectionAnomaly = this.detectReflectionAnomaly(imageData, landmarks);
      if (reflectionAnomaly) indicators.push(reflectionAnomaly);

      const moirePattern = this.detectMoirePattern(imageData);
      if (moirePattern) indicators.push(moirePattern);

      const frameInconsistency = this.detectFrameInconsistency();
      if (frameInconsistency) indicators.push(frameInconsistency);

      const edgeArtifact = this.detectEdgeArtifact(imageData, landmarks);
      if (edgeArtifact) indicators.push(edgeArtifact);

      const brightnessFluctuation = this.detectBrightnessFluctuation();
      if (brightnessFluctuation) indicators.push(brightnessFluctuation);

      const motionDepthMismatch = this.detectMotionDepthMismatch(landmarks);
      if (motionDepthMismatch) indicators.push(motionDepthMismatch);

      const screenGlare = this.detectScreenGlare(imageData);
      if (screenGlare) indicators.push(screenGlare);

      // Determine spoof type if detected
      let spoofType: SpoofType | undefined;
      let isSpoofed = false;
      let confidence = 0;

      if (indicators.some((i) => i.detected)) {
        isSpoofed = true;
        confidence = this.calculateSpoofConfidence(indicators);
        spoofType = this.determineSpoofType(indicators);
      }

      const score = this.calculateSpoofScore(indicators);

      this.logger.info('SpoofDetector', 'Spoof detection complete', {
        isSpoofed,
        confidence,
        score,
        spoofType,
        indicatorCount: indicators.length,
      });

      return {
        isSpoofed,
        confidence,
        spoofType,
        indicators,
        score,
        timestamp: Date.now(),
      };
    } catch (error) {
      this.logger.error('SpoofDetector', 'Detection error', error);
      return {
        isSpoofed: false,
        confidence: 0,
        indicators: [],
        score: 0,
        timestamp: Date.now(),
      };
    }
  }

  /**
   * Detect texture anomalies (printed photo, screen replay)
   */
  private detectTextureAnomaly(imageData: ImageData): SpoofIndicator | null {
    const data = imageData.data;
    let highFreqEnergy = 0;
    let pixelCount = 0;

    // Detect high-frequency components (indicate unnatural texture)
    for (let i = 0; i < data.length - 4; i += 4) {
      const r1 = data[i];
      const g1 = data[i + 1];
      const b1 = data[i + 2];
      const r2 = data[i + 4];
      const g2 = data[i + 5];
      const b2 = data[i + 6];

      const dr = Math.abs(r2 - r1);
      const dg = Math.abs(g2 - g1);
      const db = Math.abs(b2 - b1);

      highFreqEnergy += dr + dg + db;
      pixelCount++;
    }

    const avgEnergy = highFreqEnergy / Math.max(1, pixelCount);
    const detected = avgEnergy > 200; // Threshold for unnatural texture

    return {
      type: SpoofIndicatorType.TEXTURE_ANOMALY,
      detected,
      confidence: Math.min(1, avgEnergy / 400),
      description: detected ? 'Unnatural texture detected' : 'Natural skin texture',
    };
  }

  /**
   * Detect reflection anomalies
   */
  private detectReflectionAnomaly(imageData: ImageData, landmarks: FaceLandmarks): SpoofIndicator | null {
    if (!landmarks.leftEye || !landmarks.rightEye) {
      return null;
    }

    // Check for consistent eye shine patterns
    // Real eyes have natural, varying reflections
    // Printed/screen replays have flat reflections

    const avgLeftEyeZ = landmarks.leftEye.reduce((sum, p) => sum + p.z, 0) / landmarks.leftEye.length;
    const avgRightEyeZ = landmarks.rightEye.reduce((sum, p) => sum + p.z, 0) / landmarks.rightEye.length;

    // Anomaly if eye depth is very flat (all same z value)
    const eyeZVariance = Math.abs(avgLeftEyeZ - avgRightEyeZ);
    const detected = eyeZVariance < 0.05; // Very similar depth = anomaly

    return {
      type: SpoofIndicatorType.REFLECTION_ANOMALY,
      detected,
      confidence: detected ? 0.7 : 0.1,
    };
  }

  /**
   * Detect moiré patterns (screen artifacts)
   */
  private detectMoirePattern(imageData: ImageData): SpoofIndicator | null {
    const data = imageData.data;
    const { width, height } = imageData;

    // Detect repeating patterns indicative of screen display
    let patternEnergy = 0;

    // Check for vertical patterns (common in screens)
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const idx = (y * width + x) * 4;
        const idx_up = ((y - 1) * width + x) * 4;
        const idx_down = ((y + 1) * width + x) * 4;

        // Compare rows (detect vertical stripes)
        const r_up = data[idx_up];
        const r_curr = data[idx];
        const r_down = data[idx_down];

        if (Math.abs(r_up - r_curr) < 5 && Math.abs(r_curr - r_down) < 5) {
          patternEnergy++;
        }
      }
    }

    const patternRatio = patternEnergy / (width * height);
    const detected = patternRatio > 0.3; // High repetition = anomaly

    return {
      type: SpoofIndicatorType.MOIRE_PATTERN,
      detected,
      confidence: Math.min(1, patternRatio / 0.5),
    };
  }

  /**
   * Detect frame inconsistency (video replay)
   */
  private detectFrameInconsistency(): SpoofIndicator | null {
    if (this.frameHistory.length < 5) {
      return null;
    }

    // Compare frames for unusual patterns
    const recent = this.frameHistory.slice(-5);
    let frameDifferences: number[] = [];

    for (let i = 1; i < recent.length; i++) {
      let diff = 0;
      const data1 = recent[i - 1].data;
      const data2 = recent[i].data;

      for (let j = 0; j < Math.min(data1.length, data2.length); j += 4) {
        diff += Math.abs(data1[j] - data2[j]);
        diff += Math.abs(data1[j + 1] - data2[j + 1]);
        diff += Math.abs(data1[j + 2] - data2[j + 2]);
      }

      frameDifferences.push(diff);
    }

    // Detect if differences are too consistent (looping video)
    const avgDiff = frameDifferences.reduce((a, b) => a + b, 0) / frameDifferences.length;
    const diffVariance =
      frameDifferences.reduce((sum, d) => sum + Math.pow(d - avgDiff, 2), 0) / frameDifferences.length;

    // Very low variance in frame differences indicates replay
    const detected = diffVariance < 100000;

    return {
      type: SpoofIndicatorType.FRAME_INCONSISTENCY,
      detected,
      confidence: Math.min(1, 1 - diffVariance / 500000),
    };
  }

  /**
   * Detect edge artifacts (print/screen boundaries)
   */
  private detectEdgeArtifact(imageData: ImageData, landmarks: FaceLandmarks): SpoofIndicator | null {
    if (!landmarks || landmarks.points.length === 0) {
      return null;
    }

    const data = imageData.data;
    const { width } = imageData;

    // Check face edges for compression artifacts
    let edgeArtifactCount = 0;

    landmarks.points.forEach((point) => {
      const x = Math.round(point.x * width);
      const y = Math.round(point.y * imageData.height);

      // Check for sudden color changes at edges
      if (x > 0 && x < width) {
        const idx = (y * width + x) * 4;
        if (idx < data.length - 4) {
          const r1 = data[idx];
          const g1 = data[idx + 1];
          const b1 = data[idx + 2];
          const r2 = data[idx + 4];
          const g2 = data[idx + 5];
          const b2 = data[idx + 6];

          const colorDiff = Math.abs(r1 - r2) + Math.abs(g1 - g2) + Math.abs(b1 - b2);
          if (colorDiff > 200) {
            edgeArtifactCount++;
          }
        }
      }
    });

    const artifactRatio = edgeArtifactCount / landmarks.points.length;
    const detected = artifactRatio > 0.2;

    return {
      type: SpoofIndicatorType.EDGE_ARTIFACT,
      detected,
      confidence: Math.min(1, artifactRatio / 0.5),
    };
  }

  /**
   * Detect brightness fluctuations
   */
  private detectBrightnessFluctuation(): SpoofIndicator | null {
    if (this.frameHistory.length < 5) {
      return null;
    }

    const recent = this.frameHistory.slice(-5);
    const brightnesses = recent.map((frame) => this.calculateBrightness(frame));

    const avgBrightness = brightnesses.reduce((a, b) => a + b, 0) / brightnesses.length;
    const variance =
      brightnesses.reduce((sum, b) => sum + Math.pow(b - avgBrightness, 2), 0) / brightnesses.length;

    // Natural lighting has stable brightness
    // Screen flicker causes high variance
    const detected = variance > 1000;

    return {
      type: SpoofIndicatorType.BRIGHTNESS_FLUCTUATION,
      detected,
      confidence: Math.min(1, variance / 3000),
    };
  }

  /**
   * Detect motion-depth mismatch
   */
  private detectMotionDepthMismatch(landmarks: FaceLandmarks): SpoofIndicator | null {
    if (!landmarks.eulerAngles) {
      return null;
    }

    // In real 3D motion, head rotation and depth should correlate
    // Flat images show rotation but no depth change
    const hasDepthVariation = landmarks.points.some((p, i, arr) => {
      if (i === 0) return false;
      return Math.abs(p.z - arr[i - 1].z) > 0.05;
    });

    const hasRotation =
      Math.abs(landmarks.eulerAngles.yaw) > 5 || Math.abs(landmarks.eulerAngles.pitch) > 5;

    // Mismatch if rotation without depth change
    const detected = hasRotation && !hasDepthVariation;

    return {
      type: SpoofIndicatorType.MOTION_DEPTH_MISMATCH,
      detected,
      confidence: detected ? 0.8 : 0.2,
    };
  }

  /**
   * Detect screen glare/reflection
   */
  private detectScreenGlare(imageData: ImageData): SpoofIndicator | null {
    const data = imageData.data;
    let glarePixels = 0;

    // Detect very bright pixels (screen glare)
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const brightness = 0.299 * r + 0.587 * g + 0.114 * b;

      if (brightness > 240) {
        glarePixels++;
      }
    }

    const glareRatio = glarePixels / (data.length / 4);
    const detected = glareRatio > 0.05; // More than 5% glare = anomaly

    return {
      type: SpoofIndicatorType.SCREEN_GLARE,
      detected,
      confidence: Math.min(1, glareRatio / 0.15),
    };
  }

  /**
   * Calculate overall spoof score (0-1, where 1 = definitely spoofed)
   */
  private calculateSpoofScore(indicators: SpoofIndicator[]): number {
    if (indicators.length === 0) return 0;

    const detectedCount = indicators.filter((i) => i.detected).length;
    const avgConfidence = indicators.reduce((sum, i) => sum + i.confidence, 0) / indicators.length;

    return (detectedCount / indicators.length + avgConfidence) / 2;
  }

  /**
   * Calculate spoof confidence
   */
  private calculateSpoofConfidence(indicators: SpoofIndicator[]): number {
    const detectedIndicators = indicators.filter((i) => i.detected);
    if (detectedIndicators.length === 0) return 0;

    const avgConfidence =
      detectedIndicators.reduce((sum, i) => sum + i.confidence, 0) / detectedIndicators.length;
    return avgConfidence;
  }

  /**
   * Determine spoof type based on indicators
   */
  private determineSpoofType(indicators: SpoofIndicator[]): SpoofType | undefined {
    const detectedTypes = indicators.filter((i) => i.detected).map((i) => i.type);

    if (detectedTypes.includes(SpoofIndicatorType.MOIRE_PATTERN)) {
      return SpoofType.MOBILE_SCREEN;
    }
    if (detectedTypes.includes(SpoofIndicatorType.SCREEN_GLARE)) {
      return SpoofType.TABLET_SCREEN;
    }
    if (detectedTypes.includes(SpoofIndicatorType.FRAME_INCONSISTENCY)) {
      return SpoofType.PRERECORDED_VIDEO;
    }
    if (
      detectedTypes.includes(SpoofIndicatorType.TEXTURE_ANOMALY) &&
      detectedTypes.includes(SpoofIndicatorType.EDGE_ARTIFACT)
    ) {
      return SpoofType.PRINTED_PHOTO;
    }
    if (detectedTypes.includes(SpoofIndicatorType.MOTION_DEPTH_MISMATCH)) {
      return SpoofType.STATIC_IMAGE;
    }

    return SpoofType.PRERECORDED_VIDEO; // Default
  }

  /**
   * Calculate brightness of frame
   */
  private calculateBrightness(imageData: ImageData): number {
    const data = imageData.data;
    let totalBrightness = 0;

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      totalBrightness += 0.299 * r + 0.587 * g + 0.114 * b;
    }

    return totalBrightness / (data.length / 4);
  }

  /**
   * Add frame to history
   */
  private addFrameToHistory(imageData: ImageData): void {
    this.frameHistory.push(imageData);
    if (this.frameHistory.length > this.maxHistorySize) {
      this.frameHistory.shift();
    }
  }

  /**
   * Reset detector
   */
  reset(): void {
    this.frameHistory = [];
    this.logger.info('SpoofDetector', 'Detector reset');
  }

  /**
   * Cleanup resources
   */
  destroy(): void {
    this.reset();
    this.logger.info('SpoofDetector', 'Detector destroyed');
  }
}

