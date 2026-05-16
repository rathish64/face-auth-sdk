/**
 * Jest Setup - Initialize test environment
 */

// Mock MediaPipe
jest.mock('@mediapipe/tasks-vision', () => ({
  FilesetResolver: {
    forVisionTasks: jest.fn().mockResolvedValue({}),
  },
  FaceMesh: jest.fn(() => ({
    detectForVideo: jest.fn(),
    close: jest.fn(),
  })),
}));

// Mock Web Crypto API
Object.defineProperty(global.self, 'crypto', {
  value: {
    getRandomValues: (arr: Uint8Array) => {
      for (let i = 0; i < arr.length; i++) {
        arr[i] = Math.floor(Math.random() * 256);
      }
      return arr;
    },
    subtle: {
      importKey: jest.fn(),
      sign: jest.fn(),
      digest: jest.fn(),
    },
  },
});

// Mock navigator.mediaDevices
Object.defineProperty(navigator, 'mediaDevices', {
  value: {
    getUserMedia: jest.fn().mockResolvedValue({
      getTracks: jest.fn(() => []),
      getVideoTracks: jest.fn(() => []),
    }),
  },
});

// Mock canvas
HTMLCanvasElement.prototype.getContext = jest.fn(() => ({
  drawImage: jest.fn(),
  getImageData: jest.fn(() => ({
    data: new Uint8ClampedArray(4),
  })),
  fillRect: jest.fn(),
  fillText: jest.fn(),
  toDataURL: jest.fn(() => 'data:image/png;base64,test'),
}));

// Global test utilities
beforeEach(() => {
  jest.clearAllMocks();
});

afterEach(() => {
  jest.clearAllTimers();
});
