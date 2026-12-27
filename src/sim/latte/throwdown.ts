// Throwdown scoring: points for a cup, a rival's cup, and three judges pointing at the better one.
// Seeded, so the same night pours the same rivals.

import type { Rng } from '../../core/rng';
import { JUDGES, RIVALS, type Rival } from '../../data/throwdown';
import { band, clamp } from '../math';
import type { DesignScore } from './judge';
import type { MoveLog } from './moves';

export interface CupPoints {
  /** The picture, 0–70. */
  art: number;
  /** The pouring: rhythm, an unbroken run of moves, the pull-through, 0–20. */
  flow: number;
  /** Full and clean, 0–10. */
  cup: number;
  total: number;
}

const ART = 70;
const FLOW = 20;
const CUP = 10;

export function cupPoints(
  s: DesignScore,
  m: Pick<MoveLog, 'leaves' | 'rhythm' | 'bestCombo' | 'cuts'>,
  fill: number,
  spill: number,
): CupPoints {
  const wiggled = s.id === 'rosetta' || s.id === 'ripple' || s.id === 'swan';
  const beat = wiggled ? (m.leaves >= 4 ? m.rhythm : 0) : clamp(m.bestCombo / 2);
  const run = clamp(m.bestCombo / (wiggled ? 10 : 3));
  const flow = 0.5 * beat + 0.3 * run + 0.2 * (m.cuts > 0 || s.id === 'swan' ? 1 : 0);
  // Good hands with nothing to show for them don't score.
  const art = Math.round(ART * s.art);
  const f = Math.round(FLOW * flow * clamp(s.art / 0.4));
  const cup = Math.round(CUP * band(fill, 0.7, 1, 0.25, 1) * (1 - clamp(spill / 0.1)));
  return { art, flow: f, cup, total: art + f + cup };
}

export function rivalPoints(r: Rival, rng: Rng): CupPoints {
  const total = Math.round(r.points + (rng.next() * 2 - 1) * r.spread);
  const cup = 7 + rng.int(3);
  const flow = Math.min(18, Math.round(total * 0.17 + rng.range(-1.5, 1.5)));
  return { art: total - cup - flow, flow, cup, total };
}

/** One vote per judge: true = the player's cup. Each weighs the three parts to their own taste. */
export function votes(you: CupPoints, them: CupPoints): boolean[] {
  return JUDGES.map(({ taste: t }) => {
    const w = (c: CupPoints): number =>
      (c.art / ART) * t.art + (c.flow / FLOW) * t.flow * 0.4 + (c.cup / CUP) * t.cup * 0.3;
    return w(you) >= w(them);
  });
}

export type BoutPhase = 'intro' | 'pour' | 'result' | 'won' | 'out';

export interface Bout {
  round: number;
  phase: BoutPhase;
  /** Seconds left on this cup's clock (runs from the first press). */
  clock: number;
  /** One re-pour a night: a lost round can be poured again once. */
  repour: boolean;
  rival: CupPoints | null;
  you: CupPoints | null;
  votes: boolean[];
  /** Points over the night. */
  points: number;
}

export function createBout(): Bout {
  return {
    round: 0,
    phase: 'intro',
    clock: (RIVALS[0] as Rival).clock,
    repour: true,
    rival: null,
    you: null,
    votes: [],
    points: 0,
  };
}

export const rivalOf = (b: Bout): Rival => RIVALS[b.round] as Rival;

/** Judge the player's cup for this round. */
export function judgeRound(b: Bout, you: CupPoints, rng: Rng): void {
  b.you = you;
  b.rival ??= rivalPoints(rivalOf(b), rng);
  b.votes = votes(you, b.rival);
  b.phase = 'result';
  if (roundWon(b)) b.points += you.total;
}

export const roundWon = (b: Bout): boolean => b.votes.filter(Boolean).length >= 2;

/** After a result: the next round, a re-pour, or the end of the night. */
export function nextRound(b: Bout): void {
  if (b.phase !== 'result') return;
  if (roundWon(b)) {
    if (b.round === RIVALS.length - 1) {
      b.phase = 'won';
      return;
    }
    b.round++;
    b.rival = null;
  } else if (b.repour) b.repour = false;
  else {
    b.phase = 'out';
    return;
  }
  b.phase = 'intro';
  b.you = null;
  b.votes = [];
  b.clock = rivalOf(b).clock;
}
