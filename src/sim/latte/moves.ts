// What the hand just did, called out as it happens: the fill stopped on time, each leaf of a
// wiggle, each push of a tulip, the pull-through. Baristas are judged on the cup, so these never
// change the pattern's score; they are the pour's rhythm, for the callouts, the sounds and the
// flow bonus.

import { clamp } from '../math';
import type { PourState } from './field';
import { pitcherFlow, type PitcherState } from './pitcher';

export type MoveId = 'drop' | 'leaf' | 'push' | 'cut' | 'early' | 'spill';

export interface Move {
  id: MoveId;
  /** Count so far (the 5th leaf, the 2nd push). */
  n: number;
  /** How well it was done, 0–1 (a leaf: how even the swing is). */
  q: number;
}

/** A sideways swing shorter than this (rim radii) is a tremble, not a leaf. */
const MIN_SWING = 0.1;
/** Slower than this per half swing and the leaves blur into one blob, seconds. */
const MAX_HALF = 0.75;

export interface MoveLog {
  leaves: number;
  pushes: number;
  cuts: number;
  /** Moves in a row without a stall or a slip. */
  combo: number;
  bestCombo: number;
  /** Even swings: running quality, 0–1. */
  rhythm: number;
  dropped: boolean;
  pushing: boolean;
  dir: number;
  turnX: number;
  turnAt: number;
  half: number;
  time: number;
  cutY: number;
  cutDone: boolean;
  spilled: boolean;
  lastX: number;
  lastY: number;
  /** Drained by the caller every step. */
  out: Move[];
}

export function createMoveLog(): MoveLog {
  return {
    leaves: 0,
    pushes: 0,
    cuts: 0,
    combo: 0,
    bestCombo: 0,
    rhythm: 0,
    dropped: false,
    pushing: false,
    dir: 0,
    turnX: 0,
    turnAt: 0,
    half: 0,
    time: 0,
    cutY: 0,
    cutDone: false,
    spilled: false,
    lastX: 0,
    lastY: 0,
    out: [],
  };
}

function call(m: MoveLog, id: MoveId, n: number, q: number, good = true): void {
  m.combo = good ? m.combo + 1 : 0;
  m.bestCombo = Math.max(m.bestCombo, m.combo);
  m.out.push({ id, n, q });
}

/** Watch one pour step. */
export function trackMoves(m: MoveLog, pour: PourState, p: PitcherState, dt: number): void {
  m.time += dt;
  const flowing = pitcherFlow(p) > 0.05;
  const low = flowing && p.height < 1.6;
  if ((pour.missing || pour.overflowing) && !m.spilled) {
    m.spilled = true;
    call(m, 'spill', 1, 0, false);
  }
  if (low && !m.dropped) {
    m.dropped = true;
    // Half full is the time to drop: earlier and there's no depth, later and no room to draw.
    const q = clamp(1 - Math.abs(pour.fill - 0.52) / 0.2);
    call(m, pour.fill < 0.4 ? 'early' : 'drop', 1, q, pour.fill >= 0.4);
  }
  if (low !== m.pushing) {
    m.pushing = low;
    if (low) {
      m.pushes++;
      m.dir = 0;
      m.turnX = p.x;
      m.turnAt = m.time;
      if (m.pushes > 1) call(m, 'push', m.pushes, 1);
    }
  }
  if (low) {
    // A leaf is laid every time the stream turns back at the end of a swing.
    const dx = p.x - m.lastX;
    const dir = Math.abs(dx) < 0.0015 ? m.dir : Math.sign(dx);
    if (dir !== m.dir) {
      const swing = Math.abs(m.lastX - m.turnX);
      const half = m.time - m.turnAt;
      if (m.dir !== 0 && swing > MIN_SWING && half < MAX_HALF) {
        const even = m.half > 0 ? clamp(1.25 - Math.abs(half - m.half) / m.half) : 0.8;
        m.rhythm += (even - m.rhythm) * (m.leaves === 0 ? 1 : 0.35);
        m.half = m.half > 0 ? m.half + (half - m.half) * 0.4 : half;
        m.leaves++;
        call(m, 'leaf', m.leaves, even, even > 0.35);
      }
      m.dir = dir;
      m.turnX = m.lastX;
      m.turnAt = m.time;
    }
  }
  // The pull-through: lifted a little, still pouring, going forward.
  const cutting = flowing && m.dropped && p.height >= 1.6 && p.height < 4.5;
  if (!cutting) {
    m.cutY = p.y;
    m.cutDone = false;
  } else if (!m.cutDone && p.y - m.cutY > 0.55) {
    m.cutDone = true;
    m.cuts++;
    call(m, 'cut', m.cuts, clamp(1 - Math.abs(p.x) / 0.35));
  }
  m.lastX = p.x;
  m.lastY = p.y;
}
