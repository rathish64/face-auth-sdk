/**
 * Active Liveness Detection - Phase 3
 * Challenge-response based liveness detection
 */

import {
  ActiveLivenessResult,
  Challenge,
  ChallengeResult,
  FaceLandmarks,
  ChallengeType,
} from '@sdk-types/index';
import { Logger } from '@utils/logger';
import { ErrorFactory } from '@utils/errors';
import { ChallengeGenerator } from './ChallengeGenerator';
import { ActionDetector, ActionResult } from './ActionDetector';

export class ActiveLivenessDetector {
  private logger: Logger;
  private challengeGenerator: ChallengeGenerator;
  private actionDetector: ActionDetector;
  private challengeResults: ChallengeResult[] = [];
  private currentChallenge: Challenge | null = null;
  private confidenceThreshold: number = 0.7;

  constructor(
    challengeCount: number = 3,
    challengeTimeout: number = 10000,
    confidenceThreshold: number = 0.7,
  ) {
    this.logger = Logger.getInstance();
    this.challengeGenerator = new ChallengeGenerator(challengeCount, challengeTimeout);
    this.actionDetector = new ActionDetector();
    this.confidenceThreshold = confidenceThreshold;
  }

  /**
   * Start active liveness detection
   */
  async start(): Promise<ActiveLivenessResult> {
    try {
      this.logger.info('ActiveLivenessDetector', 'Starting active liveness detection');

      // Generate challenge sequence
      const challenges = this.challengeGenerator.generateSequence();

      if (challenges.length === 0) {
        throw ErrorFactory.unknownError('No challenges generated');
      }

      // Process each challenge
      for (const challenge of challenges) {
        // This would be called during the main verification loop
        // For now, we prepare the state
        this.currentChallenge = challenge;
      }

      // Return result with pending challenges
      return {
        passed: false, // Will be updated as challenges are completed
        challenges: [],
        confidence: 0,
        timestamp: Date.now(),
      };
    } catch (error) {
      this.logger.error('ActiveLivenessDetector', 'Failed to start', error);
      throw error;
    }
  }

  /**
   * Get next challenge
   */
  getNextChallenge(): Challenge | null {
    const challenge = this.challengeGenerator.getNextChallenge();
    if (challenge) {
      this.currentChallenge = challenge;
      this.logger.info('ActiveLivenessDetector', 'Challenge issued', {
        type: challenge.type,
        sequence: challenge.sequenceNumber,
      });
    }
    return challenge;
  }

  /**
   * Detect action for current challenge
   */
  detectAction(landmarks: FaceLandmarks): ActionResult | null {
    if (!this.currentChallenge) {
      return null;
    }

    const actionResult = this.actionDetector.detectAction(landmarks, this.currentChallenge.type);

    return actionResult;
  }

  /**
   * Validate challenge completion
   */
  validateChallenge(actionResult: ActionResult): { passed: boolean; confidence: number } {
    if (!this.currentChallenge) {
      return { passed: false, confidence: 0 };
    }

    // Check if action detected with sufficient confidence
    const passed = actionResult.detected && actionResult.confidence >= this.confidenceThreshold;
    const confidence = actionResult.confidence;

    if (passed) {
      // Record successful challenge
      const challengeResult: ChallengeResult = {
        challenge: this.currentChallenge,
        completed: true,
        confidence,
        actionDetected: true,
        duration: Date.now() - this.currentChallenge.timestamp,
        replayScore: this.calculateReplayScore(
          this.currentChallenge,
          Date.now() - this.currentChallenge.timestamp,
        ),
      };

      this.challengeResults.push(challengeResult);

      this.logger.info('ActiveLivenessDetector', 'Challenge passed', {
        type: this.currentChallenge.type,
        confidence,
        duration: challengeResult.duration,
      });
    }

    return { passed, confidence };
  }

  /**
   * Check if challenge is expired
   */
  isChallengeExpired(): boolean {
    if (!this.currentChallenge) return false;
    return this.challengeGenerator.isChallengeExpired(this.currentChallenge);
  }

  /**
   * Get complete result
   */
  getResult(): ActiveLivenessResult {
    const allPassed =
      this.challengeResults.length === this.challengeGenerator.getTotalChallenges() &&
      this.challengeResults.every((r) => r.completed);

    const avgConfidence =
      this.challengeResults.length > 0
        ? this.challengeResults.reduce((sum, r) => sum + r.confidence, 0) /
          this.challengeResults.length
        : 0;

    const avgReplayScore =
      this.challengeResults.length > 0
        ? this.challengeResults.reduce((sum, r) => sum + r.replayScore, 0) /
          this.challengeResults.length
        : 0;

    const result: ActiveLivenessResult = {
      passed: allPassed,
      challenges: [...this.challengeResults],
      confidence: avgConfidence,
      timestamp: Date.now(),
    };

    this.logger.info('ActiveLivenessDetector', 'Liveness result', {
      passed: result.passed,
      confidence: result.confidence,
      replayScore: avgReplayScore,
      completedChallenges: this.challengeResults.length,
      totalChallenges: this.challengeGenerator.getTotalChallenges(),
    });

    return result;
  }

  /**
   * Get progress (0-100)
   */
  getProgress(): number {
    return this.challengeGenerator.getProgress();
  }

  /**
   * Get instruction for current challenge
   */
  getInstruction(): string {
    if (!this.currentChallenge) return '';
    return this.challengeGenerator.getInstruction(this.currentChallenge.type);
  }

  /**
   * Calculate replay attack score (0-1, where 1 = likely replay)
   */
  private calculateReplayScore(challenge: Challenge, actionDuration: number): number {
    // Typical actions take 200-800ms
    // Too fast or too slow indicates possible replay
    const minDuration = 100;
    const maxDuration = 2000;
    const optimalMin = 200;
    const optimalMax = 800;

    if (actionDuration < minDuration || actionDuration > maxDuration) {
      return 0.9; // Very likely replay
    }

    if (actionDuration >= optimalMin && actionDuration <= optimalMax) {
      return 0.0; // Natural timing
    }

    // Linear interpolation for border cases
    if (actionDuration < optimalMin) {
      return 1 - actionDuration / optimalMin;
    } else {
      return (actionDuration - optimalMax) / (maxDuration - optimalMax);
    }
  }

  /**
   * Reset detector
   */
  reset(): void {
    this.challengeGenerator.reset();
    this.actionDetector.reset();
    this.challengeResults = [];
    this.currentChallenge = null;
    this.logger.info('ActiveLivenessDetector', 'Detector reset');
  }

  /**
   * Cleanup resources
   */
  destroy(): void {
    this.reset();
    this.logger.info('ActiveLivenessDetector', 'Detector destroyed');
  }
}

