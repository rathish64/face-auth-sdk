# Angular Integration Example - Advanced Liveness SDK

## Installation

```bash
npm install advanced-liveness-sdk
```

## Service

```typescript
// services/liveness.service.ts
import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import LivenessSDK from 'advanced-liveness-sdk';

export interface LivenessState {
  initialized: boolean;
  loading: boolean;
  error: string | null;
  result: any;
  progress: number;
}

@Injectable({
  providedIn: 'root',
})
export class LivenessService {
  private sdk: typeof LivenessSDK | null = null;
  private state$ = new BehaviorSubject<LivenessState>({
    initialized: false,
    loading: false,
    error: null,
    result: null,
    progress: 0,
  });

  constructor() {
    this.initializeSDK();
  }

  private async initializeSDK() {
    try {
      this.sdk = new LivenessSDK({
        apiUrl: '/api/verify-liveness',
        uploadMode: 'direct',
        enableActiveMode: true,
        enableAntiSpoof: true,
      });

      this.sdk.on('progress', (event) => {
        this.updateState({ progress: event.progress });
      });

      this.sdk.on('error', (error) => {
        this.updateState({ error: error.message, loading: false });
      });

      this.sdk.on('success', (result) => {
        this.updateState({ result, loading: false });
      });

      this.updateState({ initialized: true });
    } catch (error: any) {
      this.updateState({ error: error.message });
    }
  }

  private updateState(partial: Partial<LivenessState>) {
    const current = this.state$.value;
    this.state$.next({ ...current, ...partial });
  }

  getState(): Observable<LivenessState> {
    return this.state$.asObservable();
  }

  async initialize(containerId: string): Promise<void> {
    if (!this.sdk) throw new Error('SDK not initialized');
    const container = document.getElementById(containerId);
    if (!container) throw new Error('Container not found');
    await this.sdk.initialize(container);
  }

  async start(): Promise<void> {
    if (!this.sdk) throw new Error('SDK not initialized');
    this.updateState({ loading: true });
    await this.sdk.start();
  }

  reset(): void {
    this.state$.next({
      initialized: true,
      loading: false,
      error: null,
      result: null,
      progress: 0,
    });
  }

  ngOnDestroy(): void {
    if (this.sdk) {
      this.sdk.cleanup();
    }
  }
}
```

## Component

```typescript
// components/liveness/liveness.component.ts
import { Component, OnInit, ViewChild, ElementRef } from '@angular/core';
import { LivenessService } from '../../services/liveness.service';

@Component({
  selector: 'app-liveness',
  template: `
    <div class="liveness-wrapper">
      <div *ngIf="(state$ | async) as state">
        <!-- Loading State -->
        <div *ngIf="state.loading && !state.result" class="loading">
          <div class="spinner"></div>
          <p>Verifying liveness... {{ state.progress }}%</p>
        </div>

        <!-- Error State -->
        <div *ngIf="state.error" class="error">
          <p>{{ state.error }}</p>
          <button (click)="retry()">Retry</button>
        </div>

        <!-- Camera Container -->
        <div
          *ngIf="state.initialized && !state.result && !state.error"
          #livenessContainer
          class="liveness-container"
        ></div>

        <!-- Success State -->
        <div *ngIf="state.result && state.result.success" class="success">
          <h2>Verification Successful</h2>
          <p>Score: {{ (state.result.livenessScore * 100) | number: '1.0-0' }}%</p>
          <button (click)="proceed()">Continue</button>
        </div>

        <!-- Failed State -->
        <div *ngIf="state.result && !state.result.success" class="failed">
          <h2>Verification Failed</h2>
          <p>{{ state.result.message }}</p>
          <button (click)="retry()">Try Again</button>
        </div>
      </div>
    </div>
  `,
  styleUrls: ['./liveness.component.css'],
})
export class LivenessComponent implements OnInit {
  @ViewChild('livenessContainer') containerRef!: ElementRef;

  state$ = this.livenessService.getState();

  constructor(private livenessService: LivenessService) {}

  async ngOnInit() {
    await this.initializeLiveness();
  }

  private async initializeLiveness() {
    try {
      await this.livenessService.initialize('liveness-container');
      await this.livenessService.start();
    } catch (error) {
      console.error('Initialization failed:', error);
    }
  }

  retry() {
    this.livenessService.reset();
    this.initializeLiveness();
  }

  proceed() {
    // Navigate to next step
    window.location.href = '/verified';
  }
}
```

## Module Setup

```typescript
// app.module.ts
import { NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { LivenessComponent } from './components/liveness/liveness.component';
import { LivenessService } from './services/liveness.service';

@NgModule({
  declarations: [LivenessComponent],
  imports: [BrowserModule],
  providers: [LivenessService],
  bootstrap: [LivenessComponent],
})
export class AppModule {}
```

## Standalone Component

```typescript
// components/liveness-standalone.component.ts
import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { LivenessService } from '../../services/liveness.service';

@Component({
  selector: 'app-liveness-standalone',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="container">
      <h1>Face Liveness Verification</h1>
      <div #livenessContainer id="liveness-container"></div>
      <div *ngIf="error" class="error">{{ error }}</div>
    </div>
  `,
})
export class LivenessStandaloneComponent implements OnInit {
  error: string | null = null;

  constructor(private livenessService: LivenessService) {}

  async ngOnInit() {
    try {
      await this.livenessService.initialize('liveness-container');
      await this.livenessService.start();
    } catch (err: any) {
      this.error = err.message;
    }
  }
}
```

## HTTP Interceptor for Auth

```typescript
// interceptors/liveness-auth.interceptor.ts
import { Injectable } from '@angular/core';
import {
  HttpRequest,
  HttpHandler,
  HttpEvent,
  HttpInterceptor,
} from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable()
export class LivenessAuthInterceptor implements HttpInterceptor {
  intercept(
    request: HttpRequest<unknown>,
    next: HttpHandler
  ): Observable<HttpEvent<unknown>> {
    if (request.url.includes('/verify-liveness')) {
      // Add custom headers for liveness verification
      const modified = request.clone({
        setHeaders: {
          'X-Liveness-Session': this.generateSessionId(),
          'X-Liveness-Timestamp': new Date().toISOString(),
        },
      });
      return next.handle(modified);
    }
    return next.handle(request);
  }

  private generateSessionId(): string {
    return 'session-' + Math.random().toString(36).substr(2, 9);
  }
}
```

## Styles

```css
/* liveness.component.css */
.liveness-wrapper {
  width: 100%;
  max-width: 600px;
  margin: 0 auto;
  padding: 20px;
}

.liveness-container {
  width: 100%;
  height: 600px;
  border-radius: 8px;
  overflow: hidden;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 400px;
  background: #f9f9f9;
  border-radius: 8px;
}

.spinner {
  width: 40px;
  height: 40px;
  border: 4px solid #e0e0e0;
  border-top-color: #007aff;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.error {
  padding: 20px;
  background: #fee;
  border: 1px solid #fcc;
  border-radius: 8px;
  color: #c33;
  margin: 20px 0;
}

.error button {
  margin-top: 10px;
  padding: 8px 16px;
  background: #c33;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}

.success {
  padding: 40px;
  background: #f0f9ff;
  border: 1px solid #bae6fd;
  border-radius: 8px;
  text-align: center;
  color: #0369a1;
}

.success button {
  margin-top: 20px;
  padding: 10px 24px;
  background: #0369a1;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}

.failed {
  padding: 40px;
  background: #fef2f2;
  border: 1px solid #fecaca;
  border-radius: 8px;
  text-align: center;
  color: #dc2626;
}

.failed button {
  margin-top: 20px;
  padding: 10px 24px;
  background: #dc2626;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}
```

## Route Guard

```typescript
// guards/liveness.guard.ts
import { Injectable } from '@angular/core';
import { CanActivate, Router } from '@angular/router';
import { LivenessService } from '../services/liveness.service';

@Injectable({
  providedIn: 'root',
})
export class LivenessGuard implements CanActivate {
  constructor(
    private livenessService: LivenessService,
    private router: Router
  ) {}

  canActivate(): boolean {
    return this.livenessService.getState().pipe(
      map((state) => {
        if (state.result?.success) {
          return true;
        }
        this.router.navigate(['/liveness']);
        return false;
      })
    );
  }
}
```
