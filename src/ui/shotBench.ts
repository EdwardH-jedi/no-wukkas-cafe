// The shot bench's panel: a dial per group head (one press starts it, the next stops it), the rack
// with every shot's freshness, the run of perfect pulls, and the round the takeaway window wants.
// Touches the DOM only when something on it changed.

import type { Rush, RushAction, RushBenchEvent } from '../core/rush';
import {
  BENCH_MAX,
  freshness,
  KEEP,
  PERFECT,
  rackSize,
  runMultiplier,
  type BenchGroup,
  type PullGrade,
} from '../sim/bench';
import { SHOT_TARGET } from '../sim/espresso';
import { formatCents } from '../sim/rush';
import { esc } from './screens';

export const BENCH_KEYS = ['Q', 'E'] as const;
const R = 25;
const LEN = 2 * Math.PI * R;

const GRADE_TEXT: Record<PullGrade, string> = {
  perfect: 'Perfect',
  good: 'Good',
  okay: 'It’ll do',
  sour: 'Sour',
  bitter: 'Bitter',
};

/** What the last thing that happened reads as, under the dials. */
export function benchMessage(e: RushBenchEvent): string | null {
  switch (e.type) {
    case 'pull':
      if (e.grade === 'perfect') return e.run > 1 ? `Perfect, ${e.run} in a row` : 'Perfect shot';
      if (e.grade === 'good') return 'Good shot';
      if (e.grade === 'okay') return 'Bit off, but it’ll do';
      return e.grade === 'sour'
        ? 'Stopped early: sour, tipped out'
        : 'Ran long: bitter, tipped out';
    case 'full':
      return 'Rack’s full. Use a shot first';
    case 'dead':
      return 'A shot died on the rack';
    case 'windowOpen':
      return null;
    case 'windowPaid':
      return `Round’s out: +${formatCents(e.cents)}`;
    case 'windowMissed':
      return 'The window got sick of waiting';
    case 'shout':
      return `${e.name} got a free shot and calmed down`;
    case 'usedShot':
      return e.perfect ? 'Perfect shot in the cup: bigger tip' : 'Shot from the rack in the cup';
    case 'start':
      return null;
  }
}

/** The word under a group's dial. */
export function groupText(g: BenchGroup): string {
  if (g.state === 'prep') return 'Tamping';
  if (g.state === 'rest') return g.grade ? GRADE_TEXT[g.grade] : '';
  if (g.state === 'empty') return 'Pull';
  const t = g.espresso.shotTime;
  return t < SHOT_TARGET[0] ? 'Running' : t <= SHOT_TARGET[1] ? 'Stop!' : 'Too long';
}

const arc = (cls: string, lo: number, hi: number): string =>
  `<circle class="${cls}" cx="32" cy="32" r="${R}" stroke-dasharray="${(((hi - lo) / BENCH_MAX) * LEN).toFixed(2)} ${LEN.toFixed(2)}" stroke-dashoffset="${((-lo / BENCH_MAX) * LEN).toFixed(2)}"/>`;

const dial = (i: number, touch: boolean): string =>
  `<button type="button" class="sbDial" data-g="${i}" aria-label="Group ${i + 1}: pull a shot">
    <span class="face"><svg viewBox="0 0 64 64" aria-hidden="true"><circle class="track" cx="32" cy="32" r="${R}"/>${arc('keep', KEEP[0], KEEP[1])}${arc('good', SHOT_TARGET[0], SHOT_TARGET[1])}${arc('best', PERFECT[0], PERFECT[1])}<line class="hand" x1="32" y1="14" x2="32" y2="1"/></svg><b></b></span>
    <span class="w">${touch ? '' : `<kbd>${BENCH_KEYS[i]}</kbd> `}<i></i></span></button>`;

export interface ShotBenchHud {
  onEvent(e: RushBenchEvent): void;
  reset(): void;
  update(r: Rush, dt: number): void;
}

export function createShotBenchHud(
  el: HTMLElement,
  touch: boolean,
  cb: { press(group: number): void; action(a: RushAction): void },
): ShotBenchHud {
  el.innerHTML = `
    <div class="sbWindow hide"><div class="wt"><b></b><span></span></div>
      <button type="button" class="btn small" data-a="window"></button><div class="wb"><i></i></div></div>
    <div class="sbMain">${BENCH_KEYS.map((_, i) => dial(i, touch)).join('')}
      <div class="sbRack"><div class="rk"><span>Shots</span><b></b></div><div class="glasses" role="img"></div></div></div>
    <div class="sbMsg" role="status"></div>`;
  const $ = <T extends HTMLElement>(s: string): T => el.querySelector(s) as T;
  const win = $('.sbWindow');
  const winName = $('.sbWindow b');
  const winWant = $('.sbWindow span');
  const winBtn = $<HTMLButtonElement>('.sbWindow button');
  const winBar = $('.sbWindow .wb i');
  const run = $('.sbRack .rk b');
  const glasses = $('.glasses');
  const msg = $('.sbMsg');
  const dials = [...el.querySelectorAll<HTMLButtonElement>('.sbDial')].map((b, i) => {
    // On press, not on click: a stop is a matter of tenths.
    b.onpointerdown = (e) => {
      e.preventDefault();
      cb.press(i);
    };
    b.onkeydown = (e) => {
      if (e.key !== 'Enter' || e.repeat) return;
      e.preventDefault();
      e.stopPropagation();
      cb.press(i);
    };
    return {
      el: b,
      hand: b.querySelector('.hand') as SVGElement,
      secs: b.querySelector('.face b') as HTMLElement,
      word: b.querySelector('.w i') as HTMLElement,
      key: '',
    };
  });
  winBtn.onclick = () => cb.action({ type: 'window' });

  const IDLE = touch
    ? 'Tap a dial to pull, tap again on the white mark'
    : 'Press to pull, press again on the white mark';
  let msgLeft = 0;
  let rackKey = '';
  let winKey = '';
  let barPct = -1;
  const say = (t: string, secs: number): void => {
    msg.textContent = t;
    msgLeft = secs;
  };

  const reset = (): void => {
    say(IDLE, 0);
    rackKey = winKey = '';
    for (const d of dials) d.key = '';
  };
  reset();

  return {
    reset,
    onEvent(e) {
      const t = benchMessage(e);
      if (t) say(t, 3.2);
    },
    update(r, dt) {
      const on = r.phase === 'service';
      if (el.classList.contains('hide') === on) el.classList.toggle('hide', !on);
      if (!on) return;
      const { bench, window: w } = r.bench;
      // Phones: hands on a drink need the middle of the screen (styles/bench.css).
      const st = r.barista.phase;
      el.classList.toggle('working', st !== 'idle' && st !== 'ready');
      el.classList.toggle('pouring', st === 'pour');
      el.classList.toggle(
        'busy',
        bench.groups.some((g) => g.state !== 'empty'),
      );
      if (msgLeft > 0) {
        msgLeft -= dt;
        if (msgLeft <= 0) msg.textContent = IDLE;
      }
      bench.groups.forEach((g, i) => {
        const d = dials[i];
        if (!d) return;
        const t = g.state === 'pulling' || g.state === 'rest' ? g.espresso.shotTime : 0;
        d.hand.style.transform = `rotate(${((Math.min(t, BENCH_MAX) / BENCH_MAX) * 360).toFixed(1)}deg)`;
        const word = groupText(g);
        const secs = t > 0 ? String(Math.floor(t)) : '';
        const cls = g.state === 'rest' ? (g.grade ?? '') : word === 'Stop!' ? 'now' : g.state;
        const key = `${word}|${secs}|${cls}`;
        if (key === d.key) return;
        d.key = key;
        d.el.className = `sbDial ${cls}`;
        d.secs.textContent = secs;
        d.word.textContent = word;
      });
      const size = rackSize(bench);
      let k = `${size}|${bench.run}`;
      for (const s of bench.rack) k += `,${s.id}:${Math.round(freshness(s) * 20)}`;
      if (k !== rackKey) {
        rackKey = k;
        let html = '';
        for (let i = 0; i < size; i++) {
          const s = bench.rack[i];
          const f = s ? freshness(s) : 0;
          // Fading shots drain and dull; the perfect ones wear a white rim.
          html += s
            ? `<span class="gl${s.perfect ? ' best' : ''}${f < 0.8 ? ' old' : ''}"><i style="height:${Math.round(((f - 0.55) / 0.45) * 70 + 22)}%"></i></span>`
            : '<span class="gl none"></span>';
        }
        glasses.innerHTML = html;
        glasses.style.setProperty('--cols', String(size > 4 ? 3 : 4));
        glasses.setAttribute('aria-label', `${bench.rack.length} of ${size} shots on the rack`);
        run.textContent = bench.run > 1 ? `×${runMultiplier(bench.run)}` : '';
      }
      const have = w ? Math.min(w.shots, bench.rack.length) : 0;
      const wk = w ? `${w.party}|${w.shots}|${have}` : '';
      if (wk !== winKey) {
        winKey = wk;
        win.classList.toggle('hide', !w);
        if (w) {
          winName.textContent = w.party;
          winWant.textContent = `${have} of ${w.shots} shots`;
          winBtn.disabled = have < w.shots;
          winBtn.innerHTML = `${esc('Send')}${touch ? '' : ' <kbd>G</kbd>'}`;
        }
      }
      const pct = w ? Math.round((1 - w.time / w.limit) * 100) : -1;
      if (pct !== barPct) {
        barPct = pct;
        winBar.style.width = `${Math.max(0, pct)}%`;
        winBar.className = pct < 30 ? 'low' : '';
      }
    },
  };
}
