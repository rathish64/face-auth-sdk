/**
 * Network & Device Metadata Collector - Phase 6
 * Collects device fingerprinting and network metadata
 */

import { DeviceFingerprint, NetworkMetadata } from '@sdk-types/index';
import { Logger } from '@utils/logger';

export class NetworkMetadataCollector {
  private logger: Logger;
  private ipResolverUrl: string | null = null;
  private cachedIP: string | null = null;
  private cachedFingerprint: DeviceFingerprint | null = null;

  constructor(ipResolverUrl?: string) {
    this.logger = Logger.getInstance();
    this.ipResolverUrl = ipResolverUrl || null;
  }

  /**
   * Get network metadata
   */
  async getNetworkMetadata(): Promise<NetworkMetadata> {
    try {
      const ipAddress = await this.getPublicIP();
      const userAgent = navigator.userAgent;
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const language = navigator.language || 'en-US';

      const metadata: NetworkMetadata = {
        ipAddress,
        ipVersion: this.getIPVersion(ipAddress),
        userAgent,
        timezone,
        language,
      };

      this.logger.info('NetworkMetadataCollector', 'Network metadata collected', {
        ipAddress: this.maskIP(ipAddress),
        timezone,
        language,
      });

      return metadata;
    } catch (error) {
      this.logger.error('NetworkMetadataCollector', 'Failed to collect network metadata', error);
      throw error;
    }
  }

  /**
   * Get public IP address
   */
  private async getPublicIP(): Promise<string> {
    try {
      // Use cached IP if available
      if (this.cachedIP) {
        return this.cachedIP;
      }

      // Try custom resolver first
      if (this.ipResolverUrl) {
        try {
          const response = await fetch(this.ipResolverUrl, { method: 'GET' });
          const data = await response.json();
          this.cachedIP = data.ip || data.ipAddress || '';

          if (this.cachedIP) {
            return this.cachedIP;
          }
        } catch (error) {
          this.logger.warn('NetworkMetadataCollector', 'Custom IP resolver failed', error);
        }
      }

      // Try public IP APIs (fallback)
      const ipApis = [
        'https://api.ipify.org?format=json',
        'https://api.ipstack.com/check?access_key=check',
        'https://jsonip.com',
      ];

      for (const api of ipApis) {
        try {
          const response = await fetch(api, {
            method: 'GET',
            mode: 'cors',
          });

          if (response.ok) {
            const data = await response.json();
            this.cachedIP = data.ip || data.query || '';

            if (this.cachedIP) {
              this.logger.debug('NetworkMetadataCollector', 'IP retrieved', {
                ip: this.maskIP(this.cachedIP),
                source: api,
              });
              return this.cachedIP;
            }
          }
        } catch (error) {
          // Try next API
          continue;
        }
      }

      // Fallback: unknown IP
      return 'unknown';
    } catch (error) {
      this.logger.error('NetworkMetadataCollector', 'Failed to get public IP', error);
      return 'unknown';
    }
  }

  /**
   * Get IP version (IPv4 or IPv6)
   */
  private getIPVersion(ip: string): 'IPv4' | 'IPv6' {
    if (ip.includes(':')) {
      return 'IPv6';
    }
    return 'IPv4';
  }

  /**
   * Mask IP for logging (privacy)
   */
  private maskIP(ip: string): string {
    if (ip === 'unknown') return ip;

    if (ip.includes(':')) {
      // IPv6: mask last 64 bits
      const parts = ip.split(':');
      return parts.slice(0, 4).join(':') + ':****:****:****:****';
    } else {
      // IPv4: mask last octet
      const parts = ip.split('.');
      return parts.slice(0, 3).join('.') + '.***';
    }
  }

  /**
   * Get device fingerprint
   */
  getDeviceFingerprint(): DeviceFingerprint {
    try {
      // Return cached if available
      if (this.cachedFingerprint) {
        return this.cachedFingerprint;
      }

      const fingerprint: DeviceFingerprint = {
        fingerprint: this.generateFingerprint(),
        platform: navigator.platform || 'unknown',
        screenResolution: `${window.screen.width}x${window.screen.height}`,
        hardwareConcurrency: navigator.hardwareConcurrency || 1,
        maxTouchPoints: navigator.maxTouchPoints || 0,
        canvasFp: this.getCanvasFingerprint(),
        webglFp: this.getWebGLFingerprint(),
        mediaDevices: this.getMediaDeviceInfo(),
      };

      this.cachedFingerprint = fingerprint;

      this.logger.info('NetworkMetadataCollector', 'Device fingerprint generated', {
        platform: fingerprint.platform,
        screenResolution: fingerprint.screenResolution,
        hardwareConcurrency: fingerprint.hardwareConcurrency,
      });

      return fingerprint;
    } catch (error) {
      this.logger.error('NetworkMetadataCollector', 'Failed to generate fingerprint', error);
      throw error;
    }
  }

  /**
   * Generate base fingerprint from user agent and platform
   */
  private generateFingerprint(): string {
    const data = `${navigator.userAgent}|${navigator.platform}|${navigator.language}`;
    return this.simpleHash(data);
  }

  /**
   * Get canvas fingerprint
   */
  private getCanvasFingerprint(): string {
    try {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');

      if (!ctx) return 'unavailable';

      canvas.width = 280;
      canvas.height = 60;

      ctx.textBaseline = 'top';
      ctx.font = '14px Arial';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#f60';
      ctx.fillRect(125, 1, 62, 20);
      ctx.fillStyle = '#069';
      ctx.fillText('Advanced Liveness SDK', 2, 15);
      ctx.fillStyle = 'rgba(102, 204, 0, 0.7)';
      ctx.fillText('Advanced Liveness SDK', 4, 17);

      return this.simpleHash(canvas.toDataURL());
    } catch (error) {
      this.logger.debug('NetworkMetadataCollector', 'Canvas fingerprinting failed', error);
      return 'unavailable';
    }
  }

  /**
   * Get WebGL fingerprint
   */
  private getWebGLFingerprint(): string {
    try {
      const canvas = document.createElement('canvas');
      const gl =
        (canvas.getContext('webgl') as WebGLRenderingContext | WebGL2RenderingContext | null) ||
        (canvas.getContext('webgl2') as WebGLRenderingContext | WebGL2RenderingContext | null) ||
        (canvas.getContext('experimental-webgl') as WebGLRenderingContext | WebGL2RenderingContext | null);

      if (!gl) return 'unavailable';

      const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
      const vendor = debugInfo ? gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL) : 'unknown';
      const renderer = debugInfo
        ? gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)
        : 'unknown';

      const data = `${vendor}|${renderer}`;
      return this.simpleHash(data);
    } catch (error) {
      this.logger.debug('NetworkMetadataCollector', 'WebGL fingerprinting failed', error);
      return 'unavailable';
    }
  }

  /**
   * Get media device information
   */
  private getMediaDeviceInfo(): any[] {
    try {
      const devices: any[] = [];

      if ('mediaDevices' in navigator && typeof navigator.mediaDevices.enumerateDevices === 'function') {
        // Note: This is async, but we'll approximate for sync fingerprinting
        // Real implementation would be async
        return [];
      }

      return devices;
    } catch (error) {
      this.logger.debug('NetworkMetadataCollector', 'Media device enumeration failed', error);
      return [];
    }
  }

  /**
   * Simple hash function for fingerprinting
   */
  private simpleHash(str: string): string {
    let hash = 0;

    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash; // Convert to 32bit integer
    }

    return Math.abs(hash).toString(16);
  }

  /**
   * Get system details
   */
  getSystemDetails(): Record<string, any> {
    return {
      userAgent: navigator.userAgent,
      platform: navigator.platform,
      language: navigator.language,
      languages: (navigator as any).languages || [navigator.language],
      hardwareConcurrency: navigator.hardwareConcurrency,
      deviceMemory: (navigator as any).deviceMemory,
      screen: {
        width: window.screen.width,
        height: window.screen.height,
        colorDepth: window.screen.colorDepth,
        pixelDepth: window.screen.pixelDepth,
      },
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      cookieEnabled: navigator.cookieEnabled,
      doNotTrack: (navigator as any).doNotTrack,
    };
  }

  /**
   * Clear cached data
   */
  clearCache(): void {
    this.cachedIP = null;
    this.cachedFingerprint = null;
    this.logger.info('NetworkMetadataCollector', 'Cache cleared');
  }

  /**
   * Reset collector
   */
  reset(): void {
    this.clearCache();
    this.logger.info('NetworkMetadataCollector', 'Collector reset');
  }

  /**
   * Cleanup resources
   */
  destroy(): void {
    this.reset();
    this.logger.info('NetworkMetadataCollector', 'Network collector destroyed');
  }
}

