/**
 * Face Detection Module - Phase 2
 * Real-time face detection using MediaPipe FaceMesh
 */

import { FaceDetectionResult, FaceLandmarks, BoundingBox } from '@sdk-types/index';
import { Logger } from '@utils/logger';
import { ErrorFactory } from '@utils/errors';
import { FaceValidator } from './FaceValidator';

declare global {
  interface Window {
    mp?: any;
  }
}

export class FaceDetector {
  private detector: any = null;
  private isInitialized: boolean = false;
  private logger: Logger;
  private validator: FaceValidator;
  private lastDetectionTime: number = 0;

  constructor() {
    this.logger = Logger.getInstance();
    this.validator = new FaceValidator();
  }

  /**
   * Initialize MediaPipe FaceMesh detector
   */
  async initialize(): Promise<void> {
    try {
      this.logger.info('FaceDetector', 'Initializing MediaPipe FaceMesh');

      // Check if MediaPipe is loaded
      if (!window.mp || !window.mp.tasks || !window.mp.tasks.vision) {
        throw ErrorFactory.browserNotSupported({
          feature: 'MediaPipe Vision Tasks',
        });
      }

      // Create FaceLandmarker instance
      const FaceLandmarker = window.mp.tasks.vision.FaceLandmarker;
      const createFaceLandmarkerOptions = window.mp.tasks.vision.RunningMode;

      this.detector = await FaceLandmarker.createFromOptions(
        await window.mp.tasks.vision.FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision/wasm',
        ),
        {
          baseOptions: {
            delegate: 'GPU', // Use GPU if available, otherwise CPU
          },
          runningMode: createFaceLandmarkerOptions.VIDEO,
          numFaces: 1, // Detect only one face
          minFaceDetectionConfidence: 0.5,
          minFacePresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        },
      );

      this.isInitialized = true;
      this.logger.info('FaceDetector', 'MediaPipe FaceMesh initialized');
    } catch (error) {
      this.logger.error('FaceDetector', 'Initialization failed', error);
      throw ErrorFactory.browserNotSupported({
        feature: 'MediaPipe',
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }

  /**
   * Detect face in image data
   */
  async detect(imageData: ImageData | OffscreenCanvas | HTMLCanvasElement): Promise<FaceDetectionResult> {
    const startTime = Date.now();

    try {
      if (!this.isInitialized || !this.detector) {
        throw ErrorFactory.unknownError('Face detector not initialized');
      }

      // Create canvas for detection
      let canvas: HTMLCanvasElement | OffscreenCanvas;

      if (imageData instanceof ImageData) {
        canvas = new OffscreenCanvas(imageData.width, imageData.height);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.putImageData(imageData, 0, 0);
        }
      } else {
        canvas = imageData;
      }

      // Run detection
      const results = this.detector.detectForVideo(canvas, startTime);

      // Process results
      if (!results || !results.faceLandmarks || results.faceLandmarks.length === 0) {
        return {
          detected: false,
          confidence: 0,
          validations: {
            isCentered: false,
            isProperDistance: false,
            isProperBrightness: false,
            isNotTilted: false,
            isVisible: false,
            isSingleFace: false,
            isInFrame: false,
            errors: [],
          },
          timestamp: Date.now(),
        };
      }

      // Check for multiple faces
      if (results.faceLandmarks.length > 1) {
        return {
          detected: true,
          landmarks: this.convertLandmarks(results.faceLandmarks[0]),
          confidence: 0,
          validations: {
            isCentered: false,
            isProperDistance: false,
            isProperBrightness: false,
            isNotTilted: false,
            isVisible: false,
            isSingleFace: false,
            isInFrame: false,
            errors: [],
          },
          timestamp: Date.now(),
        };
      }

      // Get the first (and only) face
      const faceLandmarks = results.faceLandmarks[0];
      const faceBlendshapes = results.faceBlendshapes?.[0];

      // Calculate confidence
      const confidence = this.calculateConfidence(faceLandmarks, faceBlendshapes);

      // Get bounding box
      const bbox = this.calculateBoundingBox(faceLandmarks);

      // Get actual image data for validation
      let imgData: ImageData;
      if (imageData instanceof ImageData) {
        imgData = imageData;
      } else {
        const ctx = (imageData as HTMLCanvasElement).getContext('2d');
        imgData = ctx!.getImageData(0, 0, imageData.width, imageData.height);
      }

      // Validate face
      const validations = this.validator.validate(
        this.convertLandmarks(faceLandmarks),
        confidence,
        bbox,
        imgData,
      );

      // Update single face validation
      validations.isSingleFace = results.faceLandmarks.length === 1;

      this.lastDetectionTime = Date.now() - startTime;

      this.logger.debug('FaceDetector', 'Face detected', {
        confidence,
        processingTime: this.lastDetectionTime,
        validations,
      });

      return {
        detected: true,
        landmarks: this.convertLandmarks(faceLandmarks),
        confidence,
        boundingBox: bbox,
        validations,
        timestamp: Date.now(),
      };
    } catch (error) {
      this.logger.error('FaceDetector', 'Detection error', error);
      throw error;
    }
  }

  /**
   * Convert MediaPipe landmarks to SDK format
   */
  private convertLandmarks(faceLandmarks: any): FaceLandmarks {
    if (!faceLandmarks) {
      return {
        points: [],
      };
    }

    const points = faceLandmarks.landmarks.map((landmark: any) => ({
      x: landmark.x,
      y: landmark.y,
      z: landmark.z,
    }));

    return {
      points,
      eulerAngles: faceLandmarks.faceTransformationMatrix
        ? this.extractEulerAngles(faceLandmarks.faceTransformationMatrix)
        : undefined,
      faceContour: this.extractFaceContour(points),
      leftEye: this.extractEyeLandmarks(points, 'left'),
      rightEye: this.extractEyeLandmarks(points, 'right'),
      mouth: this.extractMouthLandmarks(points),
    };
  }

  /**
   * Extract Euler angles from transformation matrix
   */
  private extractEulerAngles(matrix: any): { pitch: number; yaw: number; roll: number } {
    // Simplified extraction from rotation matrix
    // Full implementation would require proper matrix decomposition
    return {
      pitch: 0,
      yaw: 0,
      roll: 0,
    };
  }

  /**
   * Extract face contour landmarks (indices 0-16)
   */
  private extractFaceContour(points: any[]): any[] {
    return points.slice(0, 17);
  }

  /**
   * Extract eye landmarks
   */
  private extractEyeLandmarks(points: any[], side: 'left' | 'right'): any[] {
    if (side === 'left') {
      return points.slice(33, 41); // Left eye landmarks
    } else {
      return points.slice(263, 271); // Right eye landmarks
    }
  }

  /**
   * Extract mouth landmarks
   */
  private extractMouthLandmarks(points: any[]): any[] {
    return points.slice(61, 81); // Mouth landmarks
  }

  /**
   * Calculate bounding box from landmarks
   */
  private calculateBoundingBox(faceLandmarks: any): BoundingBox {
    if (!faceLandmarks || !faceLandmarks.landmarks || faceLandmarks.landmarks.length === 0) {
      return { x: 0, y: 0, width: 0, height: 0 };
    }

    const landmarks = faceLandmarks.landmarks;

    let minX = 1,
      maxX = 0,
      minY = 1,
      maxY = 0;

    landmarks.forEach((landmark: any) => {
      minX = Math.min(minX, landmark.x);
      maxX = Math.max(maxX, landmark.x);
      minY = Math.min(minY, landmark.y);
      maxY = Math.max(maxY, landmark.y);
    });

    // Add margin
    const marginX = (maxX - minX) * 0.1;
    const marginY = (maxY - minY) * 0.1;

    return {
      x: Math.max(0, minX - marginX),
      y: Math.max(0, minY - marginY),
      width: Math.min(1, maxX - minX + 2 * marginX),
      height: Math.min(1, maxY - minY + 2 * marginY),
    };
  }

  /**
   * Calculate confidence score
   */
  private calculateConfidence(faceLandmarks: any, faceBlendshapes: any): number {
    if (!faceLandmarks) return 0;

    // Use landmark visibility scores
    if (faceLandmarks.landmarks) {
      const visibilityScores = faceLandmarks.landmarks.map((l: any) => l.visibility || 0.5);
      const avgVisibility = visibilityScores.reduce((a: number, b: number) => a + b, 0) /
        visibilityScores.length;

      return Math.min(1, avgVisibility);
    }

    return 0.5; // Default confidence
  }

  /**
   * Get last detection processing time
   */
  getLastProcessingTime(): number {
    return this.lastDetectionTime;
  }

  /**
   * Check if detector is initialized
   */
  isReady(): boolean {
    return this.isInitialized && this.detector !== null;
  }

  /**
   * Cleanup resources
   */
  destroy(): void {
    if (this.detector) {
      this.detector = null;
    }
    this.isInitialized = false;
    this.logger.info('FaceDetector', 'Face detector destroyed');
  }
}

