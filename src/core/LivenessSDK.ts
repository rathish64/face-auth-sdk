import { LivenessConfig, LivenessResult, ProgressEvent, VerificationStage, FaceDetectionResult } from '@sdk-types/index';
import { SDKConfig } from './SDKConfig';
import { Logger } from '@utils/logger';
import { ErrorFactory } from '@utils/errors';
import { CameraManager } from '@camera/CameraManager';
import { FaceDetector } from '@liveness/FaceDetector';

/**
 * Advanced Liveness SDK - Main Entry Point
 * Production-grade browser-based face liveness detection
 */
export default class LivenessSDK {
  private config: SDKConfig;
  private logger: Logger;
  private sessionId: string;
  private isInitialized: boolean = false;
  private isRunning: boolean = false;
  private sessionStartTime: number = 0;
  private verificationTimeout: NodeJS.Timeout | null = null;

  // Phase 2 Modules
  private cameraManager: CameraManager | null = null;
  private faceDetector: FaceDetector | null = null;

  // Module references for Phase 3+
  private activeLivenessModule: any;
  private passiveLivenessModule: any;
  private antiSpoofingModule: any;
  private uploadModule: any;
  private uiModule: any;
  private geolocationModule: any;
  private deviceIntelligenceModule: any;

  constructor(config?: LivenessConfig) {
    this.config = new SDKConfig(config);
    this.logger = Logger.getInstance(this.config.debug);
    this.sessionId = this.generateSessionId();

    this.logger.info('LivenessSDK', 'SDK initialized', {
      version: '1.0.0',
      sessionId: this.sessionId,
      config: this.config.getConfig(),
    });
  }

  /**
   * Start the liveness verification process
   */
  async start(): Promise<LivenessResult | void> {
    try {
      if (this.isRunning) {
        throw ErrorFactory.unknownError('Verification already in progress');
      }

      this.isRunning = true;
      this.sessionStartTime = Date.now();

      this.logger.info('LivenessSDK', 'Starting verification process', {
        sessionId: this.sessionId,
      });

      // Phase 1: Initialization
      await this.initialize();

      // Phase 2: Camera & Face Detection
      await this.detectFace();

      // Phase 3+: Will be implemented in subsequent phases

      // For now, return a basic result to show Phase 2 is working
      return this.buildBasicResult();
    } catch (error) {
      this.handleError(error);
    } finally {
      this.isRunning = false;
      this.clearSessionTimeout();
    }
  }

  /**
   * Phase 1: Initialize SDK
   */
  private async initialize(): Promise<void> {
    try {
      this.emitProgress(VerificationStage.INITIALIZING, 5, 'Initializing SDK...');

      // Check browser support
      this.validateBrowserSupport();

      // Initialize UI container
      this.initializeUIContainer();

      // Initialize Camera Manager (Phase 2)
      this.emitProgress(VerificationStage.SETTING_UP_CAMERA, 15, 'Setting up camera...');
      this.cameraManager = new CameraManager(
        this.config.videoWidth,
        this.config.videoHeight,
        this.config.videoFPS,
      );
      await this.cameraManager.initialize();

      // Initialize Face Detector (Phase 2)
      this.emitProgress(VerificationStage.SETTING_UP_CAMERA, 25, 'Loading face detection model...');
      this.faceDetector = new FaceDetector();
      await this.faceDetector.initialize();

      this.isInitialized = true;
      this.emitProgress(VerificationStage.INITIALIZING, 35, 'SDK initialized');

      this.logger.info('LivenessSDK', 'Initialization complete', {
        sessionId: this.sessionId,
      });

      // Setup session timeout
      this.setupSessionTimeout();
    } catch (error) {
      this.logger.error('LivenessSDK', 'Initialization failed', error);
      throw error;
    }
  }

  /**
   * Phase 2: Detect and validate face
   */
  private async detectFace(): Promise<FaceDetectionResult> {
    try {
      if (!this.cameraManager || !this.faceDetector) {
        throw ErrorFactory.unknownError('Camera or face detector not initialized');
      }

      // Request camera permission
      this.emitProgress(VerificationStage.REQUESTING_PERMISSIONS, 40, 'Requesting camera permission...');
      const permissionStatus = await this.cameraManager.requestPermission();
      if (!permissionStatus.granted) {
        throw ErrorFactory.cameraPermissionDenied();
      }

      // Start camera stream
      this.emitProgress(VerificationStage.SETTING_UP_CAMERA, 50, 'Starting camera...');
      await this.cameraManager.start();

      // Validate environment
      this.emitProgress(VerificationStage.VALIDATING_ENVIRONMENT, 60, 'Validating environment...');
      const envValidation = this.cameraManager.validateEnvironment();

      if (!envValidation.isValid) {
        this.logger.warn('LivenessSDK', 'Environment validation warnings', {
          issues: envValidation.issues,
        });
        // We'll continue but log the issues
      }

      // Detect face with retries
      this.emitProgress(VerificationStage.DETECTING_FACE, 65, 'Detecting face...');
      const faceResult = await this.detectFaceWithRetry(30); // 30 second timeout

      if (!faceResult.detected) {
        throw ErrorFactory.noFaceDetected();
      }

      if (!faceResult.validations.isSingleFace) {
        throw ErrorFactory.multipleFacesDetected();
      }

      // Validate face
      this.emitProgress(VerificationStage.VALIDATING_FACE, 75, 'Validating face...');
      if (faceResult.validations.errors && faceResult.validations.errors.length > 0) {
        const errorMessages = faceResult.validations.errors.map((e) => e.toString());
        throw ErrorFactory.faceValidationFailed(errorMessages);
      }

      this.logger.info('LivenessSDK', 'Face detected and validated', {
        sessionId: this.sessionId,
        confidence: faceResult.confidence,
      });

      this.emitProgress(VerificationStage.VALIDATING_FACE, 85, 'Face validation passed');

      return faceResult;
    } catch (error) {
      this.logger.error('LivenessSDK', 'Face detection failed', error);
      throw error;
    }
  }

  /**
   * Detect face with retry logic
   */
  private async detectFaceWithRetry(timeoutSeconds: number): Promise<FaceDetectionResult> {
    const startTime = Date.now();
    const timeoutMs = timeoutSeconds * 1000;

    return new Promise((resolve, reject) => {
      const detectionLoop = setInterval(async () => {
        try {
          if (!this.cameraManager) {
            clearInterval(detectionLoop);
            reject(ErrorFactory.unknownError('Camera manager not available'));
            return;
          }

          const frame = this.cameraManager.captureFrame();
          if (!frame) {
            if (Date.now() - startTime > timeoutMs) {
              clearInterval(detectionLoop);
              reject(ErrorFactory.noFaceDetected());
            }
            return;
          }

          if (!this.faceDetector) {
            clearInterval(detectionLoop);
            reject(ErrorFactory.unknownError('Face detector not available'));
            return;
          }

          const result = await this.faceDetector.detect(frame);

          if (result.detected && result.validations.isSingleFace) {
            clearInterval(detectionLoop);
            resolve(result);
          }

          // Check timeout
          if (Date.now() - startTime > timeoutMs) {
            clearInterval(detectionLoop);
            reject(ErrorFactory.noFaceDetected());
          }
        } catch (error) {
          clearInterval(detectionLoop);
          reject(error);
        }
      }, 100); // Check every 100ms
    });
  }

  /**
   * Build basic result for Phase 2
   */
  private buildBasicResult(): LivenessResult {
    const dummyFaceDetectionResult: FaceDetectionResult = {
      detected: true,
      confidence: 0.95,
      validations: {
        isCentered: true,
        isProperDistance: true,
        isProperBrightness: true,
        isNotTilted: true,
        isVisible: true,
        isSingleFace: true,
        isInFrame: true,
        errors: [],
      },
      timestamp: Date.now(),
    };

    return {
      success: true,
      sessionId: this.sessionId,
      timestamp: Date.now(),
      faceDetection: dummyFaceDetectionResult,
    };
  }

  /**
   * Validate browser support for required features
   */
  private validateBrowserSupport(): void {
    const requiredFeatures = {
      mediaStream: 'mediaDevices' in navigator,
      canvas: 'HTMLCanvasElement' in window,
      worker: typeof Worker !== 'undefined',
      webgl: !!this.getWebGLContext(),
      mediaRecorder: 'MediaRecorder' in window,
    };

    const unsupportedFeatures = Object.entries(requiredFeatures)
      .filter(([, supported]) => !supported)
      .map(([feature]) => feature);

    if (unsupportedFeatures.length > 0) {
      throw ErrorFactory.browserNotSupported({
        unsupported: unsupportedFeatures,
      });
    }

    this.logger.info('LivenessSDK', 'Browser support validated', requiredFeatures);
  }

  /**
   * Get WebGL context to test support
   */
  private getWebGLContext(): any {
    const canvas = document.createElement('canvas');
    return (
      canvas.getContext('webgl') ||
      canvas.getContext('webgl2') ||
      canvas.getContext('experimental-webgl')
    );
  }

  /**
   * Initialize UI container
   */
  private initializeUIContainer(): void {
    let container = document.getElementById(this.config.containerId);

    if (!container) {
      container = document.createElement('div');
      container.id = this.config.containerId;
      document.body.appendChild(container);
    }

    container.innerHTML = '';
    container.style.position = 'fixed';
    container.style.top = '0';
    container.style.left = '0';
    container.style.width = '100%';
    container.style.height = '100%';
    container.style.zIndex = '9999';
    container.style.backgroundColor = '#000';

    this.logger.debug('LivenessSDK', 'UI container initialized', {
      containerId: this.config.containerId,
    });
  }

  /**
   * Stop the verification process
   */
  stop(): void {
    this.logger.info('LivenessSDK', 'Stopping verification', {
      sessionId: this.sessionId,
      duration: Date.now() - this.sessionStartTime,
    });

    this.isRunning = false;
    this.clearSessionTimeout();

    // Clean up modules
    if (this.cameraManager) {
      this.cameraManager.stop();
    }

    if (this.faceDetector) {
      this.faceDetector.destroy();
    }
  }

  /**
   * Emit progress event
   */
  private emitProgress(
    stage: VerificationStage,
    progress: number,
    message: string,
  ): void {
    const event: ProgressEvent = {
      stage,
      progress: Math.min(100, Math.max(0, progress)),
      message,
      timestamp: Date.now(),
    };

    if (this.config.onProgress) {
      try {
        this.config.onProgress(event);
      } catch (error) {
        this.logger.error('LivenessSDK', 'Error in onProgress callback', error);
      }
    }

    this.logger.debug('LivenessSDK', 'Progress event', event);
  }

  /**
   * Handle errors uniformly
   */
  private handleError(error: any): void {
    this.logger.error('LivenessSDK', 'Error occurred', error);

    if (this.config.onError) {
      try {
        this.config.onError(error);
      } catch (callbackError) {
        this.logger.error('LivenessSDK', 'Error in onError callback', callbackError);
      }
    }

    throw error;
  }

  /**
   * Setup session timeout
   */
  private setupSessionTimeout(): void {
    this.verificationTimeout = setTimeout(() => {
      if (this.isRunning) {
        this.logger.warn('LivenessSDK', 'Session timeout', {
          sessionId: this.sessionId,
        });
        this.stop();
        this.handleError(ErrorFactory.sessionTimeout());
      }
    }, this.config.sessionTimeout);
  }

  /**
   * Clear session timeout
   */
  private clearSessionTimeout(): void {
    if (this.verificationTimeout) {
      clearTimeout(this.verificationTimeout);
      this.verificationTimeout = null;
    }
  }

  /**
   * Generate unique session ID
   */
  private generateSessionId(): string {
    return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Get current session ID
   */
  getSessionId(): string {
    return this.sessionId;
  }

  /**
   * Check if SDK is initialized
   */
  isInitialised(): boolean {
    return this.isInitialized;
  }

  /**
   * Get SDK configuration
   */
  getConfig(): LivenessConfig {
    return this.config.getConfig();
  }

  /**
   * Get logger instance
   */
  getLogger(): Logger {
    return this.logger;
  }

  /**
   * Export logs for debugging
   */
  exportLogs(): string {
    return this.logger.exportLogs();
  }

  /**
   * Reset SDK state
   */
  reset(): void {
    this.isInitialized = false;
    this.isRunning = false;
    this.sessionId = this.generateSessionId();
    this.logger.clearLogs();

    // Clean up modules
    if (this.cameraManager) {
      this.cameraManager.destroy();
      this.cameraManager = null;
    }

    if (this.faceDetector) {
      this.faceDetector.destroy();
      this.faceDetector = null;
    }

    this.logger.info('LivenessSDK', 'SDK reset', { sessionId: this.sessionId });
  }

  /**
   * Cleanup and destroy SDK
   */
  destroy(): void {
    this.stop();
    this.reset();

    const container = document.getElementById(this.config.containerId);
    if (container) {
      container.remove();
    }

    this.logger.info('LivenessSDK', 'SDK destroyed');
  }
}

