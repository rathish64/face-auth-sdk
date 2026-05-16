/**
 * Geolocation Collector - Phase 6
 * Collects and validates geolocation data
 */

import { GeolocationData, RiskAnalysis, RiskFlag, RiskFlagType } from '@sdk-types/index';
import { Logger } from '@utils/logger';
import { ErrorFactory } from '@utils/errors';

export class GeolocationCollector {
  private logger: Logger;
  private timeout: number;
  private previousLocation: GeolocationData | null = null;

  constructor(timeout: number = 10000) {
    this.logger = Logger.getInstance();
    this.timeout = timeout;
  }

  /**
   * Get current geolocation
   */
  async getLocation(): Promise<GeolocationData> {
    return new Promise((resolve, reject) => {
      try {
        if (!navigator.geolocation) {
          throw ErrorFactory.geolocationUnavailable();
        }

        const timer = setTimeout(() => {
          reject(ErrorFactory.geolocationTimeout());
        }, this.timeout);

        navigator.geolocation.getCurrentPosition(
          (position) => {
            clearTimeout(timer);

            const coords = position.coords;
            const location: GeolocationData = {
              latitude: coords.latitude,
              longitude: coords.longitude,
              accuracy: coords.accuracy,
              altitude: coords.altitude ?? undefined,
              altitudeAccuracy: coords.altitudeAccuracy ?? undefined,
              heading: coords.heading ?? undefined,
              speed: coords.speed ?? undefined,
              timestamp: position.timestamp,
              provider: 'native',
            };

            // Validate location
            if (!this.isValidLocation(location)) {
              reject(ErrorFactory.unknownError('Invalid location coordinates'));
              return;
            }

            this.previousLocation = location;

            this.logger.info('GeolocationCollector', 'Location obtained', {
              latitude: location.latitude,
              longitude: location.longitude,
              accuracy: location.accuracy,
            });

            resolve(location);
          },
          (error) => {
            clearTimeout(timer);

            if (error.code === error.PERMISSION_DENIED) {
              reject(ErrorFactory.geolocationPermissionDenied());
            } else if (error.code === error.POSITION_UNAVAILABLE) {
              reject(ErrorFactory.geolocationUnavailable());
            } else if (error.code === error.TIMEOUT) {
              reject(ErrorFactory.geolocationTimeout());
            } else {
              reject(ErrorFactory.unknownError(error.message));
            }
          },
          {
            timeout: this.timeout,
            enableHighAccuracy: true,
            maximumAge: 0, // Get fresh location
          },
        );
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Validate location coordinates
   */
  private isValidLocation(location: GeolocationData): boolean {
    // Check latitude range (-90 to 90)
    if (location.latitude < -90 || location.latitude > 90) {
      this.logger.warn('GeolocationCollector', 'Invalid latitude', {
        latitude: location.latitude,
      });
      return false;
    }

    // Check longitude range (-180 to 180)
    if (location.longitude < -180 || location.longitude > 180) {
      this.logger.warn('GeolocationCollector', 'Invalid longitude', {
        longitude: location.longitude,
      });
      return false;
    }

    // Check accuracy (should be positive)
    if (location.accuracy < 0) {
      this.logger.warn('GeolocationCollector', 'Invalid accuracy', {
        accuracy: location.accuracy,
      });
      return false;
    }

    // Check for mock location indicators
    if (this.isMockLocation(location)) {
      this.logger.warn('GeolocationCollector', 'Possible mock location detected', {
        latitude: location.latitude,
        longitude: location.longitude,
      });
      return false;
    }

    return true;
  }

  /**
   * Detect potential mock/spoofed GPS
   */
  private isMockLocation(location: GeolocationData): boolean {
    // Common mock GPS coordinates
    const mockCoordinates = [
      { lat: 0, lng: 0 }, // (0, 0)
      { lat: 37.422, lng: -122.084 }, // Google HQ
      { lat: 1, lng: 1 }, // Simple coordinates
    ];

    // Check for exact matches with known mock locations
    for (const mock of mockCoordinates) {
      if (Math.abs(location.latitude - mock.lat) < 0.0001 &&
          Math.abs(location.longitude - mock.lng) < 0.0001) {
        return true;
      }
    }

    // Check for unrealistic speed (> 2000 km/h)
    if (location.speed && location.speed > 555) {
      // 555 m/s ≈ 2000 km/h
      return true;
    }

    // Check for rapid large distance changes (impossible travel)
    if (this.previousLocation) {
      const distance = this.haversineDistance(
        this.previousLocation,
        location,
      );
      const timeDiff = (location.timestamp - this.previousLocation.timestamp) / 1000; // seconds

      // Calculate speed (distance in km / time in hours)
      const speedKmh = (distance / (timeDiff / 3600));

      // Impossible if traveling > 900 km/h (typical plane speed)
      if (speedKmh > 900) {
        this.logger.warn('GeolocationCollector', 'Impossible travel detected', {
          distance,
          time: timeDiff,
          speedKmh,
        });
        return true;
      }
    }

    return false;
  }

  /**
   * Calculate distance between coordinates (Haversine formula)
   */
  private haversineDistance(loc1: GeolocationData, loc2: GeolocationData): number {
    const R = 6371; // Earth radius in km
    const dLat = ((loc2.latitude - loc1.latitude) * Math.PI) / 180;
    const dLng = ((loc2.longitude - loc1.longitude) * Math.PI) / 180;

    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((loc1.latitude * Math.PI) / 180) *
        Math.cos((loc2.latitude * Math.PI) / 180) *
        Math.sin(dLng / 2) *
        Math.sin(dLng / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  /**
   * Analyze location-based risks
   */
  analyzeRisk(location: GeolocationData): RiskAnalysis {
    const flags: RiskFlag[] = [];
    let riskScore = 0;

    // Check for mock location
    if (this.isMockLocation(location)) {
      flags.push({
        type: RiskFlagType.LOCATION_SPOOFING,
        severity: 'high',
        description: 'Mock or spoofed GPS detected',
      });
      riskScore += 0.3;
    }

    // Check accuracy (very high accuracy can indicate spoofing)
    if (location.accuracy < 5) {
      flags.push({
        type: RiskFlagType.LOCATION_SPOOFING,
        severity: 'medium',
        description: 'Unusually high accuracy - possible spoofing',
      });
      riskScore += 0.1;
    }

    // Check timezone consistency
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const timezoneOffset = new Date().getTimezoneOffset();
    const expectedOffset = this.getTimeZoneOffset(location.longitude);

    if (Math.abs(timezoneOffset - expectedOffset) > 60) {
      flags.push({
        type: RiskFlagType.TIMEZONE_MISMATCH,
        severity: 'medium',
        description: 'Timezone mismatch with geolocation',
      });
      riskScore += 0.15;
    }

    // Check for impossible travel
    if (this.previousLocation) {
      const distance = this.haversineDistance(this.previousLocation, location);
      const timeDiff = (location.timestamp - this.previousLocation.timestamp) / 1000;
      const speedKmh = distance / (timeDiff / 3600);

      if (speedKmh > 900) {
        flags.push({
          type: RiskFlagType.IMPOSSIBLE_TRAVEL,
          severity: 'critical',
          description: `Impossible travel detected: ${speedKmh.toFixed(0)} km/h`,
        });
        riskScore += 0.4;
      }
    }

    return {
      riskScore: Math.min(1, riskScore),
      vpnDetected: false, // Will be enhanced in Phase 7
      proxyDetected: false,
      mockLocationSuspected: this.isMockLocation(location),
      timezoneMismatch: Math.abs(timezoneOffset - expectedOffset) > 60,
      rapidLocationChange: false,
      suspiciousGeolocation: flags.length > 0,
      flags,
    };
  }

  /**
   * Get expected timezone offset for longitude
   */
  private getTimeZoneOffset(longitude: number): number {
    // Rough estimate: each 15 degrees = 1 hour
    // Longitude from -180 to 180
    const estimatedOffset = (longitude / 15) * 60;
    return Math.round(estimatedOffset);
  }

  /**
   * Get previous location
   */
  getPreviousLocation(): GeolocationData | null {
    return this.previousLocation;
  }

  /**
   * Reset collector
   */
  reset(): void {
    this.previousLocation = null;
    this.logger.info('GeolocationCollector', 'Collector reset');
  }

  /**
   * Cleanup resources
   */
  destroy(): void {
    this.reset();
    this.logger.info('GeolocationCollector', 'Geolocation collector destroyed');
  }
}

