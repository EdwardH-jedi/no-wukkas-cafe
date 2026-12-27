// The rush's feedback layer: the card that opens a shift, a call-out with the tip for every drink
// handed over (and for walk-outs and hand-backs), the streak, and a red edge while somebody is
// about to walk. It only watches the rush, says nothing the sim doesn't already know, and never
// takes a click. Call-outs run on the game clock, so pausing holds them.

import type { Rush, RushCustomer } from '../core/rush';
import { formatCents, type ServeRecord } from '../sim/rush';
import { esc } from './screens';
import { dayChip, STREAK_FROM } from './rushTopbar';

export interface Callout {
  tone: 'good' | 'ok' | 'bad';
  title: string;
  /** The big line under it: the tip, or nothing. */
  big: string;
  sub: string;
}

/** What to say about a drink that was handed over and kept. */
export function serveCallout(rec: ServeRecord, name: string, streak: number): Callout {
  const title = !rec.correct
    ? 'Not quite the order'
    : rec.satisfaction >= 90
      ? 'Beautiful'
      : rec.satisfaction >= 75
        ? 'Spot on'
        : rec.satisfaction >= 45
          ? 'That’ll do'
          : 'Ouch';
  const tone =
    rec.correct && rec.satisfaction >= 75 ? 'good' : rec.satisfaction >= 45 ? 'ok' : 'bad';
  const run = tone === 'good' && streak >= STREAK_FROM ? ` · ${streak} in a row` : '';
  return {
    tone,
    title,
    big: rec.tipCents > 0 ? `+${formatCents(rec.tipCents)}` : 'No tip',
    sub: `${name}, ${Math.round(rec.waited)} s${run}`,
  };
}

/** Somebody at the counter or on the rail is about to walk out. */
export function someoneLeaving(r: Rush): boolean {
  if (r.phase !== 'service') return false;
  for (const c of r.customers)
    if ((c.state === 'waiting' || c.state === 'register') && c.patience < c.maxPatience * 0.22)
      return true;
  return false;
}

const HOLD = 1.9;
const OPENING = 2.6;

export interface ServiceFx {
  /** A new shift (or a restart): forget the last one and show its opening card. */
  open(r: Rush): void;
  update(r: Rush): void;
}

export function createServiceFx(root: HTMLElement): ServiceFx {
  const el = document.createElement('div');
  el.id = 'rfx';
  // The voices, the subtitles and the top bar already carry all of this to a screen reader.
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML =
    '<div class="edge"></div><div class="opening gone"></div><div class="calls"></div>';
  root.prepend(el); // first in the HUD, so the panels stay on top of it
  const opening = el.querySelector('.opening') as HTMLElement;
  const calls = el.querySelector('.calls') as HTMLElement;

  let nServed = 0;
  let nRejected = 0;
  let left = new Set<string>();
  let openUntil = -1;
  let callUntil = -1;
  let danger = false;

  const say = (c: Callout, now: number): void => {
    calls.innerHTML = `<div class="call ${c.tone}"><b>${esc(c.title)}</b>${c.big ? `<strong>${esc(c.big)}</strong>` : ''}<span>${esc(c.sub)}</span></div>`;
    callUntil = now + HOLD;
  };
  const nameOf = (r: Rush, id: string): string =>
    r.customers.find((c) => c.def.id === id)?.def.callName ?? '';

  return {
    open(r) {
      nServed = r.records.length;
      nRejected = 0;
      left = new Set();
      callUntil = -1;
      openUntil = -1;
      calls.innerHTML = '';
      opening.classList.add('gone');
    },
    update(r) {
      // Doors open: the first moment of service, once.
      if (r.phase === 'service' && openUntil < 0) {
        const [k, v] = dayChip(r);
        const n = r.week?.endless
          ? 'Three walk-outs and it’s over'
          : `${r.customers.length} customers`;
        opening.innerHTML = `<span>${esc(k)}</span><b>${esc(v)}</b><span>${esc(n)}</span>`;
        opening.classList.remove('gone');
        openUntil = r.time + OPENING;
      } else if (openUntil > 0 && r.time > openUntil && !opening.classList.contains('gone'))
        opening.classList.add('gone');

      if (r.records.length > nServed) {
        nServed = r.records.length;
        const rec = r.records[nServed - 1] as ServeRecord;
        say(serveCallout(rec, nameOf(r, rec.customer), r.streak.good), r.time);
      }
      let rejected = 0;
      let last: RushCustomer | null = null;
      for (const c of r.customers) {
        rejected += c.rejected;
        if (c.rejected > 0 && c.state === 'waiting') last = c;
        if (c.outcome === 'walkout' && !left.has(c.key)) {
          left.add(c.key);
          say({ tone: 'bad', title: 'Walked out', big: '', sub: c.def.callName }, r.time);
        }
      }
      if (rejected > nRejected && last)
        say({ tone: 'bad', title: 'Handed back', big: '', sub: last.def.callName }, r.time);
      nRejected = rejected;
      if (callUntil > 0 && r.time > callUntil) {
        callUntil = -1;
        calls.firstElementChild?.classList.add('gone');
      }
      const d = someoneLeaving(r);
      if (d !== danger) {
        danger = d;
        el.classList.toggle('danger', d);
      }
    },
  };
}
