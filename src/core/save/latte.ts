// Latte-art bests: points per design and how far the throwdown has gone. Its own localStorage key,
// outside the save. Storage that is missing, blocked or full falls back to memory.

import { DESIGN_IDS, type DesignId } from '../../sim/latte/designs';
import type { KeyValueStorage } from './storage';

export const LATTE_KEY = 'nwc.latte.v1';

export interface LatteBests {
  /** Best points (0–100) per design. */
  best: Partial<Record<DesignId, number>>;
  /** Throwdowns won, and the most rounds won in one night. */
  wins: number;
  rounds: number;
}

export interface LatteStore {
  load(): LatteBests;
  save(b: LatteBests): void;
}

const num = (v: unknown, max: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.round(v))) : 0;

export function parseBests(raw: string | null): LatteBests {
  const out: LatteBests = { best: {}, wins: 0, rounds: 0 };
  if (!raw) return out;
  try {
    const d = JSON.parse(raw) as {
      best?: Record<string, unknown>;
      wins?: unknown;
      rounds?: unknown;
    };
    for (const id of DESIGN_IDS) {
      const v = num(d.best?.[id], 100);
      if (v > 0) out.best[id] = v;
    }
    out.wins = num(d.wins, 1e6);
    out.rounds = num(d.rounds, 5);
  } catch {
    /* not ours, or cut short: start again */
  }
  return out;
}

export function createLatteStore(storage: KeyValueStorage | null): LatteStore {
  let mem: LatteBests | null = null;
  return {
    load() {
      if (mem) return mem;
      try {
        mem = parseBests(storage?.getItem(LATTE_KEY) ?? null);
      } catch {
        mem = parseBests(null);
      }
      return mem;
    },
    save(b) {
      mem = b;
      try {
        storage?.setItem(LATTE_KEY, JSON.stringify(b));
      } catch {
        /* kept in memory */
      }
    },
  };
}
