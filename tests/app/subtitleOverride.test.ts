// "Subtitles: always" has a cost where it shows more than the staged rule (M8-2): the shift stays
// off the Scores board and Gaz has no best to beat. Sticky once on; a new shift clears it. Easy's
// first days already show everything, so the override costs nothing there.

import { describe, expect, it } from 'vitest';
import { createRushFrame } from '../../src/app/rushView';
import { startRush } from '../../src/app/rushWiring';
import { noteSubtitleOverride } from '../../src/app/scores';
import { createSaveStore } from '../../src/core/save/storage';
import type { Difficulty } from '../../src/sim/listening';
import { playRush } from '../helpers/rushBot';
import { createHarness } from '../review/harness';

const MONDAY = {
  week: 1,
  shiftIndex: 0,
  unlockedDrinks: ['longBlack' as const],
  affinity: {},
};

function finished(difficulty: Difficulty, subtitles: 'always' | 'auto') {
  const h = createHarness({ seed: 3, listen: { difficulty, subtitles } });
  Object.assign(h.app, { store: createSaveStore(null, { seed: 3 }) });
  const played = playRush({ seed: 3, idle: true, difficulty, week: MONDAY });
  const r = played.r;
  r.week!.best = null;
  h.app.rush = r;
  h.app.mode = 'rush';
  return { h, r, played };
}

/** The shift's summary events through the real rush frame (as tests/app/rushSummaryScores). */
function reachReport(f: ReturnType<typeof finished>): void {
  f.r.events.push(
    ...f.played.events.filter(
      (e) => e.type === 'summary' || (e.type === 'phase' && e.phase === 'summary'),
    ),
  );
  createRushFrame(f.h.app)(f.r, 0);
}

describe('"Subtitles: always" keeps a shift off the Scores board (M8-2)', () => {
  it('Normal Monday: on during the shift → no score, no note to show', () => {
    const f = finished('normal', 'always');
    f.r.phase = 'service';
    noteSubtitleOverride(f.h.app, true);
    expect(f.h.app.subtitleAssist).toBe(true);
    f.r.phase = 'summary';
    reachReport(f);
    expect(f.h.app.scores.read().boards).toEqual({});
    expect(f.h.app.scoreNote).toBeNull();
  });

  it('sticky: turned off again before the report still counts; a new shift clears it', () => {
    const f = finished('normal', 'always');
    f.r.phase = 'service';
    noteSubtitleOverride(f.h.app, true);
    f.h.app.listen = { ...f.h.app.listen, subtitles: 'auto' };
    noteSubtitleOverride(f.h.app, false);
    expect(f.h.app.subtitleAssist).toBe(true);
    noteSubtitleOverride(f.h.app, true);
    expect(f.h.app.subtitleAssist).toBe(false);
  });

  it('a week shift with it on has no best for Gaz to beat', () => {
    const f = finished('normal', 'always');
    f.r.phase = 'service';
    f.r.week!.best = { served: 1 } as never;
    noteSubtitleOverride(f.h.app, true);
    expect(f.r.week!.best).toBeNull();
  });

  it('free where it shows nothing extra (Easy, first days) and when off', () => {
    for (const [d, s] of [
      ['easy', 'always'],
      ['normal', 'auto'],
    ] as const) {
      const f = finished(d, s);
      f.r.phase = 'service';
      noteSubtitleOverride(f.h.app, true);
      expect(f.h.app.subtitleAssist).toBe(false);
      f.r.phase = 'summary';
      reachReport(f);
      expect(Object.values(f.h.app.scores.read().boards).flat()).toHaveLength(1);
    }
  });

  it('a shift started from the menu (no intro event) is charged from its first frame', () => {
    const h = createHarness({ seed: 3, listen: { difficulty: 'normal', subtitles: 'always' } });
    startRush(h.app, { ...MONDAY }, 3);
    expect(h.app.subtitleAssist).toBe(true);
    h.app.listen = { ...h.app.listen, subtitles: 'auto' };
    startRush(h.app, { ...MONDAY }, 3);
    expect(h.app.subtitleAssist).toBe(false);
  });
});
