import { describe, expect, it } from 'vitest';
import { createRng } from '../../src/core/rng';
import { ORDER_LINES } from '../../src/data/orders';
import { dailyChallenge } from '../../src/sim/challenge';
import {
  finishDay,
  parseDaily,
  shareText,
  type DailyResult,
  type OrderResult,
} from '../../src/sim/dailyResult';

const DAY = '2026-12-22';
const LINK = 'https://example.org/cafe/?listen';
const orders = (caught: readonly boolean[], read: readonly number[] = []): OrderResult[] =>
  dailyChallenge(DAY, ORDER_LINES, createRng).map((o, i) => ({
    customer: o.customer,
    caught: caught[i] ?? false,
    listens: read.includes(i) ? 0 : 1,
    read: read.includes(i),
  }));
const kept = (day: string, streak: number): DailyResult => ({
  v: 1,
  day,
  orders: orders([true, true, false]),
  streak,
});

describe('the shared text', () => {
  it('is the game and the day, the marks with the score, a dare, and the link', () => {
    expect(shareText(orders([true, true, false]), 'Tue 22 Dec 2026', LINK)).toBe(
      `No Wukkas Café · Tue 22 Dec 2026\n☕☕✗ 2/3 coffee orders caught by ear\nCan you catch all three?\n${LINK}`,
    );
  });

  it('marks the orders in the order they came', () => {
    const line = (caught: boolean[]) => shareText(orders(caught), 'x', LINK).split('\n')[1];
    expect(line([false, true, false])).toBe('✗☕✗ 1/3 coffee orders caught by ear');
    expect(line([false, false, false])).toBe('✗✗✗ 0/3 coffee orders caught by ear');
    expect(line([true, true, true])).toBe('☕☕☕ 3/3 coffee orders caught by ear');
  });

  it('gives away no order, drink or customer', () => {
    const text = shareText(orders([true, false, true], [1]), 'Tue 22 Dec 2026', LINK);
    for (const o of dailyChallenge(DAY, ORDER_LINES, createRng)) {
      expect(text).not.toContain(o.line.text);
      expect(text.toLowerCase()).not.toContain(o.customer);
    }
    expect(text).not.toMatch(/flat|black|oat|soy|almond|milk|hot|heart/i);
  });

  it('says when orders were read, not heard', () => {
    const line = (read: number[]) =>
      shareText(orders([true, true, true], read), 'x', LINK).split('\n')[1];
    expect(line([])).toBe('☕☕☕ 3/3 coffee orders caught by ear');
    expect(line([1])).toBe('☕☕☕ 3/3 coffee orders · 1 read, not heard');
    expect(line([0, 1, 2])).toBe('☕☕☕ 3/3 coffee orders · read, not heard');
  });

  it('claims an ear only when every order was listened to', () => {
    const [first, ...rest] = orders([true, true, true]);
    const text = shareText([{ ...(first as OrderResult), listens: 0 }, ...rest], 'x', LINK);
    expect(text.split('\n')[1]).toBe('☕☕☕ 3/3 coffee orders caught');
  });
});

describe('the day count', () => {
  it('goes up on the next day, across months and years', () => {
    expect(finishDay(null, DAY, orders([])).streak).toBe(1);
    expect(finishDay(kept('2026-12-21', 1), DAY, orders([])).streak).toBe(2);
    expect(finishDay(kept('2026-12-31', 8), '2027-01-01', orders([])).streak).toBe(9);
  });

  it('starts again at one after a missed day, or a clock that went back', () => {
    expect(finishDay(kept('2026-12-20', 5), DAY, orders([])).streak).toBe(1);
    expect(finishDay(kept('2026-12-23', 5), DAY, orders([])).streak).toBe(1);
  });

  it('keeps the first result of a day', () => {
    const first = kept(DAY, 3);
    expect(finishDay(first, DAY, orders([true, true, true]))).toBe(first);
  });
});

describe('a stored value', () => {
  it('comes back as it went in', () => {
    expect(parseDaily(JSON.stringify(kept(DAY, 3)))).toEqual(kept(DAY, 3));
  });

  it.each([
    null,
    '',
    '{"oops',
    'null',
    '7',
    '[]',
    '{}',
    JSON.stringify({ ...kept(DAY, 1), v: 2 }),
    JSON.stringify({ ...kept(DAY, 1), day: '2026-02-30' }),
    JSON.stringify({ ...kept(DAY, 1), day: 20261222 }),
    JSON.stringify({ ...kept(DAY, 1), streak: 0 }),
    JSON.stringify({ ...kept(DAY, 1), streak: '4' }),
    JSON.stringify({ ...kept(DAY, 1), orders: orders([true]).slice(1) }),
    JSON.stringify({ ...kept(DAY, 1), orders: [...orders([]).slice(1), null] }),
    JSON.stringify({ ...kept(DAY, 1), orders: [...orders([]), { customer: 'x' }] }),
    JSON.stringify({
      ...kept(DAY, 1),
      orders: orders([]).map((o) => ({ ...o, listens: -1 })),
    }),
  ])('that is damaged is no result: %s', (raw) => {
    expect(parseDaily(raw)).toBeNull();
  });
});
