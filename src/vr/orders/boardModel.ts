// What the world-space order board shows, as plain data: the shift chips (clock, served, walk-outs,
// tips) and one ticket per order on the docket rail. Pure (no DOM, no three), so it is unit-tested
// and the drawing code only ever sees this.

import type { Rush, RushCustomer } from '../../core/rush';
import { orderLabel, formatCents } from '../../sim/rush';
import { fillRail, ticketsBehind, ticketWho } from '../../ui/rushRail';
import { clockText, dayChip, servedText, walkoutCount, walkoutText } from '../../ui/rushTopbar';

export type PatienceLevel = 'ok' | 'warn' | 'bad';

export interface TicketModel {
  key: string;
  no: number;
  name: string;
  /** A few words about a first-time customer; null for a regular. */
  tag: string | null;
  /** What was rung up, in words ("oat flat white · extra hot (68–74 °C)"). */
  order: string;
  /** "Handed back ×2", or ''. */
  note: string;
  /** Patience left, 0..1 in steps of 0.05 (so the panel only redraws when it visibly moves). */
  patience: number;
  level: PatienceLevel;
}

export interface BoardModel {
  day: string;
  clock: string;
  served: string;
  walkouts: string;
  walkoutsHot: boolean;
  tips: string;
  tickets: TicketModel[];
  /** Tickets waiting behind a full rail. */
  behind: number;
  /** Before the doors open or after the last customer: nothing to show on the rail. */
  live: boolean;
}

export const patienceLevel = (f: number): PatienceLevel =>
  f > 0.5 ? 'ok' : f > 0.22 ? 'warn' : 'bad';

const step = (f: number): number => Math.round(Math.min(1, Math.max(0, f)) * 20) / 20;

export function ticketModel(r: Rush, c: RushCustomer): TicketModel {
  const who = ticketWho(r, c);
  const f = c.maxPatience > 0 ? c.patience / c.maxPatience : 0;
  return {
    key: c.key,
    no: c.ticket ?? 0,
    name: who.name,
    tag: who.tag,
    order: c.heard ? orderLabel(c.heard) : '',
    note: c.rejected > 0 ? `Handed back${c.rejected > 1 ? ` ×${c.rejected}` : ''}` : '',
    patience: step(f),
    level: patienceLevel(f),
  };
}

export function boardModel(r: Rush): BoardModel {
  const list: RushCustomer[] = fillRail(r, []);
  let tips = 0;
  for (const x of r.records) tips += x.tipCents;
  const walk = walkoutCount(r);
  const [dayK, dayV] = dayChip(r);
  return {
    day: `${dayK} · ${dayV}`,
    clock: clockText(r.serviceTime),
    served: servedText(r, r.records.length),
    walkouts: walkoutText(r, walk),
    walkoutsHot: walk > 0,
    tips: formatCents(tips),
    tickets: list.map((c) => ticketModel(r, c)),
    behind: Math.max(0, ticketsBehind(r, list.length)),
    live: r.phase === 'service',
  };
}

/** A string that changes exactly when something visible on the board changes. */
export function boardKey(m: BoardModel): string {
  let k = `${m.day}|${m.clock}|${m.served}|${m.walkouts}|${m.tips}|${m.behind}|${m.live}`;
  for (const t of m.tickets) k += `;${t.key}:${t.no}:${t.order}:${t.note}:${t.patience}`;
  return k;
}
