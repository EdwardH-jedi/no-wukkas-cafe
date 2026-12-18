// VR pouring: the player's real hand is the jug. This turns the jug's pose relative to the cup into
// the same PourInput the mouse pour feeds the latte field (aim in cup-rim coordinates, height above
// the coffee in cm, flow 0–1). Flow comes from how far the jug is tipped past the angle at which
// the milk reaches the spout, and that angle grows as the jug empties (a fuller jug pours sooner).
// Pure: plain numbers in, plain numbers out (AGENTS.md §4 rule 1).

import { clamp } from '../math';
import { HEIGHT_MAX, HEIGHT_MIN } from '../latte/pitcher';
import type { PourInput } from '../latte/field';

const DEG = Math.PI / 180;
/** Tilt (from upright, toward the spout) at which a full jug starts to pour. */
export const LIP_FULL = 28 * DEG;
/** …and a nearly empty one. */
export const LIP_EMPTY = 78 * DEG;
/** Extra tilt past the lip for a full-strength stream. */
export const FLOW_RANGE = 32 * DEG;

/** Where the jug is relative to the cup, all in metres and radians. */
export interface JugPose {
  /** Spout tip minus the cup's rim centre, world axes (x right, y up, z toward the player). */
  dx: number;
  dy: number;
  dz: number;
  /** Cup's rotation about world up (the art turns with the cup). */
  cupYaw: number;
  /** How far the coffee surface sits below the rim, m. */
  surfaceDrop: number;
  /** Jug tilt toward its spout, radians: 0 = upright, π/2 = spout straight down. */
  tilt: number;
  /** Milk left in the jug, cup volumes (latte/pitcher PITCHER_MILK = full). */
  milk: number;
  /** Full jug, cup volumes. */
  milkFull: number;
}

/** Tilt at which milk reaches the spout, for this much milk left. */
export function lipAngle(milk: number, milkFull: number): number {
  const left = milkFull > 0 ? clamp(milk / milkFull) : 0;
  return LIP_EMPTY + (LIP_FULL - LIP_EMPTY) * left;
}

/** Stream flow 0–1 from tilt and milk left. */
export function tiltFlow(tilt: number, milk: number, milkFull: number): number {
  if (milk <= 0) return 0;
  return clamp((tilt - lipAngle(milk, milkFull)) / FLOW_RANGE);
}

/**
 * Jug pose → PourInput. `rimRadius` is the cup's inner rim radius in metres (the field's unit
 * disc). Milk falls straight down, so the aim is the spout's horizontal offset, turned into the
 * cup's frame (field +y = the cup's far side, away from the player at yaw 0). Writes into `out`
 * so the XR frame loop allocates nothing.
 */
export function jugToPour(p: JugPose, rimRadius: number, out: PourInput): PourInput {
  const c = Math.cos(p.cupYaw);
  const s = Math.sin(p.cupYaw);
  // World → cup frame: undo the cup's yaw (rotation about +y).
  const lx = c * p.dx - s * p.dz;
  const lz = s * p.dx + c * p.dz;
  out.x = lx / rimRadius;
  out.y = -lz / rimRadius;
  out.height = clamp((p.dy + p.surfaceDrop) * 100, HEIGHT_MIN, HEIGHT_MAX);
  // A spout dipped below the rim still pours: inside the rim it is drawing close to the surface (as
  // it should for the art); outside it, the latte field counts the milk as spilled.
  out.flow = tiltFlow(p.tilt, p.milk, p.milkFull);
  return out;
}

/**
 * The inverse of jugToPour: the jug pose that pours `p` (tilt just under the lip when the flow is
 * 0). The desktop bot uses it to play Gaz's demo track with simulated hands, and tests use it to
 * check the round trip.
 */
export function pourToJug(
  p: PourInput,
  rimRadius: number,
  cupYaw: number,
  surfaceDrop: number,
  milk: number,
  milkFull: number,
  out: JugPose,
): JugPose {
  const c = Math.cos(cupYaw);
  const s = Math.sin(cupYaw);
  const lx = p.x * rimRadius;
  const lz = -p.y * rimRadius;
  out.dx = c * lx + s * lz;
  out.dz = -s * lx + c * lz;
  out.dy = p.height / 100 - surfaceDrop;
  out.cupYaw = cupYaw;
  out.surfaceDrop = surfaceDrop;
  out.milk = milk;
  out.milkFull = milkFull;
  const lip = lipAngle(milk, milkFull);
  out.tilt = p.flow > 0 ? lip + clamp(p.flow) * FLOW_RANGE : Math.max(0, lip - 10 * DEG);
  return out;
}
