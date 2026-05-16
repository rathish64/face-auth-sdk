/**
 * Face Validation Module - Phase 2
 * Validates detected face against multiple criteria
 */

import {
  FaceLandmarks,
  FaceValidation,
  FaceValidationError,
  BoundingBox,
  EulerAngles,
} from '@sdk-types/index';
import { Logger } from '@utils/logger';

export class FaceValidator {
  private logger: Logger;

  // Validation thresholds
  private readonly MIN_FACE_CONFIDENCE = 0.5;
  private readonly MAX_FACE_WIDTH_RATIO = 0.8; // Face width / image width
  private readonly MIN_FACE_WIDTH_RATIO = 0.2;
  private readonly MAX_FACE_HEIGHT_RATIO = 0.8; // Face height / image height
  private readonly MIN_FACE_HEIGHT_RATIO = 0.2;
  private readonly CENTER_TOLERANCE = 0.15; // Tolerance for face centering (15%)
  private readonly MAX_TILT_ANGLE = 25; // Max rotation in degrees
  private readonly MIN_BRIGHTNESS = 50; // Pixel value 0-255
  private readonly MAX_BRIGHTNESS = 230;
  private readonly MIN_VISIBLE_RATIO = 0.85; // 85% of face must be visible
  private readonly BLUR_THRESHOLD = 100;

  constructor() {
    this.logger = Logger.getInstance();
  }

  /**
   * Validate complete face detection
   */
  validate(
    landmarks: FaceLandmarks | null,
    confidence: number,
    boundingBox: BoundingBox | null,
    imageData: ImageData,
  ): FaceValidation {
    const errors: FaceValidationError[] = [];

    // Check detection confidence
    if (!landmarks || confidence < this.MIN_FACE_CONFIDENCE) {
      errors.push(FaceValidationError.LOW_CONFIDENCE);
    }

    if (!landmarks) {
      return {
        isCentered: false,
        isProperDistance: false,
        isProperBrightness: false,
        isNotTilted: false,
        isVisible: false,
        isSingleFace: false,
        isInFrame: false,
        errors,
      };
    }

    // Check face distance (via bounding box)
    if (boundingBox) {
      const distanceCheck = this.validateDistance(boundingBox, imageData.width, imageData.height);
      if (!distanceCheck.valid) {
        errors.push(
          distanceCheck.error === 'too_far'
            ? FaceValidationError.FACE_TOO_FAR
            : FaceValidationError.FACE_TOO_CLOSE,
        );
      }
    } else {
      errors.push(FaceValidationError.FACE_OUT_OF_FRAME);
    }

    // Check face centering
    const isCentered = this.validateCentering(boundingBox, imageData.width, imageData.height);
    if (!isCentered) {
      errors.push(FaceValidationError.FACE_OUT_OF_FRAME);
    }

    // Check face tilt (pitch, yaw, roll)
    const eulerAngles = this.calculateEulerAngles(landmarks);
    const isNotTilted = this.validateTilt(eulerAngles);
    if (!isNotTilted) {
      errors.push(FaceValidationError.FACE_TILTED);
    }

    // Check brightness
    const brightness = this.calculateBrightness(imageData);
    const isProperBrightness = this.validateBrightness(brightness);
    if (!isProperBrightness) {
      if (brightness < this.MIN_BRIGHTNESS) {
        errors.push(FaceValidationError.LOW_BRIGHTNESS);
      } else {
        errors.push(FaceValidationError.HIGH_BRIGHTNESS);
      }
    }

    // Check visibility (landmarks quality)
    const isVisible = this.validateVisibility(landmarks, confidence);
    if (!isVisible) {
      errors.push(FaceValidationError.PARTIAL_FACE);
    }

    // Check for blur
    const blurScore = this.detectBlur(imageData, boundingBox);
    let isFaceBlurry = false;
    if (blurScore < this.BLUR_THRESHOLD) {
      errors.push(FaceValidationError.BLURRY_FACE);
      isFaceBlurry = true;
    }

    // Check if looking at camera
    const isLookingAtCamera = this.validateLooking(eulerAngles);
    if (!isLookingAtCamera) {
      errors.push(FaceValidationError.NOT_LOOKING_AT_CAMERA);
    }

    const validation: FaceValidation = {
      isCentered,
      isProperDistance: !errors.includes(FaceValidationError.FACE_TOO_FAR) &&
        !errors.includes(FaceValidationError.FACE_TOO_CLOSE),
      isProperBrightness,
      isNotTilted,
      isVisible,
      isSingleFace: true, // Will be updated by face detector
      isInFrame: isCentered && !errors.includes(FaceValidationError.FACE_OUT_OF_FRAME),
      isFaceBlurry,
      isLookingAtCamera,
      errors,
    };

    this.logger.debug('FaceValidator', 'Face validation complete', {
      validation,
      confidence,
      brightness,
      blurScore,
      eulerAngles,
    });

    return validation;
  }

  /**
   * Validate face distance via bounding box
   */
  private validateDistance(
    bbox: BoundingBox,
    imageWidth: number,
    imageHeight: number,
  ): { valid: boolean; error?: 'too_far' | 'too_close' } {
    const faceWidthRatio = bbox.width / imageWidth;
    const faceHeightRatio = bbox.height / imageHeight;

    if (faceWidthRatio < this.MIN_FACE_WIDTH_RATIO || faceHeightRatio < this.MIN_FACE_HEIGHT_RATIO) {
      return { valid: false, error: 'too_far' };
    }

    if (faceWidthRatio > this.MAX_FACE_WIDTH_RATIO || faceHeightRatio > this.MAX_FACE_HEIGHT_RATIO) {
      return { valid: false, error: 'too_close' };
    }

    return { valid: true };
  }

  /**
   * Validate face is centered in frame
   */
  private validateCentering(
    bbox: BoundingBox | null,
    imageWidth: number,
    imageHeight: number,
  ): boolean {
    if (!bbox) return false;

    const centerX = bbox.x + bbox.width / 2;
    const centerY = bbox.y + bbox.height / 2;

    const imageCenter = {
      x: imageWidth / 2,
      y: imageHeight / 2,
    };

    const xDiff = Math.abs(centerX - imageCenter.x) / imageCenter.x;
    const yDiff = Math.abs(centerY - imageCenter.y) / imageCenter.y;

    return xDiff < this.CENTER_TOLERANCE && yDiff < this.CENTER_TOLERANCE;
  }

  /**
   * Validate face is not tilted
   */
  private validateTilt(angles: EulerAngles): boolean {
    return (
      Math.abs(angles.pitch) < this.MAX_TILT_ANGLE &&
      Math.abs(angles.yaw) < this.MAX_TILT_ANGLE &&
      Math.abs(angles.roll) < this.MAX_TILT_ANGLE
    );
  }

  /**
   * Validate person is looking at camera
   */
  private validateLooking(angles: EulerAngles): boolean {
    const maxAngleForLooking = 30; // Max 30 degree deviation
    return (
      Math.abs(angles.pitch) < maxAngleForLooking &&
      Math.abs(angles.yaw) < maxAngleForLooking
    );
  }

  /**
   * Validate face visibility (check landmark confidence)
   */
  private validateVisibility(landmarks: FaceLandmarks, confidence: number): boolean {
    if (!landmarks.points) return false;

    // Check that we have enough landmarks
    const minLandmarks = 100; // MediaPipe FaceMesh has 468 landmarks
    if (landmarks.points.length < minLandmarks) {
      return false;
    }

    // Check that most landmarks have good visibility (z > -0.5)
    const visibleCount = landmarks.points.filter((p) => p.z > -0.5).length;
    const visibilityRatio = visibleCount / landmarks.points.length;

    return visibilityRatio >= this.MIN_VISIBLE_RATIO && confidence > this.MIN_FACE_CONFIDENCE;
  }

  /**
   * Calculate brightness from image data
   */
  private calculateBrightness(imageData: ImageData): number {
    const data = imageData.data;
    let luminance = 0;
    let pixelCount = 0;

    // Sample every 4th pixel for performance
    for (let i = 0; i < data.length; i += 16) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];

      luminance += 0.299 * r + 0.587 * g + 0.114 * b;
      pixelCount++;
    }

    return pixelCount > 0 ? luminance / pixelCount : 128;
  }

  /**
   * Validate brightness is within acceptable range
   */
  private validateBrightness(brightness: number): boolean {
    return brightness >= this.MIN_BRIGHTNESS && brightness <= this.MAX_BRIGHTNESS;
  }

  /**
   * Calculate Euler angles from face landmarks
   */
  private calculateEulerAngles(landmarks: FaceLandmarks): EulerAngles {
    // Use provided angles if available
    if (landmarks.eulerAngles) {
      return landmarks.eulerAngles;
    }

    // Fallback: estimate from key landmarks
    // This is a simplified estimation
    if (!landmarks.points || landmarks.points.length < 10) {
      return { pitch: 0, yaw: 0, roll: 0 };
    }

    // Use nose tip and face contour points for estimation
    const noseTip = landmarks.points[1]; // Approximate nose position
    const leftEar = landmarks.points[234];
    const rightEar = landmarks.points[454];

    if (!noseTip || !leftEar || !rightEar) {
      return { pitch: 0, yaw: 0, roll: 0 };
    }

    // Estimate yaw from horizontal nose position relative to ears
    const yaw = ((noseTip.x - (leftEar.x + rightEar.x) / 2) * 180) / Math.PI;

    // Estimate pitch from vertical nose position
    const pitch = ((noseTip.y - (leftEar.y + rightEar.y) / 2) * 180) / Math.PI;

    // Estimate roll from z-coordinate difference
    const roll = ((leftEar.z - rightEar.z) * 180) / Math.PI;

    return {
      pitch: Math.max(-90, Math.min(90, pitch)),
      yaw: Math.max(-90, Math.min(90, yaw)),
      roll: Math.max(-90, Math.min(90, roll)),
    };
  }

  /**
   * Detect blur in face region
   */
  private detectBlur(imageData: ImageData, bbox: BoundingBox | null): number {
    if (!bbox || !imageData) return this.BLUR_THRESHOLD;

    const data = imageData.data;
    const { width, height } = imageData;

    // Define region to check (with margin)
    const margin = 20;
    const x1 = Math.max(0, bbox.x - margin);
    const y1 = Math.max(0, bbox.y - margin);
    const x2 = Math.min(width, bbox.x + bbox.width + margin);
    const y2 = Math.min(height, bbox.y + bbox.height + margin);

    let variance = 0;
    let pixelCount = 0;
    let sum = 0;

    // Calculate mean
    for (let y = y1; y < y2; y += 2) {
      for (let x = x1; x < x2; x += 2) {
        const idx = (y * width + x) * 4;
        const gray = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
        sum += gray;
        pixelCount++;
      }
    }

    const mean = sum / pixelCount;

    // Calculate variance (Laplacian blur detection)
    for (let y = y1; y < y2; y += 2) {
      for (let x = x1; x < x2; x += 2) {
        const idx = (y * width + x) * 4;
        const gray = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
        variance += (gray - mean) ** 2;
      }
    }

    // Laplacian variance is higher for sharp images
    return Math.sqrt(variance / pixelCount);
  }
}

