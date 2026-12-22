// The daily listening challenge: three orders for a calendar day, the same three on every device.
// One from each tier (easy, normal, hard), by three different customers. Pure: the caller works out
// what day it is (app/sydneyDay.ts) and passes the seeded generator in.

import type { Rng } from '../core/rng';
import { orderTier, type OrderLine, type Tier } from './listening';

export interface ChallengeOrder {
  customer: string;
  tier: Tier;
  line: OrderLine;
}

export type Challenge = [easy: ChallengeOrder, normal: ChallengeOrder, hard: ChallengeOrder];
export type OrderLines = Readonly<Record<string, readonly OrderLine[]>>;
type MakeRng = (seed: number) => Rng;

/** Seeds for the hard deck's shuffles, kept clear of the day numbers that seed each day. */
const DECK_SEED = 0x4e570000;

/** Whole days since 1970-01-01 for a YYYY-MM-DD day; throws on anything else. */
export function dayNumber(day: string): number {
  const [, y, m, d] = (/^(\d{4})-(\d{2})-(\d{2})$/.exec(day) ?? []).map(Number);
  if (y && m && d && m <= 12) {
    // Date.UTC rolls 02-30 over to March, so the day has to come before the next month starts.
    const ms = Date.UTC(y, m - 1, d);
    if (ms < Date.UTC(y, m, 1)) return ms / 86_400_000;
  }
  throw new RangeError(`not a YYYY-MM-DD day: ${day}`);
}

function shuffled<T>(items: readonly T[], rng: Rng): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = rng.int(i + 1);
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

/** There are only a few hard orders, so they are dealt like a deck: each comes up once before any
 *  comes round again, and a new deck never opens with the card the last one closed on. */
function dealt(pool: readonly ChallengeOrder[], n: number, makeRng: MakeRng): ChallengeOrder {
  const cycle = Math.floor(n / pool.length);
  const at = n - cycle * pool.length;
  if (pool.length < 3) return pool[at] as ChallengeOrder; // too few to shuffle without a repeat
  const deck = shuffled(pool, makeRng(DECK_SEED + cycle));
  const last = shuffled(pool, makeRng(DECK_SEED + cycle - 1)).at(-1);
  if (deck[0] === last) [deck[0], deck[1]] = [deck[1] as ChallengeOrder, deck[0] as ChallengeOrder];
  return deck[at] as ChallengeOrder;
}

/**
 * The day's three orders. No order comes up two days running (as long as the data has enough of
 * them): even days draw freely, and odd days leave out what the days either side of them drew.
 */
export function dailyChallenge(day: string, lines: OrderLines, makeRng: MakeRng): Challenge {
  const all = Object.entries(lines).flatMap(([customer, own]) =>
    own.map((line): ChallengeOrder => ({ customer, tier: orderTier(line), line })),
  );
  const tier = (t: Tier): ChallengeOrder[] => all.filter((o) => o.tier === t);
  const [easies, normals, hards] = [tier(1), tier(2), tier(3)];
  if (!hards.length) throw new Error('the daily challenge needs a hard order');

  const draw = (n: number, avoid: readonly ChallengeOrder[]): Challenge => {
    const rng = makeRng(n);
    const pick = (pool: readonly ChallengeOrder[], taken: readonly ChallengeOrder[]) => {
      const free = pool.filter((o) => !taken.some((t) => t.customer === o.customer));
      const fresh = free.filter((o) => !avoid.includes(o));
      return rng.pick(fresh.length ? fresh : free);
    };
    const hard = dealt(hards, n, makeRng);
    const normal = pick(normals, [hard]);
    return [pick(easies, [hard, normal]), normal, hard];
  };

  const n = dayNumber(day);
  return draw(n, n % 2 === 0 ? [] : [...draw(n - 1, []), ...draw(n + 1, [])]);
}
