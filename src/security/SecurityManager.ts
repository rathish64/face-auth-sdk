/**
 * Security Manager - Phase 7
 * Cryptographic operations and payload signing
 */

import { Logger } from '@utils/logger';

export class SecurityManager {
  private logger: Logger;
  private sessionToken: string = '';
  private sharedSecret: string = '';

  constructor() {
    this.logger = Logger.getInstance();
  }

  /**
   * Generate session token
   */
  generateSessionToken(): string {
    try {
      const token = this.generateSecureString(32);
      this.sessionToken = token;

      this.logger.debug('SecurityManager', 'Session token generated', {
        token: token.substring(0, 8) + '...',
      });

      return token;
    } catch (error) {
      this.logger.error('SecurityManager', 'Failed to generate session token', error);
      throw error;
    }
  }

  /**
   * Generate cryptographic nonce
   */
  generateNonce(): string {
    try {
      const nonce = this.generateSecureString(32);

      this.logger.debug('SecurityManager', 'Nonce generated', {
        nonce: nonce.substring(0, 8) + '...',
      });

      return nonce;
    } catch (error) {
      this.logger.error('SecurityManager', 'Failed to generate nonce', error);
      throw error;
    }
  }

  /**
   * Generate secure random string
   */
  private generateSecureString(length: number): string {
    const array = new Uint8Array(length);

    if (typeof window !== 'undefined' && window.crypto) {
      window.crypto.getRandomValues(array);
    } else {
      // Fallback for non-secure environments
      for (let i = 0; i < length; i++) {
        array[i] = Math.floor(Math.random() * 256);
      }
    }

    return Array.from(array, (byte) => byte.toString(16).padStart(2, '0')).join('');
  }

  /**
   * Sign payload with HMAC-SHA256
   */
  async signPayload(payload: any, secret?: string): Promise<string> {
    try {
      const secretKey = secret || this.sharedSecret || this.generateSessionToken();
      const payloadString = JSON.stringify(payload);

      // Use Web Crypto API if available
      if (typeof window !== 'undefined' && window.crypto && window.crypto.subtle) {
        return await this.signWithWebCrypto(payloadString, secretKey);
      }

      // Fallback: simple hash
      return this.simpleSignature(payloadString, secretKey);
    } catch (error) {
      this.logger.error('SecurityManager', 'Failed to sign payload', error);
      throw error;
    }
  }

  /**
   * Sign with Web Crypto API
   */
  private async signWithWebCrypto(data: string, secret: string): Promise<string> {
    try {
      const encoder = new TextEncoder();
      const key = await window.crypto.subtle.importKey(
        'raw',
        encoder.encode(secret),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign'],
      );

      const signature = await window.crypto.subtle.sign('HMAC', key, encoder.encode(data));

      return Array.from(new Uint8Array(signature), (byte) =>
        byte.toString(16).padStart(2, '0'),
      ).join('');
    } catch (error) {
      this.logger.error('SecurityManager', 'Web Crypto signing failed', error);
      throw error;
    }
  }

  /**
   * Simple signature (fallback)
   */
  private simpleSignature(data: string, secret: string): string {
    const combined = data + secret;
    let hash = 0;

    for (let i = 0; i < combined.length; i++) {
      const char = combined.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash;
    }

    return Math.abs(hash).toString(16).padStart(16, '0');
  }

  /**
   * Generate integrity hash of payload
   */
  async generateIntegrityHash(payload: any): Promise<string> {
    try {
      const payloadString = JSON.stringify(payload);

      if (typeof window !== 'undefined' && window.crypto && window.crypto.subtle) {
        return await this.hashWithWebCrypto(payloadString);
      }

      return this.simpleHash(payloadString);
    } catch (error) {
      this.logger.error('SecurityManager', 'Failed to generate hash', error);
      throw error;
    }
  }

  /**
   * Hash with Web Crypto API
   */
  private async hashWithWebCrypto(data: string): Promise<string> {
    try {
      const encoder = new TextEncoder();
      const hashBuffer = await window.crypto.subtle.digest('SHA-256', encoder.encode(data));

      return Array.from(new Uint8Array(hashBuffer), (byte) =>
        byte.toString(16).padStart(2, '0'),
      ).join('');
    } catch (error) {
      this.logger.error('SecurityManager', 'Web Crypto hashing failed', error);
      throw error;
    }
  }

  /**
   * Simple hash (fallback)
   */
  private simpleHash(data: string): string {
    let hash = 0;

    for (let i = 0; i < data.length; i++) {
      const char = data.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash;
    }

    return Math.abs(hash).toString(16).padStart(16, '0');
  }

  /**
   * Validate signature
   */
  async validateSignature(payload: any, signature: string, secret?: string): Promise<boolean> {
    try {
      const expectedSignature = await this.signPayload(payload, secret);
      const isValid = expectedSignature === signature;

      if (!isValid) {
        this.logger.warn('SecurityManager', 'Signature validation failed', {
          expected: expectedSignature.substring(0, 8) + '...',
          received: signature.substring(0, 8) + '...',
        });
      }

      return isValid;
    } catch (error) {
      this.logger.error('SecurityManager', 'Signature validation error', error);
      return false;
    }
  }

  /**
   * Validate integrity hash
   */
  async validateIntegrity(payload: any, hash: string): Promise<boolean> {
    try {
      const expectedHash = await this.generateIntegrityHash(payload);
      const isValid = expectedHash === hash;

      if (!isValid) {
        this.logger.warn('SecurityManager', 'Integrity validation failed', {
          expected: expectedHash.substring(0, 8) + '...',
          received: hash.substring(0, 8) + '...',
        });
      }

      return isValid;
    } catch (error) {
      this.logger.error('SecurityManager', 'Integrity validation error', error);
      return false;
    }
  }

  /**
   * Create timestamp for payload
   */
  getTimestamp(): number {
    return Date.now();
  }

  /**
   * Validate timestamp (not too old)
   */
  validateTimestamp(timestamp: number, maxAge: number = 300000): boolean {
    // maxAge in milliseconds (default 5 minutes)
    const age = Date.now() - timestamp;
    return age >= 0 && age <= maxAge;
  }

  /**
   * Set shared secret
   */
  setSharedSecret(secret: string): void {
    this.sharedSecret = secret;
    this.logger.debug('SecurityManager', 'Shared secret configured');
  }

  /**
   * Get session token
   */
  getSessionToken(): string {
    return this.sessionToken;
  }

  /**
   * Reset security state
   */
  reset(): void {
    this.sessionToken = '';
    this.sharedSecret = '';
    this.logger.info('SecurityManager', 'Security state reset');
  }

  /**
   * Cleanup resources
   */
  destroy(): void {
    this.reset();
    this.logger.info('SecurityManager', 'Security manager destroyed');
  }
}

