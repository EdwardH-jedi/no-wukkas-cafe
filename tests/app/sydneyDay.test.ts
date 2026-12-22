import { describe, expect, it } from 'vitest';
import { sydneyDay } from '../../src/app/sydneyDay';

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
