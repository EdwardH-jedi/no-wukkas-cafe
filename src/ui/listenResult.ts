// The end of the daily listening challenge: the day's docket, sending it, and the wait for the next
// three. The timer here is presentation (AGENTS.md §4.3): there is no game clock on this screen.

import { dayLabel, nextDayStart } from '../app/sydneyDay';
import { CUSTOMERS } from '../data/customers';
import { scoreOf, shareText, type DailyResult } from '../sim/dailyResult';
import { resultHtml, untilText } from './listenResultHtml';

/** The countdown shows minutes, so this is often enough (ms). */
const TICK_MS = 10_000;

/** Send `text` by the first way that works here: the share sheet, the clipboard, by hand. */
async function send(text: string, status: HTMLElement, field: HTMLTextAreaElement): Promise<void> {
  status.replaceChildren();
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ text });
      return;
    } catch (e) {
      // Closing the sheet is a choice, not a failure; a second tap finds it already open.
      const name = e instanceof DOMException ? e.name : '';
      if (name === 'AbortError' || name === 'InvalidStateError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    status.textContent = 'Copied. Paste it to a mate.';
  } catch {
    status.textContent = 'This browser won’t copy it for you. Copy it from here:';
    field.hidden = false;
    field.focus();
    field.select();
  }
}

export interface ResultScreen {
  result: DailyResult;
  /** Caught in the practice run just finished; null when this is the day's own result. */
  practised: number | null;
  onPractise(): void;
}

export function showResult(
  root: HTMLElement,
  { result, practised, onPractise }: ResultScreen,
): void {
  const share = shareText(
    result.orders,
    dayLabel(result.day),
    `${location.origin}${location.pathname}?listen`,
  );
  root.dataset.listenScreen = 'result';
  root.dataset.day = result.day;
  root.dataset.score = String(scoreOf(result.orders));
  delete root.dataset.round;
  root.innerHTML = resultHtml({
    result,
    dayLabel: dayLabel(result.day),
    share,
    gameUrl: location.pathname,
    nameOf: (id) => CUSTOMERS.find((c) => c.id === id)?.name ?? id,
    practised,
  });
  const $ = <T extends HTMLElement = HTMLElement>(sel: string): T => root.querySelector(sel) as T;

  const nextIn = $('[data-next-in]');
  const today = $<HTMLButtonElement>('[data-act="today"]');
  const next = nextDayStart(result.day);
  const paintNext = (): void => {
    const left = next - Date.now();
    today.hidden = left > 0;
    const text =
      left > 0
        ? `Next three in ${untilText(left)}, midnight in Sydney.`
        : 'The next three orders are in.';
    if (nextIn.textContent !== text) nextIn.textContent = text;
  };
  paintNext();
  const tick = window.setInterval(paintNext, TICK_MS);
  // A phone that was asleep catches up as soon as it is looked at.
  document.addEventListener('visibilitychange', paintNext);

  today.onclick = () => location.reload();
  const field = $<HTMLTextAreaElement>('[data-share-text]');
  $('[data-act="share"]').onclick = () => void send(share, $('.lqDo .lqStatus'), field);
  $('[data-act="practise"]').onclick = () => {
    clearInterval(tick);
    document.removeEventListener('visibilitychange', paintNext);
    onPractise();
  };
}
