// What to do right now, in plain words. Derived from trial state each frame.

import { DESIGN_COPY } from '../data/latteDesigns';
import type { EspressoState } from '../sim/espresso';
import type { Assist } from '../sim/latte/assist';
import type { PourLog } from '../sim/latte/coach';
import type { DesignId } from '../sim/latte/designs';
import { SURF_LOW, type PourState } from '../sim/latte/field';
import type { MoveLog } from '../sim/latte/moves';
import type { PitcherState } from '../sim/latte/pitcher';
import { designStep } from '../sim/latte/steps';
import { ICE_TARGET, isMilkDrink, type DrinkType } from '../sim/recipes';
import { EXTRA_HOT } from '../sim/rush';
import { TARGET_TEMP, type SteamState } from '../sim/steam';

export interface Instruction {
  title: string;
  html: string;
}

/** What the instruction panel needs (Day 1's Trial and Day 2's station both provide it). */
export interface InstructionView {
  phase: string;
  /** Day 2: the drink being made (a flat white's milk can be steamed during its shot). */
  drink?: DrinkType | null;
  /** Iced drinks: cubes in the glass. */
  ice?: number;
  /** The ticket says extra hot. */
  extraHot?: boolean;
  espresso: EspressoState;
  steam: SteamState;
  pour: PourState;
  pitcher: PitcherState;
  /** The shift: how this pour is going, to coach the design on the ticket (none asked: a heart). */
  art?: DesignId | null;
  assist?: Assist;
  moves?: MoveLog;
  log?: PourLog;
}

/** Day 2, a flat white's shot running: both hands. Once steaming, a click would just grab the jug,
 *  so the shot stops on Enter (or its card). */
const twoHands = (touch: boolean, steaming: boolean): Instruction => ({
  title: 'Shot + milk',
  html: steaming
    ? touch
      ? 'Hold to steam. Tap <b>Stop</b> on the shot timer at <b>25–31 s</b>.'
      : 'Hold to steam. <kbd>Enter</kbd> stops the shot at <b>25–31 s</b>.'
    : touch
      ? "Shot's running — hold to steam the milk now, tap to stop the shot at <b>25–31 s</b>."
      : "Shot's running — hold (<kbd>Space</kbd>) to steam the milk now, click (tap <kbd>Space</kbd>) to stop the shot at <b>25–31 s</b>.",
});

export function instruction(t: InstructionView, touch: boolean): Instruction | null {
  const hold = touch ? 'Press and hold' : 'Hold the mouse button (or <kbd>Space</kbd>)';
  const e = t.espresso;
  const [lo, hi] = t.extraHot ? EXTRA_HOT : TARGET_TEMP;
  if (t.phase === 'shotSteam' || (t.phase === 'shot' && isMilkDrink(t.drink) && e.extracting))
    return e.done
      ? instruction({ ...t, phase: 'steam' }, touch)
      : twoHands(touch, t.phase === 'shotSteam');
  switch (t.phase) {
    case 'grind':
      if (e.dose < 0.5) return { title: 'Grind', html: `${hold} to grind into the basket.` };
      if (e.grinding) return { title: 'Grind', html: 'Let go at <b>18–20 g</b>.' };
      return {
        title: 'Grind',
        html: `More? Hold again. Happy with it? <b>Tamp &amp; lock in</b>${touch ? '' : ' (<kbd>Enter</kbd>)'}.`,
      };
    case 'lock':
      return { title: 'Tamp', html: 'Tamping and locking the portafilter in…' };
    case 'shot':
      if (e.done) return null;
      if (!e.extracting)
        return {
          title: 'Pull the shot',
          html: `${touch ? 'Tap' : 'Click (or <kbd>Space</kbd>)'} to start the pump.`,
        };
      return {
        title: 'Pull the shot',
        html: `${touch ? 'Tap' : 'Click'} again to stop between <b>25 and 31 s</b>.`,
      };
    case 'steam': {
      if (t.steam.done) return null;
      const move = touch ? 'Drag' : 'Move the mouse';
      return {
        title: 'Steam the milk',
        html:
          t.drink === 'cappuccino'
            ? `${hold} to open the steam. A cappuccino wants <b>lots of foam</b>: keep the tip at the surface (${move.toLowerCase()} <b>down</b>, <i>tss-tss</i>) until the foam bar is in the green, then let go at <b>${lo}–${hi} °C</b>.`
            : `${hold} to open the steam. ${move} <b>down</b> to bring the tip to the surface (<i>tss-tss</i> = air going in), <b>up</b> to sink it and spin. Let go at <b>${lo}–${hi} °C</b>.`,
      };
    }
    case 'ice': {
      const n = t.ice ?? 0;
      return {
        title: 'Ice first',
        html:
          n < ICE_TARGET[0]
            ? `${touch ? 'Tap' : 'Click (or <kbd>Space</kbd>)'} to drop in ice: <b>${ICE_TARGET[0]} or ${ICE_TARGET[1]} cubes</b> (${n} so far).`
            : n <= ICE_TARGET[1]
              ? `That's enough ice. <b>Add the water</b>${touch ? '' : ' (<kbd>Enter</kbd>)'}.`
              : `That's a lot of ice. <b>Add the water</b>${touch ? '' : ' (<kbd>Enter</kbd>)'}.`,
      };
    }
    case 'water':
      return {
        title: 'Hot water first',
        html: `${hold} to run hot water into the cup. Let go when it's in the green band (about two-thirds); the shot goes on top to keep the crema.`,
      };
    case 'demo':
      return {
        title: 'Watch Gaz',
        html: 'High to fill → drop <b>low</b> to bloom → lift, keep pouring and <b>sweep through</b> away from you; let go at the far edge.',
      };
    case 'pour': {
      const p = t.pour;
      if (t.drink === 'cappuccino')
        return p.fill < 0.92
          ? {
              title: 'Pour the foam',
              html: `No latte art on a cappuccino. ${hold} and pour in the middle until the cup is full; the chocolate goes on top by itself.`,
            }
          : { title: 'Stop!', html: 'Cup is full. Let go.' };
      if (t.assist && t.moves && t.log && t.assist.mode !== 'manual') {
        if (p.fill >= 0.97) return { title: 'Stop!', html: 'Cup is full. Let go.' };
        const id = t.art ?? 'heart';
        const { name, steps } = DESIGN_COPY[id];
        const i = designStep(id, t.assist, t.moves, t.log, p, t.pitcher);
        const s = steps[i];
        if (!s) return { title: name, html: 'Nice. Let go and it goes on the pass.' };
        return { title: `${name}: ${s.title.toLowerCase()}`, html: s.how };
      }
      const height = touch
        ? 'the ▲▼ buttons'
        : '<kbd>1</kbd> high · <kbd>2</kbd> lift · <kbd>3</kbd> low (or scroll, <kbd>W</kbd>/<kbd>S</kbd>)';
      if (p.poured === 0)
        return {
          title: 'Pour the heart',
          html: `${touch ? 'Drag' : 'Mouse'} = jug position. ${hold} to tip and pour; the longer you hold, the more it flows. ${height} = height.`,
        };
      if (p.fill < 0.55)
        return {
          title: 'Fill',
          html: 'Pour from up high so the milk sinks under the crema and fills the cup.',
        };
      if (t.pitcher.height > SURF_LOW + 0.9 && !p.drawing)
        return {
          title: 'Drop in',
          html: `Now bring the jug right down to the surface (${height}).`,
        };
      if (p.fill < 0.97)
        return {
          title: 'Bloom, then pull through',
          html: `Let the white bloom… then lift a touch${touch ? '' : ' (<kbd>2</kbd>)'}, keep pouring, and sweep <b>forward</b> through the white. Let go at the far edge.`,
        };
      return { title: 'Stop!', html: 'Cup is full. Let go.' };
    }
    default:
      return null;
  }
}
