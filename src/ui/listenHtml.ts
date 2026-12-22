// The words and markup of the daily listening challenge (ui/listen.ts wires them up): plain string
// builders, so they are tested without a browser.

import { cueSpans, wrongFields, type OrderField, type OrderLine } from '../sim/listening';
import { DRINK_NAME, MILK_NAME, type Milk, type Order } from '../sim/rush';
import { esc } from './esc';

export const ROUNDS = 3;

/** The sentence with its key words marked, the missed ones as `miss`. The same as `marked` in
 *  ui/pos.ts (a test holds them together): importing the register would bring the whole rush with
 *  it, about 380 kB for a screen that is over in a minute. */
export function marked(
  text: string,
  spans: ReturnType<typeof cueSpans>,
  wrong: readonly OrderField[],
): string {
  let out = '';
  let at = 0;
  for (const s of spans) {
    if (s.start < at) continue;
    out += esc(text.slice(at, s.start));
    out += `<mark class="${wrong.includes(s.field) ? 'miss' : ''}">${esc(text.slice(s.start, s.end))}</mark>`;
    at = s.end;
  }
  return out + esc(text.slice(at));
}

/** What the player has picked on the register. */
export interface Choice {
  drink: Order['type'] | null;
  milk: Milk;
  temp: 'normal' | 'extraHot';
  heart: 'no' | 'yes';
}

/** The register's defaults: everything a customer leaves unsaid. */
export const freshChoice = (): Choice => ({
  drink: null,
  milk: 'full',
  temp: 'normal',
  heart: 'no',
});

export function choiceOrder(c: Choice): Order | null {
  if (!c.drink) return null;
  const fw = c.drink === 'flatWhite';
  return {
    type: c.drink,
    milk: fw ? c.milk : null,
    extraHot: fw && c.temp === 'extraHot',
    heart: fw && c.heart === 'yes',
  };
}

export const listensText = (n: number): string =>
  n === 0
    ? 'Listen as often as you like.'
    : `Listened ${n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`}. Go again as often as you like.`;

const FIELD: Record<OrderField, string> = {
  drink: 'drink',
  milk: 'milk',
  temp: 'temperature',
  heart: 'heart',
};

/** "the milk", "the milk and the heart", "the milk, the temperature and the heart". */
export function missedText(wrong: readonly OrderField[]): string {
  const names = wrong.map((f) => `the ${FIELD[f]}`);
  const last = names.pop() ?? '';
  return names.length ? `${names.join(', ')} and ${last}` : last;
}

/** One line per missed part: what they wanted, and what was rung up instead. True whether the
 *  customer left it unsaid or said they didn't want it. */
function correction(field: OrderField, truth: Order, heard: Order): string {
  switch (field) {
    case 'drink':
      return `They wanted a <b>${DRINK_NAME[truth.type]}</b>, not a ${DRINK_NAME[heard.type]}.`;
    case 'milk': {
      const want = truth.milk ?? 'full';
      const why = want === 'full' ? ' That’s the usual unless they ask for another.' : '';
      return `The milk was <b>${MILK_NAME[want]}</b>, not ${MILK_NAME[heard.milk ?? 'full']}.${why}`;
    }
    case 'temp':
      return truth.extraHot
        ? 'They wanted it <b>extra hot</b>.'
        : 'They wanted it at the <b>normal</b> temperature, not extra hot.';
    case 'heart':
      return truth.heart ? 'They wanted <b>a heart</b> on top.' : 'They wanted <b>no heart</b>.';
  }
}

export function feedbackHtml(line: OrderLine, heard: Order, name: string): string {
  const wrong = wrongFields(heard, line.order);
  return `<div class="lqDocket" data-feedback data-wrong="${wrong.join(',')}">
    <h2 class="${wrong.length ? 'no' : 'yes'}"><span aria-hidden="true">${wrong.length ? '✗' : '✓'}</span> ${wrong.length ? 'Not quite' : 'Spot on'}</h2>
    <p class="verdict">${wrong.length ? `You missed ${missedText(wrong)}.` : 'You got every part of it right.'}</p>
    <p class="from">${esc(name)} said:</p>
    <p class="said">“<span data-said>${marked(line.text, cueSpans(line), wrong)}</span>”</p>
    ${wrong.length ? `<ul>${wrong.map((f) => `<li>${correction(f, line.order, heard)}</li>`).join('')}</ul>` : ''}
  </div>`;
}

/** This device can't say the order: say so, and give the words instead (null: they're already on
 *  the screen). */
export const noVoiceHtml = (line: OrderLine | null): string =>
  `<p class="lqNoVoice" data-no-voice>This device has no voice for this order, so this one is for reading.</p>` +
  (line ? `<p class="lqRead">“${esc(line.text)}”</p>` : '');

/** The three orders as pips: ✓, ✗, or the number still to come. `now` is the one on screen. */
export function pipsHtml(results: readonly boolean[], now: number): string {
  return Array.from({ length: ROUNDS }, (_, i) => {
    const r = results[i];
    if (r === undefined)
      return `<li class="${i === now ? 'now' : ''}"><span aria-hidden="true">${i + 1}</span><span class="lqSr">Order ${i + 1}: ${i === now ? 'now' : 'to come'}</span></li>`;
    return `<li class="${r ? 'yes' : 'no'}"><span aria-hidden="true">${r ? '✓' : '✗'}</span><span class="lqSr">Order ${i + 1}: ${r ? 'right' : 'wrong'}</span></li>`;
  }).join('');
}

const option = (field: keyof Choice, value: string, label: string): string =>
  `<button type="button" class="opt" data-field="${field}" data-value="${value}" aria-pressed="false">${label}</button>`;

const row = (field: keyof Choice, label: string, options: Array<[string, string]>): string =>
  `<div class="row" data-row="${field}" role="group" aria-label="${label}"><span class="k" aria-hidden="true">${label}</span><div class="opts">${options.map(([v, l]) => option(field, v, l)).join('')}</div></div>`;

const BARS = `<svg class="lqBars" viewBox="0 0 28 24" width="28" height="24" aria-hidden="true"><rect x="1" y="8" width="4" height="8" rx="2"/><rect x="8.3" y="3" width="4" height="18" rx="2"/><rect x="15.6" y="6" width="4" height="12" rx="2"/><rect x="23" y="9" width="4" height="6" rx="2"/></svg>`;

export const roundHtml = (): string => `<div class="lq">
  <header class="lqHead">
    <p class="kicker">No Wukkas Café · Surry Hills, Sydney</p>
    <h1>Can you understand this order?</h1>
    <p>Listen to the customer, then ring up their coffee.</p>
  </header>
  <section class="lqHear" aria-label="The customer">
    <div class="lqTop"><b class="lqNo"></b><ol class="lqPips" aria-label="Today’s orders"></ol></div>
    <p class="lqWho"><b></b> <span></span></p>
    <button type="button" class="btn lqPlay" data-act="hear">${BARS}<span class="t"></span></button>
    <div class="lqStatus" role="status"></div>
    <p class="lqCount"></p>
    <p class="lqNote">This is your browser’s own voice, not a recording.</p>
  </section>
  <section class="lqReg" aria-label="Register">
    <div class="ph"><b>Register</b><span>What did they order?</span></div>
    ${row('drink', 'Drink', [
      ['flatWhite', 'Flat white'],
      ['longBlack', 'Long black'],
    ])}
    ${row('milk', 'Milk', [
      ['full', 'Full cream'],
      ['oat', 'Oat'],
      ['soy', 'Soy'],
      ['almond', 'Almond'],
    ])}
    ${row('temp', 'Temp', [
      ['normal', 'Normal'],
      ['extraHot', 'Extra hot'],
    ])}
    ${row('heart', 'On top', [
      ['no', 'No heart'],
      ['yes', 'Heart'],
    ])}
    <button type="button" class="btn lqRing" data-act="ring" disabled>Ring it up</button>
  </section>
  <div class="lqAfter">
    <div class="lqStatus" role="status"></div>
    <button type="button" class="btn lqNext" data-act="next" hidden></button>
  </div>
</div>`;

/** `read`: orders that came up as text because the device had no voice. Said out loud, so the
 *  score never claims an ear for something that was read. */
export function resultHtml(score: number, read: number, gameUrl: string): string {
  const note =
    read === 0
      ? ''
      : `<p>${read === ROUNDS ? 'You read them all' : `You read ${read} of them`}: this device had no voice.</p>`;
  return `<div class="lq lqResult">
    <p class="kicker">No Wukkas Café · Surry Hills, Sydney</p>
    <h1 tabindex="-1">${score} of ${ROUNDS}</h1>
    <p>orders right. There are three new ones tomorrow, Sydney time.</p>
    ${note}
    <a class="btn" href="${esc(gameUrl)}">Work a shift in the café</a>
  </div>`;
}
