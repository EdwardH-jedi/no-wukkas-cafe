// The VR bar: one flat white made by hand. The view (src/vr/) reports where the portafilter and
// the cup are, what the buttons are doing and how the jug sits over the cup; this runs the same
// espresso and latte-field sims as Day 1 in fixed steps and scores the cup when it reaches the
// pass. Milk comes pre-steamed (silky) until VR phase V2 adds steaming. No DOM, no three.

import { scoreAttempt, type AttemptResult } from '../sim/attempt';
import {
  createEspresso,
  scoreEspresso,
  startShot,
  stepGrind,
  stepShot,
  stopShot,
  DOSE_TARGET,
  type EspressoScore,
  type EspressoState,
} from '../sim/espresso';
import { createPour, MAX_FLOW, stepPour, type PourInput, type PourState } from '../sim/latte/field';
import { PITCHER_MILK } from '../sim/latte/pitcher';
import { scorePattern } from '../sim/latte/score';
import { SILKY_MILK } from '../sim/milk';
import { scoreMilk } from '../sim/steam';
import { jugToPour, type JugPose } from '../sim/vr/pourPose';

/** Where a prop is: snapped into a station spot, held, or left somewhere on the bench. */
export type VrSpot = 'grinder' | 'group' | 'pass' | 'bench' | 'hand';

/** What the player should do next (drives the board's step list). */
export type VrStep = 'grind' | 'lock' | 'cup' | 'brew' | 'brewing' | 'pour' | 'serve' | 'served';

export interface VrBarInput {
  portafilterAt: VrSpot;
  cupAt: VrSpot;
  /** Grind button held (poked or triggered). */
  grindHeld: boolean;
  /** Brew button went down this step (an edge, not a hold). */
  brewPressed: boolean;
  /** Reset button went down this step. */
  resetPressed: boolean;
  /** The jug's pose over the cup while a hand holds it, else null (a jug on the bench is level).
   *  Its `milk` is overwritten with the bar's own count of milk left. */
  jug: JugPose | null;
}

export function emptyVrBarInput(): VrBarInput {
  return {
    portafilterAt: 'grinder',
    cupAt: 'bench',
    grindHeld: false,
    brewPressed: false,
    resetPressed: false,
    jug: null,
  };
}

export interface VrResult {
  attempt: AttemptResult;
  espresso: EspressoScore;
  /** Espresso in the cup, g. */
  cupEspresso: number;
}

export type VrBarEvent =
  | { type: 'grindStart' }
  | { type: 'grindStop' }
  | { type: 'shotStart' }
  | { type: 'shotStop'; inCup: boolean }
  | { type: 'pourStart' }
  | { type: 'pourStop' }
  | { type: 'served'; result: VrResult }
  | { type: 'reset' };

export interface VrBar {
  time: number;
  espresso: EspressoState;
  /** Espresso that landed in the cup / in the drip tray, g. */
  cupEspresso: number;
  wasted: number;
  pour: PourState;
  /** Milk left in the jug, cup volumes. */
  jugMilk: number;
  /** The last step's stream (aim, height, flow) for the view. */
  stream: PourInput;
  portafilterAt: VrSpot;
  cupAt: VrSpot;
  step: VrStep;
  result: VrResult | null;
  /** Bumped on every reset so the view can put the props back. */
  resets: number;
  /** Drained by the caller after each step. */
  events: VrBarEvent[];
}

/** Inner rim radius of the flat-white cup, m (world/layout CUP.rimR − CUP.wall). */
export const VR_RIM = 0.046 - 0.0045;
/** Below this much milk in the cup, the cup on the pass doesn't count as served. */
const MIN_SERVE_MILK = 0.05;

export function createVrBar(): VrBar {
  return {
    time: 0,
    espresso: createEspresso(),
    cupEspresso: 0,
    wasted: 0,
    pour: createPour(),
    jugMilk: PITCHER_MILK,
    stream: { x: 0, y: 0, height: 7, flow: 0 },
    portafilterAt: 'grinder',
    cupAt: 'bench',
    step: 'grind',
    result: null,
    resets: 0,
    events: [],
  };
}

function resetBar(b: VrBar): void {
  const fresh = createVrBar();
  const { events } = b;
  const resets = b.resets + 1;
  Object.assign(b, fresh);
  b.events = events;
  b.resets = resets;
  b.events.push({ type: 'reset' });
}

export function vrStep(b: VrBar): VrStep {
  if (b.result) return 'served';
  const e = b.espresso;
  if (e.extracting) return 'brewing';
  if (!e.done) {
    if (b.portafilterAt !== 'group') return e.dose < DOSE_TARGET[0] - 1 ? 'grind' : 'lock';
    return b.cupAt === 'group' ? 'brew' : 'cup';
  }
  return b.pour.fill < 0.85 ? 'pour' : 'serve';
}

/** Score the cup as it stands. */
export function scoreVrCup(b: VrBar): VrResult {
  const espresso = scoreEspresso(b.espresso);
  const attempt = scoreAttempt(
    scorePattern(b.pour.foam),
    { fill: b.pour.fill, spill: b.pour.spill, overflow: b.pour.overflow, milkIn: b.pour.milkIn },
    scoreMilk(SILKY_MILK),
    espresso,
  );
  return { attempt, espresso, cupEspresso: b.cupEspresso };
}

export function stepVrBar(b: VrBar, input: VrBarInput, dt: number): void {
  if (input.resetPressed) {
    resetBar(b);
    return;
  }
  b.time += dt;
  b.portafilterAt = input.portafilterAt;
  b.cupAt = input.cupAt;
  if (b.result) {
    b.step = 'served';
    return;
  }
  const e = b.espresso;

  // Grind: only into the portafilter sitting in the grinder, and only before the shot.
  const grinding = input.grindHeld && input.portafilterAt === 'grinder' && !e.extracting && !e.done;
  if (grinding !== e.grinding) b.events.push({ type: grinding ? 'grindStart' : 'grindStop' });
  stepGrind(e, grinding, dt);

  // Brew button toggles the pump; pulling the portafilter out also stops it.
  if (e.extracting && (input.brewPressed || input.portafilterAt !== 'group')) {
    stopShot(e);
    b.events.push({ type: 'shotStop', inCup: b.cupEspresso > 0 });
  } else if (input.brewPressed && !e.done && input.portafilterAt === 'group' && e.dose > 0) {
    startShot(e);
    b.events.push({ type: 'shotStart' });
  }
  const before = e.yield;
  const wasExtracting = e.extracting;
  stepShot(e, dt);
  const dripped = e.yield - before;
  if (dripped > 0) {
    if (input.cupAt === 'group') b.cupEspresso += dripped;
    else b.wasted += dripped;
  }
  // The machine gives up on its own at SHOT_MAX.
  if (wasExtracting && !e.extracting) b.events.push({ type: 'shotStop', inCup: b.cupEspresso > 0 });

  // Pour: the jug's pose over the cup is the stream (milk drains wherever it lands).
  const wasPouring = b.stream.flow > 0;
  if (input.jug && input.cupAt !== 'grinder') {
    input.jug.milk = b.jugMilk;
    jugToPour(input.jug, VR_RIM, b.stream);
    const wanted = b.stream.flow * MAX_FLOW * dt;
    if (wanted > b.jugMilk) b.stream.flow = b.jugMilk / (MAX_FLOW * dt);
  } else b.stream.flow = 0;
  if (b.stream.flow > 0) {
    stepPour(b.pour, b.stream, SILKY_MILK, dt);
    b.jugMilk = Math.max(0, b.jugMilk - b.stream.flow * MAX_FLOW * dt);
  }
  const pouring = b.stream.flow > 0;
  if (pouring !== wasPouring) b.events.push({ type: pouring ? 'pourStart' : 'pourStop' });

  // Serve: a cup with milk in it put down on the pass.
  if (input.cupAt === 'pass' && b.pour.milkIn >= MIN_SERVE_MILK && !pouring) {
    b.result = scoreVrCup(b);
    b.events.push({ type: 'served', result: b.result });
  }
  b.step = vrStep(b);
}
