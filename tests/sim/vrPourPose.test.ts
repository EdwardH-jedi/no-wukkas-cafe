import { describe, expect, it } from 'vitest';
import type { PourInput } from '../../src/sim/latte/field';
import { HEIGHT_MAX, HEIGHT_MIN } from '../../src/sim/latte/pitcher';
import {
  FLOW_RANGE,
  jugToPour,
  lipAngle,
  LIP_EMPTY,
  LIP_FULL,
  pourToJug,
  tiltFlow,
  type JugPose,
} from '../../src/sim/vr/pourPose';

const RIM = 0.0415;
const DEG = Math.PI / 180;
const pose = (over: Partial<JugPose> = {}): JugPose => ({
  dx: 0,
  dy: 0.05,
  dz: 0,
  cupYaw: 0,
  surfaceDrop: 0.01,
  tilt: 0,
  milk: 1,
  milkFull: 1,
  ...over,
});
const out = (): PourInput => ({ x: 0, y: 0, height: 0, flow: 0 });

describe('VR pour pose', () => {
  it('a fuller jug pours at a smaller tilt', () => {
    expect(lipAngle(1, 1)).toBeCloseTo(LIP_FULL);
    expect(lipAngle(0, 1)).toBeCloseTo(LIP_EMPTY);
    expect(lipAngle(0.5, 1)).toBeGreaterThan(LIP_FULL);
    expect(lipAngle(0.5, 1)).toBeLessThan(LIP_EMPTY);
  });

  it('flow starts at the lip and saturates FLOW_RANGE past it', () => {
    expect(tiltFlow(LIP_FULL - DEG, 1, 1)).toBe(0);
    expect(tiltFlow(LIP_FULL + FLOW_RANGE / 2, 1, 1)).toBeCloseTo(0.5);
    expect(tiltFlow(LIP_FULL + FLOW_RANGE * 2, 1, 1)).toBe(1);
    expect(tiltFlow(Math.PI / 2, 0, 1)).toBe(0); // empty jug
  });

  it('upright jug never pours', () => {
    expect(jugToPour(pose(), RIM, out()).flow).toBe(0);
  });

  it('maps the spout offset to cup-rim coordinates (+y = far side)', () => {
    const p = jugToPour(pose({ dx: RIM / 2, dz: -RIM }), RIM, out());
    expect(p.x).toBeCloseTo(0.5);
    expect(p.y).toBeCloseTo(1);
  });

  it('turns the aim with the cup', () => {
    // Cup turned 90° left: world -z (far) is now the cup's +x... check via the round trip instead.
    const yaw = Math.PI / 2;
    const p = jugToPour(pose({ dx: -RIM, dz: 0, cupYaw: yaw }), RIM, out());
    expect(Math.hypot(p.x, p.y)).toBeCloseTo(1);
    const back = pourToJug(p, RIM, yaw, 0.01, 1, 1, pose());
    expect(back.dx).toBeCloseTo(-RIM);
    expect(back.dz).toBeCloseTo(0);
  });

  it('height is spout above the coffee in cm, clamped to the pitcher range', () => {
    expect(jugToPour(pose({ dy: 0.03, surfaceDrop: 0.01 }), RIM, out()).height).toBeCloseTo(4);
    expect(jugToPour(pose({ dy: 0.5 }), RIM, out()).height).toBe(HEIGHT_MAX);
    expect(jugToPour(pose({ dy: -0.009, surfaceDrop: 0.01 }), RIM, out()).height).toBe(HEIGHT_MIN);
  });

  it('a spout dipped inside the cup below the rim still pours, close to the surface', () => {
    const p = jugToPour(pose({ dy: -0.035, surfaceDrop: 0.043, tilt: Math.PI / 2 }), RIM, out());
    expect(p.flow).toBe(1);
    expect(p.height).toBeCloseTo(0.8);
  });

  it('round-trips through pourToJug', () => {
    const want: PourInput = { x: 0.2, y: -0.3, height: 2.5, flow: 0.6 };
    const j = pourToJug(want, RIM, 0.7, 0.012, 0.6, 1, pose());
    const got = jugToPour(j, RIM, out());
    expect(got.x).toBeCloseTo(want.x);
    expect(got.y).toBeCloseTo(want.y);
    expect(got.height).toBeCloseTo(want.height);
    expect(got.flow).toBeCloseTo(want.flow);
    expect(
      jugToPour(pourToJug({ ...want, flow: 0 }, RIM, 0, 0.01, 1, 1, pose()), RIM, out()).flow,
    ).toBe(0);
  });
});
