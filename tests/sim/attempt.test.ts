import { describe, expect, it } from 'vitest';
import {
  artFaults,
  bandFor,
  bestValidIndex,
  scoreAttempt,
  SHORT_CUP_CAP,
  trialOutcome,
  type AttemptResult,
} from '../../src/sim/attempt';
import type { EspressoScore } from '../../src/sim/espresso';
import type { PatternScore } from '../../src/sim/latte/score';
import type { MilkScore } from '../../src/sim/steam';

const pattern = (over: Partial<PatternScore> = {}): PatternScore => ({
  coverage: 0.35,
  iou: 0.85,
  notchDepth: 0.1,
  tipRatio: 0.2,
  notchRatio: 0.9,
  notch: 1,
  tip: 1,
  heartness: 1,
  size: 1,
  shape: 0.9,
  symmetryIoU: 0.95,
  symmetry: 1,
  offCentre: 0.02,
  cx: 0,
  cy: 0.02,
  balance: 0,
  position: 1,
  crispRatio: 0.9,
  definition: 1,
  art: 0.95,
  fit: { angle: 0, x: 0, y: 0, scale: 1 },
  ...over,
});
const milk: MilkScore = { temp: 1, texture: 1, total: 1, faults: [] };
const esp: EspressoScore = { dose: 1, time: 1, total: 1, faults: [] };
const pourOk = { fill: 0.95, spill: 0, overflow: 0, milkIn: 0.7 };

const fake = (total: number, valid = true): AttemptResult =>
  ({ total, valid, band: bandFor(total) }) as AttemptResult;

describe('bands', () => {
  it('uses the trial bands exactly', () => {
    expect(bandFor(0)).toBe('disaster');
    expect(bandFor(24)).toBe('disaster');
    expect(bandFor(25)).toBe('failed');
    expect(bandFor(59)).toBe('failed');
    expect(bandFor(60)).toBe('almost');
    expect(bandFor(84)).toBe('almost');
    expect(bandFor(85)).toBe('hired');
    expect(bandFor(100)).toBe('hired');
  });
});

describe('scoreAttempt', () => {
  it('adds art, cup, milk and shot points', () => {
    const r = scoreAttempt(pattern({ art: 1 }), pourOk, milk, esp);
    expect(r.total).toBe(100);
    expect(r.valid).toBe(true);
    expect(r.faults).toEqual([]);
  });

  it('rejects attempts that cannot be judged', () => {
    expect(scoreAttempt(pattern(), { ...pourOk, milkIn: 0.05 }, milk, esp).invalid).toBe(
      'nothingPoured',
    );
    expect(scoreAttempt(pattern(), { ...pourOk, spill: 0.5 }, milk, esp).invalid).toBe(
      'mostlySpilled',
    );
    expect(scoreAttempt(pattern(), { ...pourOk, fill: 0.3 }, milk, esp).invalid).toBe('halfEmpty');
  });

  // Playtest 2026-12-08: a first-timer's three cups at 36–40 points, all under 60% full, voided
  // the trial and ended it in "Disaster". A short cup now counts, but can't pass.
  it('judges a short cup but caps it below a passing band', () => {
    const r = scoreAttempt(pattern({ art: 1 }), { ...pourOk, fill: 0.5 }, milk, esp);
    expect(r.valid).toBe(true);
    expect(r.invalid).toBeNull();
    expect(r.total).toBe(SHORT_CUP_CAP);
    expect(r.band).toBe('failed');
    expect(r.faults[0]).toBe('shortCup');
    expect(r.faults).not.toContain('underfilled');
    const low = scoreAttempt(pattern({ art: 0.3 }), { ...pourOk, fill: 0.5 }, milk, esp);
    expect(low.total).toBeLessThan(SHORT_CUP_CAP);
    const full = scoreAttempt(pattern({ art: 1 }), { ...pourOk, fill: 0.8 }, milk, esp);
    expect(full.faults).toContain('underfilled');
    expect(full.faults).not.toContain('shortCup');
  });

  it('turns three short first-timer cups into a failed trial, not a disaster', () => {
    const short = { ...pourOk, fill: 0.5 };
    const results = [0.2, 0.25, 0.22].map((art) =>
      scoreAttempt(pattern({ art, heartness: 0.2 }), short, { ...milk, total: 0.6 }, esp),
    );
    for (const r of results) expect(r.total).toBeGreaterThanOrEqual(25);
    const o = trialOutcome(results);
    expect(o.band).toBe('failed');
    expect(o.bestIndex).toBe(1);
  });

  it('lists the worst fault first', () => {
    const r = scoreAttempt(
      pattern({ heartness: 0.1, position: 0.3 }),
      { ...pourOk, overflow: 0.1, spill: 0.1 },
      { ...milk, faults: ['milkHot'] },
      esp,
    );
    expect(r.faults[0]).toBe('blob');
    expect(r.faults).toContain('overflow');
    expect(r.faults).toContain('offCentre');
    expect(r.faults.indexOf('overflow')).toBeLessThan(r.faults.indexOf('milkHot'));
  });

  it('spilling costs points', () => {
    const clean = scoreAttempt(pattern(), pourOk, milk, esp);
    const messy = scoreAttempt(pattern(), { ...pourOk, spill: 0.2 }, milk, esp);
    expect(messy.total).toBeLessThan(clean.total);
  });
});

describe('artFaults', () => {
  it('distinguishes the classic failures', () => {
    expect(artFaults(pattern({ coverage: 0.01 }))).toEqual(['noArt']);
    expect(artFaults(pattern({ heartness: 0.1 }))).toContain('blob');
    expect(artFaults(pattern({ notchRatio: 3 }))).toContain('split');
    expect(artFaults(pattern({ tip: 0.2 }))).toContain('noTip');
    expect(artFaults(pattern({ notch: 0.2 }))).toContain('noCleft');
    expect(artFaults(pattern({ symmetry: 0.3 }))).toContain('lopsided');
    expect(artFaults(pattern({ definition: 0.2 }))).toContain('muddy');
    expect(artFaults(pattern({ coverage: 0.1 }))).toContain('tooSmall');
  });
});

describe('best valid attempt', () => {
  it('takes the best score among valid attempts only', () => {
    expect(bestValidIndex([fake(40), fake(95, false), fake(70)])).toBe(2);
    expect(trialOutcome([fake(40), fake(95, false), fake(70)])).toEqual({
      band: 'almost',
      score: 70,
      bestIndex: 2,
    });
  });

  it('is a disaster when nothing counted', () => {
    expect(trialOutcome([fake(90, false), fake(80, false)])).toEqual({
      band: 'disaster',
      score: 0,
      bestIndex: -1,
    });
    expect(trialOutcome([])).toEqual({ band: 'disaster', score: 0, bestIndex: -1 });
  });
});
