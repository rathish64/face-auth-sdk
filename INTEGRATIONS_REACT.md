# React Integration Example - Advanced Liveness SDK

## Installation

```bash
npm install advanced-liveness-sdk
```

## Basic Setup

```typescript
import React, { useEffect, useRef, useState } from 'react';
import LivenessSDK from 'advanced-liveness-sdk';

interface LivenessResult {
  success: boolean;
  livenessScore: number;
  detailedResults: any;
  sessionId: string;
}

export const LivenessVerification: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const sdkRef = useRef<typeof LivenessSDK | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<LivenessResult | null>(null);

  useEffect(() => {
    const initializeSDK = async () => {
      try {
        if (!containerRef.current) return;

        sdkRef.current = new LivenessSDK({
          apiUrl: process.env.REACT_APP_API_URL || 'https://api.example.com/verify',
          uploadMode: 'direct',
          retries: 3,
          enableActiveMode: true,
          enablePassiveMode: true,
          enableAntiSpoof: true,
        });

        // Listen to events
        sdkRef.current.on('progress', (event) => {
          console.log('Progress:', event.progress);
        });

        sdkRef.current.on('error', (error) => {
          setError(error.message);
          setIsLoading(false);
        });

        sdkRef.current.on('success', (result) => {
          setResult(result);
          setIsLoading(false);
        });

        // Initialize UI in container
        await sdkRef.current.initialize(containerRef.current);
        setIsLoading(false);
      } catch (err: any) {
        setError(err.message);
        setIsLoading(false);
      }
    };

    initializeSDK();

    return () => {
      if (sdkRef.current) {
        sdkRef.current.cleanup();
      }
    };
  }, []);

  const handleStart = async () => {
    if (!sdkRef.current) return;
    setIsLoading(true);
    setError(null);
    try {
      await sdkRef.current.start();
    } catch (err: any) {
      setError(err.message);
      setIsLoading(false);
    }
  };

  if (result) {
    return (
      <div className="result-container">
        <h2>Verification Complete</h2>
        <p>Liveness Score: {(result.livenessScore * 100).toFixed(2)}%</p>
        <p>Status: {result.success ? 'Verified' : 'Failed'}</p>
        <button onClick={() => window.location.reload()}>Retry</button>
      </div>
    );
  }

  return (
    <div className="liveness-container">
      <div ref={containerRef} style={{ width: '100%', height: '600px' }} />
      
      {error && (
        <div className="error-message">
          {error}
          <button onClick={handleStart}>Retry</button>
        </div>
      )}

      {isLoading && <div className="loading">Initializing...</div>}

      <button onClick={handleStart} disabled={isLoading}>
        Start Verification
      </button>
    </div>
  );
};
```

## Hook Pattern

```typescript
import { useRef, useEffect, useState } from 'react';
import LivenessSDK from 'advanced-liveness-sdk';

export const useLiveness = (config: any = {}) => {
  const sdkRef = useRef<typeof LivenessSDK | null>(null);
  const [state, setState] = useState({
    initialized: false,
    loading: false,
    error: null as string | null,
    result: null as any,
  });

  useEffect(() => {
    const initSDK = async () => {
      try {
        sdkRef.current = new LivenessSDK({
          enableActiveMode: true,
          enableAntiSpoof: true,
          ...config,
        });

        sdkRef.current.on('error', (err) => {
          setState((s) => ({ ...s, error: err.message }));
        });

        sdkRef.current.on('success', (result) => {
          setState((s) => ({ ...s, result, loading: false }));
        });

        setState((s) => ({ ...s, initialized: true }));
      } catch (err: any) {
        setState((s) => ({ ...s, error: err.message }));
      }
    };

    initSDK();

    return () => {
      if (sdkRef.current) {
        sdkRef.current.cleanup();
      }
    };
  }, [config]);

  const start = async (containerId: string) => {
    if (!sdkRef.current) return;
    setState((s) => ({ ...s, loading: true }));
    try {
      await sdkRef.current.initialize(document.getElementById(containerId)!);
      await sdkRef.current.start();
    } catch (err: any) {
      setState((s) => ({ ...s, error: err.message, loading: false }));
    }
  };

  return {
    ...state,
    start,
    sdk: sdkRef.current,
  };
};

// Usage
export const MyComponent = () => {
  const { initialized, loading, error, result, start } = useLiveness();

  return (
    <div>
      <button onClick={() => start('liveness-container')} disabled={!initialized || loading}>
        Verify Face
      </button>
      {error && <p>{error}</p>}
      {result && <p>Score: {result.livenessScore}</p>}
    </div>
  );
};
```

## Next.js Integration

```typescript
// app/liveness/page.tsx
'use client';

import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import LivenessSDK from 'advanced-liveness-sdk';

const LivenessComponent = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [sdk, setSDK] = useState<typeof LivenessSDK | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const init = async () => {
      if (!containerRef.current) return;

      const livenessSDK = new LivenessSDK({
        apiUrl: process.env.NEXT_PUBLIC_API_URL,
        uploadMode: 'direct',
      });

      livenessSDK.on('success', async (result) => {
        // Handle success, maybe redirect
        const response = await fetch('/api/liveness-result', {
          method: 'POST',
          body: JSON.stringify(result),
        });
        
        if (response.ok) {
          // Redirect to success page
          window.location.href = '/verified';
        }
      });

      await livenessSDK.initialize(containerRef.current);
      setSDK(livenessSDK);
      setLoading(false);
    };

    init();
  }, []);

  return (
    <div className="min-h-screen">
      <div ref={containerRef} className="w-full h-screen" />
    </div>
  );
};

export default LivenessComponent;
```

## TypeScript Types

```typescript
// types/liveness.ts
export interface SDKConfig {
  apiUrl?: string;
  uploadMode: 'direct' | 'callback';
  retries?: number;
  timeout?: number;
  enableActiveMode?: boolean;
  enablePassiveMode?: boolean;
  enableAntiSpoof?: boolean;
  theme?: ThemeConfig;
}

export interface ThemeConfig {
  primaryColor?: string;
  successColor?: string;
  errorColor?: string;
  borderRadius?: string;
  fontFamily?: string;
}

export interface LivenessResult {
  sessionId: string;
  success: boolean;
  livenessScore: number;
  activeScore?: number;
  passiveScore?: number;
  spoofScore?: number;
  timestamp: string;
  detailedResults?: any;
}
```

## Error Handling

```typescript
import { useEffect, useState } from 'react';
import LivenessSDK from 'advanced-liveness-sdk';

export const LivenessWithErrorHandling = () => {
  const [error, setError] = useState<any>(null);
  const [retryCount, setRetryCount] = useState(0);
  const maxRetries = 3;

  const handleError = (err: any) => {
    setError(err);

    // Auto-retry on network errors
    if (err.code === 'NETWORK_ERROR' && retryCount < maxRetries) {
      setTimeout(() => {
        setRetryCount((c) => c + 1);
        // Retry logic
      }, 2000 * Math.pow(2, retryCount));
    }
  };

  const getErrorMessage = (err: any): string => {
    switch (err.code) {
      case 'CAMERA_PERMISSION_DENIED':
        return 'Camera access denied. Please grant permission.';
      case 'FACE_NOT_DETECTED':
        return 'No face detected. Ensure good lighting and face the camera.';
      case 'NETWORK_ERROR':
        return `Network error. Attempt ${retryCount + 1} of ${maxRetries}`;
      case 'UPLOAD_FAILED':
        return 'Upload failed. Please try again.';
      default:
        return err.message || 'Verification failed';
    }
  };

  return (
    <div>
      {error && (
        <div className="error-box">
          <p>{getErrorMessage(error)}</p>
          <button onClick={() => window.location.reload()}>Retry</button>
        </div>
      )}
    </div>
  );
};
```

## Styling

```css
.liveness-container {
  width: 100%;
  max-width: 600px;
  margin: 0 auto;
  border-radius: 8px;
  overflow: hidden;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.loading {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 400px;
  background: #f5f5f5;
  font-size: 16px;
  color: #666;
}

.error-message {
  padding: 20px;
  background: #fee;
  color: #c33;
  border-radius: 4px;
  margin: 10px 0;
}

.error-message button {
  margin-top: 10px;
  padding: 8px 16px;
  background: #c33;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}

.result-container {
  text-align: center;
  padding: 40px;
  background: #fff;
}

.result-container h2 {
  margin: 0 0 20px 0;
  color: #333;
}

.result-container p {
  margin: 10px 0;
  color: #666;
}
```
