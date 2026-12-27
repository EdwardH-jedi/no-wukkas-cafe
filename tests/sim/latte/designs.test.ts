// The latte-art designs: every reference pour makes its own design, the one-hand jug pours them
// from the mouse alone, and an order for one is judged as that design.

import { describe, expect, it } from 'vitest';
import { latteRef } from '../../../src/data/latteRefs';
import { createAssist, stepAssist } from '../../../src/sim/latte/assist';
import { controlsAt } from '../../../src/sim/latte/demo';
import { DESIGN_IDS, designTrack, type DesignId } from '../../../src/sim/latte/designs';
import { createPour } from '../../../src/sim/latte/field';
import { judgeDesign, recognise, shrink } from '../../../src/sim/latte/judge';
import { createMoveLog, trackMoves } from '../../../src/sim/latte/moves';
import {
  applyPourInput,
  createPitcher,
  createPourGate,
  HEIGHT_START,
  stepPourFrame,
} from '../../../src/sim/latte/pitcher';
import { scorePattern } from '../../../src/sim/latte/score';
import { SILKY_MILK } from '../../../src/sim/milk';
import {
  artOf,
  evaluateServe,
  orderLabel,
  type MadeDrink,
  type Order,
} from '../../../src/sim/rush';
import { wrongFields } from '../../../src/sim/listening';

const DT = 1 / 60;

/** Play a design's reference; `hands` = only the pointer and the button, the jug does the rest. */
function pourOf(id: DesignId, hands = false) {
  const track = designTrack(id);
  const pour = createPour();
  const pitcher = createPitcher();
  const c = { targetX: 0, targetY: 0, targetHeight: HEIGHT_START, holding: false };
  const gate = createPourGate();
  const assist = createAssist();
  const moves = createMoveLog();
  for (let t = 0; t < track.duration + 1; t += DT) {
    const k = controlsAt(track.keys, t);
    const input = {
      hasCup: true,
      cupX: k.targetX,
      cupY: k.targetY,
      holding: k.holding,
      heightDelta: 0,
      heightPreset: null,
    };
    applyPourInput(c, gate, input);
    if (hands) stepAssist(assist, c, pour, pitcher, input, DT);
    else c.targetHeight = k.targetHeight;
    stepPourFrame(pour, pitcher, c, SILKY_MILK, DT);
    trackMoves(moves, pour, pitcher, DT);
  }
  return { pour, moves };
}

const cups = Object.fromEntries(DESIGN_IDS.map((id) => [id, pourOf(id)])) as Record<
  DesignId,
  ReturnType<typeof pourOf>
>;

describe('latte-art designs', () => {
  it.each(DESIGN_IDS)('the %s reference pours that design, and scores as it', (id) => {
    const { pour } = cups[id];
    expect(judgeDesign(pour.foam, id).art).toBeGreaterThan(0.85);
    expect(recognise(pour.foam).id).toBe(id);
    expect(pour.spill).toBe(0);
  });

  it.each(DESIGN_IDS.filter((d) => d !== 'heart'))(
    'the baked %s silhouette is up to date (node scripts/latte-refs.ts)',
    (id) => {
      const now = shrink(cups[id].pour.foam);
      const ref = latteRef(id);
      let diff = 0;
      for (let i = 0; i < ref.length; i++) if (now[i] !== ref[i]) diff++;
      expect(diff / ref.length).toBeLessThan(0.02);
    },
  );

  it('an empty cup is no design at all', () => {
    for (const id of DESIGN_IDS) expect(judgeDesign(createPour().foam, id).art).toBe(0);
  });
});

describe('one-hand pouring', () => {
  it.each(['heart', 'tulip', 'rosetta'] as const)('pours a %s from the mouse alone', (id) => {
    const { pour, moves } = pourOf(id, true);
    expect(judgeDesign(pour.foam, id).art).toBeGreaterThan(0.5);
    expect(moves.cuts).toBeGreaterThan(0);
  });

  it('counts the pushes of a tulip and the leaves of a rosetta', () => {
    expect(pourOf('tulip', true).moves.pushes).toBeGreaterThanOrEqual(3);
    expect(pourOf('rosetta', true).moves.leaves).toBeGreaterThanOrEqual(6);
  });
});

describe('ordering art', () => {
  const order = (art?: Order['art']): Order => ({
    type: 'flatWhite',
    milk: 'full',
    extraHot: false,
    heart: true,
    ...(art ? { art } : {}),
  });
  const drink = (id: DesignId): MadeDrink => {
    const { foam, fill, spill } = cups[id].pour;
    return {
      type: 'flatWhite',
      milkType: 'full',
      espresso: { total: 1, faults: [] } as unknown as MadeDrink['espresso'],
      milk: { total: 1, texture: 1, faults: [] } as unknown as MadeDrink['milk'],
      pattern: scorePattern(foam),
      designs: {
        tulip: judgeDesign(foam, 'tulip').art,
        rosetta: judgeDesign(foam, 'rosetta').art,
      },
      fill,
      spill,
      water: 0,
      temp: 61,
      madeAt: 0,
    };
  };
  const ctx = { waited: 0, patience: 60, tolerance: 1, tipCents: 300 };

  it('is judged as the design on the ticket', () => {
    for (const id of ['heart', 'tulip', 'rosetta'] as const) {
      const ok = evaluateServe(order(id), drink(id), ctx);
      expect(ok.complaints, id).not.toContain('noHeart');
      expect(ok.correct, id).toBe(true);
    }
    expect(evaluateServe(order('rosetta'), drink('heart'), ctx).complaints).toContain('noHeart');
    expect(evaluateServe(order('heart'), drink('rosetta'), ctx).complaints).toContain('noHeart');
  });

  it('takes a pointed heart with a shallow dip, not a blob', () => {
    const d = drink('heart');
    const p = d.pattern as NonNullable<MadeDrink['pattern']>;
    const shallow = { ...d, pattern: { ...p, art: 0.6, heartness: 0.2, tip: 1 } };
    const blob = { ...d, pattern: { ...p, art: 0.6, heartness: 0.2, tip: 0.2 } };
    expect(evaluateServe(order('heart'), shallow, ctx).complaints).not.toContain('noHeart');
    expect(evaluateServe(order('heart'), blob, ctx).complaints).toContain('noHeart');
  });

  it('reads on the ticket and counts as misheard when the design is wrong', () => {
    expect(artOf(order())).toBe('heart');
    expect(orderLabel(order('rosetta'))).toBe('flat white · rosetta on top');
    expect(wrongFields(order('tulip'), order('rosetta'))).toEqual(['heart']);
    expect(wrongFields(order(), order('heart'))).toEqual([]);
  });
});
