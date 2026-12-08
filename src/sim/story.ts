// A regular's story opens as their affinity passes STORY_AT (data/customers.ts). Nothing extra is
// saved: affinity only goes up, so each threshold is crossed in exactly one shift.

import { CUSTOMERS, STORY_AT, type CustomerId } from '../data/customers';

type Affinity = Partial<Record<CustomerId, number>>;

/** The beats (indexes into CustomerDef.story) passed as affinity went from `before` to `after`. */
export const beatsCrossed = (
  before: number,
  after: number,
  at: readonly number[] = STORY_AT,
): number[] => at.flatMap((t, i) => (before < t && t <= after ? [i] : []));

/** Whose story moved on in a shift: affinity coming in, and what the shift added. */
export const shiftBeats = (
  start: Affinity,
  added: Affinity,
): Array<{ id: CustomerId; beat: number }> =>
  CUSTOMERS.filter((c) => c.story).flatMap(({ id }) => {
    const before = start[id] ?? 0;
    return beatsCrossed(before, before + (added[id] ?? 0)).map((beat) => ({ id, beat }));
  });
