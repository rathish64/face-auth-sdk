/**
 * Challenge Generator - Phase 3
 * Generates random challenge sequences for active liveness detection
 */

import { Challenge, ChallengeType } from '@sdk-types/index';
import { Logger } from '@utils/logger';

export class ChallengeGenerator {
  private logger: Logger;
  private challengeCount: number;
  private challengeTimeout: number;
  private generatedChallenges: Challenge[] = [];
  private currentIndex: number = 0;

  // Challenge types with equal distribution
  private readonly ALL_CHALLENGES: ChallengeType[] = [
    ChallengeType.BLINK,
    ChallengeType.SMILE,
    ChallengeType.HEAD_LEFT,
    ChallengeType.HEAD_RIGHT,
    ChallengeType.LOOK_UP,
    ChallengeType.LOOK_DOWN,
    ChallengeType.NOD,
    ChallengeType.MOUTH_OPEN,
  ];

  // Challenge instructions
  private readonly INSTRUCTIONS: Record<ChallengeType, string> = {
    [ChallengeType.BLINK]: 'Blink your eyes',
    [ChallengeType.SMILE]: 'Smile at the camera',
    [ChallengeType.HEAD_LEFT]: 'Turn your head left',
    [ChallengeType.HEAD_RIGHT]: 'Turn your head right',
    [ChallengeType.LOOK_UP]: 'Look up',
    [ChallengeType.LOOK_DOWN]: 'Look down',
    [ChallengeType.NOD]: 'Nod your head',
    [ChallengeType.MOUTH_OPEN]: 'Open your mouth',
  };

  constructor(challengeCount: number = 3, challengeTimeout: number = 10000) {
    this.logger = Logger.getInstance();
    this.challengeCount = Math.max(1, Math.min(10, challengeCount));
    this.challengeTimeout = challengeTimeout;
  }

  /**
   * Generate a random sequence of challenges
   */
  generateSequence(): Challenge[] {
    try {
      this.generatedChallenges = [];
      this.currentIndex = 0;

      // Get random challenges without repetition
      const selectedChallenges = this.getRandomChallenges(this.challengeCount);

      // Create challenge objects
      selectedChallenges.forEach((type, index) => {
        const challenge: Challenge = {
          id: this.generateChallengeId(),
          type,
          sequenceNumber: index + 1,
          totalSequence: this.challengeCount,
          duration: this.challengeTimeout,
          timestamp: Date.now(),
          nonce: this.generateNonce(),
        };

        this.generatedChallenges.push(challenge);
      });

      this.logger.info('ChallengeGenerator', 'Challenge sequence generated', {
        count: this.generatedChallenges.length,
        challenges: this.generatedChallenges.map((c) => ({
          sequence: c.sequenceNumber,
          type: c.type,
          nonce: c.nonce.substring(0, 8) + '...',
        })),
      });

      return [...this.generatedChallenges];
    } catch (error) {
      this.logger.error('ChallengeGenerator', 'Failed to generate challenges', error);
      throw error;
    }
  }

  /**
   * Get next challenge
   */
  getNextChallenge(): Challenge | null {
    if (this.currentIndex >= this.generatedChallenges.length) {
      return null;
    }

    const challenge = this.generatedChallenges[this.currentIndex];
    this.currentIndex++;

    this.logger.debug('ChallengeGenerator', 'Next challenge', {
      sequence: challenge.sequenceNumber,
      type: challenge.type,
    });

    return challenge;
  }

  /**
   * Get current challenge
   */
  getCurrentChallenge(): Challenge | null {
    if (this.currentIndex === 0 || this.currentIndex > this.generatedChallenges.length) {
      return null;
    }
    return this.generatedChallenges[this.currentIndex - 1];
  }

  /**
   * Check if all challenges completed
   */
  isComplete(): boolean {
    return this.currentIndex >= this.generatedChallenges.length && this.generatedChallenges.length > 0;
  }

  /**
   * Get progress (0-100)
   */
  getProgress(): number {
    if (this.generatedChallenges.length === 0) return 0;
    return Math.round((this.currentIndex / this.generatedChallenges.length) * 100);
  }

  /**
   * Get instruction for challenge type
   */
  getInstruction(type: ChallengeType): string {
    return this.INSTRUCTIONS[type] || 'Complete the action';
  }

  /**
   * Validate challenge is not expired
   */
  isChallengeExpired(challenge: Challenge): boolean {
    const elapsed = Date.now() - challenge.timestamp;
    return elapsed > challenge.duration;
  }

  /**
   * Reset sequence
   */
  reset(): void {
    this.generatedChallenges = [];
    this.currentIndex = 0;
    this.logger.info('ChallengeGenerator', 'Challenge sequence reset');
  }

  /**
   * Get random challenges without repetition
   */
  private getRandomChallenges(count: number): ChallengeType[] {
    const shuffled = [...this.ALL_CHALLENGES].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, Math.min(count, this.ALL_CHALLENGES.length));
  }

  /**
   * Generate unique challenge ID
   */
  private generateChallengeId(): string {
    return `challenge_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Generate cryptographic nonce
   */
  private generateNonce(): string {
    const array = new Uint8Array(32);
    if (typeof window !== 'undefined' && window.crypto) {
      window.crypto.getRandomValues(array);
    } else {
      // Fallback for environments without crypto
      for (let i = 0; i < array.length; i++) {
        array[i] = Math.floor(Math.random() * 256);
      }
    }
    return Array.from(array, (byte) => byte.toString(16).padStart(2, '0')).join('');
  }

  /**
   * Get total challenges
   */
  getTotalChallenges(): number {
    return this.generatedChallenges.length;
  }

  /**
   * Get completed challenges
   */
  getCompletedChallenges(): number {
    return Math.max(0, this.currentIndex - 1);
  }
}

