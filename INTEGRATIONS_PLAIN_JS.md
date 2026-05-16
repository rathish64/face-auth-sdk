# Plain JavaScript Integration - Advanced Liveness SDK

## Basic HTML Setup

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Face Liveness Verification</title>
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }

    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }

    .container {
      width: 100%;
      max-width: 600px;
      background: white;
      border-radius: 12px;
      overflow: hidden;
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
    }

    .header {
      padding: 30px 20px;
      background: #f8f9fa;
      border-bottom: 1px solid #e0e0e0;
    }

    .header h1 {
      font-size: 24px;
      color: #333;
      margin-bottom: 10px;
    }

    .header p {
      font-size: 14px;
      color: #666;
    }

    #liveness-container {
      width: 100%;
      height: 500px;
      background: #000;
    }

    .controls {
      padding: 20px;
      display: flex;
      gap: 10px;
    }

    button {
      flex: 1;
      padding: 12px 24px;
      border: none;
      border-radius: 6px;
      font-size: 16px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.3s ease;
    }

    .btn-primary {
      background: #007aff;
      color: white;
    }

    .btn-primary:hover:not(:disabled) {
      background: #0051d5;
      transform: translateY(-2px);
      box-shadow: 0 4px 12px rgba(0, 122, 255, 0.4);
    }

    .btn-primary:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .btn-secondary {
      background: #f0f0f0;
      color: #333;
    }

    .btn-secondary:hover {
      background: #e0e0e0;
    }

    .status {
      padding: 15px 20px;
      font-size: 14px;
      text-align: center;
      min-height: 50px;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .status.loading {
      background: #e3f2fd;
      color: #1976d2;
    }

    .status.error {
      background: #ffebee;
      color: #d32f2f;
    }

    .status.success {
      background: #e8f5e9;
      color: #388e3c;
    }

    .spinner {
      display: inline-block;
      width: 16px;
      height: 16px;
      border: 2px solid rgba(0, 0, 0, 0.2);
      border-top-color: currentColor;
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
      margin-right: 8px;
    }

    @keyframes spin {
      to {
        transform: rotate(360deg);
      }
    }

    .result-screen {
      display: none;
      padding: 40px 20px;
      text-align: center;
    }

    .result-screen.show {
      display: block;
    }

    .result-icon {
      width: 80px;
      height: 80px;
      margin: 0 auto 20px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 40px;
      font-weight: bold;
    }

    .result-icon.success {
      background: #e8f5e9;
      color: #388e3c;
    }

    .result-icon.error {
      background: #ffebee;
      color: #d32f2f;
    }

    .result-screen h2 {
      font-size: 24px;
      margin-bottom: 10px;
      color: #333;
    }

    .result-screen p {
      font-size: 16px;
      color: #666;
      margin-bottom: 20px;
    }

    .progress-bar {
      height: 3px;
      background: #f0f0f0;
      margin: 0;
    }

    .progress-fill {
      height: 100%;
      background: linear-gradient(90deg, #007aff, #00c6ff);
      width: 0%;
      transition: width 0.3s ease;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Face Verification</h1>
      <p>Complete liveness verification using face detection</p>
    </div>

    <div class="progress-bar">
      <div class="progress-fill" id="progressFill"></div>
    </div>

    <div id="liveness-container"></div>

    <div class="status" id="status">Ready to start</div>

    <div id="result-screen" class="result-screen">
      <div id="result-icon" class="result-icon"></div>
      <h2 id="result-title">Verification Result</h2>
      <p id="result-message"></p>
      <div class="controls">
        <button class="btn-primary" onclick="location.reload()">Try Again</button>
        <button class="btn-secondary" onclick="handleProceed()">Continue</button>
      </div>
    </div>

    <div class="controls" id="controls">
      <button class="btn-primary" id="startBtn" onclick="handleStart()">
        Start Verification
      </button>
      <button class="btn-secondary" id="resetBtn" onclick="handleReset()" style="display: none">
        Reset
      </button>
    </div>
  </div>

  <script src="path/to/advanced-liveness-sdk.js"></script>
  <script>
    // State management
    const state = {
      sdk: null,
      isRunning: false,
      result: null,
    };

    // Initialize SDK
    async function initializeSDK() {
      try {
        state.sdk = new LivenessSDK({
          apiUrl: '/api/verify-liveness',
          uploadMode: 'direct',
          retries: 3,
          enableActiveMode: true,
          enablePassiveMode: true,
          enableAntiSpoof: true,
        });

        // Event listeners
        state.sdk.on('progress', (event) => {
          updateProgress(event.progress);
        });

        state.sdk.on('error', (error) => {
          setStatus('error', 'Verification failed: ' + error.message);
          state.isRunning = false;
          updateControls();
        });

        state.sdk.on('success', (result) => {
          state.result = result;
          state.isRunning = false;
          showResult(result);
          updateControls();
        });

        // Initialize UI
        await state.sdk.initialize('liveness-container');
      } catch (error) {
        setStatus('error', 'Failed to initialize: ' + error.message);
      }
    }

    // Handle start button
    async function handleStart() {
      if (!state.sdk) {
        setStatus('error', 'SDK not initialized');
        return;
      }

      try {
        state.isRunning = true;
        setStatus('loading', 'Starting verification...');
        updateControls();
        await state.sdk.start();
      } catch (error) {
        setStatus('error', error.message);
        state.isRunning = false;
        updateControls();
      }
    }

    // Handle reset
    function handleReset() {
      state.result = null;
      document.getElementById('result-screen').classList.remove('show');
      document.getElementById('liveness-container').style.display = 'block';
      document.getElementById('progressFill').style.width = '0%';
      setStatus('', 'Ready to start');
      updateControls();
    }

    // Handle proceed
    function handleProceed() {
      if (state.result && state.result.success) {
        // Store result in sessionStorage
        sessionStorage.setItem('livenessResult', JSON.stringify(state.result));
        // Redirect or trigger next step
        window.location.href = '/verified';
      }
    }

    // Update progress bar
    function updateProgress(progress) {
      const fill = document.getElementById('progressFill');
      fill.style.width = Math.min(100, progress) + '%';
    }

    // Update status message
    function setStatus(type, message) {
      const status = document.getElementById('status');
      status.className = 'status';
      if (type) {
        status.classList.add(type);
      }

      if (type === 'loading') {
        status.innerHTML = `<span class="spinner"></span>${message}`;
      } else {
        status.textContent = message;
      }
    }

    // Show result screen
    function showResult(result) {
      const resultScreen = document.getElementById('result-screen');
      const icon = document.getElementById('result-icon');
      const title = document.getElementById('result-title');
      const message = document.getElementById('result-message');

      if (result.success) {
        icon.className = 'result-icon success';
        icon.textContent = '✓';
        title.textContent = 'Verification Successful';
        message.textContent = `Liveness Score: ${(result.livenessScore * 100).toFixed(0)}%`;
      } else {
        icon.className = 'result-icon error';
        icon.textContent = '✕';
        title.textContent = 'Verification Failed';
        message.textContent = result.message || 'Please try again';
      }

      document.getElementById('liveness-container').style.display = 'none';
      resultScreen.classList.add('show');
    }

    // Update button states
    function updateControls() {
      const startBtn = document.getElementById('startBtn');
      const resetBtn = document.getElementById('resetBtn');

      if (state.result) {
        startBtn.style.display = 'none';
        resetBtn.style.display = 'block';
      } else {
        startBtn.style.display = 'block';
        resetBtn.style.display = 'none';
        startBtn.disabled = state.isRunning;
      }
    }

    // Initialize on load
    window.addEventListener('DOMContentLoaded', initializeSDK);

    // Cleanup on unload
    window.addEventListener('beforeunload', () => {
      if (state.sdk) {
        state.sdk.cleanup();
      }
    });
  </script>
</body>
</html>
```

## Module Pattern

```javascript
// liveness.js
const LivenessModule = (() => {
  let sdk = null;
  let state = {
    initialized: false,
    running: false,
    result: null,
  };

  const init = async (options = {}) => {
    try {
      sdk = new LivenessSDK({
        apiUrl: '/api/verify',
        uploadMode: 'direct',
        ...options,
      });

      sdk.on('progress', notify.progress);
      sdk.on('error', notify.error);
      sdk.on('success', notify.success);

      state.initialized = true;
      return true;
    } catch (error) {
      console.error('Initialization failed:', error);
      return false;
    }
  };

  const initialize = async (containerId) => {
    if (!sdk) throw new Error('SDK not initialized');
    const container = document.getElementById(containerId);
    if (!container) throw new Error('Container not found');
    await sdk.initialize(container);
  };

  const start = async () => {
    if (!sdk) throw new Error('SDK not initialized');
    state.running = true;
    try {
      await sdk.start();
    } catch (error) {
      state.running = false;
      throw error;
    }
  };

  const notify = {
    progress: (event) => {
      document.dispatchEvent(
        new CustomEvent('liveness:progress', { detail: event })
      );
    },
    error: (error) => {
      document.dispatchEvent(
        new CustomEvent('liveness:error', { detail: error })
      );
    },
    success: (result) => {
      state.result = result;
      state.running = false;
      document.dispatchEvent(
        new CustomEvent('liveness:success', { detail: result })
      );
    },
  };

  return {
    init,
    initialize,
    start,
    getState: () => ({ ...state }),
    cleanup: () => {
      if (sdk) sdk.cleanup();
      state = {
        initialized: false,
        running: false,
        result: null,
      };
    },
  };
})();

// Usage
LivenessModule.init({ apiUrl: '/api/verify-liveness' });
document.addEventListener('DOMContentLoaded', async () => {
  await LivenessModule.initialize('liveness-container');
  document.getElementById('startBtn').addEventListener('click', () => {
    LivenessModule.start();
  });
});

document.addEventListener('liveness:success', (event) => {
  console.log('Liveness verified:', event.detail);
});
```

## With Error Handling

```javascript
// liveness-handler.js
class LivenessHandler {
  constructor(config = {}) {
    this.config = config;
    this.sdk = null;
    this.retryCount = 0;
    this.maxRetries = 3;
  }

  async initialize() {
    try {
      this.sdk = new LivenessSDK({
        apiUrl: '/api/verify-liveness',
        uploadMode: 'direct',
        ...this.config,
      });

      this.setupEventListeners();
      return true;
    } catch (error) {
      this.handleError('Initialization failed', error);
      return false;
    }
  }

  setupEventListeners() {
    this.sdk.on('error', (error) => this.handleError('Verification error', error));
    this.sdk.on('success', (result) => this.handleSuccess(result));
  }

  async start(containerId) {
    try {
      const container = document.getElementById(containerId);
      if (!container) throw new Error('Container not found');

      await this.sdk.initialize(container);
      await this.sdk.start();
    } catch (error) {
      this.handleError('Failed to start verification', error);
    }
  }

  handleError(context, error) {
    console.error(`${context}:`, error);

    // Retry logic for network errors
    if (error.code === 'NETWORK_ERROR' && this.retryCount < this.maxRetries) {
      const delay = Math.pow(2, this.retryCount) * 1000;
      console.log(`Retrying in ${delay}ms...`);
      
      setTimeout(() => {
        this.retryCount++;
        this.start('liveness-container');
      }, delay);
    } else {
      // Show error to user
      this.showError(this.getErrorMessage(error));
    }
  }

  handleSuccess(result) {
    this.retryCount = 0;
    console.log('Verification successful:', result);
    this.showSuccess(result);
  }

  getErrorMessage(error) {
    const messages = {
      CAMERA_PERMISSION_DENIED: 'Please grant camera permission',
      FACE_NOT_DETECTED: 'No face detected. Ensure good lighting.',
      NETWORK_ERROR: 'Network error. Please check your connection.',
      UPLOAD_FAILED: 'Upload failed. Please try again.',
    };

    return messages[error.code] || error.message;
  }

  showError(message) {
    const el = document.getElementById('error-message');
    if (el) {
      el.textContent = message;
      el.style.display = 'block';
    }
  }

  showSuccess(result) {
    const el = document.getElementById('success-message');
    if (el) {
      el.textContent = `Verification successful: ${(result.livenessScore * 100).toFixed(0)}%`;
      el.style.display = 'block';
    }
  }

  cleanup() {
    if (this.sdk) {
      this.sdk.cleanup();
    }
  }
}

// Usage
const handler = new LivenessHandler();
handler.initialize();
document.getElementById('startBtn').addEventListener('click', () => {
  handler.start('liveness-container');
});
```
