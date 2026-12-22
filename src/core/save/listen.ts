// The daily listening challenge's last kept result: its own localStorage key, never inside the
// save. Storage that is missing, blocked or full falls back to memory until the page closes.

import { finishDay, parseDaily, type DailyResult, type OrderResult } from '../../sim/dailyResult';
import type { KeyValueStorage } from './storage';

export const LISTEN_KEY = 'nwc.listen.v1';

export interface ListenStore {
  /** The result kept for this day, or null when it isn't finished yet. */
  on(day: string): DailyResult | null;
  /** Keep a finished day and return the result to show. The first result of a day stays. A tab left
   *  open since an earlier day never replaces a newer result: its own is returned but not kept.
   *  `today` tells that apart from a kept day in the future, when the clock was wrong. */
  finish(day: string, orders: readonly OrderResult[], today?: string): DailyResult;
}

export function createListenStore(storage: KeyValueStorage | null): ListenStore {
  let mem: DailyResult | null = null;
  let broken = storage === null;
  const read = (): DailyResult | null => {
    if (broken || !storage) return mem;
    try {
      mem = parseDaily(storage.getItem(LISTEN_KEY));
    } catch {
      broken = true;
    }
    return mem;
  };
  return {
    on(day) {
      const kept = read();
      return kept?.day === day ? kept : null;
    },
    finish(day, orders, today = day) {
      const prev = read();
      // YYYY-MM-DD sorts by date.
      if (prev && prev.day > day && prev.day <= today) return finishDay(null, day, orders);
      mem = finishDay(prev, day, orders);
      if (mem !== prev && !broken && storage) {
        try {
          storage.setItem(LISTEN_KEY, JSON.stringify(mem));
        } catch {
          broken = true;
        }
      }
      return mem;
    },
  };
}
