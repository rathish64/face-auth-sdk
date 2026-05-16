/**
 * Advanced Liveness SDK - Main Entry Point
 * Production-grade browser-based face liveness detection with anti-spoofing
 */

import LivenessSDK from '@core/LivenessSDK';
import { SDKConfig } from '@core/SDKConfig';
import { Logger } from '@utils/logger';
import { ErrorFactory } from '@utils/errors';

// Export main SDK class
export default LivenessSDK;

// Export configuration and utilities
export { SDKConfig, Logger, ErrorFactory };

// Export types
export type {
  LivenessConfig,
  LivenessResult,
  LivenessError,
  FaceDetectionResult,
  FaceLandmarks,
  FaceValidation,
  Challenge,
  ChallengeResult,
  ActiveLivenessResult,
  PassiveLivenessResult,
  SpoofDetectionResult,
  SpoofIndicator,
  GeolocationData,
  NetworkMetadata,
  DeviceFingerprint,
  RiskAnalysis,
  SessionMetadata,
  UploadPayload,
  ProgressEvent,
  EnvironmentValidation,
  BrowserSupport,
  PermissionStatus,
} from '@sdk-types/index';

export {
  ErrorCode,
  ChallengeType,
  FaceValidationError,
  PassiveIndicatorType,
  SpoofType,
  SpoofIndicatorType,
  BrightnessLevel,
  EnvironmentIssue,
  RiskFlagType,
  VerificationStage,
} from '@sdk-types/index';

export { LogLevel } from '@utils/logger';

/**
 * Example usage:
 *
 * // ESM Import
 * import LivenessSDK from 'advanced-liveness-sdk';
 *
 * const sdk = new LivenessSDK({
 *   apiUrl: 'https://api.example.com/liveness',
 *   debug: true,
 *   onSuccess: (result) => console.log('Success', result),
 *   onError: (error) => console.error('Error', error),
 *   onProgress: (progress) => console.log('Progress', progress),
 * });
 *
 * await sdk.start();
 *
 * // UMD Global
 * <script src="sdk.umd.js"></script>
 * <script>
 *   const sdk = new LivenessSDK({ ... });
 *   sdk.start();
 * </script>
 */

