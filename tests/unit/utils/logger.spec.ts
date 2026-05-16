/**
 * Unit Tests - Logger
 */

import { Logger } from '@utils/logger';

describe('Logger', () => {
  let logger: Logger;

  beforeEach(() => {
    logger = Logger.getInstance();
    jest.spyOn(console, 'log').mockImplementation();
    jest.spyOn(console, 'warn').mockImplementation();
    jest.spyOn(console, 'error').mockImplementation();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('getInstance', () => {
    it('returns singleton instance', () => {
      const logger1 = Logger.getInstance();
      const logger2 = Logger.getInstance();
      expect(logger1).toBe(logger2);
    });
  });

  describe('log methods', () => {
    it('logs debug messages', () => {
      logger.debug('Test', 'Debug message');
      expect(console.log).toHaveBeenCalled();
    });

    it('logs info messages', () => {
      logger.info('Test', 'Info message');
      expect(console.log).toHaveBeenCalled();
    });

    it('logs warn messages', () => {
      logger.warn('Test', 'Warning message');
      expect(console.warn).toHaveBeenCalled();
    });

    it('logs error messages', () => {
      logger.error('Test', 'Error message', new Error('test'));
      expect(console.error).toHaveBeenCalled();
    });
  });

  describe('debug mode', () => {
    it('enables/disables debug logging', () => {
      logger.setDebug(true);
      logger.debug('Test', 'Message');
      expect(console.log).toHaveBeenCalled();

      jest.clearAllMocks();
      logger.setDebug(false);
      logger.debug('Test', 'Message');
      expect(console.log).not.toHaveBeenCalled();
    });
  });

  describe('log export', () => {
    it('exports logs as array', () => {
      logger.info('Test', 'Message 1');
      logger.info('Test', 'Message 2');

      const logs = logger.exportLogs();
      expect(Array.isArray(logs)).toBe(true);
      expect(logs.length).toBeGreaterThan(0);
    });

    it('clears logs', () => {
      logger.info('Test', 'Message');
      logger.clearLogs();
      const logs = logger.exportLogs();
      expect(logs.length).toBe(0);
    });
  });
});
