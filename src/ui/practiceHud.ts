// Latte art HUD: the design picker, the coach line (what to do now, and how full the cup is), the
// callouts as each leaf and push lands, the review card, and the throwdown's cards and clock. Only
// touches the DOM when something changed.

import {
  latestAttempt,
  previousAttempt,
  type Practice,
  type PracticeAction,
  type PracticeAttempt,
} from '../core/practice';
import type { LatteBests } from '../core/save/latte';
import { CAUSE_TEXT, DIR_TEXT, FINDING_TEXT } from '../data/coaching';
import { DESIGN_COPY, WEAK_TEXT, type WeakSpot } from '../data/latteDesigns';
import { JUDGES, RIVALS } from '../data/throwdown';
import { createEspresso } from '../sim/espresso';
import { DROP_FILL } from '../sim/latte/assist';
import type { Finding } from '../sim/latte/coach';
import { DESIGN_IDS, DESIGNS, type DesignId } from '../sim/latte/designs';
import type { Move } from '../sim/latte/moves';
import { designStep } from '../sim/latte/steps';
import { rivalOf, roundWon, type Bout } from '../sim/latte/throwdown';
import type { SpokenLine } from '../sim/owner';
import { createSteam } from '../sim/steam';
import { createGauges, type GaugeView } from './gauges';
import { keysHtml } from './lesson';
import { drawPattern, drawRef } from './pattern';
import { reducedMotion } from '../world/motion';

export interface PracticeHudCallbacks {
  action(a: PracticeAction): void;
  title(): void;
  pause(p: boolean): void;
  height(dir: -1 | 0 | 1): void;
  skip(): void;
  /** Kept bests, for the picker. */
  bests(): LatteBests;
  audioButtonsHtml: string;
  bindAudio(el: HTMLElement): void;
}

export interface PracticeHud {
  /** The line is audible now (or never will be), so its subtitle starts: not when it's asked for. */
  onSay(line: SpokenLine): void;
  /** The line being said (or still loading) was stopped: its subtitle goes with it. */
  onStop(): void;
  onReplay(text: string, seconds: number): void;
  onPhase(p: Practice): void;
  /** A move landed: call it out. */
  onMove(m: Move, combo: number, p: Practice): void;
  /** The throwdown moved on. */
  onBout(p: Practice): void;
  setPaused(p: boolean): void;
  /** `held`: the player's pour button is down (explains a press the pour gate ignores). */
  update(p: Practice, dt: number, held: boolean): void;
}

const pct = (v: number): number => Math.round(Math.max(0, Math.min(1, v)) * 100);

function verdict(points: number, id: DesignId): { text: string; cls: string } {
  const name = DESIGN_COPY[id].name.toLowerCase();
  if (points >= 88) return { text: 'Competition cup', cls: 'hired' };
  if (points >= 72) return { text: `Proper ${name}`, cls: 'hired' };
  if (points >= 50) return { text: 'Getting there', cls: 'almost' };
  if (points >= 28) return { text: 'Rough', cls: 'failed' };
  return { text: `Not a ${name} yet`, cls: 'disaster' };
}

/** What cost this cup the most, and what to do about it. */
export function weakest(a: PracticeAttempt): { spot: WeakSpot; text: string } | null {
  const d = a.design;
  const copy = DESIGN_COPY[d.id];
  const lost: Array<[WeakSpot, number]> = [
    ['shape', 0.36 * (1 - d.shape)],
    ['layers', 0.34 * (1 - d.layers)],
    ['symmetry', 0.14 * (1 - d.symmetry)],
    ['position', 0.12 * (1 - d.position)],
    ['contrast', 0.12 * (1 - d.contrast)],
    ['fill', a.fill < 0.72 ? 0.05 + (0.72 - a.fill) * 0.4 : 0],
    ['spill', Math.min(0.2, a.spill * 1.5)],
  ];
  lost.sort((x, y) => y[1] - x[1]);
  const [spot, cost] = lost[0] as [WeakSpot, number];
  if (cost < 0.03) return null;
  return { spot, text: spot === 'shape' || spot === 'layers' ? copy[spot] : WEAK_TEXT[spot] };
}

function fillSlots(template: string, f: Finding): string {
  const dir = f.id === 'lopsided' ? f.dir : DIR_TEXT[f.dir];
  return template.replace('{n}', String(f.n)).replace('{c}', String(f.cn)).replace('{dir}', dir);
}

function findingHtml(f: Finding): string {
  const t = FINDING_TEXT[f.id];
  const ok = f.id === 'textbook';
  const cause = f.cause
    ? `<span class="cause">${keysHtml(fillSlots(CAUSE_TEXT[f.cause], f))}</span>`
    : '';
  return `<div class="f${ok ? ' ok' : ''}"><b>${ok ? '✓' : '✗'} ${keysHtml(t.label)}</b>
    <span>${keysHtml(fillSlots(t.why, f))}</span>${cause}
    <span class="fix">→ ${keysHtml(t.fix)}</span></div>`;
}

function row(label: string, v: number, prev: number | null, value: string): string {
  let delta = '';
  if (prev !== null) {
    const d = Math.round((v - prev) * 100);
    if (Math.abs(d) >= 3)
      delta = `<em class="${d > 0 ? 'up' : 'down'}">${d > 0 ? '▲' : '▼'}${Math.abs(d)}</em>`;
  }
  return `<div class="r"><span>${label}</span><i><b style="width:${pct(v)}%"></b></i><span>${value}${delta}</span></div>`;
}

const rowsHtml = (a: PracticeAttempt, prev: PracticeAttempt | null): string => {
  const d = a.design;
  const q = prev && prev.design.id === d.id ? prev.design : null;
  const layered = DESIGNS[d.id].layers > 0;
  const word = d.id === 'tulip' ? 'Pushes' : d.id === 'ripple' ? 'Ripples' : 'Leaves';
  return `${row('Shape', d.shape, q?.shape ?? null, `${pct(d.shape)}%`)}
      ${layered ? row(word, d.layers, q?.layers ?? null, String(Math.round(d.layerCount))) : ''}
      ${row(DESIGNS[d.id].symmetric ? 'Symmetry' : 'Balance', d.symmetry, q?.symmetry ?? null, `${pct(d.symmetry)}%`)}
      ${row('Centred', d.position, q?.position ?? null, `${pct(d.position)}%`)}
      ${row('Crisp', d.contrast, q?.contrast ?? null, `${pct(d.contrast)}%`)}`;
};

function bindActs(el: HTMLElement, act: (a: PracticeAction) => void, toTitle: () => void): void {
  el.querySelectorAll<HTMLButtonElement>('button[data-act]').forEach((b) => {
    b.onclick = () =>
      b.dataset.act === 'title' ? toTitle() : act(b.dataset.act as PracticeAction);
  });
  (el.querySelector('button.btn') as HTMLButtonElement | null)?.focus({ preventScroll: true });
}

function renderReview(
  el: HTMLElement,
  p: Practice,
  act: (a: PracticeAction) => void,
  toTitle: () => void,
  touch: boolean,
): void {
  const a = latestAttempt(p);
  if (!a) return;
  const prev = previousAttempt(p);
  const id = a.design.id;
  const v = verdict(a.points.total, id);
  const same = prev && prev.design.id === id ? prev : null;
  const d = same ? a.points.total - same.points.total : 0;
  const vsLast = same
    ? `<div class="vs">${d === 0 ? 'Same as' : d > 0 ? `<em class="up">▲${d}</em> on` : `<em class="down">▼${-d}</em> on`} the last one</div>`
    : '';
  // A heart has a full diagnosis (coach.ts); the other designs name their weakest part.
  const weak = weakest(a);
  const advice =
    id === 'heart'
      ? a.findings.slice(0, 2).map(findingHtml).join('')
      : weak
        ? `<div class="f"><b>Next time</b><span class="fix">${keysHtml(weak.text)}</span></div>`
        : '<div class="f ok"><b>Nothing to fix</b><span>Now do it again and make it look easy.</span></div>';
  const history = p.attempts
    .slice(-6)
    .map(
      (h: PracticeAttempt) =>
        `<div class="${h === a ? 'best' : ''}"><canvas width="96" height="96" data-n="${h.n}"></canvas>${h.points.total}</div>`,
    )
    .join('');
  // "Pour again" is data-play: Space is its own action (held, it keeps pouring), so the game keeps
  // Space even with it focused. The other buttons press with Space once Tab reaches them.
  el.innerHTML = `<div class="paper">
    <div class="hd"><b>${DESIGN_COPY[id].name}</b><span>Pour ${a.n}</span></div>
    <div class="scoreRow">
      <canvas width="264" height="264" aria-label="Your cup as you poured it, far side up"></canvas>
      <div>
        <div class="bigScore">${a.points.total}<small>/ 100</small></div>
        <span class="bandTag ${v.cls}">${v.text}</span>
        ${vsLast}
        <div class="split">Picture ${a.points.art}/70<br>Pouring ${a.points.flow}/20<br>Cup ${a.points.cup}/10</div>
      </div>
    </div>
    <div class="rows">${rowsHtml(a, prev)}</div>
    <div class="faults">${advice}</div>
    ${p.attempts.length > 1 ? `<div class="attempts">${history}</div>` : ''}
    <div class="cardBtns">
      <button class="btn" data-act="again" data-play>Pour again${touch ? '' : ' (Space)'}</button>
      <button class="btn ghost small" data-act="demo">Watch Gaz</button>
      <button class="btn ghost small" data-act="title">Back to title</button>
    </div>
  </div>`;
  drawPattern(el.querySelector('canvas') as HTMLCanvasElement, a.foam, a.score, false, {
    barista: true,
  });
  el.querySelectorAll<HTMLCanvasElement>('.attempts canvas').forEach((c) => {
    const h = p.attempts.find((x) => x.n === Number(c.dataset.n));
    if (h) drawPattern(c, h.foam, h.score, false, { barista: true });
  });
  bindActs(el, act, toTitle);
}

/** The throwdown's cards: who's next, both cups with the judges' votes, and the end of the night. */
function renderBout(
  el: HTMLElement,
  p: Practice,
  b: Bout,
  act: (a: PracticeAction) => void,
  toTitle: () => void,
  touch: boolean,
): void {
  const r = rivalOf(b);
  const copy = DESIGN_COPY[r.design];
  const key = touch ? '' : ' (Space)';
  const leave = '<button class="btn ghost small" data-act="leave">Leave</button>';
  if (b.phase === 'intro') {
    el.innerHTML = `<div class="paper bout">
      <div class="hd"><b>Thursday throwdown</b><span>Round ${b.round + 1} of ${RIVALS.length}</span></div>
      <div class="scoreRow">
        <canvas width="264" height="264" aria-label="The design to pour"></canvas>
        <div><h3>${copy.name}</h3><p>against <b>${r.name}</b>, ${r.from}</p><p class="quote">“${r.intro}”</p></div>
      </div>
      <p class="rules">Pour the same design. Three judges point at the better cup. You have ${r.clock} seconds from the first drop${b.repour ? ', and one re-pour for the night' : ''}.</p>
      <div class="cardBtns"><button class="btn" data-act="next" data-play>Pour${key}</button>${leave}</div>
    </div>`;
    drawRef(el.querySelector('canvas') as HTMLCanvasElement, r.design);
  } else if (b.phase === 'result' && b.you && b.rival) {
    const won = roundWon(b);
    const a = latestAttempt(p);
    const weak = a ? weakest(a) : null;
    const next = won
      ? b.round === RIVALS.length - 1
        ? 'Take the trophy'
        : 'Next round'
      : b.repour
        ? 'Use your re-pour'
        : 'See the damage';
    el.innerHTML = `<div class="paper bout">
      <div class="hd"><b>${won ? 'Your round' : `${r.name} takes it`}</b><span>Round ${b.round + 1} of ${RIVALS.length}</span></div>
      <div class="cups">
        <figure class="${won ? 'win' : ''}"><canvas width="232" height="232"></canvas><figcaption>You <b>${b.you.total}</b></figcaption></figure>
        <figure class="${won ? '' : 'win'}"><canvas width="232" height="232"></canvas><figcaption>${r.name} <b>${b.rival.total}</b></figcaption></figure>
      </div>
      <div class="votes">${b.votes
        .map((v, i) => {
          const j = JUDGES[i] as (typeof JUDGES)[number];
          return `<div class="${v ? 'you' : 'them'}" style="animation-delay:${0.35 + i * 0.45}s"><b>${j.name}</b> points at ${v ? 'you' : r.name}<small>likes ${j.likes}</small></div>`;
        })
        .join('')}</div>
      <p class="quote">“${won ? r.win : r.lose}”</p>
      ${!won && weak ? `<div class="faults"><div class="f"><b>Next time</b><span class="fix">${weak.text}</span></div></div>` : ''}
      <div class="cardBtns"><button class="btn" data-act="next" data-play>${next}${key}</button>${leave}</div>
    </div>`;
    const [mine, theirs] = Array.from(el.querySelectorAll<HTMLCanvasElement>('.cups canvas'));
    if (mine && a) drawPattern(mine, a.foam, a.score, false, { barista: true });
    if (theirs) drawRef(theirs, r.design, (100 - b.rival.total) / 45, b.round + b.rival.total);
  } else {
    const won = b.phase === 'won';
    el.innerHTML = `<div class="paper bout">
      <div class="hd"><b>${won ? 'Throwdown champion' : 'Knocked out'}</b><span>${won ? 'All five rounds' : `Round ${b.round + 1} of ${RIVALS.length}`}</span></div>
      <div class="bigScore">${b.points}<small>points on the night</small></div>
      <p>${won ? 'Dom hands over the trophy without a word. The room goes off.' : `${r.name} shakes your hand. Pour a few more ${copy.name.toLowerCase()}s and come back.`}</p>
      <div class="cardBtns"><button class="btn" data-act="bout">Go again</button><button class="btn ghost small" data-act="leave">Practise</button><button class="btn ghost small" data-act="title">Back to title</button></div>
    </div>`;
  }
  bindActs(el, act, toTitle);
}

export function createPracticeHud(root: HTMLElement, cb: PracticeHudCallbacks): PracticeHud {
  const touch = window.matchMedia('(pointer: coarse)').matches;
  root.innerHTML = `
    <div id="ptopbar" data-play>
      <div class="chip"><span class="k" data-v="mode">Latte art</span><b data-v="design">Heart</b></div>
      <div class="chip" data-v="bestChip"><span class="k">Best</span><b data-v="best">–</b></div>
      <div class="chip hide" data-v="clockChip"><span class="k">Time</span><b data-v="clock"></b></div>
      <div class="spacer"></div>
      <button class="iconbtn" id="pGuide" aria-pressed="true" title="Outline on the coffee">Guide${touch ? '' : ' <kbd>G</kbd>'}</button>
      ${cb.audioButtonsHtml}
      <button class="iconbtn" id="pPause" aria-label="Pause">❚❚</button>
    </div>
    <div id="pgauges" class="hide" data-play></div>
    <div id="pactions" class="side" data-play></div>
    <div id="ptouchHeight" class="hide" data-play><button data-h="1" aria-label="Raise jug">▲</button><button data-h="-1" aria-label="Lower jug">▼</button></div>
    <div id="psubs" class="gone" role="status" aria-live="polite"><div class="who">GAZ<small>Owner</small></div><div class="text"></div></div>
    <div id="ppick" class="hide" data-play></div>
    <div id="pcoach" class="hide" data-play><div class="cs"></div><div class="ct"></div><div class="cfill" title="Cup"><i></i><u style="left:${DROP_FILL * 100}%"></u></div></div>
    <div id="pcall" aria-hidden="true"></div>
    <div id="pcard" class="hide"></div>
    <div id="ppause" class="hide"><div class="box"><h3>Paused</h3><div class="titleBtns"><button class="btn" id="pResume">Back to it</button><button class="btn ghost" id="pTitle">Back to title</button></div></div></div>`;
  const $ = <T extends HTMLElement>(s: string): T => root.querySelector(s) as T;
  const topbar = $('#ptopbar');
  const gaugesEl = $('#pgauges');
  const actions = $('#pactions');
  const touchPad = $('#ptouchHeight');
  const subs = $('#psubs');
  const subsText = subs.querySelector('.text') as HTMLElement;
  const card = $('#pcard');
  const pauseEl = $('#ppause');
  const guideBtn = $('#pGuide');
  const modeEl = $('[data-v="mode"]');
  const designEl = $('[data-v="design"]');
  const bestChip = $('[data-v="bestChip"]');
  const clockChip = $('[data-v="clockChip"]');
  const clockEl = $('[data-v="clock"]');
  const pick = $('#ppick');
  const coach = $('#pcoach');
  const coachSteps = $('#pcoach .cs');
  const coachText = $('#pcoach .ct');
  const coachFill = $('#pcoach .cfill i');
  const callEl = $('#pcall');
  const bestEl = $('[data-v="best"]');
  const gauges = createGauges(gaugesEl, touch);
  let gaugeView: GaugeView | null = null;

  cb.bindAudio(topbar);
  guideBtn.onclick = () => cb.action('guide');
  $('#pPause').onclick = () => cb.pause(true);
  $('#pResume').onclick = () => cb.pause(false);
  $('#pTitle').onclick = () => cb.title();
  subs.onclick = () => cb.skip();
  touchPad.querySelectorAll<HTMLButtonElement>('button').forEach((b) => {
    const dir = Number(b.dataset.h) as -1 | 1;
    b.onpointerdown = (e) => {
      e.preventDefault();
      cb.height(dir);
    };
    b.onpointerup = b.onpointerleave = b.onpointercancel = () => cb.height(0);
  });

  let subFull = '';
  let subShown = 0;
  let subHideIn = 0;
  let replayHold = 0;
  let actionKey = '';
  let topKey = '';
  let guideOn: boolean | null = null;
  let coachKey = '';
  let fillKey = -1;
  let clockKey = -1;

  /** The design cards, drawn when the picker opens or the choice changes. */
  const renderPick = (p: Practice): void => {
    const kept = cb.bests();
    pick.innerHTML = `${DESIGN_IDS.map((id) => {
      const best = kept.best[id];
      return `<button type="button" class="dcard" data-act="design:${id}" aria-pressed="${id === p.design}"><canvas width="104" height="104"></canvas><span><b>${DESIGN_COPY[id].name}</b><small>${DESIGN_COPY[id].line}</small></span><em>${best ?? '–'}</em></button>`;
    }).join('')}
      <button type="button" class="btn" data-act="bout">Thursday throwdown</button>
      <small class="pnote">${kept.wins > 0 ? `Trophies: ${kept.wins}. Five rounds, five designs.` : kept.rounds > 0 ? `Best night: ${kept.rounds} of ${RIVALS.length} rounds.` : 'Five rounds against five baristas. Three judges.'}</small>`;
    pick.querySelectorAll<HTMLCanvasElement>('canvas').forEach((c, i) => {
      drawRef(c, DESIGN_IDS[i] as DesignId);
    });
    pick.querySelectorAll<HTMLButtonElement>('button').forEach((b) => {
      b.onclick = () => cb.action(b.dataset.act as PracticeAction);
    });
  };
  let pickKey = '';

  const callOut = (text: string, small: string, cls: string): void => {
    const n = document.createElement('div');
    n.className = `call ${cls}`;
    n.innerHTML = `<b>${text}</b>${small ? `<small>${small}</small>` : ''}`;
    callEl.replaceChildren(n);
  };

  const setActions = (
    key: string,
    buttons: Array<{ label: string; act: PracticeAction }>,
  ): void => {
    if (key === actionKey) return;
    actionKey = key;
    actions.innerHTML = buttons
      .map(
        (b) =>
          `<button class="btn small${b.act === 'done' ? '' : ' ghost'}" data-act="${b.act}">${b.label}</button>`,
      )
      .join('');
    actions.querySelectorAll<HTMLButtonElement>('button').forEach((b) => {
      b.onclick = () => cb.action(b.dataset.act as PracticeAction);
    });
  };

  return {
    onSay(line) {
      subFull = line.text;
      subShown = 0;
      subHideIn = 0;
      subs.classList.remove('gone');
    },
    onStop() {
      replayHold = 0;
      subFull = '';
      subShown = 0;
      subHideIn = 0;
      subsText.textContent = '';
      subs.classList.add('gone');
    },
    onReplay(text, seconds) {
      subFull = text;
      subShown = 0;
      replayHold = seconds;
      subs.classList.remove('gone');
    },
    onPhase(p) {
      callEl.replaceChildren();
      if (p.bout) return; // its cards come with onBout
      card.classList.toggle('hide', p.phase !== 'review');
      if (p.phase === 'review') renderReview(card, p, cb.action, cb.title, touch);
    },
    onBout(p) {
      const b = p.bout;
      const show = b !== null && b.phase !== 'pour';
      card.classList.toggle('hide', !show);
      if (b && show) renderBout(card, p, b, cb.action, cb.title, touch);
      else (document.activeElement as HTMLElement | null)?.blur();
    },
    onMove(m, combo, p) {
      const run = combo >= 4 ? `${combo} in a row` : '';
      if (m.id === 'leaf') {
        const word = p.design === 'ripple' ? 'Ripple' : 'Leaf';
        if (p.design === 'heart' || p.design === 'tulip') return;
        callOut(`${word} ${m.n}`, m.q > 0.35 ? run : 'Keep the beat even', m.q > 0.35 ? '' : 'off');
      } else if (m.id === 'push') callOut(`Push ${m.n}`, run, '');
      else if (m.id === 'cut') callOut('Clean through', m.q > 0.7 ? 'Dead straight' : '', 'big');
      else if (m.id === 'drop') callOut('Now draw', m.q > 0.75 ? 'Right on half full' : '', '');
      else if (m.id === 'early') callOut('Too low, too soon', 'Fill from up high first', 'off');
      else callOut('Spilled', 'Let go', 'off');
    },
    setPaused(paused) {
      pauseEl.classList.toggle('hide', !paused);
    },
    update(p, dt, held) {
      if (replayHold > 0) replayHold -= dt;
      if (p.speech.current || replayHold > 0) {
        subHideIn = 0.35;
        if (subShown < subFull.length) {
          // Reduced motion: the whole line at once (still when the voice starts), no typing.
          subShown = reducedMotion()
            ? subFull.length
            : Math.min(subFull.length, subShown + dt * 70);
          subsText.textContent = subFull.slice(0, Math.ceil(subShown));
        }
      } else if (subHideIn > 0) {
        subHideIn -= dt;
        if (subHideIn <= 0) subs.classList.add('gone');
      }

      const bout = p.bout;
      const best = cb.bests().best[p.design] ?? 0;
      const tk = `${p.design}|${best}|${bout ? `${bout.round}|${bout.phase}` : ''}`;
      if (tk !== topKey) {
        topKey = tk;
        modeEl.textContent = bout
          ? `Round ${bout.round + 1} vs ${rivalOf(bout).name}`
          : 'Latte art';
        designEl.textContent = DESIGN_COPY[p.design].name;
        bestEl.textContent = best > 0 ? String(best) : '–';
        bestChip.classList.toggle('hide', bout !== null);
        clockChip.classList.toggle('hide', bout === null);
      }
      if (bout) {
        const secs = Math.ceil(bout.clock);
        if (secs !== clockKey) {
          clockKey = secs;
          clockEl.textContent = `${secs} s`;
          clockChip.classList.toggle('low', secs <= 10);
        }
      }
      if (p.guide !== guideOn) {
        guideOn = p.guide;
        guideBtn.setAttribute('aria-pressed', String(p.guide));
        guideBtn.classList.toggle('off', !p.guide);
      }

      const pouring = p.phase === 'pour';
      const demo = p.phase === 'demo' && (p.demoActive || p.demoEndedAt >= 0);
      const playing = pouring && (!bout || bout.phase === 'pour');
      // The picker is for between cups: the first drop clears the bench.
      const picking = playing && !bout && p.pour.poured === 0;
      const pk = picking ? `${p.design}|${JSON.stringify(cb.bests())}` : '';
      if (pk !== pickKey) {
        pickKey = pk;
        pick.classList.toggle('hide', !picking);
        if (picking) renderPick(p);
      }
      const coaching = playing || demo;
      coach.classList.toggle('hide', !coaching);
      if (coaching) {
        const steps = DESIGN_COPY[p.design].steps;
        const i = demo
          ? Math.max(
              0,
              Math.min(
                steps.length - 1,
                designStep(p.design, p.assist, p.moves, p.log, p.pour, p.pitcher),
              ),
            )
          : designStep(p.design, p.assist, p.moves, p.log, p.pour, p.pitcher);
        const blocked = held && playing && !p.gate.armed;
        const ck = `${p.design}|${i}|${blocked}|${p.pour.overflowing}`;
        if (ck !== coachKey) {
          coachKey = ck;
          const st = steps[i];
          coachSteps.innerHTML = steps
            .map(
              (x, n) => `<span class="${n < i ? 'done' : n === i ? 'cur' : ''}">${x.title}</span>`,
            )
            .join('');
          coachText.textContent = blocked
            ? 'Let go, then press again to pour.'
            : p.pour.overflowing
              ? 'Cup’s full. Let go!'
              : (st?.how ?? 'Hands off and let it settle.');
        }
        const f = Math.round(p.pour.fill * 100);
        if (f !== fillKey) {
          fillKey = f;
          coachFill.style.width = `${f}%`;
        }
      }
      // The pour gauge reads only the jug and the cup; practice has no grinder or steam wand.
      gaugeView ??= {
        espresso: createEspresso(),
        steam: createSteam(),
        pitcher: p.pitcher,
        pour: p.pour,
      };
      gaugeView.pitcher = p.pitcher;
      gaugeView.pour = p.pour;
      // Height and flow only matter to whoever is working them by hand.
      gauges.update(playing && p.assist.mode === 'manual' ? 'pour' : '', gaugeView);

      if (playing && bout)
        setActions(
          `bout|${p.pour.poured > 0}`,
          p.pour.poured > 0 ? [{ label: touch ? 'Done' : 'Done (Enter)', act: 'done' }] : [],
        );
      else if (pouring && !bout)
        setActions(`pour|${p.pour.poured > 0}`, [
          ...(p.pour.poured > 0
            ? [{ label: touch ? 'Done' : 'Done (Enter)', act: 'done' as const }]
            : []),
          { label: touch ? 'Reset cup' : 'Reset cup (R)', act: 'reset' },
          { label: touch ? 'Watch Gaz' : 'Watch Gaz (D)', act: 'demo' },
        ]);
      else if (p.phase === 'demo')
        setActions('demo', [{ label: touch ? 'Skip' : 'Skip (Enter)', act: 'skip' }]);
      else setActions('', []);
      touchPad.classList.toggle('hide', !(touch && playing && p.assist.mode === 'manual'));
    },
  };
}
