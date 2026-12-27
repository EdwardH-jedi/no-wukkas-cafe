// The end-of-shift receipt: one report for Day 2, a week shift and Endless Rush. Orders, walk-outs,
// tips, the listening rows ("Listen again" with the missed words marked), what came up during a
// week shift, Gaz's last word, and what to do next.

import type { Rush } from '../../core/rush';
import { shiftDef } from '../../core/week/progress';
import { customerDef } from '../../data/customers';
import { cueSpans, summariseListening, wrongFields } from '../../sim/listening';
import { accuracyByField } from '../../sim/listening/stats';
import { formatCents, orderLabel, type ShiftSummary } from '../../sim/rush';
import type { ScoreNote } from '../../sim/scores';
import { shiftBeats } from '../../sim/story';
import { marked } from '../pos';
import { esc } from '../screens';
import { menuKeys } from './keys';
import { GRADE_NAME, reportButton, reportStamp } from './labels';

export interface ShiftReportCallbacks {
  /** Day 2 and Endless: run it again. */
  again(): void;
  /** Week mode: the next shift (a pass) or the same one again (a fail). */
  next(): void;
  title(): void;
  /** The save only lasts until the page closes (storage blocked or full). */
  memoryOnly(): boolean;
  /** This shift on its leaderboard board (app/scores.ts), or null. */
  score(): ScoreNote | null;
  /** Kept off the Scores board by "Subtitles: always" (M8-2). Missing = no. */
  offBoard?(): boolean;
}

/**
 * The leaderboard line: "New best!", or "Best so far: <grade>, N served". Endless reads the same
 * (its ranking is served then tips, but the line keeps the wording of todo.md T4.3).
 */
export function bestLine(note: ScoreNote | null): string | null {
  if (!note) return null;
  if (note.newBest) return 'New best!';
  return `Best so far: ${GRADE_NAME[note.best.grade]}, ${note.best.served} served`;
}

const DIFF_NAME = { easy: 'Easy', normal: 'Normal', hard: 'Hard' } as const;

const FIELD_HEARD = { drink: 'Drink', milk: 'Milk', temp: 'Temp', heart: 'Heart' } as const;

/** Receipt rows for the listening side of the shift. */
function listenRows(r: Rush): string {
  const l = summariseListening(r.listening);
  const acc = accuracyByField(r.listening);
  const fields = (Object.keys(FIELD_HEARD) as Array<keyof typeof FIELD_HEARD>)
    .filter((f) => acc[f].total > 0)
    .map((f) => `${FIELD_HEARD[f]} ${acc[f].correct}/${acc[f].total}`)
    .join(' · ');
  return `<div class="kv"><span>Orders heard right (${DIFF_NAME[r.difficulty]})</span><b>${l.heardRight}/${l.orders}</b></div>
    ${fields ? `<div class="kv"><span>Heard right by part</span><b>${fields}</b></div>` : ''}
    <div class="kv"><span>Replays · repeats · questions</span><b>${l.replays} · ${l.repeats} · ${l.questions}</b></div>`;
}

/** Receipt rows for what came up during a week shift (none on Day 2). */
function eventRows(r: Rush): string {
  const s = r.shiftEvents;
  if (!r.week || s.log.fired.length === 0) return '';
  const kv = (k: string, v: string): string => `<div class="kv"><span>${k}</span><b>${v}</b></div>`;
  return [
    kv('Things that came up', String(s.log.fired.length)),
    s.difficultHandled > 0 ? kv('Tricky customers handled', String(s.difficultHandled)) : '',
    s.refused > 0 ? kv('Shown the door', String(s.refused)) : '',
    s.wasteCents > 0 ? kv('Wasted on fixes', formatCents(s.wasteCents)) : '',
    s.reputation !== 0
      ? kv('Reputation', s.reputation > 0 ? `+${s.reputation}` : String(s.reputation))
      : '',
  ].join('');
}

/** Receipt rows for the shot bench (none if it wasn't touched). */
function benchRows(r: Rush): string {
  const { bench: b, windowsServed, windowsMissed, cents } = r.bench;
  if (b.pulled === 0) return '';
  const kv = (k: string, v: string): string => `<div class="kv"><span>${k}</span><b>${v}</b></div>`;
  return [
    kv('Quick shots · perfect', `${b.pulled} · ${b.perfects}`),
    b.bestRun > 1 ? kv('Best perfect run', `${b.bestRun} in a row`) : '',
    kv('Window rounds sent', `${windowsServed}/${windowsServed + windowsMissed}`),
    cents > 0 ? kv('Window money (in tips)', formatCents(cents)) : '',
  ].join('');
}

/** What was actually said, for every ticket rung up wrong, with the missed words marked. */
function misheardList(r: Rush): string {
  const items = r.listening
    .filter((x) => x.wrong.length > 0)
    .map((x) => {
      const c = r.customers.find((k) => k.line.id === x.lineId);
      if (!c || !x.heard) return '';
      const wrong = wrongFields(x.heard, x.truth);
      return `<li><b>${esc(c.def.callName)}</b> said “${marked(c.line.text, cueSpans(c.line), wrong)}”<br><small>You rang up ${esc(orderLabel(x.heard))} · they wanted ${esc(orderLabel(x.truth))}</small></li>`;
    })
    .join('');
  return items
    ? `<div class="misheard"><div class="mh">Listen again</div><ul>${items}</ul></div>`
    : '';
}

/** Regulars whose story moved on this shift (week shifts only: Endless doesn't save affinity). */
export function storyList(r: Rush): string {
  const w = r.week;
  if (!w || w.endless) return '';
  const items = shiftBeats(w.affinity ?? {}, r.shiftEvents.affinity)
    .map(({ id, beat }) => {
      const d = customerDef(id);
      return `<li><b>${esc(d.callName)}</b> “${esc(d.story?.[beat] ?? '')}”</li>`;
    })
    .join('');
  return items
    ? `<div class="regulars"><div class="mh">Your regulars</div><ul>${items}</ul></div>`
    : '';
}

/** Draw the report for shift `r` (its summary `s`) into `el`; `quote` is Gaz's closing line. */
export function renderShiftReport(
  el: HTMLElement,
  r: Rush,
  s: ShiftSummary,
  quote: string,
  cb: ShiftReportCallbacks,
): void {
  const w = r.week;
  const head = !w
    ? 'DAY 2 · MORNING RUSH · SHIFT REPORT'
    : w.endless
      ? 'ENDLESS RUSH · REPORT'
      : `WEEK ${w.week ?? 1} · ${shiftDef(w.shiftIndex).day.toUpperCase()} · SHIFT REPORT`;
  const stamp = reportStamp(w, s);
  // A week shift moves on after a pass and is played again after a disaster; a passed shift
  // isn't replayed (Edward, 2026-10-15). Day 2 and Endless Rush just run again.
  const main = reportButton(w, s);
  const score = cb.score();
  const best = bestLine(score);
  const note =
    (w && !w.endless && cb.memoryOnly()
      ? `<p class="saveNote">Progress won't be saved in this browser.</p>`
      : '') +
    (cb.offBoard?.()
      ? `<p class="saveNote">Full subtitles were on, so this shift isn't on the Scores board.</p>`
      : '');
  el.innerHTML = `<div class="verdictCard"><div class="paper">
    <div class="hd"><b>NO WUKKAS</b><span>${esc(head)}</span></div>
    <div class="stamp ${stamp.band}">${esc(stamp.text)}</div>
    ${best ? `<div class="best${score?.newBest ? ' new' : ''}">${esc(best)}</div>` : ''}
    <div class="rows">
      <div class="kv"><span>Orders completed</span><b>${s.ordersCompleted}/${s.customers}</b></div>
      <div class="kv"><span>Correct orders</span><b>${s.correctOrders}/${s.customers}</b></div>
      <div class="kv"><span>Walk-outs</span><b>${s.walkouts}</b></div>
      <div class="kv"><span>Average serve time</span><b>${s.ordersCompleted ? `${s.avgServeSeconds.toFixed(0)} s` : '–'}</b></div>
      <div class="kv"><span>Customer satisfaction</span><b>${s.satisfaction}%</b></div>
      <div class="kv"><span>Tips</span><b>${formatCents(s.tipsCents)}</b></div>
      <div class="kv"><span>Drinks wasted</span><b>${s.wasted}</b></div>
      ${benchRows(r)}
      ${listenRows(r)}
      ${eventRows(r)}
    </div>
    ${misheardList(r)}
    ${storyList(r)}
    ${quote ? `<div class="quote">“${esc(quote)}”<br><small>— Gaz, owner</small></div>` : ''}
    ${note}
    <div class="cardBtns"><button class="btn" data-s="${main.act}">${esc(main.label)}</button><button class="btn ghost" data-s="title">Title screen</button></div>
  </div></div>`;
  el.querySelectorAll<HTMLButtonElement>('button[data-s]').forEach((b) => {
    const s = b.dataset.s;
    b.onclick = () => (s === 'again' ? cb.again() : s === 'next' ? cb.next() : cb.title());
  });
  // Space and Enter press the focused button (the rush's own keys would swallow Space).
  menuKeys(el);
  el.scrollTop = 0;
  (el.querySelector('button') as HTMLButtonElement).focus({ preventScroll: true });
}
