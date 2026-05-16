/**
 * UI Renderer - Phase 8
 * Complete responsive UI system for face liveness verification
 */

import { ThemeConfig, VerificationStage, Challenge, ChallengeType } from '@sdk-types/index';
import { Logger } from '@utils/logger';

export class UIRenderer {
  private logger: Logger;
  private container: HTMLElement | null = null;
  private theme: ThemeConfig;
  private isVisible: boolean = false;
  private currentStage: VerificationStage | null = null;

  // UI elements
  private elements: {
    overlay?: HTMLElement;
    camera?: HTMLVideoElement;
    canvas?: HTMLCanvasElement;
    guide?: HTMLElement;
    instruction?: HTMLElement;
    progress?: HTMLElement;
    progressBar?: HTMLElement;
    status?: HTMLElement;
    loading?: HTMLElement;
    error?: HTMLElement;
    success?: HTMLElement;
  } = {};

  constructor(theme: ThemeConfig = {}) {
    this.logger = Logger.getInstance();
    this.theme = this.mergeTheme(theme);
  }

  /**
   * Initialize UI
   */
  initialize(containerId: string, videoElement?: HTMLVideoElement): void {
    try {
      const container = document.getElementById(containerId);
      if (!container) {
        throw new Error(`Container with ID "${containerId}" not found`);
      }

      this.container = container;
      this.setupStyles();
      this.createOverlay();
      this.attachVideo(videoElement);

      this.isVisible = true;
      this.logger.info('UIRenderer', 'UI initialized', { containerId });
    } catch (error) {
      this.logger.error('UIRenderer', 'Initialization failed', error);
      throw error;
    }
  }

  /**
   * Setup global styles
   */
  private setupStyles(): void {
    const style = document.createElement('style');
    style.textContent = `
      /* Base styles */
      .liveness-ui {
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: #000;
        z-index: 9999;
        font-family: ${this.theme.fontFamily};
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
      }

      .liveness-ui * {
        box-sizing: border-box;
      }

      /* Camera container */
      .liveness-camera-container {
        position: relative;
        width: 100%;
        height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
      }

      .liveness-camera-video {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }

      /* Face guide */
      .liveness-face-guide {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        width: 280px;
        height: 360px;
        border: 3px solid ${this.theme.primaryColor};
        border-radius: ${this.theme.borderRadius};
        opacity: 0.8;
        pointer-events: none;
        z-index: 1000;
      }

      .liveness-face-guide.valid {
        border-color: ${this.theme.successColor};
      }

      .liveness-face-guide.invalid {
        border-color: ${this.theme.errorColor};
      }

      /* Instruction overlay */
      .liveness-instruction {
        position: absolute;
        bottom: 40px;
        left: 50%;
        transform: translateX(-50%);
        background: rgba(0, 0, 0, 0.85);
        color: white;
        padding: 20px 30px;
        border-radius: ${this.theme.borderRadius};
        text-align: center;
        max-width: 80%;
        z-index: 1001;
        font-size: 16px;
        font-weight: 600;
      }

      /* Progress bar */
      .liveness-progress-container {
        position: absolute;
        top: 30px;
        left: 30px;
        right: 30px;
        height: 4px;
        background: rgba(255, 255, 255, 0.2);
        border-radius: 2px;
        overflow: hidden;
        z-index: 1001;
      }

      .liveness-progress-bar {
        height: 100%;
        background: linear-gradient(90deg, ${this.theme.primaryColor}, ${this.theme.secondaryColor});
        width: 0%;
        transition: width 0.3s ease;
      }

      /* Status indicator */
      .liveness-status {
        position: absolute;
        top: 50px;
        right: 30px;
        background: rgba(0, 0, 0, 0.85);
        color: ${this.theme.primaryColor};
        padding: 12px 20px;
        border-radius: ${this.theme.borderRadius};
        font-size: 14px;
        z-index: 1001;
      }

      .liveness-status.success {
        color: ${this.theme.successColor};
      }

      .liveness-status.error {
        color: ${this.theme.errorColor};
      }

      /* Loading spinner */
      .liveness-spinner {
        width: 40px;
        height: 40px;
        border: 4px solid rgba(255, 255, 255, 0.3);
        border-top-color: ${this.theme.primaryColor};
        border-radius: 50%;
        animation: spin 1s linear infinite;
      }

      @keyframes spin {
        to { transform: rotate(360deg); }
      }

      /* Challenge counter */
      .liveness-challenge-counter {
        position: absolute;
        top: 30px;
        left: 30px;
        background: rgba(0, 0, 0, 0.85);
        color: white;
        padding: 10px 16px;
        border-radius: ${this.theme.borderRadius};
        font-size: 13px;
        z-index: 1001;
      }

      /* Success screen */
      .liveness-success {
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.9);
        display: flex;
        align-items: center;
        justify-content: center;
        flex-direction: column;
        z-index: 10000;
      }

      .liveness-success-icon {
        width: 80px;
        height: 80px;
        background: ${this.theme.successColor};
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        color: white;
        font-size: 40px;
        margin-bottom: 20px;
      }

      .liveness-success-message {
        color: white;
        font-size: 20px;
        font-weight: 600;
        text-align: center;
      }

      /* Error screen */
      .liveness-error {
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.9);
        display: flex;
        align-items: center;
        justify-content: center;
        flex-direction: column;
        z-index: 10000;
      }

      .liveness-error-icon {
        width: 80px;
        height: 80px;
        background: ${this.theme.errorColor};
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        color: white;
        font-size: 40px;
        margin-bottom: 20px;
      }

      .liveness-error-message {
        color: white;
        font-size: 18px;
        text-align: center;
        margin-bottom: 30px;
        max-width: 80%;
      }

      .liveness-retry-button {
        background: ${this.theme.primaryColor};
        color: white;
        border: none;
        padding: 12px 30px;
        border-radius: ${this.theme.borderRadius};
        font-size: 16px;
        font-weight: 600;
        cursor: pointer;
        transition: opacity 0.3s;
      }

      .liveness-retry-button:hover {
        opacity: 0.8;
      }

      /* Responsive */
      @media (max-width: 768px) {
        .liveness-instruction {
          font-size: 14px;
          padding: 16px 20px;
          bottom: 30px;
        }

        .liveness-face-guide {
          width: 240px;
          height: 300px;
        }

        .liveness-progress-container {
          top: 20px;
          left: 20px;
          right: 20px;
        }
      }

      /* Accessibility */
      .liveness-ui:focus-visible {
        outline: 2px solid ${this.theme.primaryColor};
        outline-offset: 2px;
      }

      button:focus-visible {
        outline: 2px solid ${this.theme.primaryColor};
        outline-offset: 2px;
      }
    `;

    document.head.appendChild(style);
  }

  /**
   * Create main overlay
   */
  private createOverlay(): void {
    if (!this.container) return;

    const overlay = document.createElement('div');
    overlay.className = 'liveness-ui';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-label', 'Face liveness verification');

    const cameraContainer = document.createElement('div');
    cameraContainer.className = 'liveness-camera-container';

    const guide = document.createElement('div');
    guide.className = 'liveness-face-guide';
    guide.setAttribute('aria-label', 'Face detection area');

    const progressContainer = document.createElement('div');
    progressContainer.className = 'liveness-progress-container';
    const progressBar = document.createElement('div');
    progressBar.className = 'liveness-progress-bar';
    progressContainer.appendChild(progressBar);

    const status = document.createElement('div');
    status.className = 'liveness-status';
    status.textContent = 'Initializing...';

    const instruction = document.createElement('div');
    instruction.className = 'liveness-instruction';
    instruction.setAttribute('role', 'status');
    instruction.setAttribute('aria-live', 'polite');
    instruction.textContent = 'Position your face in the frame';

    const challengeCounter = document.createElement('div');
    challengeCounter.className = 'liveness-challenge-counter';
    challengeCounter.setAttribute('aria-label', 'Progress');
    challengeCounter.style.display = 'none';

    cameraContainer.appendChild(guide);
    cameraContainer.appendChild(instruction);
    cameraContainer.appendChild(challengeCounter);

    overlay.appendChild(progressContainer);
    overlay.appendChild(status);
    overlay.appendChild(cameraContainer);

    this.container.appendChild(overlay);

    this.elements = {
      overlay,
      guide,
      instruction,
      progress: progressContainer,
      progressBar,
      status,
    };
  }

  /**
   * Attach video element
   */
  private attachVideo(videoElement?: HTMLVideoElement): void {
    if (!this.elements.overlay) return;

    const video = videoElement || document.createElement('video');
    video.className = 'liveness-camera-video';
    video.setAttribute('playsinline', 'true');
    video.setAttribute('aria-label', 'Camera feed');

    const cameraContainer = this.elements.overlay.querySelector('.liveness-camera-container');
    if (cameraContainer && !videoElement) {
      cameraContainer.insertBefore(video, cameraContainer.firstChild);
    }

    this.elements.camera = video;
  }

  /**
   * Update progress
   */
  updateProgress(progress: number): void {
    if (this.elements.progressBar) {
      this.elements.progressBar.style.width = Math.min(100, progress) + '%';
    }
  }

  /**
   * Show challenge instruction
   */
  showChallenge(challenge: Challenge, instruction: string): void {
    if (this.elements.instruction) {
      this.elements.instruction.textContent = instruction;
    }

    // Show challenge counter
    const counter = this.elements.overlay?.querySelector('.liveness-challenge-counter');
    if (counter) {
      counter.textContent = `${challenge.sequenceNumber}/${challenge.totalSequence}`;
      (counter as HTMLElement).style.display = 'block';
    }
  }

  /**
   * Update status
   */
  updateStatus(message: string, type: 'info' | 'success' | 'error' = 'info'): void {
    if (this.elements.status) {
      this.elements.status.textContent = message;
      this.elements.status.className = `liveness-status ${type !== 'info' ? type : ''}`;
    }
  }

  /**
   * Show face validation feedback
   */
  showFaceValidation(isValid: boolean, feedback?: string): void {
    if (this.elements.guide) {
      if (isValid) {
        this.elements.guide.classList.remove('invalid');
        this.elements.guide.classList.add('valid');
      } else {
        this.elements.guide.classList.remove('valid');
        this.elements.guide.classList.add('invalid');
      }
    }

    if (feedback && this.elements.instruction) {
      this.elements.instruction.textContent = feedback;
    }
  }

  /**
   * Show loading state
   */
  showLoading(message: string = 'Processing...'): void {
    if (!this.elements.overlay) return;

    let loading = this.elements.loading;
    if (!loading) {
      loading = document.createElement('div');
      loading.className = 'liveness-loading';
      this.elements.loading = loading;
      this.elements.overlay.appendChild(loading);
    }

    loading.innerHTML = `
      <div class="liveness-spinner"></div>
      <p style="color: white; margin-top: 20px; text-align: center;">${message}</p>
    `;
  }

  /**
   * Show success screen
   */
  showSuccess(message: string = 'Verification Complete!'): void {
    if (!this.elements.overlay) return;

    let success = this.elements.success;
    if (!success) {
      success = document.createElement('div');
      success.className = 'liveness-success';
      this.elements.success = success;
      this.elements.overlay.appendChild(success);
    }

    success.innerHTML = `
      <div class="liveness-success-icon">✓</div>
      <div class="liveness-success-message">${message}</div>
    `;
  }

  /**
   * Show error screen
   */
  showError(error: string, onRetry?: () => void): void {
    if (!this.elements.overlay) return;

    let errorElement = this.elements.error;
    if (!errorElement) {
      errorElement = document.createElement('div');
      errorElement.className = 'liveness-error';
      this.elements.error = errorElement;
      this.elements.overlay.appendChild(errorElement);
    }

    let buttonHTML = '';
    if (onRetry) {
      buttonHTML = `<button class="liveness-retry-button" aria-label="Retry verification">Retry</button>`;
    }

    errorElement.innerHTML = `
      <div class="liveness-error-icon">✕</div>
      <div class="liveness-error-message">${error}</div>
      ${buttonHTML}
    `;

    if (onRetry) {
      const button = errorElement.querySelector('button');
      if (button) {
        button.addEventListener('click', onRetry);
      }
    }
  }

  /**
   * Show overlay
   */
  show(): void {
    if (this.elements.overlay) {
      this.elements.overlay.style.display = 'flex';
      this.isVisible = true;
    }
  }

  /**
   * Hide overlay
   */
  hide(): void {
    if (this.elements.overlay) {
      this.elements.overlay.style.display = 'none';
      this.isVisible = false;
    }
  }

  /**
   * Clear UI
   */
  clear(): void {
    if (this.elements.overlay) {
      this.elements.overlay.innerHTML = '';
    }
  }

  /**
   * Merge theme with defaults
   */
  private mergeTheme(customTheme: Partial<ThemeConfig>): ThemeConfig {
    return {
      primaryColor: '#007AFF',
      secondaryColor: '#5AC8FA',
      errorColor: '#FF3B30',
      successColor: '#34C759',
      accentColor: '#FF9500',
      borderRadius: '12px',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      ...customTheme,
    };
  }

  /**
   * Update theme
   */
  setTheme(theme: Partial<ThemeConfig>): void {
    this.theme = this.mergeTheme(theme);
    this.setupStyles();
  }

  /**
   * Get theme
   */
  getTheme(): ThemeConfig {
    return { ...this.theme };
  }

  /**
   * Check if visible
   */
  isActive(): boolean {
    return this.isVisible;
  }

  /**
   * Cleanup resources
   */
  destroy(): void {
    this.hide();
    if (this.elements.overlay && this.elements.overlay.parentElement) {
      this.elements.overlay.parentElement.removeChild(this.elements.overlay);
    }
    this.elements = {};
    this.logger.info('UIRenderer', 'UI renderer destroyed');
  }
}

