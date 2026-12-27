import { formatClockTime } from './time-format';

describe('formatClockTime', () => {
  it('formats valid ISO timestamps as 24-hour HH:MM:SS and returns fallback on invalid input', () => {
    expect(formatClockTime('2026-12-27T14:05:09Z')).toMatch(/^\d{2}:\d{2}:\d{2}$/);
    expect(formatClockTime('not-a-timestamp')).toBe('--:--:--');
    expect(formatClockTime('')).toBe('--:--:--');
  });
});
