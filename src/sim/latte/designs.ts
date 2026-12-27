// The latte-art designs a cup can be poured into, each with the reference pour that makes it.
// A reference is a control track fed through the same pitcher and pour physics the player uses
// (Gaz's demonstration, the guide on the coffee and the judge's silhouette all come from it), so
// every design is known to be pourable. The baked silhouettes live in data/latteRefs.ts
// (scripts/latte-refs.ts regenerates them after a physics change).

import { OWNER_DEMO, type TrackKey } from './demo';

export type DesignId = 'heart' | 'tulip' | 'rosetta' | 'ripple' | 'swan';
export const DESIGN_IDS: readonly DesignId[] = ['heart', 'tulip', 'rosetta', 'ripple', 'swan'];

export interface DesignTrack {
  keys: readonly TrackKey[];
  /** Length of the pour, seconds. */
  duration: number;
  /** When the spout drops low and when the last sweep starts (Gaz's narration). */
  lay: number;
  pull: number;
}

export interface Design {
  id: DesignId;
  /** 1–5, how hard it is to pour. */
  level: number;
  /** Separate layers (leaves, tulip pushes) on each side of the stem in a good one. */
  layers: number;
  /** Mirror-symmetric about the pull-through (a swan isn't). */
  symmetric: boolean;
  /** Spout height of the assisted pull-through, cm: the swan's neck is drawn white, not cut. */
  lift: number;
}

export const DESIGNS: Record<DesignId, Design> = {
  heart: { id: 'heart', level: 1, layers: 0, symmetric: true, lift: 3 },
  tulip: { id: 'tulip', level: 2, layers: 3, symmetric: true, lift: 3 },
  rosetta: { id: 'rosetta', level: 3, layers: 8, symmetric: true, lift: 3 },
  ripple: { id: 'ripple', level: 4, layers: 5, symmetric: true, lift: 3 },
  swan: { id: 'swan', level: 5, layers: 7, symmetric: false, lift: 1.8 },
};

const LOW = 0.6;
const HIGH = 7;

/** From high up, until the cup is about half full. */
function fillKeys(end: number, x = 0, y = -0.1): TrackKey[] {
  return [
    { t: 0, x: 0, y: -0.2, h: HIGH, hold: false },
    { t: 0.3, x: 0, y: -0.2, h: HIGH, hold: true },
    { t: end, x, y, h: HIGH, hold: true },
  ];
}

/** Side to side `n` times (half swings) from y0 back to y1, narrowing; `still` swings in place. */
function wiggle(
  k: TrackKey[],
  t: number,
  o: {
    n: number;
    half: number;
    amp: number;
    end: number;
    x0: number;
    x1: number;
    y0: number;
    y1: number;
    still: number;
  },
): number {
  for (let i = 0; i < o.n; i++) {
    t += o.half;
    const u = Math.max(0, (i - o.still) / (o.n - 1 - o.still));
    const a = o.amp + (o.end - o.amp) * u;
    const x = o.x0 + (o.x1 - o.x0) * u + (i % 2 ? a : -a);
    k.push({ t, x, y: o.y0 + (o.y1 - o.y0) * u, h: LOW, hold: true });
  }
  return t;
}

/** Lift, keep pouring and sweep forward to the far edge; let go there. */
function cut(k: TrackKey[], t: number, y: number, dur = 0.6): number {
  k.push({ t: t + 0.14, x: 0, y, h: 3, hold: true });
  k.push({ t: t + 0.14 + dur, x: 0, y: 0.88, h: 3, hold: false });
  k.push({ t: t + 0.7 + dur, x: 0, y: 0.7, h: HIGH, hold: false });
  return t + 1 + dur;
}

function tulip(): DesignTrack {
  const k = fillKeys(2.5);
  k.push({ t: 2.55, x: 0, y: 0.1, h: HIGH, hold: false });
  let t = 3;
  const lay = t;
  const ys = [0.22, -0.08, -0.42];
  const len = [1.0, 0.95, 1.15];
  ys.forEach((y, i) => {
    k.push({ t, x: 0, y, h: LOW, hold: true });
    t += len[i] as number;
    if (i < 2) {
      k.push({ t, x: 0, y, h: LOW, hold: false });
      t += 0.35;
    } else k.push({ t, x: 0, y, h: LOW, hold: true });
  });
  const pull = t;
  return { keys: k, duration: cut(k, t, -0.5), lay, pull };
}

function rosetta(): DesignTrack {
  const k = fillKeys(2.5, 0, 0.1);
  k.push({ t: 2.8, x: 0, y: 0.12, h: LOW, hold: true });
  const pull = wiggle(k, 2.8, {
    n: 17,
    half: 0.18,
    amp: 0.34,
    end: 0.07,
    x0: 0,
    x1: 0,
    y0: 0.12,
    y1: -0.66,
    still: 5,
  });
  return { keys: k, duration: cut(k, pull, -0.7), lay: 2.8, pull };
}

function ripple(): DesignTrack {
  const k = fillKeys(2.7, 0, 0);
  k.push({ t: 3, x: 0, y: -0.02, h: LOW, hold: true });
  const t = wiggle(k, 3, {
    n: 12,
    half: 0.16,
    amp: 0.3,
    end: 0.2,
    x0: 0,
    x1: 0,
    y0: -0.02,
    y1: -0.3,
    still: 3,
  });
  k.push({ t: t + 0.12, x: 0, y: -0.42, h: LOW, hold: true });
  k.push({ t: t + 0.95, x: 0, y: -0.42, h: LOW, hold: true });
  const pull = t + 0.95;
  return { keys: k, duration: cut(k, pull, -0.5), lay: 3, pull };
}

function swan(): DesignTrack {
  const k = fillKeys(2.4, -0.15, 0.1);
  k.push({ t: 2.7, x: -0.2, y: 0.12, h: LOW, hold: true });
  const t = wiggle(k, 2.7, {
    n: 14,
    half: 0.17,
    amp: 0.28,
    end: 0.08,
    x0: -0.2,
    x1: -0.02,
    y0: 0.12,
    y1: -0.52,
    still: 3,
  });
  // Round the bottom of the wing and up the outside: the lifted, thinner stream draws the neck.
  k.push({ t: t + 0.12, x: 0.1, y: -0.6, h: 1.8, hold: false });
  k.push({ t: t + 0.3, x: 0.3, y: -0.52, h: 1.8, hold: true });
  k.push({ t: t + 0.62, x: 0.42, y: -0.12, h: 1.8, hold: true });
  k.push({ t: t + 0.9, x: 0.34, y: 0.28, h: 1.4, hold: true });
  // A short stop swells the head; a flick sideways pulls out the beak.
  k.push({ t: t + 1.05, x: 0.36, y: 0.5, h: 0.8, hold: true });
  k.push({ t: t + 1.45, x: 0.4, y: 0.52, h: 0.8, hold: true });
  k.push({ t: t + 1.65, x: 0.72, y: 0.36, h: 2.4, hold: false });
  k.push({ t: t + 2.1, x: 0.7, y: 0.36, h: HIGH, hold: false });
  return { keys: k, duration: t + 2.4, lay: 2.7, pull: t + 0.12 };
}

const cache: Partial<Record<DesignId, DesignTrack>> = {};
/** The reference pour of a design (built once). */
export function designTrack(id: DesignId): DesignTrack {
  let t = cache[id];
  if (!t) {
    t =
      id === 'heart'
        ? { keys: OWNER_DEMO, duration: 8.2, lay: 3.8, pull: 6.35 }
        : { tulip, rosetta, ripple, swan }[id]();
    cache[id] = t;
  }
  return t;
}
