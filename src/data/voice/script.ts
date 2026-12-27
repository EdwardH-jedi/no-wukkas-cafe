// Every line the game can speak, with templates expanded. The render script records exactly this
// list, and a test checks that whatever the game says at runtime is in it.

import { CUSTOMERS } from '../customers';
import { GAZ_EVENT_LINES } from '../dialogue/gazEvents';
import {
  ENDLESS_INTRO,
  GREETING,
  GREETING_OPENERS,
  OWNER_LINES,
  RUSH_INTRO,
  WEEK_INTRO,
} from '../ownerLines';
import { PACE_RATE, type Pace } from '../../sim/listening';
import { aboutDrink, DRINK_TYPES, isMilkDrink } from '../../sim/recipes';
import { DRINK_NAME } from '../../sim/rush';
import type { Delivery } from './ids';

export interface ScriptLine {
  speaker: string;
  /** Gameplay key, for humans reading the manifest. */
  key: string;
  text: string;
  delivery: Delivery;
  /** Speaking-rate multiplier on top of the speaker's own (order pace; slower for repeats). */
  rate: number;
}

/** "Could you repeat that?": the same words, noticeably slower. */
export const SLOW_RATE = 0.8;

/**
 * Script keys whose words are new or changed and haven't been recorded yet. The next
 * `npm run voices` (macOS) renders them; until then the game falls back to browser speech for
 * these lines only, and the coverage tests allow exactly these to be missing (plus the old clips
 * they replace, including a line split into per-drink keys). Empty this once they're rendered.
 */
export const AWAITING_RENDER: ReadonlySet<string> = new Set<string>([]);

/** Lines naming a drink that joined the menu after the last recording session (2026-12-27): all of
 *  them await a render, so they aren't listed one by one. Remove this once they're recorded. */
const NEW_DRINK = /cappuccino|\blatte\b(?! art)|piccolo|iced long black/i;

/** Is this line (a script or runtime key, or the manifest key of a clip it replaces) awaiting a
 *  render? An entry covers its own key and the keys under it ('dazza.3' covers 'dazza.3.slow',
 *  'jiwoo.happy' each drink's variant), and the clip of a line that was split into per-drink
 *  keys ('beryl.happy'). */
export function awaitingRender(key: string, text = ''): boolean {
  if (NEW_DRINK.test(text)) return true;
  for (const k of AWAITING_RENDER)
    if (key === k || key.startsWith(`${k}.`) || k.startsWith(`${key}.`)) return true;
  return false;
}

const fillAll = (text: string): string[] => {
  if (!/\{\w+\}/.test(text)) return [text];
  const names = CUSTOMERS.map((c) => c.callName);
  const drinks = Object.values(DRINK_NAME);
  const out = new Set<string>();
  for (const name of names)
    for (const ordered of drinks)
      for (const drink of drinks) {
        if (text.includes('{drink}') && drink === ordered) continue;
        out.add(
          text.replace(/\{(\w+)\}/g, (_, k: string) =>
            k === 'name' ? name : k === 'ordered' ? ordered : k === 'drink' ? drink : `{${k}}`,
          ),
        );
      }
  return [...out];
};

export function voiceScript(): ScriptLine[] {
  const lines: ScriptLine[] = [];
  const add = (
    speaker: string,
    key: string,
    text: string,
    delivery: Delivery = 'normal',
    pace: Pace = 'normal',
  ): void => {
    const rate = PACE_RATE[pace] * (delivery === 'slow' ? SLOW_RATE : 1);
    lines.push({ speaker, key, text, delivery, rate: Math.round(rate * 1000) / 1000 });
  };
  GREETING_OPENERS.forEach((d) => add('gaz', 'greet.open', d.text));
  GREETING.forEach((d, i) => add('gaz', `greet.${i}`, d.text));
  RUSH_INTRO.forEach((d, i) => add('gaz', `rush.intro.${i}`, d.text));
  WEEK_INTRO.forEach((lines, s) =>
    lines.forEach((d, i) => add('gaz', `rush.intro.shift${s}.${i}`, d.text)),
  );
  ENDLESS_INTRO.forEach((d, i) => add('gaz', `rush.intro.endless.${i}`, d.text));
  // Gaz's lines, the shift events' included (core/rush/speech.ts speaks both books).
  for (const [key, pool] of Object.entries({ ...OWNER_LINES, ...GAZ_EVENT_LINES }))
    for (const tier of pool.tiers)
      for (const d of tier) for (const t of fillAll(d.text)) add('gaz', key, t);
  for (const c of CUSTOMERS) {
    for (const o of c.orders) {
      add(c.id, o.id, o.text, 'normal', o.pace);
      add(c.id, `${o.id}.slow`, o.text, 'slow', o.pace);
    }
    // The rest of the menu, said the way they say "flat white" and "long black".
    for (const d of DRINK_TYPES) {
      if (d === 'flatWhite' || d === 'longBlack') continue;
      const base = isMilkDrink(d) ? 'flatWhite' : 'longBlack';
      add(c.id, `${c.id}.answer.drink.${d}`, aboutDrink(c.answers.drink[base], d));
      add(c.id, `${c.id}.rejected.${d}`, aboutDrink(c.lines.rejected[base], d));
      if (base === 'longBlack') {
        add(c.id, `${c.id}.answer.milk.${d}`, aboutDrink(c.answers.milk.none, d));
        add(c.id, `${c.id}.answer.heart.${d}`, aboutDrink(c.answers.heart.none, d));
      }
    }
    const a = c.answers;
    for (const [field, group] of Object.entries({
      drink: a.drink,
      milk: a.milk,
      temp: a.temp,
      heart: a.heart,
    }))
      for (const [k, text] of Object.entries(group))
        add(c.id, `${c.id}.answer.${field}.${k}`, text);
    const { complaint, rejected, happy, ...rest } = c.lines;
    for (const [k, text] of Object.entries(rest)) add(c.id, `${c.id}.${k}`, text);
    for (const [k, text] of Object.entries(happy)) add(c.id, `${c.id}.happy.${k}`, text);
    for (const [k, text] of Object.entries(rejected)) add(c.id, `${c.id}.rejected.${k}`, text);
    for (const [k, text] of Object.entries(complaint))
      if (text) add(c.id, `${c.id}.complaint.${k}`, text);
  }
  // Same speaker, same words, same delivery = one clip.
  const seen = new Set<string>();
  return lines.filter((l) => {
    const k = `${l.speaker}|${l.delivery}|${l.text}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
