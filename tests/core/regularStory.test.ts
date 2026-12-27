// M8-1: a regular's story opens as their affinity crosses STORY_AT, and the shift report shows it
// (tests/ui/shiftReport.test.ts). Derived from the saved affinity: nothing new in the save.

import { describe, expect, it } from 'vitest';
import { createRush } from '../../src/core/rush';
import { serve } from '../../src/core/rush/serve';
import { createSaveStore } from '../../src/core/save/storage';
import { finishShift, weekFor } from '../../src/core/week/session';
import { STORY_AT, WEEK_CUSTOMERS } from '../../src/data/customers';
import { newSave } from '../../src/sim/contracts/save';
import { beatsCrossed, shiftBeats } from '../../src/sim/story';
import { drinkFor } from '../review/leftCustomerSilent';

describe('beatsCrossed', () => {
  it('names the beats whose threshold affinity passed on the way up', () => {
    expect(beatsCrossed(2, 3, [3, 6])).toEqual([0]);
    expect(beatsCrossed(3, 4, [3, 6])).toEqual([]);
    expect(beatsCrossed(0, 6, [3, 6])).toEqual([0, 1]);
    expect(beatsCrossed(6, 6, [3, 6])).toEqual([]);
  });
});

describe('shiftBeats', () => {
  it('lists who opened up this shift; Karen has no story', () => {
    expect(shiftBeats({ dazza: 2, priya: 3 }, { dazza: 1, priya: 1, karen: 9 })).toEqual([
      { id: 'dazza', beat: 0 },
    ]);
    expect(shiftBeats({ beryl: 4 }, { beryl: 2 })).toEqual([{ id: 'beryl', beat: 1 }]);
  });

  it('each beat opens in one shift only, across saved shifts', () => {
    const store = createSaveStore(null, { seed: 9 });
    store.save({ ...newSave({ seed: 9 }), shift: 1 });
    const opened: number[] = [];
    for (let shift = 0; shift < STORY_AT[1]! + 2; shift++) {
      const week = weekFor(store.load());
      const r = createRush(7, 'normal', {}, week);
      const c = r.customers.find((x) => x.def.id === 'dazza')!;
      c.state = 'waiting';
      c.heard = { ...c.order };
      c.ticket = 1;
      c.registerAt = r.time;
      r.barista.ready = drinkFor(c, r.time);
      r.barista.phase = 'ready';
      serve(r, c.key);
      for (const b of shiftBeats(week.affinity ?? {}, r.shiftEvents.affinity)) opened.push(b.beat);
      finishShift(
        store,
        {
          customers: 1,
          ordersCompleted: 1,
          correctOrders: 1,
          walkouts: 0,
          avgServeSeconds: 30,
          satisfaction: 90,
          tipsCents: 0,
          wasted: 0,
          grade: 'good',
        },
        r.shiftEvents.affinity,
        r.shiftEvents.visits,
      );
    }
    expect(opened).toEqual([0, 1]);
  });
});

describe('story data', () => {
  it('every regular but Karen has one line per threshold', () => {
    for (const c of WEEK_CUSTOMERS)
      expect(c.story?.length ?? 0, c.id).toBe(c.id === 'karen' ? 0 : STORY_AT.length);
  });
});
