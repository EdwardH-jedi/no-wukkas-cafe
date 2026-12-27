import { describe, expect, it } from 'vitest';
import {
  BENCH_MAX,
  createBench,
  DEAD_AT,
  FRESH_FOR,
  freshness,
  gradePull,
  PREP_TIME,
  pressGroup,
  RACK_SIZE,
  runMultiplier,
  stepBench,
  takeShot,
  windowPay,
  type Bench,
  type BenchEvent,
} from '../../src/sim/bench';

const DT = 1 / 60;
const slow = (): number => 0;

/** Start group `i` and stop it at `at` barista seconds. */
function pull(b: Bench, i: number, at: number): BenchEvent[] {
  const out: BenchEvent[] = [];
  pressGroup(b, i, slow, out);
  const g = b.groups[i]!;
  for (let n = 0; n < 6000 && !(g.state === 'pulling' && g.espresso.shotTime >= at); n++)
    stepBench(b, DT, out);
  pressGroup(b, i, slow, out);
  return out;
}

describe('the shot bench', () => {
  it('grades a pull by when it was stopped', () => {
    expect([10, 23, 25.5, 28, 30.5, 34, 40].map(gradePull)).toEqual([
      'sour',
      'okay',
      'good',
      'perfect',
      'good',
      'okay',
      'bitter',
    ]);
  });

  it('doses and tamps first, then the pump starts by itself', () => {
    const b = createBench();
    pressGroup(b, 0, slow, []);
    stepBench(b, PREP_TIME / 2, []);
    expect(b.groups[0]?.state).toBe('prep');
    stepBench(b, PREP_TIME, []);
    expect(b.groups[0]?.state).toBe('pulling');
    expect(b.groups[1]?.state).toBe('empty');
  });

  it('runs both groups at once, each at its own speed', () => {
    const b = createBench();
    pressGroup(b, 0, () => 0, []);
    pressGroup(b, 1, () => 1, []);
    for (let i = 0; i < 180; i++) stepBench(b, DT, []);
    const [a, c] = b.groups;
    expect(a?.espresso.shotTime).toBeGreaterThan(4);
    expect(c?.espresso.shotTime).toBeGreaterThan((a?.espresso.shotTime ?? 0) * 1.4);
  });

  it('racks a perfect shot and builds a run; good holds it, sour ends it and is tipped out', () => {
    const b = createBench();
    pull(b, 0, 28);
    pull(b, 1, 28);
    expect([b.rack.length, b.run]).toEqual([2, 2]);
    pull(b, 0, 25.2);
    expect([b.rack.length, b.run]).toEqual([3, 2]);
    pull(b, 1, 12);
    expect([b.rack.length, b.run, b.bestRun, b.lost]).toEqual([3, 0, 2, 1]);
  });

  it('a pull left running ruins itself', () => {
    const b = createBench();
    const out: BenchEvent[] = [];
    pressGroup(b, 0, slow, out);
    for (let i = 0; i < 60 * 30; i++) stepBench(b, DT, out);
    expect(BENCH_MAX).toBeGreaterThan(35);
    expect(out).toContainEqual({ type: 'pull', group: 0, grade: 'bitter', run: 0 });
    expect(b.rack).toHaveLength(0);
    expect(b.groups[0]?.state).toBe('empty');
  });

  it('never overfills the rack, counting the shots still running', () => {
    const b = createBench();
    for (let i = 0; i < RACK_SIZE - 1; i++) pull(b, 0, 28);
    const out: BenchEvent[] = [];
    pressGroup(b, 0, slow, out);
    pressGroup(b, 1, slow, out);
    expect(out.map((e) => e.type)).toEqual(['start', 'full']);
  });

  it('twin spouts fill two glasses a pull', () => {
    const b = createBench(2);
    pull(b, 0, 28);
    expect(b.rack).toHaveLength(2);
  });

  it('shots hold, fade, then die; the oldest is used first', () => {
    const b = createBench();
    pull(b, 0, 28);
    stepBench(b, FRESH_FOR - 1, []);
    expect(freshness(b.rack[0]!)).toBe(1);
    pull(b, 0, 25.2);
    stepBench(b, 10, []);
    expect(freshness(b.rack[0]!)).toBeLessThan(1);
    expect(takeShot(b)?.perfect).toBe(true);
    const out: BenchEvent[] = [];
    stepBench(b, DEAD_AT, out);
    expect(out).toContainEqual({ type: 'dead' });
    expect(takeShot(b)).toBeNull();
  });

  it('pays the window in whole ten cents, more for perfect shots and a run', () => {
    const shot = (perfect: boolean) => ({
      espresso: { dose: 1, time: 1, total: 1, faults: [] },
      perfect,
    });
    expect(windowPay([shot(false), shot(false)], 0)).toBe(80);
    expect(windowPay([shot(true), shot(true)], 1)).toBe(140);
    expect(windowPay([shot(true), shot(true)], 5)).toBe(280);
    expect([0, 1, 3, 5, 9].map(runMultiplier)).toEqual([1, 1, 1.5, 2, 2]);
  });
});
