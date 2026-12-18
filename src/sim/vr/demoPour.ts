// Gaz's demo pour (latte/demo OWNER_DEMO) replayed as a stream the VR bot can turn into a jug pose
// with pourToJug: the desktop preview's ?auto=1 bot and the tests pour a real heart through the
// same VR mapping a player's hand goes through.

import { STEP } from '../../core/clock';
import { controlsAt, DEMO_DURATION, OWNER_DEMO } from '../latte/demo';
import type { PourInput } from '../latte/field';
import {
  createPitcher,
  pitcherFlow,
  stepPitcher,
  type PitcherControls,
  type PitcherState,
} from '../latte/pitcher';

export interface VrDemoPour {
  t: number;
  pitcher: PitcherState;
  controls: PitcherControls;
  done: boolean;
}

export function createVrDemoPour(): VrDemoPour {
  const pitcher = createPitcher();
  const first = OWNER_DEMO[0];
  if (first) {
    pitcher.x = first.x;
    pitcher.y = first.y;
    pitcher.height = first.h;
  }
  return {
    t: 0,
    pitcher,
    controls: { targetX: 0, targetY: 0, targetHeight: 7, holding: false },
    done: false,
  };
}

/** Advance one fixed step; writes the stream the demo wants now into `out`. */
export function stepVrDemoPour(d: VrDemoPour, out: PourInput): PourInput {
  if (d.t >= DEMO_DURATION) d.done = true;
  controlsAt(OWNER_DEMO, d.t, d.controls);
  if (d.done) d.controls.holding = false;
  stepPitcher(d.pitcher, d.controls, STEP);
  d.t += STEP;
  out.x = d.pitcher.x;
  out.y = d.pitcher.y;
  out.height = d.pitcher.height;
  out.flow = pitcherFlow(d.pitcher);
  return out;
}
