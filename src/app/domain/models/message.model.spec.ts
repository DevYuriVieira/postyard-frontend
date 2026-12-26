import {
  MESSAGE_STATUSES,
  MessageStatus,
  canTransitionMonotonically,
  isTerminalStatus,
} from './message.model';

describe('message.model domain invariants', () => {
  it('identifies SENT as the sole terminal status', () => {
    expect(isTerminalStatus('SENT')).toBe(true);
    for (const status of MESSAGE_STATUSES.filter((item) => item !== 'SENT')) {
      expect(isTerminalStatus(status)).toBe(false);
    }
  });

  it('forbids any regression out of terminal SENT state', () => {
    for (const target of MESSAGE_STATUSES) {
      expect(canTransitionMonotonically('SENT', target, 1, 2)).toBe(false);
      expect(canTransitionMonotonically('SENT', target, 1, 1)).toBe(false);
    }
  });

  it('allows forward lifecycle transitions with non-decreasing attempt counts', () => {
    const chain: ReadonlyArray<[MessageStatus, MessageStatus, number, number]> = [
      ['QUEUED', 'PROCESSING', 0, 1],
      ['PROCESSING', 'RETRY_SCHEDULED', 1, 1],
      ['RETRY_SCHEDULED', 'QUEUED', 1, 1],
      ['QUEUED', 'PROCESSING', 1, 2],
      ['PROCESSING', 'SENT', 2, 2],
      ['PROCESSING', 'DEAD_LETTER', 3, 3],
    ];

    for (const [current, next, currentAttempts, nextAttempts] of chain) {
      expect(canTransitionMonotonically(current, next, currentAttempts, nextAttempts)).toBe(true);
    }
  });

  it('allows DEAD_LETTER -> QUEUED manual replay even when attempt count resets to 0', () => {
    expect(canTransitionMonotonically('DEAD_LETTER', 'QUEUED', 3, 0)).toBe(true);
    expect(canTransitionMonotonically('DEAD_LETTER', 'QUEUED', 3, 3)).toBe(true);
  });

  it('rejects stale out-of-order transitions when nextAttempts is lower than currentAttempts', () => {
    expect(canTransitionMonotonically('PROCESSING', 'QUEUED', 2, 1)).toBe(false);
    expect(canTransitionMonotonically('RETRY_SCHEDULED', 'PROCESSING', 2, 1)).toBe(false);
    expect(canTransitionMonotonically('DEAD_LETTER', 'PROCESSING', 3, 2)).toBe(false);
  });
});
