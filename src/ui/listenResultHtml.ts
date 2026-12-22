// The end of the daily listening challenge as a docket (ui/listenResult.ts wires it up): plain
// string builders, so they are tested without a browser.

import { RESULT_LINES } from '../data/listenLines';
import {
  allByEar,
  readNote,
  scoreOf,
  type DailyResult,
  type OrderResult,
} from '../sim/dailyResult';
import { esc } from './esc';

/** "11 h 5 min" until the next three, never less than a minute. */
export function untilText(ms: number): string {
  const min = Math.max(1, Math.ceil(ms / 60_000));
  const h = Math.floor(min / 60);
  return h ? `${h} h ${min % 60} min` : `${min} min`;
}

function howHeard(o: OrderResult): string {
  if (o.listens === 0) return o.read ? 'Read, not heard' : 'Rung up without a listen';
  const listens = o.listens === 1 ? '1 listen' : `${o.listens} listens`;
  return o.read ? `Read · ${listens}` : listens;
}

const orderRow = (o: OrderResult, nameOf: (id: string) => string): string =>
  `<li class="${o.caught ? 'yes' : 'no'}" data-order-row data-caught="${o.caught ? 'yes' : 'no'}">
      <span class="mark" aria-hidden="true">${o.caught ? '✓' : '✗'}</span>
      <span class="who"><b>${esc(nameOf(o.customer))}</b> <span>${howHeard(o)}</span></span>
      <span class="how">${o.caught ? 'Caught' : 'Missed'}</span>
    </li>`;

export interface ResultView {
  result: DailyResult;
  /** The day as printed on the docket. */
  dayLabel: string;
  /** Exactly what is sent. */
  share: string;
  /** The café: this address without `?listen`. */
  gameUrl: string;
  nameOf: (customer: string) => string;
  /** Caught in the practice run just finished; null when this is the day's own result. */
  practised: number | null;
}

export function resultHtml(v: ResultView): string {
  const { orders, streak } = v.result;
  const score = scoreOf(orders);
  const total = orders.length;
  const note = readNote(orders);
  const byEar = allByEar(orders);
  return `<div class="lq lqResult">
  <article class="lqDocket lqSlip" ${note ? 'data-read-only' : ''}>
    <header class="top"><b>No Wukkas Café</b><time datetime="${esc(v.result.day)}">${esc(v.dayLabel)}</time></header>
    <div class="score">
      <h1 tabindex="-1"><span aria-hidden="true">${score}<i>/${total}</i></span><span class="lqSr">${score} of ${total} orders caught</span></h1>
      <p aria-hidden="true">orders caught${byEar ? ' by ear' : ''}</p>
      ${streak >= 2 ? `<p class="stamp">${streak} days in a row</p>` : ''}
    </div>
    ${note ? `<p class="readOnly">${note[0]?.toUpperCase()}${note.slice(1)}: this device had no voice.</p>` : ''}
    <ol class="orders" aria-label="The three orders">${orders.map((o) => orderRow(o, v.nameOf)).join('')}</ol>
    <p class="gaz">“${esc(RESULT_LINES[score] ?? '')}” <span>Gaz, owner</span></p>
    <p class="nextIn" data-next-in></p>
  </article>
  <div class="lqDo">
    ${v.practised === null ? '' : `<p class="lqPractised">Practice run: ${v.practised} of ${total}. Today’s docket stays as it was.</p>`}
    <button type="button" class="btn" data-act="today" hidden>Hear today’s three</button>
    <figure class="lqMsg">
      <figcaption>What your mate gets</figcaption>
      <p class="lqSend" data-share-text>${esc(v.share)}</p>
    </figure>
    <button type="button" class="btn" data-act="share">Send my result</button>
    <div class="lqStatus" role="status"></div>
    <a class="btn ghost" data-act="play" href="${esc(v.gameUrl)}">Now make one: Day 1 in the café</a>
    <button type="button" class="lqAgain" data-act="practise">Practise these again</button>
  </div>
</div>`;
}
