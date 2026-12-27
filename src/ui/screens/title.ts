// The title screen: the hook and the daily listening challenge first, then Day 1, then every other
// way into the game (Day 2, the week, Endless Rush, latte-art practice, scores, settings), quieter,
// and the controls folded away. The challenge is a plain link to `?listen` (src/main.ts). The Day 1
// HUD shows and hides this screen; the buttons' actions come from src/app/title.ts, which also
// redraws it on the way back from a shift (Endless Rush unlocks after one).

import { esc } from '../screens';
import { menuKeys } from './keys';

export interface TitleCallbacks {
  /** Day 1: start the trial. */
  start(): void;
  /** Start Day 2. */
  day2(): void;
  /** Open shift select (the week's shifts, the shop and Endless Rush). */
  shifts(): void;
  /** Endless Rush (only offered once it's unlocked). */
  endless(): void;
  /** The full café: the whole menu, open from the start. */
  fullCafe(): void;
  /** Why Endless Rush is still locked (one line), or null once it's open. Read on every draw. */
  endlessLock(): string | null;
  /** Latte-art practice. */
  practice(): void;
  /** The local leaderboard. */
  scores(): void;
  /** Open the settings panel (sound, listening, pour). */
  settings(): void;
}

type TitleAct =
  'start' | 'day2' | 'shifts' | 'endless' | 'fullCafe' | 'practice' | 'scores' | 'settings';

interface Mode {
  act: TitleAct;
  name: string;
  /** One line under the name (also the button's description for screen readers). */
  sub: string;
  disabled?: boolean;
}

const DAY_1: Mode = {
  act: 'start',
  name: 'Day 1: Start the trial',
  sub: 'Three goes at a flat white with a heart.',
};

/** The bench: as close to the front as the job itself, since the pour is the heart of the game. */
const POUR: Mode = {
  act: 'practice',
  name: 'Latte art practice',
  sub: 'Hearts, tulips, rosettas, swans. Then the throwdown.',
};

/** The whole game at once, nothing to unlock. */
const FULL: Mode = {
  act: 'fullCafe',
  name: 'Full café: the whole menu',
  sub: 'Every drink, no unlocking. Out at three walk-outs.',
};

/** Everything after Day 1. */
function moreModes(endlessLock: string | null): Mode[] {
  return [
    {
      act: 'day2',
      name: 'Day 2: The morning rush',
      sub: 'Six customers. Take every order by ear.',
    },
    { act: 'shifts', name: 'The week: shifts', sub: 'Monday to Friday, tips and café upgrades.' },
    {
      act: 'endless',
      name: 'Endless Rush',
      sub: endlessLock ?? 'Keep serving until the third walk-out.',
      disabled: endlessLock !== null,
    },
  ];
}

/** The two that aren't a way to play share the last line. */
const EXTRAS: readonly Mode[] = [
  { act: 'scores', name: 'Scores', sub: 'Your best shifts and Endless runs on this device.' },
  { act: 'settings', name: 'Settings', sub: 'Sound, subtitles, learning mode and pour feel.' },
];

const LISTEN_LINK = `<a class="mode listen" href="?listen" data-act="listen" aria-describedby="title-sub-listen"><b>Hear today’s three orders</b><small id="title-sub-listen">About a minute. The same three for everybody.</small></a>`;

const modeButton = (m: Mode): string =>
  `<button type="button" class="mode" data-act="${m.act}" aria-label="${esc(m.name)}" aria-describedby="title-sub-${m.act}"${m.disabled ? ' disabled' : ''}><b>${esc(m.name)}</b><small id="title-sub-${m.act}">${esc(m.sub)}</small></button>`;

export function titleHtml(touch: boolean, endlessLock: string | null): string {
  const controls = touch
    ? `<b>Drag</b><span>move the jug / wand depth</span>
       <b>Press &amp; hold</b><span>grind, steam, pour</span>
       <b>▲ ▼</b><span>jug height while pouring</span>`
    : `<b>Mouse</b><span>move the jug · set steam depth</span>
       <b>Hold click / Space</b><span>grind · steam · pour (trackpad: use Space)</span>
       <b>1 · 2 · 3</b><span>jug high · lift · low (trackpad-friendly)</span>
       <b>Scroll · W / S</b><span>fine jug height while pouring</span>
       <b>Enter</b><span>confirm · next</span>
       <b>Esc</b><span>pause</span>`;
  return `<div class="titleCard">
    <header class="titleHead">
      <div class="kicker">Crown St, Surry Hills · 6:40 am</div>
      <h1>No Wukkas Café</h1>
      <p class="hook">You’re the new barista in a Sydney café, taking coffee orders by ear: <strong>Can you understand this order?</strong></p>
    </header>
    <nav class="modes" aria-label="Play">${LISTEN_LINK}${modeButton(DAY_1)}${modeButton(FULL)}${modeButton(POUR)}</nav>
    <nav class="more" aria-labelledby="title-more">
      <h2 id="title-more">More ways to play</h2>
      <div class="moreList">${moreModes(endlessLock).map(modeButton).join('')}<div class="moreRow">${EXTRAS.map(modeButton).join('')}</div></div>
    </nav>
    <details class="controls">
      <summary>Controls</summary>
      <div class="keys">${controls}</div>
    </details>
  </div>`;
}

/** Draw the title screen into `el` and wire its buttons. Safe to call again to redraw it. */
export function renderTitle(el: HTMLElement, touch: boolean, cb: TitleCallbacks): void {
  el.innerHTML = titleHtml(touch, cb.endlessLock());
  const act: Record<TitleAct, () => void> = {
    start: () => cb.start(),
    day2: () => cb.day2(),
    shifts: () => cb.shifts(),
    endless: () => {
      if (cb.endlessLock() === null) cb.endless();
    },
    fullCafe: () => cb.fullCafe(),
    practice: () => cb.practice(),
    scores: () => cb.scores(),
    settings: () => cb.settings(),
  };
  el.querySelectorAll<HTMLButtonElement>('button[data-act]').forEach((b) => {
    const a = b.dataset.act as TitleAct;
    b.onclick = () => act[a]();
  });
  menuKeys(el);
}
