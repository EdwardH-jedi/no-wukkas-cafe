// Extra VR systems, created once the bar is up. Each feature adds one line here and keeps its own
// code in its own folder (src/vr/orders/, src/vr/audio/, …): see docs/VR-PLAN.md §4.

import type { VrContext, VrSystem } from './context';

export const VR_SYSTEMS: ((ctx: VrContext) => VrSystem)[] = [];
