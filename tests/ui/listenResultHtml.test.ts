import { describe, expect, it } from 'vitest';
import { RESULT_LINES } from '../../src/data/listenLines';
import type { OrderResult } from '../../src/sim/dailyResult';
import { resultHtml, untilText, type ResultView } from '../../src/ui/listenResultHtml';

const order = (caught: boolean, listens = 1, read = false): OrderResult => ({
  customer: 'mei',
  caught,
  listens,
  read,
});
const view = (orders: OrderResult[], more: Partial<ResultView> = {}, streak = 1): string =>
  resultHtml({
    result: { v: 1, day: '2026-12-22', orders, streak },
    dayLabel: 'Tue 22 Dec 2026',
    share: 'a\nb',
    gameUrl: '/cafe/',
    nameOf: (id) => id,
    practised: null,
    ...more,
  });

describe('the result docket', () => {
  it('has a row per order with how it went and how often it was heard', () => {
    const html = view([order(true), order(true, 3), order(false, 0)]);
    const caught = [...html.matchAll(/data-order-row data-caught="(\w+)"/g)].map((m) => m[1]);
    expect(caught).toEqual(['yes', 'yes', 'no']);
    expect(html).toContain('1 listen<');
    expect(html).toContain('3 listens');
    expect(html).toContain('Rung up without a listen');
    expect(html).toContain('2 of 3 orders caught');
    expect(html).toContain(RESULT_LINES[2]);
    expect(html).not.toContain('data-read-only');
  });

  it('says so when orders were read, not heard', () => {
    const all = view([order(true, 0, true), order(true, 0, true), order(true, 0, true)]);
    expect(all).toContain('data-read-only');
    expect(all).toContain('Read, not heard: this device had no voice.');
    const one = view([order(true), order(true, 0, true), order(true)]);
    expect(one).toContain('data-read-only');
    expect(one).toContain('1 read, not heard: this device had no voice.');
  });

  it('gives the listens of an order that was read and heard as well', () => {
    const html = view([order(true, 1, true), order(true, 2, true), order(true, 0, true)]);
    const rows = [...html.matchAll(/<\/b> <span>([^<]*)</g)].map((m) => m[1]);
    expect(rows).toEqual(['Read · 1 listen', 'Read · 2 listens', 'Read, not heard']);
    expect(html).toContain('data-read-only');
  });

  it('claims an ear only when every order was listened to', () => {
    expect(view([order(true), order(false, 2), order(true)])).toContain('caught by ear');
    expect(view([order(true), order(true, 1, true), order(true)])).not.toContain('by ear');
    expect(view([order(true), order(true, 0), order(true)])).not.toContain('by ear');
  });

  it('counts days in a row only from two', () => {
    const three = [order(true), order(true), order(true)];
    expect(view(three)).not.toContain('in a row');
    expect(view(three, {}, 2)).toContain('2 days in a row');
  });

  it('shows a practice run beside the day’s own score', () => {
    const html = view([order(false), order(false), order(false)], { practised: 3 });
    expect(html).toContain('Practice run: 3 of 3');
    expect(html).toContain('0 of 3 orders caught');
  });

  it('shows the message before it is sent', () => {
    const html = view([order(true), order(true), order(false)], { share: 'one <b>\ntwo' });
    expect(html).toContain('data-share-text>one &lt;b&gt;\ntwo</p>');
    expect(html.indexOf('data-share-text')).toBeLessThan(html.indexOf('data-act="share"'));
  });

  it('escapes what comes out of storage and the address', () => {
    const html = view([{ ...order(true), customer: '<img>' }, order(true), order(true)], {
      gameUrl: '/"x/',
    });
    expect(html).not.toContain('<img>');
    expect(html).not.toContain('/"x/');
  });

  it('gives nothing of the orders away in what Gaz says', () => {
    for (const line of RESULT_LINES) expect(line).not.toMatch(/flat|black|oat|soy|almond|heart/i);
  });
});

describe('the wait for the next three', () => {
  it('is in hours and minutes, and never nothing', () => {
    expect(untilText(11 * 3_600_000 + 4.5 * 60_000)).toBe('11 h 5 min');
    expect(untilText(60 * 60_000)).toBe('1 h 0 min');
    expect(untilText(59 * 60_000)).toBe('59 min');
    expect(untilText(5)).toBe('1 min');
  });
});
