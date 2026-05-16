import { LivenessConfig, ThemeConfig } from '@sdk-types/index';
import { Logger } from '@utils/logger';
import { ErrorFactory } from '@utils/errors';

export class SDKConfig {
  // API Configuration
  apiUrl?: string;
  method: 'POST' | 'PUT' = 'POST';
  headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  body: Record<string, any> = {};

  // Upload Configuration
  uploadMode: 'direct' | 'callback' = 'direct';
  imageFieldName: string = 'face_image';
  videoFieldName: string = 'liveness_video';

  // Liveness Configuration
  enableActiveLiveness: boolean = true;
  enablePassiveLiveness: boolean = true;
  enableAntiSpoofing: boolean = true;
  challengeCount: number = 3;
  challengeTimeout: number = 10000; // 10 seconds

  // Geolocation & Device Intelligence
  enableGeolocation: boolean = true;
  enableIPCollection: boolean = true;
  enableDeviceFingerprint: boolean = true;
  requireGeolocation: boolean = false;
  ipResolverUrl?: string;

  // Environment Configuration
  debug: boolean = false;
  containerId: string = 'liveness-sdk-container';
  videoWidth: number = 640;
  videoHeight: number = 480;
  videoFPS: number = 30;

  // Callbacks
  onSuccess?: (result: any) => void;
  onError?: (error: any) => void;
  onProgress?: (progress: any) => void;
  onChallengeStart?: (challenge: any) => void;
  onChallengeComplete?: (challenge: any, passed: boolean) => void;

  // Timeouts
  geoLocationTimeout: number = 10000; // 10 seconds
  sessionTimeout: number = 300000; // 5 minutes

  // Theme/UI
  theme: ThemeConfig = this.getDefaultTheme();
  language: string = 'en';

  // Logger instance
  private logger: Logger;

  constructor(config?: LivenessConfig) {
    this.logger = Logger.getInstance();
    this.mergeConfig(config);
    this.validate();
  }

  private mergeConfig(config?: LivenessConfig): void {
    if (!config) return;

    // API Configuration
    if (config.apiUrl) this.apiUrl = config.apiUrl;
    if (config.method) this.method = config.method;
    if (config.headers) this.headers = { ...this.headers, ...config.headers };
    if (config.body) this.body = config.body;

    // Upload Configuration
    if (config.uploadMode) this.uploadMode = config.uploadMode;
    if (config.imageFieldName) this.imageFieldName = config.imageFieldName;
    if (config.videoFieldName) this.videoFieldName = config.videoFieldName;

    // Liveness Configuration
    if (typeof config.enableActiveLiveness === 'boolean') {
      this.enableActiveLiveness = config.enableActiveLiveness;
    }
    if (typeof config.enablePassiveLiveness === 'boolean') {
      this.enablePassiveLiveness = config.enablePassiveLiveness;
    }
    if (typeof config.enableAntiSpoofing === 'boolean') {
      this.enableAntiSpoofing = config.enableAntiSpoofing;
    }
    if (config.challengeCount) this.challengeCount = config.challengeCount;
    if (config.challengeTimeout) this.challengeTimeout = config.challengeTimeout;

    // Geolocation & Device Intelligence
    if (typeof config.enableGeolocation === 'boolean') {
      this.enableGeolocation = config.enableGeolocation;
    }
    if (typeof config.enableIPCollection === 'boolean') {
      this.enableIPCollection = config.enableIPCollection;
    }
    if (typeof config.enableDeviceFingerprint === 'boolean') {
      this.enableDeviceFingerprint = config.enableDeviceFingerprint;
    }
    if (typeof config.requireGeolocation === 'boolean') {
      this.requireGeolocation = config.requireGeolocation;
    }
    if (config.ipResolverUrl) this.ipResolverUrl = config.ipResolverUrl;

    // Environment Configuration
    if (typeof config.debug === 'boolean') this.debug = config.debug;
    if (config.containerId) this.containerId = config.containerId;
    if (config.videoWidth) this.videoWidth = config.videoWidth;
    if (config.videoHeight) this.videoHeight = config.videoHeight;
    if (config.videoFPS) this.videoFPS = config.videoFPS;

    // Callbacks
    if (config.onSuccess) this.onSuccess = config.onSuccess;
    if (config.onError) this.onError = config.onError;
    if (config.onProgress) this.onProgress = config.onProgress;
    if (config.onChallengeStart) this.onChallengeStart = config.onChallengeStart;
    if (config.onChallengeComplete) this.onChallengeComplete = config.onChallengeComplete;

    // Timeouts
    if (config.geoLocationTimeout) this.geoLocationTimeout = config.geoLocationTimeout;
    if (config.sessionTimeout) this.sessionTimeout = config.sessionTimeout;

    // Theme/UI
    if (config.theme) this.theme = { ...this.theme, ...config.theme };
    if (config.language) this.language = config.language;
  }

  private validate(): void {
    if (this.uploadMode === 'direct' && !this.apiUrl) {
      this.logger.warn(
        'SDKConfig',
        'uploadMode is "direct" but apiUrl is not provided. SDK will not upload results.',
      );
    }

    if (this.challengeCount < 1) {
      this.logger.warn('SDKConfig', 'challengeCount must be at least 1. Setting to 3.');
      this.challengeCount = 3;
    }

    if (this.challengeCount > 10) {
      this.logger.warn('SDKConfig', 'challengeCount exceeds 10. Setting to 10.');
      this.challengeCount = 10;
    }

    if (this.videoWidth < 320 || this.videoHeight < 240) {
      this.logger.warn(
        'SDKConfig',
        'Video dimensions too small. Minimum: 320x240. Adjusting to 640x480.',
      );
      this.videoWidth = 640;
      this.videoHeight = 480;
    }

    if (this.videoFPS < 15 || this.videoFPS > 60) {
      this.logger.warn('SDKConfig', 'Video FPS out of range (15-60). Setting to 30.');
      this.videoFPS = 30;
    }

    if (this.requireGeolocation && !this.enableGeolocation) {
      this.logger.warn(
        'SDKConfig',
        'requireGeolocation is true but enableGeolocation is false. Enabling geolocation.',
      );
      this.enableGeolocation = true;
    }
  }

  private getDefaultTheme(): ThemeConfig {
    return {
      primaryColor: '#007AFF',
      secondaryColor: '#5AC8FA',
      errorColor: '#FF3B30',
      successColor: '#34C759',
      accentColor: '#FF9500',
      borderRadius: '12px',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    };
  }

  getConfig(): LivenessConfig {
    return {
      apiUrl: this.apiUrl,
      method: this.method,
      headers: this.headers,
      body: this.body,
      uploadMode: this.uploadMode,
      imageFieldName: this.imageFieldName,
      videoFieldName: this.videoFieldName,
      enableActiveLiveness: this.enableActiveLiveness,
      enablePassiveLiveness: this.enablePassiveLiveness,
      enableAntiSpoofing: this.enableAntiSpoofing,
      challengeCount: this.challengeCount,
      challengeTimeout: this.challengeTimeout,
      enableGeolocation: this.enableGeolocation,
      enableIPCollection: this.enableIPCollection,
      enableDeviceFingerprint: this.enableDeviceFingerprint,
      requireGeolocation: this.requireGeolocation,
      ipResolverUrl: this.ipResolverUrl,
      debug: this.debug,
      containerId: this.containerId,
      videoWidth: this.videoWidth,
      videoHeight: this.videoHeight,
      videoFPS: this.videoFPS,
      onSuccess: this.onSuccess,
      onError: this.onError,
      onProgress: this.onProgress,
      onChallengeStart: this.onChallengeStart,
      onChallengeComplete: this.onChallengeComplete,
      geoLocationTimeout: this.geoLocationTimeout,
      sessionTimeout: this.sessionTimeout,
      theme: this.theme,
      language: this.language,
    };
  }
}

