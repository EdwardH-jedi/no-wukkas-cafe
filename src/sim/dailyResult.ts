// What is kept of a finished daily challenge (sim/challenge.ts) and what is sent to friends. Pure:
// core/save/listen.ts stores it, ui/listen.ts shows it.

import { dayNumber } from './challenge';

export const RESULT_ORDERS = 3;

/** How one order of the challenge went. */
export interface OrderResult {
  customer: string;
  caught: boolean;
  /** Times it was heard before it was rung up. */
  listens: number;
  /** The device had no voice for it, so its words were on the screen. */
  read: boolean;
}

export interface DailyResult {
  v: 1;
  /** The day in Sydney, YYYY-MM-DD. */
  day: string;
  orders: OrderResult[];
  /** Days in a row with a finished challenge, this one included. */
  streak: number;
}

export const scoreOf = (orders: readonly OrderResult[]): number =>
  orders.filter((o) => o.caught).length;

export const readCount = (orders: readonly OrderResult[]): number =>
  orders.filter((o) => o.read).length;

/** The result to keep once `day` is finished: the day's first one stays, and a missed day starts
 *  the count again at one. */
export function finishDay(
  prev: DailyResult | null,
  day: string,
  orders: readonly OrderResult[],
): DailyResult {
  if (prev?.day === day) return prev;
  const inARow = prev !== null && dayNumber(day) - dayNumber(prev.day) === 1;
  return { v: 1, day, orders: [...orders], streak: inARow ? prev.streak + 1 : 1 };
}

const isCount = (n: unknown): n is number => Number.isSafeInteger(n) && (n as number) >= 0;

function parseOrder(raw: unknown): OrderResult | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const { customer, caught, listens, read } = raw as Record<string, unknown>;
  if (typeof customer !== 'string' || typeof caught !== 'boolean') return null;
  if (!isCount(listens) || typeof read !== 'boolean') return null;
  return { customer, caught, listens, read };
}

/** A stored value back as a result. Never throws: anything damaged is no result at all. */
export function parseDaily(raw: string | null): DailyResult | null {
  if (raw === null) return null;
  try {
    const data = JSON.parse(raw) as Record<string, unknown> | null;
    if (data?.v !== 1 || typeof data.day !== 'string' || !Array.isArray(data.orders)) return null;
    dayNumber(data.day); // throws on a day that doesn't exist
    const orders = data.orders.map(parseOrder).filter((o) => o !== null);
    if (orders.length !== RESULT_ORDERS || data.orders.length !== RESULT_ORDERS) return null;
    if (!isCount(data.streak) || data.streak < 1) return null;
    return { v: 1, day: data.day, orders, streak: data.streak };
  } catch {
    return null;
  }
}

/** Said wherever the score goes, so reading never passes for listening. Empty when all was heard. */
export function readNote(orders: readonly OrderResult[]): string {
  const n = readCount(orders);
  if (n === 0) return '';
  return n === orders.length ? 'read, not heard' : `${n} read, not heard`;
}

/** Every order was listened to and none was read: only then may a score say "by ear". */
export const allByEar = (orders: readonly OrderResult[]): boolean =>
  orders.every((o) => o.listens > 0 && !o.read);

/** The message to a friend: the game and the day, a mark per order with the score, a dare, the
 *  link. It names no customer and no drink, so it spoils nothing. */
export function shareText(orders: readonly OrderResult[], dayLabel: string, link: string): string {
  const marks = orders.map((o) => (o.caught ? '☕' : '✗')).join('');
  const note = readNote(orders);
  const how = note ? ` · ${note}` : allByEar(orders) ? ' caught by ear' : ' caught';
  return [
    `No Wukkas Café · ${dayLabel}`,
    `${marks} ${scoreOf(orders)}/${orders.length} coffee orders${how}`,
    'Can you catch all three?',
    link,
  ].join('\n');
}
