import { describe, expect, it } from 'vitest';
import { STEP } from '../../src/core/clock';
import {
  createVrBar,
  emptyVrBarInput,
  stepVrBar,
  VR_RIM,
  type VrBar,
  type VrBarEvent,
  type VrBarInput,
} from '../../src/core/vrBar';
import { DOSE_TARGET, GRIND_RATE, SHOT_TARGET } from '../../src/sim/espresso';
import { PITCHER_MILK } from '../../src/sim/latte/pitcher';
import type { PourInput } from '../../src/sim/latte/field';
import { createVrDemoPour, stepVrDemoPour } from '../../src/sim/vr/demoPour';
import { pourToJug, type JugPose } from '../../src/sim/vr/pourPose';

function run(
  b: VrBar,
  input: VrBarInput,
  seconds: number,
  events: VrBarEvent[] = [],
): VrBarEvent[] {
  const n = Math.round(seconds / STEP);
  for (let i = 0; i < n; i++) {
    stepVrBar(b, input, STEP);
    input.brewPressed = false;
    input.resetPressed = false;
    events.push(...b.events);
    b.events.length = 0;
  }
  return events;
}

const jug = (): JugPose => ({
  dx: 0,
  dy: 0.07,
  dz: 0,
  cupYaw: 0,
  surfaceDrop: 0.01,
  tilt: 0,
  milk: 1,
  milkFull: PITCHER_MILK,
});

/** Grind a good dose, lock in, pull a ~28 s shot into the cup. */
function pullGoodShot(b: VrBar, input: VrBarInput, events: VrBarEvent[]): void {
  input.portafilterAt = 'grinder';
  input.grindHeld = true;
  run(b, input, 19 / GRIND_RATE, events);
  input.grindHeld = false;
  input.portafilterAt = 'hand';
  run(b, input, 0.5, events);
  input.portafilterAt = 'group';
  input.cupAt = 'group';
  input.brewPressed = true;
  while (b.espresso.shotTime < 28) run(b, input, STEP, events);
  input.brewPressed = true;
  run(b, input, STEP, events);
}

describe('VR bar', () => {
  it('starts on the grind step with a full jug', () => {
    const b = createVrBar();
    expect(b.step).toBe('grind');
    expect(b.jugMilk).toBe(PITCHER_MILK);
  });

  it('only grinds with the portafilter in the grinder', () => {
    const b = createVrBar();
    const input = emptyVrBarInput();
    input.portafilterAt = 'hand';
    input.grindHeld = true;
    run(b, input, 1);
    expect(b.espresso.dose).toBe(0);
    input.portafilterAt = 'grinder';
    const ev = run(b, input, 1);
    expect(b.espresso.dose).toBeCloseTo(GRIND_RATE, 0);
    expect(ev[0]).toEqual({ type: 'grindStart' });
  });

  it('brew needs the portafilter locked in', () => {
    const b = createVrBar();
    const input = emptyVrBarInput();
    input.portafilterAt = 'grinder';
    input.grindHeld = true;
    run(b, input, 3.6);
    input.grindHeld = false;
    input.portafilterAt = 'hand';
    input.brewPressed = true;
    run(b, input, 0.1);
    expect(b.espresso.extracting).toBe(false);
    expect(b.step).toBe('lock');
  });

  it('a shot with no cup under it goes to the drip tray', () => {
    const b = createVrBar();
    const input = emptyVrBarInput();
    input.portafilterAt = 'grinder';
    input.grindHeld = true;
    run(b, input, 3.6);
    input.grindHeld = false;
    input.portafilterAt = 'group';
    input.cupAt = 'bench';
    expect(run(b, input, STEP)).toEqual([{ type: 'grindStop' }]);
    expect(b.step).toBe('cup');
    input.brewPressed = true;
    run(b, input, 4);
    expect(b.cupEspresso).toBe(0);
    expect(b.wasted).toBeGreaterThan(0);
  });

  it('pulling the portafilter out stops the shot', () => {
    const b = createVrBar();
    const input = emptyVrBarInput();
    input.grindHeld = true;
    run(b, input, 3.6);
    input.grindHeld = false;
    input.portafilterAt = 'group';
    input.cupAt = 'group';
    input.brewPressed = true;
    run(b, input, 3);
    input.portafilterAt = 'hand';
    const ev = run(b, input, STEP);
    expect(ev).toContainEqual({ type: 'shotStop', inCup: true });
    expect(b.espresso.done).toBe(true);
  });

  it('a good shot lands in the cup and moves on to the pour', () => {
    const b = createVrBar();
    const input = emptyVrBarInput();
    const ev: VrBarEvent[] = [];
    pullGoodShot(b, input, ev);
    expect(b.espresso.dose).toBeGreaterThanOrEqual(DOSE_TARGET[0]);
    expect(b.espresso.dose).toBeLessThanOrEqual(DOSE_TARGET[1]);
    expect(b.espresso.shotTime).toBeGreaterThanOrEqual(SHOT_TARGET[0]);
    expect(b.espresso.shotTime).toBeLessThanOrEqual(SHOT_TARGET[1]);
    expect(b.cupEspresso).toBeGreaterThan(20);
    expect(ev.map((e) => e.type)).toEqual(['grindStart', 'grindStop', 'shotStart', 'shotStop']);
    expect(b.step).toBe('pour');
  });

  it('tilting the jug over the cup fills it; the pass serves and scores it', () => {
    const b = createVrBar();
    const input = emptyVrBarInput();
    const ev: VrBarEvent[] = [];
    pullGoodShot(b, input, ev);
    input.cupAt = 'hand';
    input.jug = jug();
    input.jug.tilt = Math.PI / 2;
    run(b, input, 3, ev);
    expect(b.pour.milkIn).toBeGreaterThan(0.3);
    expect(b.jugMilk).toBeLessThan(PITCHER_MILK);
    input.jug = null;
    input.cupAt = 'pass';
    run(b, input, STEP, ev);
    expect(b.result).not.toBeNull();
    expect(b.step).toBe('served');
    expect(ev.filter((e) => e.type === 'served')).toHaveLength(1);
    // Frozen once served: more pouring changes nothing.
    const milkIn = b.pour.milkIn;
    input.jug = jug();
    input.jug.tilt = Math.PI / 2;
    run(b, input, 1, ev);
    expect(b.pour.milkIn).toBe(milkIn);
  });

  it("Gaz's demo track poured through the VR jug mapping draws a heart", () => {
    const b = createVrBar();
    const input = emptyVrBarInput();
    pullGoodShot(b, input, []);
    input.cupAt = 'hand';
    const demo = createVrDemoPour();
    const stream: PourInput = { x: 0, y: 0, height: 7, flow: 0 };
    const pose = jug();
    while (!demo.done) {
      stepVrDemoPour(demo, stream);
      // Surface drop as the cup really has it (world/layout liquidDrop), so low pours dip under the rim.
      const drop = (1 - b.pour.fill) * (0.062 - 0.012) + 0.004;
      input.jug = pourToJug(stream, VR_RIM, 0.4, drop, b.jugMilk, PITCHER_MILK, pose);
      run(b, input, STEP);
    }
    input.jug = null;
    input.cupAt = 'pass';
    run(b, input, STEP);
    const r = b.result;
    expect(r).not.toBeNull();
    expect(r?.attempt.valid).toBe(true);
    expect(r?.attempt.pattern.heartness).toBeGreaterThan(0.5);
    expect(r?.attempt.total).toBeGreaterThanOrEqual(60);
  });

  it('reset starts a fresh cup and bumps the reset count', () => {
    const b = createVrBar();
    const input = emptyVrBarInput();
    pullGoodShot(b, input, []);
    input.resetPressed = true;
    const ev = run(b, input, STEP);
    expect(ev).toEqual([{ type: 'reset' }]);
    expect(b.resets).toBe(1);
    expect(b.espresso.dose).toBe(0);
    expect(b.cupEspresso).toBe(0);
  });
});
