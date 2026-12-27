// Which of a design's steps (data/latteDesigns.ts) the pour is on, for the coach line.

import type { Assist } from './assist';
import type { PourLog } from './coach';
import type { DesignId } from './designs';
import { DROP_FILL } from './assist';
import type { PourState } from './field';
import type { MoveLog } from './moves';
import type { PitcherState } from './pitcher';

/** Index into the design's steps; its length once everything is done. */
export function designStep(
  id: DesignId,
  a: Assist,
  m: MoveLog,
  log: PourLog,
  pour: PourState,
  p: PitcherState,
): number {
  const filling = a.mode === 'fill' || (a.mode === 'manual' && !m.dropped && pour.fill < DROP_FILL);
  if (filling) return 0;
  const cut = m.cuts > 0;
  switch (id) {
    case 'heart':
      return cut ? 3 : log.white >= 0.17 ? 2 : 1;
    case 'tulip': {
      if (cut) return 5;
      // The push being poured, or the one coming up between two.
      const n = m.pushes + (m.pushing ? 0 : 1);
      if (n > 3 || (n === 3 && m.pushing && log.white >= 0.24)) return 4;
      return Math.max(1, n);
    }
    case 'rosetta':
      return cut ? 4 : p.y < -0.48 && m.leaves >= 6 ? 3 : m.leaves >= 5 ? 2 : 1;
    case 'ripple':
      return cut ? 4 : m.leaves < 8 ? 1 : log.white >= 0.27 ? 3 : 2;
    case 'swan':
      if (p.x > 0.15 && p.y > 0.3) return 3;
      return m.leaves >= 9 && p.y < -0.35 ? 2 : m.leaves >= 9 && p.x > 0.15 ? 2 : 1;
  }
}
