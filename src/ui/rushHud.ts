// Day 2 HUD: ticket rail, register prompt, station actions, the pass, subtitles with speaker names,
// gauges, instructions, pause and the end-of-shift receipt (screens/shiftReport.ts). Touches the DOM
// only on change.

import type { Barista } from '../core/barista';
import {
  atCounter,
  atRegister,
  presentSpeaker,
  rushContext,
  type Rush,
  type RushAction,
  type RushBenchEvent,
  type RushCustomer,
  type RushPhase,
} from '../core/rush';
import type { Utterance } from '../core/speech';
import { customerDef, type CustomerId } from '../data/customers';
import { SHIFTS_PER_WEEK } from '../core/week/progress';
import {
  answerAsText,
  isAnswerKey,
  listenSubtitle,
  shiftsIn,
  subtitleKeep,
  type ListenStage,
} from '../sim/listening';
import { isIced, isMilkDrink } from '../sim/recipes';
import {
  artOf,
  DRINK_NAME,
  LUKEWARM,
  MELTED,
  MILK_NAME,
  orderLabel,
  type MadeDrink,
} from '../sim/rush';
import { createEventCard, EVENT_KEYS } from './eventCard';
import { createGauges, MILK_ICON, type GaugeMode } from './gauges';
import { instruction } from './instructions';
import { createPos } from './pos';
import { createRail, nextTicket, railOrder } from './rushRail';
import { createTopChips, TOP_CHIPS_HTML } from './rushTopbar';
import { createServeCard, serveResultCard, type ResultEvent } from './serveResult';
import { esc } from './screens';
import { createServiceFx } from './serviceFx';
import { createShotBenchHud } from './shotBench';
import { renderShiftReport, type ShiftReportCallbacks } from './screens/shiftReport';
import { subtitleMode, type ListenSettings } from './settings';
import { reducedMotion } from '../world/motion';

export { nextTicket, railOrder } from './rushRail';

export interface RushHudCallbacks {
  action(a: RushAction): void;
  /** A shot bench group's button. */
  bench(group: number): void;
  pause(p: boolean): void;
  restart(): void;
  title(): void;
  /** The end-of-shift report's buttons. */
  report: ShiftReportCallbacks;
  height(dir: -1 | 0 | 1): void;
  skip(): void;
  audioButtonsHtml: string;
  bindAudio(el: HTMLElement): void;
  settings(): ListenSettings;
  /** Can the player hear this line at all (voices on, and a recording or a browser voice)? */
  audible(line: Utterance): boolean;
}

export interface RushHud {
  show(on: boolean): void;
  /** `line` is audible now (its clip or browser voice started, or it never will be): its
   *  subtitle starts. Not when the line is asked for: a clip can take seconds to load. */
  onSay(line: Utterance): void;
  /** The line being said (or still loading) was stopped: its subtitle goes with it. */
  onStop(): void;
  /** Show a replayed line for `seconds`. */
  onReplay(speaker: string, text: string, seconds: number): void;
  onPhase(phase: RushPhase, r: Rush): void;
  /** The player asked the customer something. */
  onAsk(text: string): void;
  onTicket(c: RushCustomer): void;
  /** A hand-back set a misheard ticket straight: mark what was misheard on it. */
  onTicketFixed(c: RushCustomer): void;
  /** Something happened on the shot bench. */
  onBench(e: RushBenchEvent): void;
  /** Someone was served, handed a drink back, walked out or was shown the door: the result card
   *  says how it went and what to do next. */
  onResult(r: Rush, ev: ResultEvent): void;
  /** Enter at the register: ring up the selection (never while a drink is being made). */
  ringUp(): boolean;
  setPaused(p: boolean): void;
  update(r: Rush, dt: number): void;
}

const stageOf = (c: RushCustomer): ListenStage =>
  c.state === 'ordering' ? 'speaking' : c.state === 'deciding' ? 'deciding' : 'rungUp';

export function createRushHud(root: HTMLElement, cb: RushHudCallbacks): RushHud {
  const touch = window.matchMedia('(pointer: coarse)').matches;
  root.innerHTML = `
    <div id="rtopbar" class="hide" data-play>
      ${TOP_CHIPS_HTML}
      <div class="spacer"></div>
      ${cb.audioButtonsHtml}
      <button class="iconbtn" id="rpauseBtn" aria-label="Pause">❚❚</button>
    </div>
    <div id="rtl" class="hudcol">
      <div id="rail" aria-label="Order tickets" data-play></div>
      <div id="rinstr" class="hide"><div class="h"></div><div class="b"></div></div>
    </div>
    <div id="pass" class="hide"></div>
    <div id="rserve" class="hide" role="status" aria-live="polite"></div>
    <div id="revent" class="hide" data-play role="group" aria-label="Something's come up"><div class="ek">Something's come up</div><div class="h"></div><div class="b"></div></div>
    <div id="rbl" class="hudcol">
      <div id="rbench" class="hide" data-play role="group" aria-label="Shot bench"></div>
      <div id="rgauges" class="hide" data-play></div>
      <div id="ractions" data-play></div>
      <div id="rtouchHeight" class="hide" data-play><button data-h="1" aria-label="Raise jug">▲</button><button data-h="-1" aria-label="Lower jug">▼</button></div>
    </div>
    <div id="rsubs" class="gone" role="status" aria-live="polite"><div class="who"></div><div class="text"></div></div>
    <div id="rsummary" class="hide"></div>
    <div id="rpause" class="hide"><div class="box"><h3>Paused</h3><div class="titleBtns">
      <button class="btn" data-p="resume">Back to it</button>
      <button class="btn ghost" data-p="restart">Restart shift</button>
      <button class="btn ghost" data-p="title">Title screen</button></div></div></div>`;
  const $ = <T extends HTMLElement>(s: string): T => root.querySelector(s) as T;
  const topbar = $('#rtopbar');
  const chips = createTopChips(topbar);
  const rail = $('#rail');
  const pass = $('#pass');
  const instr = $('#rinstr');
  // On a phone the register opens under the tickets and the instruction (styles/rush.css reads
  // --rtl-h), so neither is covered while someone orders. Desktop ignores it (#rtl is contents).
  const rtl = $('#rtl');
  if (typeof ResizeObserver !== 'undefined')
    new ResizeObserver(() => root.style.setProperty('--rtl-h', `${rtl.offsetHeight}px`)).observe(
      rtl,
    );
  const benchEl = $('#rbench');
  if (typeof ResizeObserver !== 'undefined')
    new ResizeObserver(() =>
      root.style.setProperty('--bench-h', `${benchEl.offsetHeight}px`),
    ).observe(benchEl);
  const bench = createShotBenchHud(benchEl, touch, { press: cb.bench, action: cb.action });
  const actions = $('#ractions');
  const touchPad = $('#rtouchHeight');
  const subs = $('#rsubs');
  const subsWho = subs.querySelector('.who') as HTMLElement;
  const subsText = subs.querySelector('.text') as HTMLElement;
  const summary = $('#rsummary');
  const pauseEl = $('#rpause');
  const serveCard = createServeCard($('#rserve'));
  /** The ticket a hand-back set straight this step (core/rush/serve.ts reports the fix just
   *  before the hand-back itself), so the card can say it was a listening mistake. */
  let fixedAt: { key: string; time: number } | null = null;
  // The shot card's Stop button: the same as Enter while steaming during the shot.
  const gauges = createGauges($('#rgauges'), touch, () => cb.action({ type: 'next' }));
  const pos = createPos(root, touch, cb.action);
  // The shift event waiting for an answer (week mode): what happened and the choices.
  const eventCard = createEventCard($('#revent'), touch, (choice) =>
    cb.action({ type: 'eventChoice', choice }),
  );

  const fx = createServiceFx(root);

  $('#rpauseBtn').onclick = () => cb.pause(true);
  cb.bindAudio(topbar);
  pauseEl.querySelectorAll<HTMLButtonElement>('button[data-p]').forEach((b) => {
    b.onclick = () => {
      const p = b.dataset.p;
      if (p === 'resume') cb.pause(false);
      else if (p === 'restart') cb.restart();
      else cb.title();
    };
  });
  subs.onclick = () => cb.skip();
  touchPad.querySelectorAll<HTMLButtonElement>('button').forEach((b) => {
    const dir = Number(b.dataset.h) as -1 | 1;
    b.onpointerdown = (e) => {
      e.preventDefault();
      cb.height(dir);
    };
    b.onpointerup = b.onpointerleave = b.onpointercancel = () => cb.height(0);
  });

  let endQuote = '';
  let subFull = '';
  let subShown = 0;
  let subHideIn = 0;
  let actionKey = '';
  let instrKey = '';

  const setActions = (key: string, html: string): void => {
    if (key === actionKey) return;
    actionKey = key;
    actions.innerHTML = html;
    actions.querySelectorAll<HTMLButtonElement>('button[data-a]').forEach((b) => {
      b.onclick = () => {
        const a = b.dataset.a as string;
        if (a === 'makeNext') {
          if (lastRush) makeFor(nextTicket(lastRush));
        } else cb.action({ type: a } as RushAction);
      };
    });
  };
  const btn = (a: string, label: string, key: string, primary = true): string =>
    `<button class="btn small${primary ? '' : ' ghost'}" data-a="${a}">${esc(label)}${touch ? '' : ` <kbd>${key}</kbd>`}</button>`;

  let lastRush: Rush | null = null;
  let passDrink: MadeDrink | null = null;
  let passDeg = -1;
  const makeFor = (c: RushCustomer | null): void => {
    if (c?.heard)
      cb.action({
        type: 'make',
        drink: c.heard.type,
        milk: c.heard.milk ?? 'full',
        extraHot: c.heard.extraHot,
        art: artOf(c.heard),
      });
  };

  const railView = createRail(rail, touch, {
    make: (c) => makeFor(c),
    serve: (key) => cb.action({ type: 'serve', customer: key }),
    shout: (key) => cb.action({ type: 'shout', customer: key }),
  });

  let replayHold = 0;
  /** The order/answer being said, whose transcript follows the subtitle rules. */
  let listenLine: Utterance | null = null;
  /** What that line's subtitle shows now ('' = "Listen…"); null until the first frame decides. */
  let listenShown: string | null = null;
  const showLine = (speaker: string, text: string): void => {
    subFull = text;
    subShown = 0;
    subHideIn = 0;
    if (speaker === 'gaz') subsWho.innerHTML = 'GAZ<small>Owner</small>';
    else {
      const d = customerDef(speaker as CustomerId);
      subsWho.innerHTML = `${esc(d.name.toUpperCase())}<small>${esc(d.tag)}</small>`;
    }
    subs.classList.toggle('customer', speaker !== 'gaz');
    subs.classList.remove('gone');
  };

  /** A flat white's shot shows the milk gauge under the timer: the milk can go on now. */
  const stationMode = (b: Barista): GaugeMode => {
    const p = b.phase;
    if (p === 'shotSteam' || (p === 'shot' && isMilkDrink(b.drink))) return 'shotSteam';
    return p === 'grind' || p === 'shot' || p === 'steam' || p === 'pour' || p === 'water' ? p : '';
  };

  return {
    show(on) {
      root.classList.toggle('hide', !on);
    },
    onSay(line) {
      if (line.key.startsWith('rush.end.') && line.key !== 'rush.end.newBest') endQuote = line.text;
      listenLine = line.listen ? line : null;
      listenShown = null;
      showLine(line.speaker, line.listen ? '' : line.text);
    },
    onStop() {
      listenLine = null;
      listenShown = null;
      replayHold = 0;
      subFull = '';
      subShown = 0;
      subHideIn = 0;
      subsText.textContent = '';
      subs.classList.add('gone');
    },
    onAsk(text) {
      pos.onAsk(text);
    },
    onTicket(c) {
      railView.onTicket(c);
      pos.onTicket(c, cb.settings().learning);
    },
    onTicketFixed(c) {
      railView.onTicketFixed(c);
      fixedAt = lastRush ? { key: c.key, time: lastRush.time } : null;
      if (lastRush) serveCard.markFixed(lastRush, c.key, lastRush.time);
    },
    onBench(e) {
      bench.onEvent(e);
    },
    ringUp() {
      return pos.ringUp();
    },
    onReplay(speaker, text, seconds) {
      showLine(speaker, text);
      replayHold = seconds;
    },
    onResult(r, ev) {
      const fixed =
        ev.type === 'rejected' && fixedAt?.key === ev.customer && fixedAt.time === r.time;
      const card = serveResultCard(r, fixed ? { ...ev, fixed } : ev);
      if (card) serveCard.show(card, r.time);
    },
    onPhase(phase, r) {
      if (phase !== 'service') serveCard.hide();
      if (phase === 'intro') {
        endQuote = '';
        railView.reset();
        bench.reset();
        chips.setDay(r);
        fx.open(r);
      }
      topbar.classList.toggle('hide', phase === 'summary');
      summary.classList.toggle('hide', phase !== 'summary');
      if (phase === 'summary' && r.summary)
        renderShiftReport(summary, r, r.summary, endQuote, cb.report);
    },
    setPaused(p) {
      pauseEl.classList.toggle('hide', !p);
    },
    update(r, dt) {
      // Subtitles. Orders and answers only show when the rules allow: listening is the game.
      // As the week goes on they show fewer letters of each word (M8-2), unless always on.
      const s = cb.settings();
      const keep = s.subtitles === 'always' ? 1 : subtitleKeep(shiftsIn(r.week, SHIFTS_PER_WEEK));
      if (listenLine && r.speech.current === listenLine) {
        const c = listenLine ? presentSpeaker(r, listenLine.speaker) : null;
        const shown = c
          ? (listenSubtitle(
              listenLine.text,
              subtitleMode(s),
              keep,
              s.learning,
              stageOf(c),
              c.listen.repeats,
              answerAsText(isAnswerKey(listenLine.key), cb.audible(listenLine)),
            ) ?? '')
          : listenLine.text;
        if (shown !== listenShown) {
          listenShown = shown;
          subFull = shown;
          subShown = 0;
          subsText.innerHTML = shown ? '' : '<i class="listen">Listen…</i>';
        }
      }
      if (replayHold > 0) replayHold -= dt;
      if (r.speech.current || replayHold > 0) {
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
      serveCard.update(r.time);
      fx.update(r);
      bench.update(r, dt);
      if (r.phase === 'summary') {
        railView.clear();
        actions.innerHTML = '';
        actionKey = '';
        instr.classList.add('hide');
        pass.classList.add('hide');
        eventCard.update(r);
        gauges.update('', r.barista);
        return;
      }

      chips.update(r);

      lastRush = r;
      // One context at a time: while a drink is being made the register panel waits (its choices
      // kept) and the station's instruction leads.
      const making = rushContext(r) === 'production';
      railView.update(r);
      pos.update(r, !making);
      eventCard.update(r);
      const b = r.barista;
      const reg = r.phase === 'service' ? atRegister(r) : null;
      const counter = r.phase === 'service' ? atCounter(r) : null;
      const next = nextTicket(r);

      // The pass.
      // Rewritten only when the drink or its whole degree changes. A flat white's carton shows as
      // an icon as well as a word (full cream goes unsaid, as on the ticket).
      const deg = b.ready ? Math.round(b.ready.temp) : -1;
      if (b.ready !== passDrink || deg !== passDeg) {
        passDrink = b.ready;
        passDeg = deg;
        if (b.ready) {
          const iced = isIced(b.ready.type);
          const cold = iced ? b.ready.temp > MELTED - 3 : b.ready.temp < LUKEWARM + 4;
          pass.classList.remove('hide');
          pass.classList.toggle('cold', cold);
          const m = b.ready.milkType;
          const icon = m ? `<i aria-hidden="true">${MILK_ICON[m]}</i> ` : '';
          // The carton's shape and its name, full cream too (Phase 7: never colour or absence alone).
          const milk = m ? `${MILK_NAME[m]} ` : '';
          pass.innerHTML = `<span class="k">On the pass</span> ${icon}<b>${milk}${DRINK_NAME[b.ready.type]}</b> · ${deg} °C${cold ? (iced ? ' · melting!' : ' · going cold!') : ''}`;
        } else pass.classList.add('hide');
      }

      // Actions.
      const parts: string[] = [];
      // Their own shift event comes first: the order waits for the answer.
      const held = reg !== null && r.shiftEvents.current?.customer === reg;
      let key = `${r.phase}|${b.phase}|${reg?.def.id ?? ''}|${held ? 1 : 0}|${b.ready ? 1 : 0}|${b.espresso.dose >= 8 && !b.espresso.grinding}|${b.pour.poured > 0}|${b.ice > 0}|${next?.def.id ?? ''}`;
      if (r.phase === 'service') {
        if (reg && !held)
          parts.push(btn('takeOrder', `Take ${reg.def.name.split(' ')[0]}'s order`, 'T'));
        if (b.phase === 'idle' && !b.ready) {
          if (next?.heard)
            parts.push(
              btn(
                'makeNext',
                `Make #${next.ticket}: ${orderLabel(next.heard).split(' · ')[0]}`,
                'F',
              ),
            );
        } else if (b.phase === 'grind' && b.espresso.dose >= 8 && !b.espresso.grinding) {
          parts.push(btn('next', 'Tamp & lock in', 'Enter'));
        } else if (b.phase === 'ice' && b.ice > 0) {
          parts.push(btn('next', 'Add the water', 'Enter'));
        } else if (b.phase === 'pour' && b.pour.poured > 0)
          parts.push(btn('next', 'Hand it over', 'Enter'));
        if (b.phase !== 'idle')
          parts.push(btn('bin', b.ready ? 'Bin it' : 'Bin it, start again', 'B', false));
      } else key = r.phase;
      setActions(key, parts.join(''));
      // While pouring, the buttons sit off to the side, clear of the cup the pointer steers over
      // (as on Day 1): a button under the pointer swallows its moves, and a stray click ends it.
      // Same with a drink on the pass: "Bin it" would sit right over the cup.
      actions.classList.toggle(
        'side',
        r.phase === 'service' && (b.phase === 'pour' || b.ready !== null),
      );

      // Instruction.
      let ins: { title: string; html: string } | null = null;
      if (r.phase === 'service') {
        if (counter && !making) {
          ins = {
            title: 'Take the order',
            html:
              counter.state === 'ordering'
                ? `Listen to ${esc(counter.def.callName)}…`
                : // The how-to fades with the subtitles: by then the register's buttons say it.
                  `Ring up what ${esc(counter.def.callName)} said.${keep < 1 ? '' : ` Didn't catch it? Replay${touch ? '' : ' (<kbd>R</kbd>)'}, ask them to repeat, or ask about one thing.`}`,
          };
        } else if (held && reg && b.phase === 'idle') {
          // Their order waits for the event card's answer: T would do nothing yet.
          const n = r.shiftEvents.current?.def.choices.length ?? 0;
          ins = {
            title: 'Answer first',
            html: `${esc(reg.def.callName)}'s order waits for your answer on the card${touch || n === 0 ? '' : ` (<kbd>1</kbd>–<kbd>${Math.min(n, EVENT_KEYS)}</kbd>)`}.`,
          };
        } else if (b.phase === 'idle') {
          const waiting = railOrder(r).length;
          ins =
            reg && waiting === 0
              ? {
                  title: 'Register',
                  html: `${esc(reg.def.name)} is at the register. Take the order${touch ? '' : ' (<kbd>T</kbd>)'}.`,
                }
              : waiting > 0
                ? {
                    title: 'Make a drink',
                    html: `Make the next ticket${touch ? '' : ' (<kbd>F</kbd>)'}, or click <b>Make</b> on any ticket. The ticket says what you rang up.`,
                  }
                : r.bench.bench.pulled === 0
                  ? {
                      title: 'Get ahead',
                      html: touch
                        ? 'Quiet for now. Tap a dial to pull a shot, then tap again when the hand hits the <b>white mark</b>.'
                        : 'Quiet for now. Pull shots with <kbd>Q</kbd> and <kbd>E</kbd>, and press again when the hand hits the <b>white mark</b>.',
                    }
                  : { title: 'Ready', html: 'Waiting for the next customer…' };
        } else if (b.phase === 'ready') {
          ins = {
            title: 'Serve it',
            html: `Hand it to the right customer: click their ticket's <b>Serve</b>${touch ? '' : ' (or press its number)'}.`,
          };
        } else if (b.phase === 'lock') ins = { title: 'Tamp', html: 'Tamping and locking in…' };
        else ins = instruction(b, touch);
        // Someone at the register while the drink is made: their order waits for it.
        if (counter && making && ins) {
          const who = esc(counter.def.callName);
          ins = {
            title: ins.title,
            html: `${ins.html}<small class="waits">${
              counter.state === 'ordering'
                ? `Listen to ${who} now; ring it up once this drink's done.`
                : `${who}'s order waits on the register till this drink's done.`
            }</small>`,
          };
        }
      }
      const ik = ins ? ins.title + ins.html : '';
      if (ik !== instrKey) {
        instrKey = ik;
        instr.classList.toggle('hide', !ins);
        if (ins) {
          (instr.querySelector('.h') as HTMLElement).textContent = ins.title;
          (instr.querySelector('.b') as HTMLElement).innerHTML = ins.html;
        }
      }
      gauges.update(r.phase === 'service' ? stationMode(b) : '', b, b.phase === 'shotSteam');
      touchPad.classList.toggle('hide', !(touch && b.phase === 'pour'));
    },
  };
}
