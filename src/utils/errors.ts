import { LivenessError, ErrorCode } from '@sdk-types/index';

export class ErrorFactory {
  static cameraPermissionDenied(details?: any): LivenessError {
    return new LivenessError(
      ErrorCode.CAMERA_PERMISSION_DENIED,
      'Camera permission denied. Please allow camera access to use this feature.',
      details,
      true,
    );
  }

  static cameraNotFound(details?: any): LivenessError {
    return new LivenessError(
      ErrorCode.CAMERA_NOT_FOUND,
      'No camera device found on this device.',
      details,
      false,
    );
  }

  static cameraNotAccessible(details?: any): LivenessError {
    return new LivenessError(
      ErrorCode.CAMERA_NOT_ACCESSIBLE,
      'Camera is not accessible. It may be in use by another application.',
      details,
      true,
    );
  }

  static browserNotSupported(details?: any): LivenessError {
    return new LivenessError(
      ErrorCode.BROWSER_NOT_SUPPORTED,
      'Your browser does not support required features for this SDK.',
      details,
      false,
    );
  }

  static noFaceDetected(details?: any): LivenessError {
    return new LivenessError(
      ErrorCode.NO_FACE_DETECTED,
      'No face detected. Please ensure your face is visible in the camera.',
      details,
      true,
    );
  }

  static multipleFacesDetected(details?: any): LivenessError {
    return new LivenessError(
      ErrorCode.MULTIPLE_FACES_DETECTED,
      'Multiple faces detected. Please ensure only one person is in the frame.',
      details,
      true,
    );
  }

  static faceValidationFailed(errors: string[], details?: any): LivenessError {
    return new LivenessError(
      ErrorCode.FACE_VALIDATION_FAILED,
      `Face validation failed: ${errors.join(', ')}`,
      details,
      true,
    );
  }

  static livenessCheckFailed(details?: any): LivenessError {
    return new LivenessError(
      ErrorCode.LIVENESS_CHECK_FAILED,
      'Liveness verification failed. Please try again.',
      details,
      true,
    );
  }

  static challengeTimeout(challengeId: string, details?: any): LivenessError {
    return new LivenessError(
      ErrorCode.CHALLENGE_TIMEOUT,
      `Challenge timeout: ${challengeId}. Please try again.`,
      details,
      true,
    );
  }

  static challengeFailed(challengeId: string, details?: any): LivenessError {
    return new LivenessError(
      ErrorCode.CHALLENGE_FAILED,
      `Challenge failed: ${challengeId}. Please try again.`,
      details,
      true,
    );
  }

  static spoofDetected(spoofType: string, details?: any): LivenessError {
    return new LivenessError(
      ErrorCode.SPOOF_DETECTED,
      `Potential spoofing detected (${spoofType}). Please provide a real-time selfie.`,
      details,
      true,
    );
  }

  static spoofingCheckFailed(details?: any): LivenessError {
    return new LivenessError(
      ErrorCode.SPOOFING_CHECK_FAILED,
      'Spoofing verification failed. Please try again.',
      details,
      true,
    );
  }

  static uploadFailed(details?: any): LivenessError {
    return new LivenessError(
      ErrorCode.UPLOAD_FAILED,
      'Failed to upload verification data. Please check your connection and try again.',
      details,
      true,
    );
  }

  static networkError(details?: any): LivenessError {
    return new LivenessError(
      ErrorCode.NETWORK_ERROR,
      'Network error. Please check your internet connection.',
      details,
      true,
    );
  }

  static invalidConfig(details?: any): LivenessError {
    return new LivenessError(
      ErrorCode.INVALID_CONFIG,
      'Invalid SDK configuration. Please check your settings.',
      details,
      false,
    );
  }

  static geolocationPermissionDenied(details?: any): LivenessError {
    return new LivenessError(
      ErrorCode.GEOLOCATION_PERMISSION_DENIED,
      'Geolocation permission denied.',
      details,
      true,
    );
  }

  static geolocationUnavailable(details?: any): LivenessError {
    return new LivenessError(
      ErrorCode.GEOLOCATION_UNAVAILABLE,
      'Geolocation is unavailable on this device.',
      details,
      false,
    );
  }

  static geolocationTimeout(details?: any): LivenessError {
    return new LivenessError(
      ErrorCode.GEOLOCATION_TIMEOUT,
      'Geolocation request timed out.',
      details,
      true,
    );
  }

  static sessionTimeout(details?: any): LivenessError {
    return new LivenessError(
      ErrorCode.SESSION_TIMEOUT,
      'Session timed out. Please start over.',
      details,
      true,
    );
  }

  static unknownError(message: string, details?: any): LivenessError {
    return new LivenessError(
      ErrorCode.UNKNOWN_ERROR,
      message || 'An unknown error occurred. Please try again.',
      details,
      true,
    );
  }
}

