// The shot bench wired into a shift: banked shots in drinks, the window, shouting, the tips.
import { describe, expect, it } from 'vitest';
import {
  createRush,
  emptyRushInput,
  restartRush,
  stepRush,
  type Rush,
  type RushAction,
  type RushEvent,
} from '../../src/core/rush';
import { PERFECT_TIP, WINDOW_FIRST } from '../../src/sim/bench';

const DT = 1 / 60;

function step(
  r: Rush,
  n = 1,
  o: { action?: RushAction; bench?: number; holding?: boolean } = {},
): RushEvent[] {
  for (let i = 0; i < n; i++)
    stepRush(
      r,
      {
        ...emptyRushInput(),
        holding: o.holding ?? false,
        action: i === 0 ? (o.action ?? null) : null,
        bench: i === 0 ? (o.bench ?? 0) : 0,
      },
      DT,
    );
  return r.events.splice(0);
}

function open(): Rush {
  const r = createRush(7);
  r.phase = 'service';
  r.flags.intro = true;
  return r;
}

const rack = (r: Rush, n: number, perfect = true): void => {
  for (let i = 0; i < n; i++)
    r.bench.bench.rack.push({
      id: 100 + i,
      espresso: { dose: 1, time: 1, total: 1, faults: [] },
      perfect,
      age: 0,
    });
};

/** Put the first customer in front of the pass with a ticket. */
function waiting(r: Rush): Rush['customers'][number] {
  const c = r.customers[0]!;
  c.state = 'waiting';
  c.ticket = 1;
  c.heard = { ...c.order };
  c.registerAt = r.time;
  return c;
}

describe('the shot bench in a shift', () => {
  it('both group buttons in one step start both groups', () => {
    const r = open();
    step(r, 1, { bench: 3 });
    expect(r.bench.bench.groups.map((g) => g.state)).toEqual(['prep', 'prep']);
  });

  it('a flat white with a racked shot goes straight to the milk', () => {
    const r = open();
    rack(r, 2);
    const ev = step(r, 1, { action: { type: 'make', drink: 'flatWhite', milk: 'oat' } });
    expect(r.barista.phase).toBe('steam');
    expect(r.bench.bench.rack).toHaveLength(1);
    expect(ev).toContainEqual({ type: 'bench', event: { type: 'usedShot', perfect: true } });
  });

  it('a long black with a racked shot is finished by the water', () => {
    const r = open();
    rack(r, 1);
    step(r, 1, { action: { type: 'make', drink: 'longBlack' } });
    expect(r.barista.phase).toBe('water');
    step(r, 60 * 5, { holding: true });
    step(r, 2);
    expect(r.barista.ready).toMatchObject({ type: 'longBlack', perfectShot: true });
    expect(r.barista.ready?.espresso.total).toBe(1);
  });

  it('an empty rack leaves the drink to be ground and pulled by hand', () => {
    const r = open();
    step(r, 1, { action: { type: 'make', drink: 'flatWhite' } });
    expect(r.barista.phase).toBe('grind');
    expect(r.barista.banked).toBeNull();
  });

  it('a perfect shot adds to the tip of a right drink', () => {
    const tip = (perfectShot: boolean): number => {
      const r = open();
      const c = waiting(r);
      c.order = { type: 'longBlack', milk: null, extraHot: false, heart: false };
      r.barista.phase = 'ready';
      r.barista.ready = {
        type: 'longBlack',
        milkType: null,
        espresso: { dose: 1, time: 1, total: 1, faults: [] },
        milk: null,
        pattern: null,
        fill: 0.95,
        spill: 0,
        water: 0.65,
        temp: 70,
        madeAt: 0,
        perfectShot,
      };
      step(r, 1, { action: { type: 'serve', customer: c.key } });
      return r.records[0]?.tipCents ?? NaN;
    };
    expect(tip(true) - tip(false)).toBe(PERFECT_TIP);
  });

  it('the window calls a round, waits for enough glasses, pays, and calls again', () => {
    const r = open();
    step(r, Math.ceil((WINDOW_FIRST + 0.1) * 60));
    const w = r.bench.window!;
    expect(w.shots).toBeGreaterThanOrEqual(2);
    rack(r, w.shots - 1);
    step(r, 1, { action: { type: 'window' } });
    expect(r.bench.windowsServed).toBe(0);
    expect(r.bench.bench.rack).toHaveLength(w.shots - 1);
    rack(r, 1);
    step(r, 1, { action: { type: 'window' } });
    expect(r.bench).toMatchObject({ windowsServed: 1, window: null });
    expect(r.bench.cents).toBeGreaterThan(0);
    expect(r.bench.nextWindow).toBeGreaterThan(10);
  });

  it('a round left too long walks off, at no cost to the shift', () => {
    const r = open();
    r.customers.forEach((c) => (c.arriveAt = 9999));
    step(r, 60 * 80);
    expect(r.bench.windowsMissed).toBeGreaterThanOrEqual(1);
    expect(r.bench.cents).toBe(0);
  });

  it('shouting a shot buys patience once per customer', () => {
    const r = open();
    const c = waiting(r);
    c.patience = c.maxPatience * 0.3;
    rack(r, 2);
    step(r, 1, { action: { type: 'shout', customer: c.key } });
    expect(c.patience / c.maxPatience).toBeCloseTo(0.65, 1);
    step(r, 1, { action: { type: 'shout', customer: c.key } });
    expect(r.bench.bench.rack).toHaveLength(1);
  });

  it('a restart clears the bench', () => {
    const r = open();
    rack(r, 2);
    r.bench.cents = 500;
    restartRush(r);
    expect([r.bench.bench.rack.length, r.bench.cents]).toEqual([0, 0]);
  });
});
