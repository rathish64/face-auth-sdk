/**
 * Camera Module - Phase 2
 * Handles camera access, stream management, and constraints
 */

import { CameraPermissionStatus, EnvironmentValidation, BrightnessLevel, EnvironmentIssue } from '@sdk-types/index';
import { Logger } from '@utils/logger';
import { ErrorFactory } from '@utils/errors';

export class CameraManager {
  private stream: MediaStream | null = null;
  private video: HTMLVideoElement | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private logger: Logger;
  private frameCount: number = 0;
  private lastFrameTime: number = 0;
  private fps: number = 0;
  private isRunning: boolean = false;

  // Video constraints
  private videoWidth: number = 640;
  private videoHeight: number = 480;
  private videoFPS: number = 30;

  constructor(width: number = 640, height: number = 480, fps: number = 30) {
    this.logger = Logger.getInstance();
    this.videoWidth = width;
    this.videoHeight = height;
    this.videoFPS = fps;
  }

  /**
   * Initialize camera manager and setup video element
   */
  async initialize(videoElement?: HTMLVideoElement): Promise<void> {
    try {
      this.logger.info('CameraManager', 'Initializing camera manager', {
        width: this.videoWidth,
        height: this.videoHeight,
        fps: this.videoFPS,
      });

      // Create or use provided video element
      if (videoElement) {
        this.video = videoElement;
      } else {
        this.video = document.createElement('video');
        this.video.style.display = 'none';
        document.body.appendChild(this.video);
      }

      // Setup canvas for frame capture
      this.canvas = document.createElement('canvas');
      this.canvas.width = this.videoWidth;
      this.canvas.height = this.videoHeight;
      this.ctx = this.canvas.getContext('2d');

      if (!this.ctx) {
        throw ErrorFactory.unknownError('Failed to get canvas 2D context');
      }

      this.logger.info('CameraManager', 'Camera manager initialized');
    } catch (error) {
      this.logger.error('CameraManager', 'Initialization failed', error);
      throw error;
    }
  }

  /**
   * Request camera permission and start stream
   */
  async requestPermission(): Promise<CameraPermissionStatus> {
    try {
      this.logger.info('CameraManager', 'Requesting camera permission');

      // Check browser support
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw ErrorFactory.browserNotSupported({
          feature: 'getUserMedia',
        });
      }

      // Request camera access
      const constraints: MediaStreamConstraints = {
        video: {
          width: { ideal: this.videoWidth },
          height: { ideal: this.videoHeight },
          frameRate: { ideal: this.videoFPS },
          facingMode: 'user',
        },
        audio: false,
      };

      this.stream = await navigator.mediaDevices.getUserMedia(constraints);

      // Get actual video track to check capabilities
      const videoTrack = this.stream.getVideoTracks()[0];
      if (!videoTrack) {
        throw ErrorFactory.cameraNotFound();
      }

      // Attach stream to video element
      if (this.video) {
        this.video.srcObject = this.stream;
        this.video.play().catch((error) => {
          this.logger.error('CameraManager', 'Failed to play video', error);
        });
      }

      this.logger.info('CameraManager', 'Camera permission granted', {
        trackSettings: videoTrack.getSettings(),
      });

      return {
        granted: true,
        state: 'granted',
        timestamp: Date.now(),
      };
    } catch (error: any) {
      const permStatus: CameraPermissionStatus = {
        granted: false,
        state: this.mapPermissionError(error),
        timestamp: Date.now(),
      };

      if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
        throw ErrorFactory.cameraPermissionDenied(error);
      } else if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
        throw ErrorFactory.cameraNotFound(error);
      } else if (error.name === 'NotReadableError') {
        throw ErrorFactory.cameraNotAccessible(error);
      }

      throw error;
    }
  }

  /**
   * Start camera stream
   */
  async start(): Promise<void> {
    try {
      if (this.isRunning) {
        this.logger.warn('CameraManager', 'Camera already running');
        return;
      }

      if (!this.stream) {
        await this.requestPermission();
      }

      this.isRunning = true;
      this.frameCount = 0;
      this.lastFrameTime = Date.now();

      this.logger.info('CameraManager', 'Camera stream started');
    } catch (error) {
      this.logger.error('CameraManager', 'Failed to start camera', error);
      throw error;
    }
  }

  /**
   * Stop camera stream
   */
  stop(): void {
    try {
      if (this.stream) {
        this.stream.getTracks().forEach((track) => track.stop());
        this.stream = null;
      }

      if (this.video) {
        this.video.srcObject = null;
      }

      this.isRunning = false;
      this.logger.info('CameraManager', 'Camera stream stopped');
    } catch (error) {
      this.logger.error('CameraManager', 'Error stopping camera', error);
    }
  }

  /**
   * Capture current frame from video
   */
  captureFrame(): ImageData | null {
    try {
      if (!this.video || !this.ctx || !this.isRunning) {
        return null;
      }

      // Draw video frame to canvas
      this.ctx.drawImage(this.video, 0, 0, this.videoWidth, this.videoHeight);

      // Get frame data
      const imageData = this.ctx.getImageData(0, 0, this.videoWidth, this.videoHeight);

      // Update FPS
      this.updateFPS();

      return imageData;
    } catch (error) {
      this.logger.error('CameraManager', 'Error capturing frame', error);
      return null;
    }
  }

  /**
   * Get current video stream
   */
  getStream(): MediaStream | null {
    return this.stream;
  }

  /**
   * Get video element
   */
  getVideoElement(): HTMLVideoElement | null {
    return this.video;
  }

  /**
   * Get canvas element (for custom rendering)
   */
  getCanvas(): HTMLCanvasElement | null {
    return this.canvas;
  }

  /**
   * Get current FPS
   */
  getFPS(): number {
    return this.fps;
  }

  /**
   * Check if camera is running
   */
  isActive(): boolean {
    return this.isRunning && this.stream !== null;
  }

  /**
   * Validate environment (brightness, FPS, resolution, etc.)
   */
  validateEnvironment(): EnvironmentValidation {
    const issues: EnvironmentIssue[] = [];
    const brightness = this.detectBrightness();

    // Check brightness
    if (brightness === BrightnessLevel.TOO_DARK || brightness === BrightnessLevel.DARK) {
      issues.push(EnvironmentIssue.LOW_LIGHT);
    } else if (brightness === BrightnessLevel.BRIGHT || brightness === BrightnessLevel.OVEREXPOSED) {
      issues.push(EnvironmentIssue.OVEREXPOSED);
    }

    // Check FPS
    if (this.fps < 15) {
      issues.push(EnvironmentIssue.LOW_FPS);
    }

    // Check resolution
    const minWidth = 320;
    const minHeight = 240;
    const isMinimal = this.videoWidth < minWidth || this.videoHeight < minHeight;
    if (isMinimal) {
      issues.push(EnvironmentIssue.LOW_RESOLUTION);
    }

    // Check for unstable feed (no frames)
    if (!this.isRunning || this.frameCount === 0) {
      issues.push(EnvironmentIssue.UNSTABLE_FEED);
    }

    const isValid = issues.length === 0 && brightness === BrightnessLevel.OPTIMAL;

    this.logger.debug('CameraManager', 'Environment validation', {
      isValid,
      brightness,
      fps: this.fps,
      resolution: {
        width: this.videoWidth,
        height: this.videoHeight,
      },
      issues,
    });

    return {
      isValid,
      brightness,
      fps: this.fps,
      resolution: {
        width: this.videoWidth,
        height: this.videoHeight,
        minimal: isMinimal,
      },
      issues,
    };
  }

  /**
   * Detect brightness level from current frame
   */
  private detectBrightness(): BrightnessLevel {
    try {
      const frame = this.captureFrame();
      if (!frame) return BrightnessLevel.OPTIMAL;

      const data = frame.data;
      let luminance = 0;

      // Sample every 4th pixel to improve performance
      for (let i = 0; i < data.length; i += 16) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];

        // Calculate luminance using standard formula
        luminance += 0.299 * r + 0.587 * g + 0.114 * b;
      }

      luminance = luminance / (data.length / 16);

      // Thresholds (0-255 scale)
      if (luminance < 50) return BrightnessLevel.TOO_DARK;
      if (luminance < 100) return BrightnessLevel.DARK;
      if (luminance > 200) return BrightnessLevel.BRIGHT;
      if (luminance > 230) return BrightnessLevel.OVEREXPOSED;

      return BrightnessLevel.OPTIMAL;
    } catch (error) {
      this.logger.error('CameraManager', 'Error detecting brightness', error);
      return BrightnessLevel.OPTIMAL;
    }
  }

  /**
   * Update FPS calculation
   */
  private updateFPS(): void {
    this.frameCount++;
    const now = Date.now();
    const elapsed = now - this.lastFrameTime;

    if (elapsed >= 1000) {
      this.fps = (this.frameCount * 1000) / elapsed;
      this.frameCount = 0;
      this.lastFrameTime = now;
    }
  }

  /**
   * Map permission error to state
   */
  private mapPermissionError(error: any): 'denied' | 'prompt' | 'unknown' {
    if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
      return 'denied';
    }
    if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
      return 'unknown';
    }
    return 'unknown';
  }

  /**
   * Get camera capabilities
   */
  getCapabilities(): MediaTrackCapabilities | null {
    try {
      const videoTrack = this.stream?.getVideoTracks()[0];
      return videoTrack?.getCapabilities() || null;
    } catch (error) {
      this.logger.error('CameraManager', 'Error getting capabilities', error);
      return null;
    }
  }

  /**
   * Cleanup resources
   */
  destroy(): void {
    this.stop();

    if (this.canvas) {
      this.canvas.remove();
      this.canvas = null;
    }

    if (this.video && this.video.parentElement) {
      this.video.remove();
      this.video = null;
    }

    this.ctx = null;
    this.logger.info('CameraManager', 'Camera manager destroyed');
  }
}

