import { describe, expect, it } from 'vitest';
import { createRng } from '../../src/core/rng';
import { ORDER_LINES } from '../../src/data/orders';
import { dailyChallenge, dayNumber } from '../../src/sim/challenge';
import { orderTier } from '../../src/sim/listening';

const on = (day: string) => dailyChallenge(day, ORDER_LINES, createRng);
const ids = (day: string): string[] => on(day).map((o) => o.line.id);
const DAY = 86_400_000;
/** Two years of days, across a leap day and both ends of the year. */
const DAYS = Array.from({ length: 730 }, (_, i) =>
  new Date(Date.UTC(2027, 6, 1) + i * DAY).toISOString().slice(0, 10),
);

describe('dailyChallenge', () => {
  it('gives an easy, a normal and a hard order by three different customers, every day', () => {
    for (const day of DAYS) {
      const c = on(day);
      expect(c.map((o) => orderTier(o.line))).toEqual([1, 2, 3]);
      expect(c.map((o) => o.tier)).toEqual([1, 2, 3]);
      expect(new Set(c.map((o) => o.customer)).size).toBe(3);
      for (const o of c) expect(ORDER_LINES[o.customer]).toContain(o.line);
    }
  });

  it('gives everybody the same three on the same day', () => {
    expect(ids('2026-12-22')).toEqual(ids('2026-12-22'));
    // Pinned: a change here changes the challenge under people who are comparing results.
    expect(ids('2026-12-22')).toMatchInlineSnapshot(`
      [
        "beryl.3",
        "mei.5",
        "dazza.4",
      ]
    `);
  });

  it('never repeats an order from the day before', () => {
    for (let i = 1; i < DAYS.length; i++) {
      const before = ids(DAYS[i - 1] as string);
      expect(ids(DAYS[i] as string).filter((id) => before.includes(id))).toEqual([]);
    }
  });

  it('gets round to every order there is', () => {
    const seen = new Set(DAYS.flatMap(ids));
    expect(seen.size).toBe(Object.values(ORDER_LINES).flat().length);
  });

  it('refuses a day that is not one', () => {
    for (const bad of ['', '2026-2-3', '2026-02-30', '2026-13-01', 'today'])
      expect(() => on(bad)).toThrow(RangeError);
    expect(dayNumber('1970-01-02')).toBe(1);
  });
});
