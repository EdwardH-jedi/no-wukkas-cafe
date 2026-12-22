import { describe, expect, it } from 'vitest';
import { createRush } from '../../src/core/rush';
import { boardKey, boardModel, patienceLevel } from '../../src/vr/orders/boardModel';

function waitingRush(n: number) {
  const r = createRush(7);
  r.phase = 'service';
  r.customers.slice(0, n).forEach((c, i) => {
    c.state = 'waiting';
    c.ticket = i + 1;
    c.heard = { ...c.order };
  });
  return r;
}

describe('VR order board model', () => {
  it('shows one ticket per waiting order, oldest first, with what was rung up', () => {
    const r = waitingRush(2);
    const m = boardModel(r);
    expect(m.live).toBe(true);
    expect(m.tickets.map((t) => t.no)).toEqual([1, 2]);
    expect(m.tickets[0]?.order.length).toBeGreaterThan(0);
    expect(m.tickets[0]?.name).toBe(r.customers[0]?.def.name);
  });

  it('is empty before anyone has ordered, and not live outside service', () => {
    const r = createRush(7);
    const m = boardModel(r);
    expect(m.tickets).toEqual([]);
    expect(m.live).toBe(false);
  });

  it('maps patience to a level and quantises it so the panel repaints only on visible change', () => {
    expect(patienceLevel(0.9)).toBe('ok');
    expect(patienceLevel(0.4)).toBe('warn');
    expect(patienceLevel(0.1)).toBe('bad');
    const r = waitingRush(1);
    const c = r.customers[0]!;
    c.patience = c.maxPatience * 0.801;
    const a = boardKey(boardModel(r));
    c.patience = c.maxPatience * 0.804;
    expect(boardKey(boardModel(r))).toBe(a);
    c.patience = c.maxPatience * 0.6;
    expect(boardKey(boardModel(r))).not.toBe(a);
  });

  it('notes a handed-back ticket and counts walk-outs', () => {
    const r = waitingRush(1);
    r.customers[0]!.rejected = 2;
    expect(boardModel(r).tickets[0]?.note).toBe('Handed back ×2');
    r.customers[1]!.outcome = 'walkout';
    const m = boardModel(r);
    expect(m.walkouts).toBe('1');
    expect(m.walkoutsHot).toBe(true);
  });
});
