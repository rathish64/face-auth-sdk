/**
 * Upload Manager - Phase 7
 * Handles direct upload and callback modes
 */

import { UploadPayload, LivenessResult } from '@sdk-types/index';
import { Logger } from '@utils/logger';
import { ErrorFactory } from '@utils/errors';

export interface UploadOptions {
  apiUrl?: string;
  method?: 'POST' | 'PUT';
  headers?: Record<string, string>;
  body?: Record<string, any>;
  uploadMode: 'direct' | 'callback';
  imageFieldName?: string;
  videoFieldName?: string;
  timeout?: number;
  retries?: number;
  backoffMultiplier?: number;
}

export class UploadManager {
  private logger: Logger;
  private options: UploadOptions;
  private currentAttempt: number = 0;
  private maxRetries: number;
  private backoffMultiplier: number;

  constructor(options: UploadOptions) {
    this.logger = Logger.getInstance();
    this.options = {
      timeout: 30000,
      retries: 3,
      backoffMultiplier: 2,
      ...options,
    };
    this.maxRetries = this.options.retries || 3;
    this.backoffMultiplier = this.options.backoffMultiplier || 2;
  }

  /**
   * Upload payload (direct mode)
   */
  async uploadDirect(payload: UploadPayload): Promise<any> {
    try {
      if (!this.options.apiUrl) {
        throw ErrorFactory.invalidConfig({
          message: 'API URL not configured for direct upload',
        });
      }

      this.logger.info('UploadManager', 'Starting direct upload', {
        apiUrl: this.options.apiUrl,
        payloadSize: this.estimatePayloadSize(payload),
      });

      const formData = new FormData();

      // Add image
      if (payload.face_image instanceof Blob) {
        formData.append(this.options.imageFieldName || 'face_image', payload.face_image);
      } else if (typeof payload.face_image === 'string') {
        formData.append(this.options.imageFieldName || 'face_image', payload.face_image);
      }

      // Add video
      if (payload.liveness_video instanceof Blob) {
        formData.append(this.options.videoFieldName || 'liveness_video', payload.liveness_video);
      } else if (typeof payload.liveness_video === 'string') {
        formData.append(this.options.videoFieldName || 'liveness_video', payload.liveness_video);
      }

      // Add metadata
      formData.append('payload', JSON.stringify(this.sanitizePayload(payload)));

      // Add custom body fields
      if (this.options.body) {
        Object.entries(this.options.body).forEach(([key, value]) => {
          formData.append(key, value);
        });
      }

      // Perform upload with retry logic
      return await this.uploadWithRetry(formData);
    } catch (error) {
      this.logger.error('UploadManager', 'Direct upload failed', error);
      throw error;
    }
  }

  /**
   * Upload with retry logic
   */
  private async uploadWithRetry(formData: FormData, attempt: number = 0): Promise<any> {
    try {
      const response = await fetch(this.options.apiUrl!, {
        method: this.options.method || 'POST',
        headers: this.options.headers || {},
        body: formData,
        signal: AbortSignal.timeout(this.options.timeout || 30000),
      });

      if (!response.ok) {
        throw new Error(`Upload failed: ${response.status} ${response.statusText}`);
      }

      const result = await response.json();

      this.logger.info('UploadManager', 'Upload successful', {
        status: response.status,
        attempt: attempt + 1,
      });

      return result;
    } catch (error: any) {
      attempt++;

      if (attempt < this.maxRetries && this.isRetryableError(error)) {
        const delay = Math.pow(this.backoffMultiplier, attempt - 1) * 1000;

        this.logger.warn('UploadManager', 'Upload failed, retrying', {
          attempt,
          delay,
          error: error.message,
        });

        await new Promise((resolve) => setTimeout(resolve, delay));
        return this.uploadWithRetry(formData, attempt);
      }

      throw ErrorFactory.uploadFailed({
        attempts: attempt,
        lastError: error.message,
      });
    }
  }

  /**
   * Return payload for callback mode
   */
  async uploadCallback(payload: UploadPayload): Promise<{ payload: UploadPayload }> {
    try {
      this.logger.info('UploadManager', 'Callback mode: returning payload to integrator', {
        payloadSize: this.estimatePayloadSize(payload),
      });

      return {
        payload,
      };
    } catch (error) {
      this.logger.error('UploadManager', 'Callback mode error', error);
      throw error;
    }
  }

  /**
   * Check if error is retryable
   */
  private isRetryableError(error: any): boolean {
    // Network errors, timeouts, 5xx errors
    if (error.name === 'AbortError') return true;
    if (error.message && error.message.includes('timeout')) return true;
    if (error.status >= 500) return true;
    if (error.status === 429) return true; // Rate limit
    return false;
  }

  /**
   * Sanitize payload for upload (remove sensitive data if needed)
   */
  private sanitizePayload(payload: UploadPayload): any {
    const sanitized = { ...payload };

    // Don't include raw blobs in JSON
    sanitized.face_image = typeof payload.face_image === 'string' ? payload.face_image : '[Blob]';
    sanitized.liveness_video = typeof payload.liveness_video === 'string' ? payload.liveness_video : '[Blob]';

    return sanitized;
  }

  /**
   * Estimate payload size
   */
  private estimatePayloadSize(payload: UploadPayload): string {
    let size = 0;

    if (payload.face_image instanceof Blob) {
      size += payload.face_image.size;
    }

    if (payload.liveness_video instanceof Blob) {
      size += payload.liveness_video.size;
    }

    // Estimate JSON metadata
    size += JSON.stringify(this.sanitizePayload(payload)).length;

    return this.formatBytes(size);
  }

  /**
   * Format bytes for logging
   */
  private formatBytes(bytes: number): string {
    if (bytes === 0) return '0 Bytes';

    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));

    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
  }

  /**
   * Check if upload is available
   */
  isUploadAvailable(): boolean {
    return this.options.uploadMode === 'direct'
      ? !!this.options.apiUrl
      : true; // Callback always available
  }

  /**
   * Get upload mode
   */
  getUploadMode(): 'direct' | 'callback' {
    return this.options.uploadMode;
  }

  /**
   * Reset upload state
   */
  reset(): void {
    this.currentAttempt = 0;
    this.logger.info('UploadManager', 'Upload state reset');
  }

  /**
   * Cleanup resources
   */
  destroy(): void {
    this.reset();
    this.logger.info('UploadManager', 'Upload manager destroyed');
  }
}

