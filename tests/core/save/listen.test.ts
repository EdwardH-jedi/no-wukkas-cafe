import { describe, expect, it } from 'vitest';
import { createListenStore, LISTEN_KEY } from '../../../src/core/save/listen';
import type { OrderResult } from '../../../src/sim/dailyResult';

const DAY = '2026-12-22';
const orders = (caught: boolean): OrderResult[] =>
  ['beryl', 'mei', 'dazza'].map((customer) => ({ customer, caught, listens: 1, read: false }));

function fakeStorage(data = new Map<string, string>()) {
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  };
}

describe('the kept daily result', () => {
  it('is there for the rest of the day and only that day, under its own key', () => {
    const storage = fakeStorage();
    const result = createListenStore(storage).finish(DAY, orders(true));
    expect([...storage.data.keys()]).toEqual([LISTEN_KEY]);
    expect(createListenStore(storage).on(DAY)).toEqual(result);
    expect(createListenStore(storage).on('2026-12-23')).toBeNull();
  });

  it('stays the first one, also when another tab finished it', () => {
    const storage = fakeStorage();
    const [a, b] = [createListenStore(storage), createListenStore(storage)];
    a.finish(DAY, orders(false));
    expect(b.finish(DAY, orders(true)).orders[0]?.caught).toBe(false);
    expect(createListenStore(storage).on(DAY)?.orders[0]?.caught).toBe(false);
  });

  it('is not replaced by an older day finished late in another tab', () => {
    const storage = fakeStorage();
    createListenStore(storage).finish('2026-12-21', orders(true));
    const today = createListenStore(storage).finish(DAY, orders(true));
    const late = createListenStore(storage);
    // The old tab still shows what was played there, and nothing of it is kept.
    const shown = late.finish('2026-12-20', orders(false), DAY);
    expect(shown).toMatchObject({ day: '2026-12-20', orders: orders(false), streak: 1 });
    expect(late.on(DAY)).toEqual(today);
    expect(createListenStore(storage).on(DAY)).toEqual(today);
    expect(createListenStore(storage).finish('2026-12-23', orders(true)).streak).toBe(3);
  });

  it('is replaced when it is from the future: the clock was wrong then', () => {
    const storage = fakeStorage();
    createListenStore(storage).finish('2027-12-22', orders(true));
    const result = createListenStore(storage).finish(DAY, orders(false), DAY);
    expect(createListenStore(storage).on(DAY)).toEqual(result);
  });

  it('counts days in a row, and a damaged value starts afresh', () => {
    const storage = fakeStorage();
    createListenStore(storage).finish('2026-12-21', orders(true));
    expect(createListenStore(storage).finish(DAY, orders(true)).streak).toBe(2);
    storage.data.set(LISTEN_KEY, '{"oops');
    expect(createListenStore(storage).on(DAY)).toBeNull();
    expect(createListenStore(storage).finish(DAY, orders(true)).streak).toBe(1);
  });

  it('falls back to memory when storage is missing, blocked or full', () => {
    const fail = (): never => {
      throw new Error('no');
    };
    for (const storage of [
      null,
      { getItem: fail, setItem: fail },
      { getItem: () => null, setItem: fail },
    ]) {
      const store = createListenStore(storage);
      expect(store.on(DAY)).toBeNull();
      const result = store.finish(DAY, orders(true));
      expect(store.on(DAY)).toBe(result);
      expect(store.finish(DAY, orders(false))).toBe(result);
    }
  });
});
