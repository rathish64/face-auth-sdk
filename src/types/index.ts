/**
 * Core type definitions for Advanced Liveness SDK
 */

// Configuration types
export interface LivenessConfig {
  // API Configuration
  apiUrl?: string;
  method?: 'POST' | 'PUT';
  headers?: Record<string, string>;
  body?: Record<string, any>;

  // Upload Configuration
  uploadMode?: 'direct' | 'callback';
  imageFieldName?: string;
  videoFieldName?: string;

  // Liveness Configuration
  enableActiveLiveness?: boolean;
  enablePassiveLiveness?: boolean;
  enableAntiSpoofing?: boolean;
  challengeCount?: number;
  challengeTimeout?: number; // ms

  // Geolocation & Device Intelligence
  enableGeolocation?: boolean;
  enableIPCollection?: boolean;
  enableDeviceFingerprint?: boolean;
  requireGeolocation?: boolean;
  ipResolverUrl?: string;

  // Environment Configuration
  debug?: boolean;
  containerId?: string;
  videoWidth?: number;
  videoHeight?: number;
  videoFPS?: number;

  // Callbacks
  onSuccess?: (result: LivenessResult) => void;
  onError?: (error: LivenessError) => void;
  onProgress?: (progress: ProgressEvent) => void;
  onChallengeStart?: (challenge: Challenge) => void;
  onChallengeComplete?: (challenge: Challenge, passed: boolean) => void;

  // Timeouts
  geoLocationTimeout?: number;
  sessionTimeout?: number;

  // Theme/UI
  theme?: ThemeConfig;
  language?: string;
}

export interface ThemeConfig {
  primaryColor?: string;
  secondaryColor?: string;
  errorColor?: string;
  successColor?: string;
  accentColor?: string;
  borderRadius?: string;
  fontFamily?: string;
}

// Face Detection types
export interface FaceDetectionResult {
  detected: boolean;
  landmarks?: FaceLandmarks;
  confidence: number;
  boundingBox?: BoundingBox;
  validations: FaceValidation;
  timestamp: number;
}

export interface FaceLandmarks {
  points: Point3D[];
  eulerAngles?: EulerAngles;
  faceContour?: Point3D[];
  leftEye?: Point3D[];
  rightEye?: Point3D[];
  mouth?: Point3D[];
}

export interface Point3D {
  x: number;
  y: number;
  z: number;
}

export interface EulerAngles {
  pitch: number; // -90 to 90
  yaw: number; // -90 to 90
  roll: number; // -90 to 90
}

export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface FaceValidation {
  isCentered: boolean;
  isProperDistance: boolean;
  isProperBrightness: boolean;
  isNotTilted: boolean;
  isVisible: boolean;
  isSingleFace: boolean;
  isInFrame: boolean;
  isFaceBlurry?: boolean;
  isLookingAtCamera?: boolean;
  errors: FaceValidationError[];
}

export enum FaceValidationError {
  NO_FACE = 'NO_FACE',
  MULTIPLE_FACES = 'MULTIPLE_FACES',
  FACE_TOO_FAR = 'FACE_TOO_FAR',
  FACE_TOO_CLOSE = 'FACE_TOO_CLOSE',
  FACE_TILTED = 'FACE_TILTED',
  LOW_BRIGHTNESS = 'LOW_BRIGHTNESS',
  HIGH_BRIGHTNESS = 'HIGH_BRIGHTNESS',
  PARTIAL_FACE = 'PARTIAL_FACE',
  FACE_OUT_OF_FRAME = 'FACE_OUT_OF_FRAME',
  LOW_CONFIDENCE = 'LOW_CONFIDENCE',
  BLURRY_FACE = 'BLURRY_FACE',
  NOT_LOOKING_AT_CAMERA = 'NOT_LOOKING_AT_CAMERA',
}

// Liveness types
export interface Challenge {
  id: string;
  type: ChallengeType;
  sequenceNumber: number;
  totalSequence: number;
  duration: number; // ms
  timestamp: number;
  nonce: string;
}

export enum ChallengeType {
  BLINK = 'blink',
  SMILE = 'smile',
  HEAD_LEFT = 'head_left',
  HEAD_RIGHT = 'head_right',
  LOOK_UP = 'look_up',
  LOOK_DOWN = 'look_down',
  NOD = 'nod',
  MOUTH_OPEN = 'mouth_open',
}

export interface ActiveLivenessResult {
  passed: boolean;
  challenges: ChallengeResult[];
  confidence: number;
  timestamp: number;
}

export interface ChallengeResult {
  challenge: Challenge;
  completed: boolean;
  confidence: number;
  actionDetected: boolean;
  duration: number; // actual time taken
  replayScore: number; // 0-1, 0 = no replay, 1 = definitely replayed
}

export interface PassiveLivenessResult {
  passed: boolean;
  score: number; // 0-1
  indicators: PassiveIndicator[];
  timestamp: number;
}

export interface PassiveIndicator {
  type: PassiveIndicatorType;
  detected: boolean;
  confidence: number;
  value?: any;
}

export enum PassiveIndicatorType {
  EYE_MOVEMENT = 'eye_movement',
  MICRO_EXPRESSION = 'micro_expression',
  SKIN_TEXTURE = 'skin_texture',
  DEPTH_VARIATION = 'depth_variation',
  LIGHTING_RESPONSE = 'lighting_response',
  MOTION_CONSISTENCY = 'motion_consistency',
  REFLECTION_PATTERN = 'reflection_pattern',
  PERSPECTIVE_CONSISTENCY = 'perspective_consistency',
}

// Anti-spoofing types
export interface SpoofDetectionResult {
  isSpoofed: boolean;
  confidence: number; // 0-1
  spoofType?: SpoofType;
  indicators: SpoofIndicator[];
  score: number; // 0-1, 1 = definitely spoofed
  timestamp: number;
}

export enum SpoofType {
  PRINTED_PHOTO = 'printed_photo',
  MOBILE_SCREEN = 'mobile_screen',
  TABLET_SCREEN = 'tablet_screen',
  DEEPFAKE = 'deepfake',
  PRERECORDED_VIDEO = 'prerecorded_video',
  VIRTUAL_CAMERA = 'virtual_camera',
  STATIC_IMAGE = 'static_image',
  FACE_MASK = 'face_mask',
  BROWSER_AUTOMATION = 'browser_automation',
  EMULATOR = 'emulator',
}

export interface SpoofIndicator {
  type: SpoofIndicatorType;
  detected: boolean;
  confidence: number;
  description?: string;
}

export enum SpoofIndicatorType {
  TEXTURE_ANOMALY = 'texture_anomaly',
  REFLECTION_ANOMALY = 'reflection_anomaly',
  MOIRE_PATTERN = 'moire_pattern',
  FRAME_INCONSISTENCY = 'frame_inconsistency',
  EDGE_ARTIFACT = 'edge_artifact',
  BRIGHTNESS_FLUCTUATION = 'brightness_fluctuation',
  MOTION_DEPTH_MISMATCH = 'motion_depth_mismatch',
  CHALLENGE_TIMING_ANOMALY = 'challenge_timing_anomaly',
  SCREEN_GLARE = 'screen_glare',
  LOW_FREQUENCY_NOISE = 'low_frequency_noise',
}

// Camera types
export interface CameraPermissionStatus {
  granted: boolean;
  state: PermissionState;
  timestamp: number;
}

export interface EnvironmentValidation {
  isValid: boolean;
  brightness: BrightnessLevel;
  fps: number;
  resolution: Resolution;
  issues: EnvironmentIssue[];
}

export enum BrightnessLevel {
  TOO_DARK = 'too_dark',
  DARK = 'dark',
  OPTIMAL = 'optimal',
  BRIGHT = 'bright',
  OVEREXPOSED = 'overexposed',
}

export interface Resolution {
  width: number;
  height: number;
  minimal: boolean; // true if below recommended
}

export enum EnvironmentIssue {
  LOW_LIGHT = 'low_light',
  OVEREXPOSED = 'overexposed',
  LOW_FPS = 'low_fps',
  LOW_RESOLUTION = 'low_resolution',
  UNSTABLE_FEED = 'unstable_feed',
  POOR_QUALITY = 'poor_quality',
}

// Geolocation types
export interface GeolocationData {
  latitude: number;
  longitude: number;
  accuracy: number;
  altitude?: number;
  altitudeAccuracy?: number;
  heading?: number;
  speed?: number;
  timestamp: number;
  provider?: string;
}

export interface NetworkMetadata {
  ipAddress: string;
  ipVersion: 'IPv4' | 'IPv6';
  userAgent: string;
  timezone: string;
  language: string;
}

export interface DeviceFingerprint {
  fingerprint: string;
  platform: string;
  screenResolution: string;
  hardwareConcurrency: number;
  maxTouchPoints: number;
  canvasFp?: string;
  webglFp?: string;
  mediaDevices?: MediaDeviceInfo[];
}

export interface RiskAnalysis {
  riskScore: number; // 0-1
  vpnDetected: boolean;
  proxyDetected: boolean;
  torDetected?: boolean;
  mockLocationSuspected: boolean;
  timezoneMismatch: boolean;
  rapidLocationChange: boolean;
  suspiciousGeolocation: boolean;
  flags: RiskFlag[];
}

export interface RiskFlag {
  type: RiskFlagType;
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
}

export enum RiskFlagType {
  VPN_DETECTED = 'vpn_detected',
  PROXY_DETECTED = 'proxy_detected',
  TOR_DETECTED = 'tor_detected',
  TIMEZONE_MISMATCH = 'timezone_mismatch',
  IMPOSSIBLE_TRAVEL = 'impossible_travel',
  LOCATION_SPOOFING = 'location_spoofing',
  BROWSER_AUTOMATION = 'browser_automation',
  EMULATOR_DETECTED = 'emulator_detected',
  DEVTOOLS_OPEN = 'devtools_open',
}

// Upload types
export interface UploadPayload {
  face_image: string | Blob;
  liveness_video: string | Blob;
  location?: GeolocationData;
  network?: NetworkMetadata;
  device?: DeviceFingerprint;
  risk_analysis?: RiskAnalysis;
  session_metadata?: SessionMetadata;
  liveness_results?: {
    active?: ActiveLivenessResult;
    passive?: PassiveLivenessResult;
  };
  spoof_detection?: SpoofDetectionResult;
  environment_validation?: EnvironmentValidation;
  integrity_hash?: string;
  signature?: string;
  timestamp: number;
}

export interface SessionMetadata {
  sessionId: string;
  deviceId: string;
  sdkVersion: string;
  browserVersion: string;
  osVersion: string;
  timestamp: number;
  duration: number;
  completionPercentage: number;
}

// Result types
export interface LivenessResult {
  success: boolean;
  sessionId: string;
  timestamp: number;
  faceDetection: FaceDetectionResult;
  activeLiveness?: ActiveLivenessResult;
  passiveLiveness?: PassiveLivenessResult;
  spoofDetection?: SpoofDetectionResult;
  geolocation?: GeolocationData;
  network?: NetworkMetadata;
  device?: DeviceFingerprint;
  risk?: RiskAnalysis;
  environment?: EnvironmentValidation;
  faceImage?: Blob;
  livenessVideo?: Blob;
  payload?: UploadPayload;
}

// Error types
export class LivenessError extends Error {
  code: string;
  details?: any;
  recoverable: boolean;

  constructor(code: string, message: string, details?: any, recoverable: boolean = false) {
    super(message);
    this.code = code;
    this.details = details;
    this.recoverable = recoverable;
    Object.setPrototypeOf(this, LivenessError.prototype);
  }
}

export enum ErrorCode {
  // Camera errors
  CAMERA_PERMISSION_DENIED = 'CAMERA_PERMISSION_DENIED',
  CAMERA_NOT_FOUND = 'CAMERA_NOT_FOUND',
  CAMERA_NOT_ACCESSIBLE = 'CAMERA_NOT_ACCESSIBLE',
  BROWSER_NOT_SUPPORTED = 'BROWSER_NOT_SUPPORTED',

  // Face detection errors
  NO_FACE_DETECTED = 'NO_FACE_DETECTED',
  MULTIPLE_FACES_DETECTED = 'MULTIPLE_FACES_DETECTED',
  FACE_VALIDATION_FAILED = 'FACE_VALIDATION_FAILED',

  // Liveness errors
  LIVENESS_CHECK_FAILED = 'LIVENESS_CHECK_FAILED',
  CHALLENGE_TIMEOUT = 'CHALLENGE_TIMEOUT',
  CHALLENGE_FAILED = 'CHALLENGE_FAILED',

  // Spoofing errors
  SPOOF_DETECTED = 'SPOOF_DETECTED',
  SPOOFING_CHECK_FAILED = 'SPOOFING_CHECK_FAILED',

  // Upload errors
  UPLOAD_FAILED = 'UPLOAD_FAILED',
  NETWORK_ERROR = 'NETWORK_ERROR',
  INVALID_CONFIG = 'INVALID_CONFIG',

  // Geolocation errors
  GEOLOCATION_PERMISSION_DENIED = 'GEOLOCATION_PERMISSION_DENIED',
  GEOLOCATION_UNAVAILABLE = 'GEOLOCATION_UNAVAILABLE',
  GEOLOCATION_TIMEOUT = 'GEOLOCATION_TIMEOUT',

  // Other errors
  SESSION_TIMEOUT = 'SESSION_TIMEOUT',
  UNKNOWN_ERROR = 'UNKNOWN_ERROR',
}

// Progress event
export interface ProgressEvent {
  stage: VerificationStage;
  progress: number; // 0-100
  message: string;
  timestamp: number;
}

export enum VerificationStage {
  INITIALIZING = 'initializing',
  REQUESTING_PERMISSIONS = 'requesting_permissions',
  SETTING_UP_CAMERA = 'setting_up_camera',
  VALIDATING_ENVIRONMENT = 'validating_environment',
  DETECTING_FACE = 'detecting_face',
  VALIDATING_FACE = 'validating_face',
  RUNNING_ACTIVE_LIVENESS = 'running_active_liveness',
  RUNNING_PASSIVE_LIVENESS = 'running_passive_liveness',
  RUNNING_SPOOF_DETECTION = 'running_spoof_detection',
  COLLECTING_GEOLOCATION = 'collecting_geolocation',
  COLLECTING_DEVICE_INFO = 'collecting_device_info',
  CAPTURING_IMAGE = 'capturing_image',
  RECORDING_VIDEO = 'recording_video',
  UPLOADING = 'uploading',
  COMPLETED = 'completed',
}

// Utility types
export interface PermissionStatus {
  camera: PermissionState;
  microphone?: PermissionState;
  geolocation?: PermissionState;
}

export type PermissionState = 'granted' | 'denied' | 'prompt' | 'unknown';

// Browser compatibility types
export interface BrowserSupport {
  supported: boolean;
  browser: string;
  version: string;
  features: {
    mediaStream: boolean;
    canvas: boolean;
    worker: boolean;
    webgl: boolean;
    mediaRecorder: boolean;
    geolocation: boolean;
  };
}

