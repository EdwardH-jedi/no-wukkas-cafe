// "Can you understand this order?": the daily listening challenge, opened by `?listen` instead of
// the café (src/main.ts). Three orders, one at a time: hear it, choose, ring it up, see what was
// said, next; then the day's docket (ui/listenResult.ts), which is also what opens for the rest of
// that day. The voice is the browser's own; if it can't speak, the order is shown to read.
// The timers here are presentation (AGENTS.md §4.3): there is no game clock on this screen.

import { sydneyDay } from '../app/sydneyDay';
import { createTts, type Tts, type TtsStyle } from '../audio/voice';
import { createRng } from '../core/rng';
import { createListenStore } from '../core/save/listen';
import { browserStorage } from '../core/save/storage';
import { CUSTOMERS } from '../data/customers';
import { ORDER_LINES } from '../data/orders';
import { voiceProfile } from '../data/voice/profiles';
import { dailyChallenge, type ChallengeOrder } from '../sim/challenge';
import { scoreOf, type DailyResult, type OrderResult } from '../sim/dailyResult';
import { PACE_RATE, wrongFields } from '../sim/listening';
import { applyA11y } from './a11y';
import {
  choiceOrder,
  feedbackHtml,
  freshChoice,
  listensText,
  noVoiceHtml,
  pipsHtml,
  roundHtml,
  ROUNDS,
  type Choice,
} from './listenHtml';
import { showResult } from './listenResult';
import { loadListenSettings } from './settings';
import './styles/listen.css';

/** Neither a start nor an error after this long (ms): treat the line as never spoken. Longer than
 *  createTts's own watchdog, which misses an engine that ends a line without ever starting it. */
const NO_START_MS = 4000;

/** How this customer sounds: their voice, at the pace the line is written for. */
function styleFor(o: ChallengeOrder): TtsStyle {
  const p = voiceProfile(o.customer);
  return {
    ...p.tts,
    rate: p.tts.rate * PACE_RATE[o.line.pace],
    locale: p.locale,
    prefer: p.prefer,
  };
}

export function openListen(): void {
  document.title = 'Can you understand this order? · No Wukkas Café';
  document.getElementById('gl')?.remove(); // the café's canvas: nothing draws here
  applyA11y(loadListenSettings());
  const root = document.createElement('main');
  root.id = 'listen';
  (document.getElementById('ui') as HTMLElement).append(root);

  const day = sydneyDay();
  const tts = createTts();
  const store = createListenStore(browserStorage());
  const show = (result: DailyResult, practised: number | null): void =>
    showResult(root, { result, practised, onPractise: () => practise(result) });
  /** The same three again. The day's result, and what is sent, stay as they are. */
  const practise = (result: DailyResult): void => {
    runChallenge(root, day, tts, true, (orders) => () => {
      show(result, scoreOf(orders));
      root.querySelector('h1')?.focus();
    });
    root.querySelector<HTMLButtonElement>('[data-act="hear"]:not([hidden])')?.focus();
  };

  const kept = store.on(day);
  if (kept) show(kept, null);
  else
    runChallenge(root, day, tts, false, (orders) => {
      const result = store.finish(day, orders, sydneyDay());
      return () => {
        show(result, null);
        root.querySelector('h1')?.focus();
      };
    });
}

/** `onScored` is called as soon as the last order is marked, so closing the page on its answer loses
 *  nothing. What it returns shows the result, once the player asks for it. */
function runChallenge(
  root: HTMLElement,
  day: string,
  tts: Tts,
  practice: boolean,
  onScored: (orders: OrderResult[]) => () => void,
): void {
  const orders = dailyChallenge(day, ORDER_LINES, createRng);
  const done: OrderResult[] = [];
  const marks = (): boolean[] => done.map((o) => o.caught);

  root.dataset.listenScreen = 'round';
  root.dataset.day = day;
  delete root.dataset.score;
  root.innerHTML = roundHtml();
  const $ = <T extends HTMLElement = HTMLElement>(sel: string): T => root.querySelector(sel) as T;
  const hear = $<HTMLButtonElement>('[data-act="hear"]');
  const ring = $<HTMLButtonElement>('[data-act="ring"]');
  const next = $<HTMLButtonElement>('[data-act="next"]');
  const register = $('.lqReg');
  const voiceStatus = $('.lqHear .lqStatus');
  const feedback = $('.lqAfter .lqStatus');
  const options = [...root.querySelectorAll<HTMLButtonElement>('[data-field]')];

  let order = orders[0];
  let choice = freshChoice();
  let listens = 0;
  let asText = false;
  let rung = false;
  /** Set once all three are marked. */
  let showEnd: (() => void) | null = null;
  /** The latest press of "Hear": callbacks and timers of an older one are ignored. */
  let take = 0;
  let unlocked = false;
  let watchdog = 0;
  let poll = 0;

  const quiet = (): void => {
    take++;
    clearTimeout(watchdog);
    clearInterval(poll);
    tts.stop();
    delete hear.dataset.voice;
  };

  const paint = (): void => {
    for (const b of options)
      b.setAttribute(
        'aria-pressed',
        String(choice[b.dataset.field as keyof Choice] === b.dataset.value),
      );
    for (const f of ['milk', 'temp', 'heart'])
      $(`[data-row="${f}"]`).hidden = choice.drink === 'longBlack';
    ring.disabled = choice.drink === null;
  };

  const paintHear = (): void => {
    const unheard = asText && listens === 0;
    hear.hidden = !tts.available;
    hear.classList.toggle('ghost', listens > 0 || asText);
    $('.lqPlay .t').textContent = unheard
      ? 'Try the voice again'
      : listens > 0
        ? 'Hear it again'
        : 'Hear the order';
    const count = $('.lqCount');
    count.hidden = rung || unheard;
    count.textContent = listensText(listens);
    $('.lqNote').hidden = unheard;
  };

  /** No voice for this order: the words go on screen, so it can still be finished. */
  const showText = (): void => {
    quiet();
    asText = true;
    // Rung up already: the words are on the docket, so only the message.
    voiceStatus.innerHTML = noVoiceHtml(rung ? null : order.line);
    paintHear();
  };

  const say = (): void => {
    quiet();
    const mine = take;
    // iOS only lets speech start inside a tap; createTts speaks a moment after it.
    if (!unlocked) tts.unlock();
    unlocked = true;
    hear.dataset.voice = 'starting';
    watchdog = window.setTimeout(() => {
      if (mine === take) showText();
    }, NO_START_MS);
    tts.speak(
      order.line.text,
      styleFor(order),
      () => {
        if (mine === take) showText();
      },
      () => {
        if (mine !== take) return;
        clearTimeout(watchdog);
        hear.dataset.voice = 'speaking';
        if (!rung) listens++;
        voiceStatus.querySelector('[data-no-voice]')?.remove(); // a second try that worked
        paintHear();
        poll = window.setInterval(() => {
          if (tts.speaking) return;
          clearInterval(poll);
          delete hear.dataset.voice;
        }, 200);
      },
    );
  };

  const startRound = (): void => {
    quiet();
    order = orders[done.length] as ChallengeOrder;
    choice = freshChoice();
    listens = 0;
    asText = false;
    rung = false;
    root.dataset.round = String(done.length + 1);
    $('.lqNo').textContent = `${practice ? 'Practice' : 'Order'} ${done.length + 1} of ${ROUNDS}`;
    $('.lqPips').innerHTML = pipsHtml(marks(), done.length);
    const who = CUSTOMERS.find((c) => c.id === order.customer);
    $('.lqWho b').textContent = who?.name ?? order.customer;
    $('.lqWho span').textContent = who?.tag ?? '';
    voiceStatus.replaceChildren();
    feedback.replaceChildren();
    register.hidden = false;
    next.hidden = true; // only the button: a live region that was hidden may not be read out
    paint();
    paintHear();
    if (!tts.available) showText();
  };

  const ringUp = (): void => {
    const heard = choiceOrder(choice);
    if (!heard || rung) return;
    quiet();
    rung = true;
    done.push({
      customer: order.customer,
      caught: wrongFields(heard, order.line.order).length === 0,
      listens,
      read: asText,
    });
    if (done.length >= ROUNDS) showEnd = onScored(done);
    $('.lqPips').innerHTML = pipsHtml(marks(), done.length - 1);
    voiceStatus.replaceChildren();
    paintHear();
    register.hidden = true;
    next.hidden = false;
    feedback.innerHTML = feedbackHtml(order.line, heard, $('.lqWho b').textContent ?? '');
    next.textContent = done.length < ROUNDS ? 'Next order' : 'See how you went';
    next.focus();
  };

  const finish = (end: () => void): void => {
    quiet();
    window.removeEventListener('pagehide', quiet);
    end();
    root.scrollTo(0, 0);
  };

  for (const b of options)
    b.onclick = () => {
      choice = { ...choice, [b.dataset.field as string]: b.dataset.value };
      paint();
    };
  hear.onclick = say;
  ring.onclick = ringUp;
  next.onclick = () => {
    if (showEnd) return finish(showEnd);
    startRound();
    root.scrollTo(0, 0);
    (hear.hidden ? (options[0] as HTMLButtonElement) : hear).focus({ preventScroll: true });
  };
  // Some browsers keep talking after the page is gone.
  window.addEventListener('pagehide', quiet);

  startRound();
}
