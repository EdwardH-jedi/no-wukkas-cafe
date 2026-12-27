// The shot bench during a shift (sim/bench.ts): the group buttons, the takeaway window's rounds of
// espressos, and shouting a waiting customer a shot. It has its own RNG and only acts when the
// player uses it, so a shift played without it runs exactly as it always has.

import { WINDOW_PARTIES } from '../../data/windowOrders';
import {
  createBench,
  pressGroup,
  SHOUT_PATIENCE,
  stepBench,
  takeShot,
  WINDOW_FIRST,
  WINDOW_GAP,
  windowLimit,
  windowPay,
  type Bench,
  type BenchEvent,
  type WindowOrder,
} from '../../sim/bench';
import type { StationParams } from '../../sim/shop';
import { createRng, type Rng } from '../rng';
import { customerByKey, type Rush } from './state';

export interface RushBench {
  bench: Bench;
  rng: Rng;
  window: WindowOrder | null;
  /** Seconds until the next round is called. */
  nextWindow: number;
  lastParty: string;
  windowsServed: number;
  windowsMissed: number;
  /** Money from the window and perfect shots, added to the shift's tips. */
  cents: number;
  /** Customers already shouted a shot (once each). */
  shouted: Set<string>;
}

export type RushBenchEvent =
  | BenchEvent
  | { type: 'windowOpen'; order: WindowOrder }
  | { type: 'windowPaid'; cents: number }
  | { type: 'windowMissed' }
  | { type: 'shout'; customer: string; name: string }
  | { type: 'usedShot'; perfect: boolean };

export function createRushBench(seed: number, station: Readonly<StationParams>): RushBench {
  return {
    bench: createBench(station.shotsPerPull, station.grindSpeed),
    rng: createRng(seed ^ 0xbe4c),
    window: null,
    nextWindow: WINDOW_FIRST,
    lastParty: '',
    windowsServed: 0,
    windowsMissed: 0,
    cents: 0,
    shouted: new Set(),
  };
}

const push = (r: Rush, event: RushBenchEvent): void =>
  void r.events.push({ type: 'bench', event });

function callWindow(b: RushBench): WindowOrder {
  const pool = WINDOW_PARTIES.filter((p) => p.id !== b.lastParty);
  const p = b.rng.pick(pool);
  b.lastParty = p.id;
  const shots = p.shots[0] + b.rng.int(p.shots[1] - p.shots[0] + 1);
  return { party: p.name, shots, limit: windowLimit(shots), time: 0 };
}

/** `mask`: the group buttons pressed this step (bit 0 = the first group). */
export function stepRushBench(r: Rush, mask: number, dt: number): void {
  const b = r.bench;
  const out: BenchEvent[] = [];
  if (mask)
    for (let i = 0; i < b.bench.groups.length; i++)
      if (mask & (1 << i)) pressGroup(b.bench, i, b.rng.next, out);
  stepBench(b.bench, dt, out);
  for (const e of out) push(r, e);

  if (b.window) {
    b.window.time += dt;
    if (b.window.time >= b.window.limit) {
      b.window = null;
      b.windowsMissed++;
      b.nextWindow = b.rng.range(WINDOW_GAP[0], WINDOW_GAP[1]);
      push(r, { type: 'windowMissed' });
    }
  } else {
    b.nextWindow -= dt;
    // Nobody comes to the window once the last customers are on their way out.
    if (b.nextWindow <= 0 && r.customers.some((c) => c.outcome === null)) {
      b.window = callWindow(b);
      push(r, { type: 'windowOpen', order: b.window });
    }
  }
}

/** Send the round out: needs every glass they asked for. */
export function sendWindow(r: Rush): boolean {
  const b = r.bench;
  if (!b.window || b.bench.rack.length < b.window.shots) return false;
  const shots: Array<NonNullable<ReturnType<typeof takeShot>>> = [];
  for (let i = 0; i < b.window.shots; i++) {
    const s = takeShot(b.bench);
    if (s) shots.push(s);
  }
  const cents = windowPay(shots, b.bench.run);
  b.cents += cents;
  b.window = null;
  b.windowsServed++;
  b.nextWindow = b.rng.range(WINDOW_GAP[0], WINDOW_GAP[1]);
  push(r, { type: 'windowPaid', cents });
  return true;
}

/** Can this customer be shouted a shot right now? */
export const canShout = (r: Rush, key: string): boolean =>
  r.bench.bench.rack.length > 0 &&
  !r.bench.shouted.has(key) &&
  customerByKey(r, key)?.state === 'waiting';

/** A shot on the house: they wait longer. A stale one buys less. */
export function shout(r: Rush, key: string): boolean {
  const c = customerByKey(r, key);
  if (!c || !canShout(r, key)) return false;
  const s = takeShot(r.bench.bench);
  if (!s) return false;
  r.bench.shouted.add(key);
  const k = SHOUT_PATIENCE * (0.6 + 0.4 * s.espresso.total);
  c.patience = Math.min(c.maxPatience, c.patience + c.maxPatience * k);
  c.reaction = 'pleased';
  push(r, { type: 'shout', customer: key, name: c.def.callName });
  return true;
}
