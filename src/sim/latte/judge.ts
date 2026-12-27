// Judging a cup against a design. Like score.ts (which still judges a heart), it reads the foam
// field only: what ended up on the coffee, not how the jug moved.
//
//   shape     the outline (layers filled in) against the design's own silhouette
//   layers    separate white layers down each side: leaves, pushes
//   symmetry  mirror match across the stem (a swan: white on both sides of the gap instead)
//   position  centred in the cup
//   contrast  crisp white against brown, no beige mud

import { latteRef, REF } from '../../data/latteRefs';
import { band, clamp } from '../math';
import { DESIGN_IDS, DESIGNS, type DesignId } from './designs';
import { GRID } from './field';
import { scorePattern, type PatternScore } from './score';

export interface DesignScore {
  id: DesignId;
  /** Overall, 0–1. */
  art: number;
  shape: number;
  layers: number;
  symmetry: number;
  position: number;
  contrast: number;
  /** Layers counted (the average of both sides). */
  layerCount: number;
  coverage: number;
  /** Overlap with the design's silhouette, 0–1. */
  iou: number;
}

const N = REF;
const cellX = (i: number): number => ((i + 0.5) / N) * 2 - 1;

/** Shrink the foam field to the judge's grid: 1 where most of the cell is white. */
export function shrink(foam: Float32Array): Uint8Array {
  const out = new Uint8Array(N * N);
  const s = GRID / N;
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      let sum = 0;
      let n = 0;
      for (let b = Math.floor(j * s); b < (j + 1) * s; b++)
        for (let a = Math.floor(i * s); a < (i + 1) * s; a++) {
          sum += (foam[b * GRID + a] as number) > 0.5 ? 1 : 0;
          n++;
        }
      out[j * N + i] = sum * 2 >= n ? 1 : 0;
    }
  return out;
}

/** The outline a pattern reads as from across the bar: gaps between layers closed up. */
export function silhouette(m: Uint8Array, r = 4): Uint8Array {
  const grow = (src: Uint8Array, want: number): Uint8Array => {
    // Separable square dilation of the cells equal to `want`.
    const mid = src.slice();
    const out = src.slice();
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        if (src[j * N + i] !== want) continue;
        for (let a = Math.max(0, i - r); a <= Math.min(N - 1, i + r); a++) mid[j * N + a] = want;
      }
    out.set(mid);
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        if (mid[j * N + i] !== want) continue;
        for (let b = Math.max(0, j - r); b <= Math.min(N - 1, j + r); b++) out[b * N + i] = want;
      }
    return out;
  };
  return grow(grow(m, 1), 0);
}

interface Blob {
  area: number;
  cx: number;
  cy: number;
}

function blob(m: Uint8Array): Blob {
  let a = 0;
  let cx = 0;
  let cy = 0;
  for (let k = 0; k < m.length; k++) {
    if (m[k] !== 1) continue;
    a++;
    cx += cellX(k % N);
    cy += cellX(Math.floor(k / N));
  }
  return { area: a, cx: a ? cx / a : 0, cy: a ? cy / a : 0 };
}

/** Overlap of `m` with the reference, both moved to their centres and scaled to the same area,
 *  best over a few small turns. */
function fitShape(m: Uint8Array, mb: Blob, ref: Uint8Array, rb: Blob): number {
  const k = Math.sqrt(mb.area / rb.area);
  let best = 0;
  for (let turn = -2; turn <= 2; turn++) {
    const c = Math.cos(turn * 0.1);
    const s = Math.sin(turn * 0.1);
    let inter = 0;
    let refIn = 0;
    // Sampled in the reference's frame, over an area wide enough for either shape.
    for (let j = -N / 2; j < N * 1.5; j++)
      for (let i = -N / 2; i < N * 1.5; i++) {
        const inside = i >= 0 && j >= 0 && i < N && j < N;
        const r = inside && ref[j * N + i] === 1;
        if (!r) continue;
        refIn++;
        const x = cellX(i) - rb.cx;
        const y = cellX(j) - rb.cy;
        const px = mb.cx + (x * c - y * s) * k;
        const py = mb.cy + (x * s + y * c) * k;
        const a = Math.floor(((px + 1) / 2) * N);
        const b = Math.floor(((py + 1) / 2) * N);
        if (a >= 0 && b >= 0 && a < N && b < N && m[b * N + a] === 1) inter++;
      }
    best = Math.max(best, inter / (2 * refIn - inter));
  }
  return best;
}

/** White runs along a column at x (field units), ignoring slivers. */
function runs(foam: Float32Array, x: number): number {
  const i = Math.floor(((x + 1) / 2) * GRID);
  if (i < 0 || i >= GRID) return 0;
  let n = 0;
  let white = 0;
  let gap = 9;
  for (let j = 0; j < GRID; j++) {
    if ((foam[j * GRID + i] as number) > 0.5) {
      if (white === 0 && gap >= 1) n++;
      white++;
      gap = 0;
    } else {
      if (white === 1) n--; // a fleck, not a layer
      white = 0;
      gap++;
    }
  }
  return n;
}

/** Most layers crossed by any column on one side of the stem. */
function sideLayers(foam: Float32Array, cx: number, side: number): number {
  let best = 0;
  for (let d = 0.14; d <= 0.6; d += 0.03) best = Math.max(best, runs(foam, cx + side * d));
  return best;
}

/** Layers on the left and right of the stem. */
export function countLayers(foam: Float32Array, cx: number): [number, number] {
  return [sideLayers(foam, cx, -1), sideLayers(foam, cx, 1)];
}

const refShape = new Map<DesignId, { mask: Uint8Array; b: Blob }>();
export function refSilhouette(id: DesignId): Uint8Array {
  return ref(id).mask;
}
function ref(id: DesignId): { mask: Uint8Array; b: Blob } {
  let r = refShape.get(id);
  if (!r) {
    const mask = silhouette(latteRef(id));
    r = { mask, b: blob(mask) };
    refShape.set(id, r);
  }
  return r;
}

function mirror(m: Uint8Array, cx: number): number {
  let match = 0;
  let a = 0;
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      if (m[j * N + i] !== 1) continue;
      a++;
      const mi = Math.floor(((2 * cx - cellX(i) + 1) / 2) * N);
      if (mi >= 0 && mi < N && m[j * N + mi] === 1) match++;
    }
  return a ? match / (2 * a - match) : 0;
}

/** Score a cup as the design that was called. `heart`: the heart scorer's result if it's at hand. */
export function judgeDesign(
  foam: Float32Array,
  id: DesignId,
  heart: PatternScore = scorePattern(foam),
): DesignScore {
  const base = {
    id,
    coverage: heart.coverage,
    contrast: heart.definition,
  };
  const m = shrink(foam);
  const sil = silhouette(m);
  const mb = blob(sil);
  if (mb.area < 60)
    return {
      ...base,
      art: 0,
      shape: 0,
      layers: 0,
      symmetry: 0,
      position: 0,
      layerCount: 0,
      iou: 0,
    };
  const [l, r] = countLayers(foam, mb.cx);
  if (id === 'heart') {
    // Lines through a heart (it was wiggled, or poured in pushes) make it something else.
    const lines = Math.max(0, (l + r) / 2 - 1.5);
    const clean = clamp(1 - lines * 0.25, 0.4, 1);
    return {
      ...base,
      art: heart.art * clean,
      shape: heart.shape,
      layers: clean,
      symmetry: heart.symmetry,
      position: heart.position,
      layerCount: (l + r) / 2,
      iou: heart.iou,
    };
  }
  const d = DESIGNS[id];
  const rf = ref(id);
  // A swan is as much the gap between wing and neck as the outline, so its cup is matched as it is.
  const iou = d.symmetric
    ? fitShape(sil, mb, rf.mask, rf.b)
    : fitShape(m, blob(m), latteRef(id), blob(latteRef(id)));
  const size = 0.3 + 0.7 * band(mb.area / rf.b.area, 0.6, 1.5, 0.4, 0.7);
  const shape = clamp((iou - 0.5) / (0.88 - 0.5)) * size;
  // Both sides count, the weaker one twice: a rosetta with leaves down one side only is half one.
  const count = d.symmetric ? (l + r + Math.min(l, r)) / 3 : l;
  // One layer is just a blob; the called number of them is full marks. Far more than called is a
  // different design (a tulip isn't a rosetta).
  const layers =
    clamp((count - 1) / (d.layers - 1)) * band(count, 0, d.layers * 1.6, 1, d.layers * 1.4);
  const sym = d.symmetric ? clamp((mirror(sil, mb.cx) - 0.55) / 0.37) : clamp((iou - 0.4) / 0.35);
  const off = Math.hypot(mb.cx - rf.b.cx, mb.cy - rf.b.cy);
  const position = clamp(1 - (off - 0.08) / 0.35);
  // Neat, centred and crisp only count for something once it reads as the design.
  const gate = clamp((shape * 0.5 + layers * 0.5) / 0.5);
  const art =
    0.36 * shape + 0.34 * layers + gate * (0.14 * sym + 0.08 * position + 0.08 * heart.definition);
  return {
    ...base,
    art: clamp(art * (layers < 0.2 ? 0.5 : 1)),
    shape,
    layers,
    symmetry: sym,
    position,
    layerCount: count,
    iou,
  };
}

/** What a cup reads as: the design it scores best at (harder designs win near-ties). */
export function recognise(
  foam: Float32Array,
  heart: PatternScore = scorePattern(foam),
): DesignScore {
  let best = judgeDesign(foam, 'heart', heart);
  for (const id of DESIGN_IDS) {
    if (id === 'heart') continue;
    const s = judgeDesign(foam, id, heart);
    if (s.art > best.art) best = s;
  }
  return best;
}
