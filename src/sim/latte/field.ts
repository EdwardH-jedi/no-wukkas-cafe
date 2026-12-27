// Latte-art pour simulation.
//
// The coffee surface is a GRID² field of foam coverage (0 = crema, 1 = white microfoam) over
// the unit disc, in coordinates normalised to the current surface radius. Each fixed step:
//   1. milk leaves the pitcher at `flow`; it lands in the cup, on the rim, or on the counter;
//   2. the stream pushes the surface outward from the impact point (a 2D source flow), drags it
//      along when the pitcher moves, and nudges it forward (the pour's momentum);
//   3. the field is advected semi-Lagrangian along that velocity;
//   4. if the spout is low enough, foam surfaces at the impact point (white); if it is high, the
//      milk dives under the crema and only fills the cup.
// No randomness: the same inputs always produce the same pattern.

import { clamp, smoothstep } from '../math';
import type { MilkQuality } from '../milk';

export const GRID = 192;
export const CELL = 2 / GRID;
/** Cup fill after the espresso shot, in cup volumes. */
export const ESPRESSO_FILL = 0.22;
/** Cup volumes per second at full tilt. */
export const MAX_FLOW = 0.12;
/** Below this height (cm above the surface) foam floats; above SURF_HIGH it sinks. */
export const SURF_LOW = 1.1;
export const SURF_HIGH = 4.6;

/** Physics tuning (field units are surface radii). */
export const PHYSICS = {
  /** Area pushed outward per second at full flow. */
  source: 0.5,
  /** How much of the pitcher's motion the surface follows near the stream. */
  drag: 1.2,
  liftDrag: 2.2,
  /** Share of its drag a lifted stream keeps once it runs off the white. */
  liftSlip: 0.3,
  /** Forward push from the stream's momentum (+y): foam rolls away from the spout. */
  jet: 0.45,
  jetWidth: 0.4,
  /** Length of the stream's wake: foam behind a moving stream follows it (makes the cleft). */
  wake: 0.4,
  /** …and of a lifted one: it reaches back past the near edge and draws crema in (the cleft). */
  liftWake: 0.7,
  /** Half-width of the drag channel either side of the stream. */
  dragWidth: 0.055,
  /** The same for a lifted stream: the pull-through folds a wider band toward the point. */
  liftWidth: 0.08,
  /** A lifted stream's drag dies away over this distance from the wall. */
  pileBand: 1,
  /** The surface slows to a stop over this distance from the cup wall. */
  wallBand: 0.14,
  /** A low stream laying foam barely drags the surface sideways (its layers stay layers); a lifted,
   *  thinner one cuts in and pulls it along (the pull-through). Share of `drag` when right down. */
  lowDrag: 0.16,
  /** The crema line round the stream: as it moves over white (a wiggle) or starts a new push, the
   *  skin it lands on keeps a thin dark edge, which is what separates leaves and tulip layers. */
  skin: 26,
  /** Sideways stream speed (field units/s) at which that line is fully drawn. A push straight
   *  forward or back drags no line. */
  skinSpeed: 1.4,
  /** Seconds after a fresh low push starts during which it still draws the line. */
  skinFresh: 0.46,
  /** Surface tension: soft edges snap back to crisp ones, per second. */
  tension: 9,
};

export interface PourInput {
  /** Spout position in cup-rim coordinates: centre (0,0), rim at radius 1, +y = far side. */
  x: number;
  y: number;
  /** Spout height above the coffee surface, cm. */
  height: number;
  /** Stream flow, 0–1 of MAX_FLOW. */
  flow: number;
}

export interface PourState {
  foam: Float32Array;
  tmp: Float32Array;
  tmp2: Float32Array;
  ux: Float32Array;
  uy: Float32Array;
  /** Cup fill in cup volumes (1 = brim). */
  fill: number;
  /** Milk that ended up in the cup. */
  milkIn: number;
  /** Milk that missed the cup or ran over the brim. */
  spill: number;
  /** Part of `spill` that came from overfilling. */
  overflow: number;
  /** Total milk out of the pitcher. */
  poured: number;
  time: number;
  /** Seconds spent pouring with the spout high (milk sinking) after the cup was already 70% full. */
  lateHighTime: number;
  /** Seconds spent pouring outside the cup. */
  missTime: number;
  /** Live flags from the last step, for reactions and sound. */
  missing: boolean;
  overflowing: boolean;
  drawing: boolean;
  pouring: boolean;
  /** Increments whenever the foam field changes. */
  version: number;
  lastFx: number;
  lastFy: number;
  hasLast: boolean;
  vx: number;
  vy: number;
  /** Seconds the current low push has been running (0 = not laying foam). */
  push: number;
}

export function createPour(): PourState {
  return {
    foam: new Float32Array(GRID * GRID),
    tmp: new Float32Array(GRID * GRID),
    tmp2: new Float32Array(GRID * GRID),
    ux: new Float32Array(GRID * GRID),
    uy: new Float32Array(GRID * GRID),
    fill: ESPRESSO_FILL,
    milkIn: 0,
    spill: 0,
    overflow: 0,
    poured: 0,
    time: 0,
    lateHighTime: 0,
    missTime: 0,
    missing: false,
    overflowing: false,
    drawing: false,
    pouring: false,
    version: 0,
    lastFx: 0,
    lastFy: 0,
    hasLast: false,
    vx: 0,
    vy: 0,
    push: 0,
  };
}

/** Radius of the liquid surface (in rim radii) at a given fill; the cup tapers toward the base. */
export function surfaceRadius(fill: number): number {
  return 0.66 + 0.34 * clamp(fill);
}

/** 0 = milk sinks under the crema, 1 = foam floats and draws. */
export function surfacing(height: number): number {
  return 1 - smoothstep(SURF_LOW, SURF_HIGH, height);
}

/** How much white the milk can make, from its texture. */
export function foamAbility(milk: MilkQuality): number {
  return clamp(milk.aeration / 0.26) * (1 - 0.4 * clamp(milk.bubbles));
}

/** Stiff, over-aerated foam piles up instead of flowing. */
function spreadAbility(milk: MilkQuality): number {
  return 1 - 0.55 * clamp((milk.aeration - 0.62) / 0.35);
}

/** The cells of the unit disc, with their coordinates: the loops below run over these only. */
interface Disc {
  k: Int32Array;
  x: Float32Array;
  y: Float32Array;
  wall: Float32Array;
}
let discCache: Disc | null = null;
function disc(): Disc {
  if (discCache) return discCache;
  const ks: number[] = [];
  const xs: number[] = [];
  const ys: number[] = [];
  const ws: number[] = [];
  for (let j = 0; j < GRID; j++) {
    const y = -1 + (j + 0.5) * CELL;
    for (let i = 0; i < GRID; i++) {
      const x = -1 + (i + 0.5) * CELL;
      const rr = x * x + y * y;
      if (rr > 1) continue;
      ks.push(j * GRID + i);
      xs.push(x);
      ys.push(y);
      ws.push(clamp((1 - Math.sqrt(rr)) / PHYSICS.wallBand));
    }
  }
  discCache = {
    k: Int32Array.from(ks),
    x: Float32Array.from(xs),
    y: Float32Array.from(ys),
    wall: Float32Array.from(ws),
  };
  return discCache;
}

function sample(f: Float32Array, x: number, y: number): number {
  // Field coords → continuous cell index.
  let gx = (x + 1) / CELL - 0.5;
  let gy = (y + 1) / CELL - 0.5;
  if (gx < 0) gx = 0;
  else if (gx > GRID - 1.001) gx = GRID - 1.001;
  if (gy < 0) gy = 0;
  else if (gy > GRID - 1.001) gy = GRID - 1.001;
  const i = gx | 0;
  const j = gy | 0;
  const tx = gx - i;
  const ty = gy - j;
  const k = j * GRID + i;
  const a = f[k] as number;
  const b = f[k + 1] as number;
  const c = f[k + GRID] as number;
  const d = f[k + GRID + 1] as number;
  return (a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty;
}

let cornerMax = 0;
/** Min of the four cells a bilinear sample at (x, y) reads; also sets `cornerMax`. */
function cornerMin(f: Float32Array, x: number, y: number): number {
  let gx = (x + 1) / CELL - 0.5;
  let gy = (y + 1) / CELL - 0.5;
  if (gx < 0) gx = 0;
  else if (gx > GRID - 1.001) gx = GRID - 1.001;
  if (gy < 0) gy = 0;
  else if (gy > GRID - 1.001) gy = GRID - 1.001;
  const k = (gy | 0) * GRID + (gx | 0);
  const a = f[k] as number;
  const b = f[k + 1] as number;
  const c = f[k + GRID] as number;
  const d = f[k + GRID + 1] as number;
  cornerMax = Math.max(a, b, c, d);
  return Math.min(a, b, c, d);
}

/** Advance the pour by `dt` seconds. Mutates `s` in place (typed arrays, no allocation). */
export function stepPour(s: PourState, input: PourInput, milk: MilkQuality, dt: number): void {
  s.time += dt;
  const flow = clamp(input.flow);
  const amount = flow * MAX_FLOW * dt;
  s.pouring = amount > 0;
  s.missing = false;
  s.overflowing = false;
  s.drawing = false;

  const rs = surfaceRadius(s.fill);
  const fx = input.x / rs;
  const fy = input.y / rs;
  // Impact velocity in field units/s (drives the drag); reset when the stream starts.
  if (s.hasLast && s.pouring) {
    const rvx = (fx - s.lastFx) / dt;
    const rvy = (fy - s.lastFy) / dt;
    s.vx += (rvx - s.vx) * 0.5;
    s.vy += (rvy - s.vy) * 0.5;
  } else {
    s.vx = 0;
    s.vy = 0;
  }
  s.lastFx = fx;
  s.lastFy = fy;
  s.hasLast = s.pouring;

  if (!s.pouring) {
    s.push = 0;
    return;
  }

  // Where does the milk land? Inside the rim → cup. Near the rim → partly splashes out.
  const rimDist = Math.hypot(input.x, input.y);
  const inCup = 1 - smoothstep(0.95, 1.04, rimDist);
  const inAmount = amount * inCup;
  s.poured += amount;
  s.spill += amount - inAmount;
  if (inCup < 0.5) {
    s.missing = true;
    s.missTime += dt;
  }
  if (inAmount <= 0) return;

  s.milkIn += inAmount;
  s.fill += inAmount;
  if (s.fill > 1) {
    const over = s.fill - 1;
    s.fill = 1;
    s.overflow += over;
    s.spill += over;
    s.overflowing = true;
  }

  const surf = surfacing(input.height);
  if (surf < 0.3 && s.fill > 0.7) s.lateHighTime += dt;

  // The stream only shapes the surface where it actually lands on it (not on the cup wall).
  const fd = Math.hypot(fx, fy);
  if (fd > 0.985) return;
  const effFlow = flow * inCup;
  const ability = foamAbility(milk);
  // A thin lifted stream mostly dives: it drags the foam along but leaves hardly any of its own.
  const deposit = (surf < 0.5 ? surf * 0.35 : surf) * ability;
  const spread = spreadAbility(milk);
  const r = (0.032 + 0.07 * Math.sqrt(effFlow)) / rs;
  const Q = PHYSICS.source * effFlow * spread * (0.3 + 0.7 * surf);
  const sig = r * 1.7 + 0.03;
  const jetK = PHYSICS.jet * effFlow;
  const jw2 = PHYSICS.jetWidth * PHYSICS.jetWidth;
  const twoPi = Math.PI * 2;
  const vx = s.vx;
  const vy = s.vy;
  const vlen = Math.hypot(vx, vy);
  const moving = vlen > 0.05;
  const tx = moving ? vx / vlen : 0;
  const ty = moving ? vy / vlen : 0;
  // A pull-through grips the foam it cuts; once there's only crema ahead of it, it slips over the
  // top and the foam it was drawing stops in a point.
  const grip =
    surf <= 0.75
      ? PHYSICS.liftSlip + (1 - PHYSICS.liftSlip) * sample(s.foam, fx + tx * 0.08, fy + ty * 0.08)
      : 1;
  const dragK =
    grip *
    (surf <= 0.75
      ? PHYSICS.liftDrag * Math.sqrt(Math.min(effFlow, 0.4))
      : PHYSICS.drag * Math.sqrt(effFlow)) *
    spread *
    (1 - (1 - PHYSICS.lowDrag) * smoothstep(0.55, 0.9, surf));
  const wake = surf <= 0.75 ? PHYSICS.liftWake : PHYSICS.wake;
  const dw = (surf > 0.75 ? PHYSICS.dragWidth : PHYSICS.liftWidth) + r * 0.5;
  const dw2 = dw * dw;
  const lifted = surf <= 0.75;

  // 2. Surface velocity: radial source + drag along the pitcher's motion + forward jet.
  const ux = s.ux;
  const uy = s.uy;
  const cells = disc();
  const N = cells.k.length;
  const jetFar = 6 * jw2;
  for (let n = 0; n < N; n++) {
    const k = cells.k[n] as number;
    const wall = cells.wall[n] as number;
    const dx = (cells.x[n] as number) - fx;
    const dy = (cells.y[n] as number) - fy;
    const d2 = dx * dx + dy * dy;
    // Radial source: solid-body inside the stream, 1/d outside.
    const sp = d2 < r * r ? Q / (twoPi * r * r) : Q / (twoPi * d2);
    let vxk = dx * sp;
    let vyk = dy * sp;
    if (moving) {
      // Anisotropic drag: short reach ahead of the stream, a long wake behind it.
      const along = dx * tx + dy * ty;
      const across = dx * ty - dy * tx;
      const sl = along >= 0 ? sig : wake;
      const e = (along * along) / (sl * sl) + (across * across) / dw2;
      if (e < 9) {
        // Foam piles up against the far side: a pull-through ends in a point, not a long neck.
        const g =
          Math.exp(-e) *
          (lifted
            ? clamp((1 - Math.hypot(cells.x[n] as number, cells.y[n] as number)) / PHYSICS.pileBand)
            : 1);
        vxk += vx * dragK * g;
        vyk += vy * dragK * g;
      }
    }
    // The jet only pushes what's ahead of (and beside) the spout.
    if (dy > -2 * sig && d2 < jetFar) vyk += jetK * Math.exp(-d2 / jw2);
    ux[k] = vxk * wall * dt;
    uy[k] = vyk * wall * dt;
  }

  // 3. MacCormack advection (semi-Lagrangian + error correction, clamped): keeps edges crisp.
  const phi = s.foam;
  const fwd = s.tmp;
  const back = s.tmp2;
  for (let n = 0; n < N; n++) {
    const k = cells.k[n] as number;
    fwd[k] = sample(
      phi,
      (cells.x[n] as number) - (ux[k] as number),
      (cells.y[n] as number) - (uy[k] as number),
    );
  }
  // Surface tension: soft edges snap crisp again (only as far as the milk holds foam at all).
  const tension = PHYSICS.tension * dt * ability * smoothstep(0.7, 0.9, surf);
  for (let n = 0; n < N; n++) {
    const k = cells.k[n] as number;
    const x = cells.x[n] as number;
    const y = cells.y[n] as number;
    const bk = sample(fwd, x + (ux[k] as number), y + (uy[k] as number));
    let v = (fwd[k] as number) + 0.5 * ((phi[k] as number) - bk);
    // Limiter: stay within the values the backtrace interpolated from.
    const lo = cornerMin(phi, x - (ux[k] as number), y - (uy[k] as number));
    const hi = cornerMax;
    if (v < lo) v = lo;
    else if (v > hi) v = hi;
    if (v > 0.02 && v < 0.98) v += tension * v * (1 - v) * (2 * v - 0.9);
    back[k] = v;
  }
  s.foam = back;
  s.tmp2 = phi;
  const foam = s.foam;

  // 4. Foam surfaces (or the stream drowns what is already there).
  // Moving over white, or starting a fresh push, it also keeps a crema line round itself.
  const reach = r * 1.6;
  s.push = surf > 0.55 ? s.push + dt : 0;
  const fresh = s.push > 0 ? 1 - smoothstep(PHYSICS.skinFresh * 0.5, PHYSICS.skinFresh, s.push) : 0;
  const skinRing = fresh > 0 ? 1 - Math.exp(-PHYSICS.skin * dt * fresh) : 0;
  const skinMove =
    surf > 0.55
      ? 1 - Math.exp(-PHYSICS.skin * dt * smoothstep(0.35, 1, Math.abs(vx) / PHYSICS.skinSpeed))
      : 0;
  const skinIn = r * 0.8;
  const skinOut = r * (1.25 + 0.35 * fresh) + CELL * 2.5;
  const rim = Math.max(reach, skinOut);
  const i0 = Math.max(0, Math.floor((fx - rim + 1) / CELL));
  const i1 = Math.min(GRID - 1, Math.ceil((fx + rim + 1) / CELL));
  const j0 = Math.max(0, Math.floor((fy - rim + 1) / CELL));
  const j1 = Math.min(GRID - 1, Math.ceil((fy + rim + 1) / CELL));
  const rate = 1 - Math.exp(-28 * dt * (0.35 + effFlow));
  const drown = surf < 0.2 ? 3.5 * dt * effFlow * (1 - surf / 0.2) : 0;
  for (let j = j0; j <= j1; j++) {
    const cy = -1 + (j + 0.5) * CELL;
    for (let i = i0; i <= i1; i++) {
      const cx = -1 + (i + 0.5) * CELL;
      if (cx * cx + cy * cy > 1) continue;
      const d = Math.hypot(cx - fx, cy - fy);
      if (d > rim) continue;
      const k = j * GRID + i;
      if (d > skinIn && d < skinOut) {
        // Ahead of and beside a moving stream only: what it leaves behind stays white.
        const ahead = (cx - fx) * tx + (cy - fy) * ty > -0.5 * d ? skinMove : 0;
        const skin = Math.max(skinRing, ahead);
        if (skin > 0) {
          foam[k] = (foam[k] as number) * (1 - skin);
          continue;
        }
      }
      if (d > reach) continue;
      const w = 1 - smoothstep(r * 0.55, reach, d);
      const cur = foam[k] as number;
      if (deposit > cur) {
        foam[k] = cur + (deposit - cur) * rate * w;
        if (deposit > 0.5) s.drawing = true;
      } else if (drown > 0) {
        foam[k] = cur * (1 - drown * w);
      }
    }
  }

  // Thin, under-aerated milk can't hold its shape: white slowly sinks back.
  const decay = clamp((0.2 - milk.aeration) / 0.2) * 0.5 * dt;
  if (decay > 0) for (let k = 0; k < foam.length; k++) foam[k] = (foam[k] as number) * (1 - decay);

  s.version++;
}

/** Foam coverage at field point (x, y); handy for tests and the inspection overlay. */
export function foamAt(s: PourState, x: number, y: number): number {
  return sample(s.foam, x, y);
}
