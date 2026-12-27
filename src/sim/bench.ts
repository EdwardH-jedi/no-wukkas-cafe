// The shot bench: quick pulls on the machine's other two group heads, in between everything else.
// One press doses, tamps and starts a group; a second press stops it. Stopped inside the band the
// shot goes on the rack, dead centre is "perfect" and builds a run; outside it, it's tipped out.
// Every dose runs at its own speed, so the timer has to be watched. Shots on the rack lose their
// crema and die, so they can't be hoarded. Pure: no DOM, no clock, randomness passed in.

import {
  createEspresso,
  scoreEspresso,
  startShot,
  stepShot,
  stopShot,
  type EspressoScore,
  type EspressoState,
} from './espresso';
import { clamp } from './math';

export const BENCH_GROUPS = 2;
/** Dose + tamp, seconds (a better grinder shortens it). */
export const PREP_TIME = 1.1;
/** After a stop, seconds the result stays up before the group is free. */
export const REST_TIME = 0.7;
/** The dose the bench's grinder always gives. */
export const BENCH_DOSE = 19;
/** Barista seconds: dead centre of the 25–31 s target. */
export const PERFECT: readonly [number, number] = [26.7, 29.3];
/** A shot stopped inside this keeps (no taste fault); outside, it's tipped out. */
export const KEEP: readonly [number, number] = [22, 35];
/** Left this long it's ruined and the group stops itself. */
export const BENCH_MAX = 42;
/** How fast a dose runs, against the hand-pulled shot. */
export const SPEED: readonly [number, number] = [1.05, 1.75];
export const RACK_SIZE = 4;
/** Seconds on the rack: the crema holds, then fades, then the shot is dead. */
export const FRESH_FOR = 18;
export const DEAD_AT = 50;
const STALE_QUALITY = 0.55;
/** A run of perfect pulls multiplies the window's money, up to this many. */
export const MAX_RUN = 5;

export type PullGrade = 'perfect' | 'good' | 'okay' | 'sour' | 'bitter';

export interface BenchGroup {
  state: 'empty' | 'prep' | 'pulling' | 'rest';
  /** Seconds in this state. */
  time: number;
  speed: number;
  espresso: EspressoState;
  /** What the last pull was (shown while resting). */
  grade: PullGrade | null;
}

export interface BankedShot {
  id: number;
  espresso: EspressoScore;
  perfect: boolean;
  /** Seconds on the rack. */
  age: number;
}

export interface Bench {
  groups: BenchGroup[];
  rack: BankedShot[];
  /** Glasses each pull fills (an upgrade). */
  perPull: number;
  prepSpeed: number;
  nextId: number;
  /** Perfect pulls in a row now, and the best of the shift. */
  run: number;
  bestRun: number;
  pulled: number;
  perfects: number;
  /** Tipped out or left to die. */
  lost: number;
}

export type BenchEvent =
  | { type: 'start'; group: number }
  | { type: 'pull'; group: number; grade: PullGrade; run: number }
  | { type: 'full' }
  | { type: 'dead' };

export function createBench(perPull = 1, prepSpeed = 1): Bench {
  return {
    groups: Array.from({ length: BENCH_GROUPS }, () => ({
      state: 'empty' as const,
      time: 0,
      speed: 1,
      espresso: createEspresso(),
      grade: null,
    })),
    rack: [],
    perPull,
    prepSpeed,
    nextId: 1,
    run: 0,
    bestRun: 0,
    pulled: 0,
    perfects: 0,
    lost: 0,
  };
}

export const rackSize = (b: Bench): number => RACK_SIZE + (b.perPull > 1 ? 2 : 0);

export function gradePull(shotTime: number): PullGrade {
  if (shotTime < KEEP[0]) return 'sour';
  if (shotTime > KEEP[1]) return 'bitter';
  if (shotTime >= PERFECT[0] && shotTime <= PERFECT[1]) return 'perfect';
  return shotTime >= 25 && shotTime <= 31 ? 'good' : 'okay';
}

/** Glasses on the rack plus the ones the running groups will add. */
function spokenFor(b: Bench): number {
  let n = b.rack.length;
  for (const g of b.groups) if (g.state === 'prep' || g.state === 'pulling') n += b.perPull;
  return n;
}

function finish(b: Bench, i: number, out: BenchEvent[]): void {
  const g = b.groups[i];
  if (!g) return;
  stopShot(g.espresso);
  const grade = gradePull(g.espresso.shotTime);
  g.state = 'rest';
  g.time = 0;
  g.grade = grade;
  b.pulled++;
  if (grade === 'perfect') {
    b.run++;
    b.perfects++;
    b.bestRun = Math.max(b.bestRun, b.run);
  } else if (grade !== 'good') b.run = 0; // a good pull keeps the run alive without adding to it
  if (grade === 'sour' || grade === 'bitter') b.lost++;
  else
    for (let n = 0; n < b.perPull; n++)
      b.rack.push({
        id: b.nextId++,
        espresso: scoreEspresso(g.espresso),
        perfect: grade === 'perfect',
        age: 0,
      });
  out.push({ type: 'pull', group: i, grade, run: b.run });
}

/** The one button of a group: start it when it's free, stop it when it's running. `roll` is 0–1. */
export function pressGroup(b: Bench, i: number, roll: () => number, out: BenchEvent[]): void {
  const g = b.groups[i];
  if (!g) return;
  if (g.state === 'pulling') finish(b, i, out);
  else if (g.state === 'empty' || g.state === 'rest') {
    if (spokenFor(b) + b.perPull > rackSize(b)) {
      out.push({ type: 'full' });
      return;
    }
    g.state = 'prep';
    g.time = 0;
    g.grade = null;
    g.speed = SPEED[0] + (SPEED[1] - SPEED[0]) * roll();
    g.espresso = createEspresso();
    g.espresso.dose = BENCH_DOSE;
    out.push({ type: 'start', group: i });
  }
}

export function stepBench(b: Bench, dt: number, out: BenchEvent[]): void {
  for (let i = 0; i < b.groups.length; i++) {
    const g = b.groups[i] as BenchGroup;
    g.time += dt;
    if (g.state === 'prep') {
      if (g.time * b.prepSpeed >= PREP_TIME) {
        g.state = 'pulling';
        g.time = 0;
        startShot(g.espresso);
      }
    } else if (g.state === 'pulling') {
      stepShot(g.espresso, dt * g.speed);
      if (g.espresso.shotTime >= BENCH_MAX) finish(b, i, out);
    } else if (g.state === 'rest' && g.time >= REST_TIME) {
      g.state = 'empty';
      g.time = 0;
    }
  }
  for (const s of b.rack) s.age += dt;
  // Oldest first, so only the front can have died.
  while (b.rack[0] && b.rack[0].age >= DEAD_AT) {
    b.rack.shift();
    b.lost++;
    out.push({ type: 'dead' });
  }
}

/** 1 while the crema holds, falling to STALE_QUALITY as it dies. */
export function freshness(s: BankedShot): number {
  return 1 - (1 - STALE_QUALITY) * clamp((s.age - FRESH_FOR) / (DEAD_AT - FRESH_FOR));
}

/** The oldest shot off the rack, scored as it tastes now. Null when the rack is empty. */
export function takeShot(b: Bench): { espresso: EspressoScore; perfect: boolean } | null {
  const s = b.rack.shift();
  if (!s) return null;
  const f = freshness(s);
  return {
    espresso: { ...s.espresso, time: s.espresso.time * f, total: s.espresso.total * f },
    perfect: s.perfect,
  };
}

// ------------------------------------------------------------------ what shots are good for

/** A perfect shot in an accepted drink adds this to the tip. */
export const PERFECT_TIP = 50;
/** A shot on the house gives a waiting customer back this much of their patience (once each). */
export const SHOUT_PATIENCE = 0.35;

/** The multiplier a run of perfect pulls earns at the window: ×1, then +0.25 each, up to ×2. */
export const runMultiplier = (run: number): number =>
  1 + 0.25 * Math.max(0, Math.min(MAX_RUN, run) - 1);

export interface WindowOrder {
  party: string;
  shots: number;
  /** Seconds they'll wait, and how long they have. */
  limit: number;
  time: number;
}

/** First window order this long into service, then this long after the last one was settled. */
export const WINDOW_FIRST = 14;
export const WINDOW_GAP: readonly [number, number] = [16, 30];

export const windowLimit = (shots: number): number => 24 + 9 * shots;

/** What the window pays, integer cents: per shot by taste, more for perfect ones, times the run. */
export function windowPay(
  shots: ReadonlyArray<{ espresso: EspressoScore; perfect: boolean }>,
  run: number,
): number {
  let sum = 0;
  for (const s of shots) sum += 40 * s.espresso.total + (s.perfect ? 30 : 0);
  return Math.round((sum * runMultiplier(run)) / 10) * 10;
}
