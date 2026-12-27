// One-hand pouring. A barista changes the jug's height without thinking about it: up high to fill,
// right down to draw, a lift for the pull-through. With the assist the jug does that by itself from
// what the hand is doing, so a mouse (or one finger on a trackpad) and one button pour everything:
//   fill   the cup is under half full: the spout stays up and the milk dives under the crema
//   draw   past half full it drops onto the coffee and lays white foam
//   cut    a quick push forward, away from you, lifts it and thins the stream: the pull-through
// Touching the height yourself (wheel, W/S, 1–3) hands the jug over to you for the rest of the cup.

import { clamp } from '../math';
import type { PourState } from './field';
import {
  HEIGHT_PRESETS,
  LIP,
  whiteLaid,
  type PitcherControls,
  type PitcherState,
  type PourControlInput,
} from './pitcher';

/** The jug drops to draw once the cup is this full (or once you let go past DROP_EARLY). */
export const DROP_FILL = 0.52;
export const DROP_EARLY = 0.42;
/** Forward speed of the hand (rim radii/s) that makes a push the pull-through. */
export const CUT_SPEED = 1.7;
/** …and how far it has to have come at that speed. */
const CUT_TRAVEL = 0.07;
/** Height the assist draws at, cm. */
export const DRAW_HEIGHT = 0.6;

export type AssistMode = 'fill' | 'draw' | 'cut' | 'manual';

export interface Assist {
  mode: AssistMode;
  /** Forward travel at cutting speed so far. */
  travel: number;
  /** Smoothed hand velocity, rim radii/s. */
  vx: number;
  vy: number;
  lastX: number;
  lastY: number;
  seen: boolean;
  /** Times the stream was let go since the drawing began. */
  lets: number;
  held: boolean;
}

export function createAssist(): Assist {
  return {
    mode: 'fill',
    travel: 0,
    vx: 0,
    vy: 0,
    lastX: 0,
    lastY: 0,
    seen: false,
    lets: 0,
    held: false,
  };
}

/** Set the jug's target height from the hand. Call after applyPourInput; `lift` is the height of
 *  the pull-through (cm). */
export function stepAssist(
  a: Assist,
  c: PitcherControls,
  pour: PourState,
  pitcher: PitcherState,
  input: PourControlInput,
  dt: number,
  lift: number = HEIGHT_PRESETS[1],
): void {
  if (input.heightPreset !== null || input.heightDelta !== 0) a.mode = 'manual';
  if (a.mode === 'manual') {
    c.cut = false;
    return;
  }
  if (a.seen) {
    const k = 1 - Math.exp(-dt / 0.03);
    a.vx += ((c.targetX - a.lastX) / dt - a.vx) * k;
    a.vy += ((c.targetY - a.lastY) / dt - a.vy) * k;
  }
  a.seen = true;
  a.lastX = c.targetX;
  a.lastY = c.targetY;
  if (a.held && !c.holding && a.mode !== 'fill') a.lets++;
  a.held = c.holding;

  if (a.mode === 'fill') {
    if (pour.fill >= DROP_FILL || (pour.fill >= DROP_EARLY && !c.holding)) a.mode = 'draw';
  } else if (a.mode === 'draw') {
    const forward = a.vy > CUT_SPEED && a.vy > 1.3 * Math.abs(a.vx);
    a.travel = forward ? a.travel + a.vy * dt : 0;
    if (c.holding && a.travel > CUT_TRAVEL && whiteLaid(pitcher, pour)) a.mode = 'cut';
  } else if (!c.holding && pitcher.tilt <= LIP) {
    // Let go and the last of the milk has run out: the pull-through is over.
    a.mode = 'draw';
    a.travel = 0;
  }
  // A swan's neck and head are drawn, not cut: past the wing the stream stays thin.
  c.cut = a.mode === 'cut' || (lift < 2 && a.lets > 0);
  c.targetHeight = a.mode === 'fill' ? HEIGHT_PRESETS[0] : a.mode === 'draw' ? DRAW_HEIGHT : lift;
  c.targetHeight = clamp(c.targetHeight, 0.4, 10);
}
