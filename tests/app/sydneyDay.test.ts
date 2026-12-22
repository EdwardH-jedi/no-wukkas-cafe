import { describe, expect, it } from 'vitest';
import { dayLabel, nextDayStart, sydneyDay } from '../../src/app/sydneyDay';

describe('nextDayStart', () => {
  it('is the very moment the day turns over, all year and when the clocks change', () => {
    for (let t = Date.UTC(2026, 0, 1); t < Date.UTC(2027, 0, 2); t += 86_400_000) {
      const day = sydneyDay(new Date(t));
      const next = nextDayStart(day);
      expect(sydneyDay(new Date(next - 1))).toBe(day);
      expect(sydneyDay(new Date(next))).not.toBe(day);
    }
  });
});

describe('dayLabel', () => {
  it('names the day itself, whatever the time zone here', () => {
    expect(dayLabel('2026-12-22')).toBe('Tue 22 Dec 2026');
    expect(dayLabel('2027-01-01')).toBe('Fri 1 Jan 2027');
  });
});

describe('sydneyDay', () => {
  it('turns over at midnight in Sydney, in summer time and out of it', () => {
    expect(sydneyDay(new Date('2026-12-21T12:59:59Z'))).toBe('2026-12-21'); // UTC+11
    expect(sydneyDay(new Date('2026-12-21T13:00:00Z'))).toBe('2026-12-22');
    expect(sydneyDay(new Date('2026-07-01T13:59:59Z'))).toBe('2026-07-01'); // UTC+10
    expect(sydneyDay(new Date('2026-07-01T14:00:00Z'))).toBe('2026-07-02');
  });

  it('pads the month and the day', () => {
    expect(sydneyDay(new Date('2027-01-02T03:00:00Z'))).toBe('2027-01-02');
  });
});
