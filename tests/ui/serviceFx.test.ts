import { describe, expect, it } from 'vitest';
import type { Rush } from '../../src/core/rush';
import type { ServeRecord } from '../../src/sim/rush';
import { serveCallout, someoneLeaving } from '../../src/ui/serviceFx';

const rec = (o: Partial<ServeRecord> = {}): ServeRecord => ({
  customer: 'dazza',
  accepted: true,
  correct: true,
  waited: 41.6,
  satisfaction: 92,
  tipCents: 180,
  ...o,
});

describe('the serve call-out', () => {
  it('names the serve by how happy they are, with the tip and the wait', () => {
    expect(serveCallout(rec(), 'Dazza', 1)).toEqual({
      tone: 'good',
      title: 'Beautiful',
      big: '+$1.80',
      sub: 'Dazza, 42 s',
    });
    expect(serveCallout(rec({ satisfaction: 80 }), 'Dazza', 0).title).toBe('Spot on');
    expect(serveCallout(rec({ satisfaction: 20, tipCents: 0 }), 'Dazza', 0)).toMatchObject({
      tone: 'bad',
      big: 'No tip',
    });
  });
  it('never calls a wrong order good, and counts a run from two', () => {
    expect(serveCallout(rec({ correct: false }), 'Dazza', 4)).toMatchObject({ tone: 'ok' });
    expect(serveCallout(rec({ correct: false }), 'Dazza', 4).sub).not.toContain('in a row');
    expect(serveCallout(rec(), 'Dazza', 3).sub).toContain('3 in a row');
  });
});

describe('the red edge', () => {
  const rush = (state: string, patience: number, phase = 'service'): Rush =>
    ({ phase, customers: [{ state, patience, maxPatience: 100 }] }) as unknown as Rush;
  it('comes on only while someone waiting is nearly out of patience', () => {
    expect(someoneLeaving(rush('waiting', 10))).toBe(true);
    expect(someoneLeaving(rush('register', 10))).toBe(true);
    expect(someoneLeaving(rush('waiting', 60))).toBe(false);
    expect(someoneLeaving(rush('leaving', 0))).toBe(false);
    expect(someoneLeaving(rush('waiting', 10, 'summary'))).toBe(false);
  });
});
