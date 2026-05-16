/**
 * Video Recording Module - Phase 5
 * Records liveness session video with compression
 */

import { Logger } from '@utils/logger';
import { ErrorFactory } from '@utils/errors';

export class VideoRecorder {
  private mediaRecorder: MediaRecorder | null = null;
  private recordedChunks: Blob[] = [];
  private stream: MediaStream | null = null;
  private logger: Logger;
  private isRecording: boolean = false;
  private recordingStartTime: number = 0;
  private recordedBlob: Blob | null = null;

  constructor() {
    this.logger = Logger.getInstance();
  }

  /**
   * Start recording video
   */
  start(
    stream: MediaStream,
    options?: { mimeType?: string; videoBitsPerSecond?: number },
  ): void {
    try {
      if (this.isRecording) {
        this.logger.warn('VideoRecorder', 'Already recording');
        return;
      }

      this.stream = stream;
      this.recordedChunks = [];
      this.recordingStartTime = Date.now();

      // Determine MIME type
      let mimeType = options?.mimeType || 'video/webm';

      // Check if MIME type is supported
      if (!MediaRecorder.isTypeSupported(mimeType)) {
        mimeType = 'video/webm;codecs=vp9';
        if (!MediaRecorder.isTypeSupported(mimeType)) {
          mimeType = 'video/webm;codecs=vp8';
          if (!MediaRecorder.isTypeSupported(mimeType)) {
            mimeType = 'video/webm';
          }
        }
      }

      // Create MediaRecorder
      const recordingOptions: MediaRecorderOptions = {
        mimeType,
        videoBitsPerSecond: options?.videoBitsPerSecond || 500000, // 500 kbps
      };

      this.mediaRecorder = new MediaRecorder(stream, recordingOptions);

      // Handle data available
      this.mediaRecorder.ondataavailable = (event: BlobEvent) => {
        if (event.data.size > 0) {
          this.recordedChunks.push(event.data);
        }
      };

      // Handle stop
      this.mediaRecorder.onstop = () => {
        this.recordedBlob = new Blob(this.recordedChunks, { type: mimeType });
        this.logger.info('VideoRecorder', 'Recording stopped', {
          size: this.recordedBlob.size,
          mimeType,
          duration: Date.now() - this.recordingStartTime,
        });
      };

      // Start recording
      this.mediaRecorder.start();
      this.isRecording = true;

      this.logger.info('VideoRecorder', 'Recording started', {
        mimeType,
        bitrate: recordingOptions.videoBitsPerSecond,
      });
    } catch (error) {
      this.logger.error('VideoRecorder', 'Failed to start recording', error);
      throw ErrorFactory.unknownError('Failed to start video recording');
    }
  }

  /**
   * Stop recording and return blob
   */
  async stop(): Promise<Blob> {
    return new Promise((resolve, reject) => {
      try {
        if (!this.mediaRecorder || !this.isRecording) {
          reject(ErrorFactory.unknownError('Not recording'));
          return;
        }

        // Set timeout for stop
        const stopTimeout = setTimeout(() => {
          if (this.recordedBlob) {
            resolve(this.recordedBlob);
          } else {
            reject(ErrorFactory.unknownError('Recording stopped but no blob available'));
          }
        }, 5000);

        // Stop recording
        this.mediaRecorder.onstop = () => {
          clearTimeout(stopTimeout);
          if (this.recordedBlob) {
            this.isRecording = false;
            resolve(this.recordedBlob);
          } else {
            reject(ErrorFactory.unknownError('No recorded data'));
          }
        };

        this.mediaRecorder.stop();
        this.logger.info('VideoRecorder', 'Stop requested');
      } catch (error) {
        this.logger.error('VideoRecorder', 'Error stopping recording', error);
        reject(error);
      }
    });
  }

  /**
   * Pause recording
   */
  pause(): void {
    try {
      if (this.mediaRecorder && this.isRecording && this.mediaRecorder.state === 'recording') {
        this.mediaRecorder.pause();
        this.logger.info('VideoRecorder', 'Recording paused');
      }
    } catch (error) {
      this.logger.error('VideoRecorder', 'Error pausing recording', error);
    }
  }

  /**
   * Resume recording
   */
  resume(): void {
    try {
      if (this.mediaRecorder && this.isRecording && this.mediaRecorder.state === 'paused') {
        this.mediaRecorder.resume();
        this.logger.info('VideoRecorder', 'Recording resumed');
      }
    } catch (error) {
      this.logger.error('VideoRecorder', 'Error resuming recording', error);
    }
  }

  /**
   * Compress video (client-side compression)
   */
  async compressVideo(blob: Blob, quality: number = 0.8): Promise<Blob> {
    try {
      // For now, return original blob
      // Real implementation would use canvas/ffmpeg
      this.logger.info('VideoRecorder', 'Video compression requested', {
        originalSize: blob.size,
        quality,
      });

      return blob;
    } catch (error) {
      this.logger.error('VideoRecorder', 'Compression error', error);
      return blob;
    }
  }

  /**
   * Get recording duration
   */
  getDuration(): number {
    if (this.isRecording) {
      return Date.now() - this.recordingStartTime;
    }
    return 0;
  }

  /**
   * Check if currently recording
   */
  isActive(): boolean {
    return this.isRecording;
  }

  /**
   * Get recorded blob
   */
  getBlob(): Blob | null {
    return this.recordedBlob;
  }

  /**
   * Get recording state
   */
  getState(): string {
    return this.mediaRecorder?.state || 'inactive';
  }

  /**
   * Cleanup resources
   */
  destroy(): void {
    try {
      if (this.mediaRecorder) {
        if (this.isRecording) {
          this.mediaRecorder.stop();
        }
        this.mediaRecorder = null;
      }

      if (this.stream) {
        this.stream.getTracks().forEach((track) => track.stop());
        this.stream = null;
      }

      this.recordedChunks = [];
      this.recordedBlob = null;
      this.isRecording = false;

      this.logger.info('VideoRecorder', 'Video recorder destroyed');
    } catch (error) {
      this.logger.error('VideoRecorder', 'Error destroying recorder', error);
    }
  }
}

