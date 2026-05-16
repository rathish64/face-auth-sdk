/**
 * Image Capture Module - Phase 5
 * Captures high-quality face image from video stream
 */

import { Logger } from '@utils/logger';

export class ImageCapture {
  private logger: Logger;
  private frameBuffer: ImageData[] = [];
  private maxFrames: number = 30;
  private minSharpnessScore: number = 100;
  private minBrightnessScore: number = 50;

  constructor() {
    this.logger = Logger.getInstance();
  }

  /**
   * Add frame to buffer for analysis
   */
  addFrame(imageData: ImageData): void {
    this.frameBuffer.push(imageData);
    if (this.frameBuffer.length > this.maxFrames) {
      this.frameBuffer.shift();
    }
  }

  /**
   * Get best frame from buffer
   */
  getBestFrame(): ImageData | null {
    if (this.frameBuffer.length === 0) {
      return null;
    }

    let bestFrame = this.frameBuffer[0];
    let bestScore = this.calculateFrameQuality(bestFrame);

    for (let i = 1; i < this.frameBuffer.length; i++) {
      const score = this.calculateFrameQuality(this.frameBuffer[i]);
      if (score > bestScore) {
        bestFrame = this.frameBuffer[i];
        bestScore = score;
      }
    }

    this.logger.info('ImageCapture', 'Best frame selected', {
      score: bestScore,
      frameIndex: this.frameBuffer.indexOf(bestFrame),
      totalFrames: this.frameBuffer.length,
    });

    return bestFrame;
  }

  /**
   * Capture frame as blob (JPEG)
   */
  async captureAsBlob(canvas: HTMLCanvasElement, quality: number = 0.9): Promise<Blob | null> {
    return new Promise((resolve) => {
      canvas.toBlob((blob) => {
        if (blob) {
          this.logger.info('ImageCapture', 'Frame captured as blob', {
            size: blob.size,
            type: blob.type,
          });
          resolve(blob);
        } else {
          this.logger.error('ImageCapture', 'Failed to create blob');
          resolve(null);
        }
      }, 'image/jpeg', quality);
    });
  }

  /**
   * Calculate frame quality score (0-100+)
   */
  private calculateFrameQuality(imageData: ImageData): number {
    const sharpness = this.detectBlur(imageData);
    const brightness = this.calculateBrightness(imageData);
    const contrast = this.calculateContrast(imageData);

    // Weighted score
    const sharpnessScore = Math.min(100, sharpness);
    const brightnessScore = this.validateBrightness(brightness) ? 100 : brightness;
    const contrastScore = Math.min(100, contrast);

    const quality = sharpnessScore * 0.5 + brightnessScore * 0.3 + contrastScore * 0.2;

    return quality;
  }

  /**
   * Validate frame quality
   */
  validateFrameQuality(imageData: ImageData): {
    isValid: boolean;
    score: number;
    issues: string[];
  } {
    const issues: string[] = [];
    const score = this.calculateFrameQuality(imageData);

    // Check sharpness
    const sharpness = this.detectBlur(imageData);
    if (sharpness < this.minSharpnessScore) {
      issues.push('Blurry image');
    }

    // Check brightness
    const brightness = this.calculateBrightness(imageData);
    if (!this.validateBrightness(brightness)) {
      if (brightness < 50) {
        issues.push('Too dark');
      } else {
        issues.push('Too bright');
      }
    }

    // Check contrast
    const contrast = this.calculateContrast(imageData);
    if (contrast < 20) {
      issues.push('Low contrast');
    }

    const isValid = issues.length === 0 && score >= 70;

    return { isValid, score, issues };
  }

  /**
   * Detect blur using Laplacian variance
   */
  detectBlur(imageData: ImageData): number {
    const data = imageData.data;
    const width = imageData.width;
    const height = imageData.height;

    let sum = 0;
    let count = 0;

    // Sample center region to avoid edges
    const x1 = Math.floor(width * 0.1);
    const y1 = Math.floor(height * 0.1);
    const x2 = Math.floor(width * 0.9);
    const y2 = Math.floor(height * 0.9);

    // Calculate Laplacian variance
    for (let y = y1 + 1; y < y2 - 1; y++) {
      for (let x = x1 + 1; x < x2 - 1; x++) {
        const idx = (y * width + x) * 4;
        const gray = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];

        // Laplacian kernel
        const idx_up = ((y - 1) * width + x) * 4;
        const idx_down = ((y + 1) * width + x) * 4;
        const idx_left = (y * width + (x - 1)) * 4;
        const idx_right = (y * width + (x + 1)) * 4;

        const gray_up = 0.299 * data[idx_up] + 0.587 * data[idx_up + 1] + 0.114 * data[idx_up + 2];
        const gray_down =
          0.299 * data[idx_down] + 0.587 * data[idx_down + 1] + 0.114 * data[idx_down + 2];
        const gray_left =
          0.299 * data[idx_left] + 0.587 * data[idx_left + 1] + 0.114 * data[idx_left + 2];
        const gray_right =
          0.299 * data[idx_right] + 0.587 * data[idx_right + 1] + 0.114 * data[idx_right + 2];

        const laplacian = 4 * gray - gray_up - gray_down - gray_left - gray_right;
        sum += laplacian * laplacian;
        count++;
      }
    }

    // Variance is a measure of sharpness
    return Math.sqrt(sum / count);
  }

  /**
   * Calculate image brightness
   */
  calculateBrightness(imageData: ImageData): number {
    const data = imageData.data;
    let brightness = 0;

    for (let i = 0; i < data.length; i += 4) {
      brightness += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    }

    return brightness / (data.length / 4);
  }

  /**
   * Validate brightness is within range
   */
  validateBrightness(brightness: number): boolean {
    return brightness >= 50 && brightness <= 230;
  }

  /**
   * Calculate image contrast
   */
  calculateContrast(imageData: ImageData): number {
    const data = imageData.data;
    const grayValues: number[] = [];

    for (let i = 0; i < data.length; i += 4) {
      const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      grayValues.push(gray);
    }

    // Calculate standard deviation (measure of contrast)
    const mean = grayValues.reduce((a, b) => a + b, 0) / grayValues.length;
    const variance =
      grayValues.reduce((sum, g) => sum + Math.pow(g - mean, 2), 0) / grayValues.length;

    return Math.sqrt(variance);
  }

  /**
   * Check if frame is centered
   */
  validateCentering(landmarks: any, imageWidth: number, imageHeight: number): boolean {
    if (!landmarks || landmarks.length === 0) return false;

    // Calculate face center
    let minX = 1,
      maxX = 0,
      minY = 1,
      maxY = 0;

    landmarks.forEach((point: any) => {
      minX = Math.min(minX, point.x);
      maxX = Math.max(maxX, point.x);
      minY = Math.min(minY, point.y);
      maxY = Math.max(maxY, point.y);
    });

    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;

    const imageCenterX = 0.5;
    const imageCenterY = 0.5;

    // Allow 20% deviation from center
    const tolerance = 0.2;

    return (
      Math.abs(centerX - imageCenterX) < tolerance && Math.abs(centerY - imageCenterY) < tolerance
    );
  }

  /**
   * Clear frame buffer
   */
  clearBuffer(): void {
    this.frameBuffer = [];
    this.logger.info('ImageCapture', 'Frame buffer cleared');
  }

  /**
   * Get buffer size
   */
  getBufferSize(): number {
    return this.frameBuffer.length;
  }

  /**
   * Cleanup resources
   */
  destroy(): void {
    this.clearBuffer();
    this.logger.info('ImageCapture', 'Image capture destroyed');
  }
}

