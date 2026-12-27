// Day 2, the morning rush: pure rules for orders, serving, patience, satisfaction and tips.
// No DOM, no three, no randomness. Money is integer cents (AGENTS.md §5).

import { band, clamp } from './math';
import type { EspressoScore } from './espresso';
import type { PatternScore } from './latte/score';
import { ICE_TARGET, isIced, isMilkDrink, RECIPES, type DrinkType } from './recipes';
import type { MilkScore } from './steam';

export type { DrinkType } from './recipes';

/** Milk for a milk drink. The barista steams whichever carton the ticket says. */
export type Milk = 'full' | 'oat' | 'soy' | 'almond';

export interface Order {
  type: DrinkType;
  /** Milk drinks only (null for a long black). Full cream unless they say otherwise. */
  milk: Milk | null;
  /** Steam the milk to 68–74 °C (flat white only). */
  extraHot: boolean;
  /** Wants latte art on top: a heart, unless `art` names something else. */
  heart: boolean;
  /** Which art (with `heart` set). Unset: a heart. */
  art?: Art;
}

/** Latte art a customer can ask for (the rest of the designs are for practice and throwdowns). */
export type Art = 'heart' | 'tulip' | 'rosetta';
export const ARTS: readonly Art[] = ['heart', 'tulip', 'rosetta'];

/** The art an order asks for, or null. */
export const artOf = (o: Order): Art | null => (o.heart ? (o.art ?? 'heart') : null);

/** A design scores this much before a customer calls it what they asked for. */
export const ART_PASS = 0.5;

/** A finished drink waiting on the pass. */
export interface MadeDrink {
  type: DrinkType;
  /** Carton used (flat white only). */
  milkType: Milk | null;
  espresso: EspressoScore;
  /** Flat white only. */
  milk: MilkScore | null;
  pattern: PatternScore | null;
  /** How well the cup reads as each of the harder designs, 0–1 (milk drinks). */
  designs?: Record<Exclude<Art, 'heart'>, number>;
  /** Cup fill (1 = brim) and milk spilled, from the pour or the hot water. */
  fill: number;
  spill: number;
  /** Long black: hot water put in before the shot, in cup volumes. */
  water: number;
  /** Iced drinks: cubes in the glass. */
  ice?: number;
  /** Drink temperature now, °C. Drops while it sits on the pass. */
  temp: number;
  /** Game time it was finished. */
  madeAt: number;
  /** Made with a perfect shot off the rack (sim/bench.ts): a bigger tip. */
  perfectShot?: boolean;
}

export type Complaint =
  | 'wrongDrink'
  | 'wrongMilk'
  | 'notHotEnough'
  | 'tooHot'
  | 'lukewarm'
  | 'noHeart'
  | 'messy'
  | 'weak'
  | 'strong'
  | 'badShot'
  | 'slow'
  /** A cappuccino without its head of foam. */
  | 'noFoam'
  /** Iced: too little ice (or it melted). */
  | 'notCold';

export interface ServeContext {
  /** Seconds since the customer reached the register. */
  waited: number;
  /** The customer's full patience, seconds. */
  patience: number;
  /** How forgiving this customer is (1 = normal, <1 harsher). */
  tolerance: number;
  /** Base tip for a perfect, quick drink, cents. */
  tipCents: number;
}

export interface ServeResult {
  /** The customer takes the drink (right type). */
  accepted: boolean;
  /** Right type and every modifier honoured. */
  correct: boolean;
  quality: number;
  satisfaction: number;
  tipCents: number;
  complaints: Complaint[];
}

/** Long-black water before the shot: this band gives the right strength once the shot lands. */
export const LONG_BLACK_WATER: readonly [number, number] = [0.56, 0.74];
export const EXTRA_HOT: readonly [number, number] = [68, 74];
/** Below this a drink is lukewarm at serve time. */
export const LUKEWARM = 52;
/** How fast drinks cool on the pass, °C per second. */
export const COOL_RATE = 0.35;
/** Patience drains this much faster while someone stands at the register un-served… */
export const REGISTER_DRAIN = 1.5;
/** …but less while they can see the barista busy on someone else's drink. */
export const REGISTER_DRAIN_BUSY = 1.2;
/** Patience lost (fraction of max) when a customer is handed the wrong drink. */
export const REJECT_PENALTY = 0.15;

export const DRINK_NAME: Record<DrinkType, string> = Object.fromEntries(
  Object.entries(RECIPES).map(([k, r]) => [k, r.name]),
) as Record<DrinkType, string>;

/** An iced drink left standing is watered down past this, °C. */
export const MELTED = 12;

export const MILK_NAME: Record<Milk, string> = {
  full: 'full cream',
  oat: 'oat',
  soy: 'soy',
  almond: 'almond',
};

/** "oat flat white · extra hot · heart on top" for the ticket. Full cream goes unsaid. */
export function orderLabel(o: Order): string {
  const milk = isMilkDrink(o.type) && o.milk && o.milk !== 'full' ? `${MILK_NAME[o.milk]} ` : '';
  const parts = [`${milk}${DRINK_NAME[o.type]}`];
  if (o.extraHot) parts.push(`extra hot (${EXTRA_HOT[0]}–${EXTRA_HOT[1]} °C)`);
  const art = artOf(o);
  if (art) parts.push(`${art} on top`);
  return parts.join(' · ');
}

function flatWhiteQuality(d: MadeDrink, o: Order, out: Complaint[]): number {
  const esp = d.espresso.total;
  const milk = d.milk?.texture ?? 0;
  const want = artOf(o);
  const heart = d.pattern?.art ?? 0;
  // Asked for a design, it's judged as that design; not asked, any art done well is a nice touch.
  const other = d.designs ? Math.max(d.designs.tulip, d.designs.rosetta) : 0;
  const art =
    want === 'tulip' || want === 'rosetta'
      ? (d.designs?.[want] ?? 0)
      : want
        ? heart
        : Math.max(heart, other);
  const cup = band(d.fill, 0.85, 1, 0.3, 1) * (1 - clamp(d.spill / 0.2));
  // Temperature against what they asked for.
  let temp: number;
  if (o.extraHot) {
    temp = band(d.temp, EXTRA_HOT[0], EXTRA_HOT[1] + 4, 10, 6);
    if (d.temp < EXTRA_HOT[0] - 2) out.push('notHotEnough');
  } else {
    temp = band(d.temp, 55, 66, 14, 10);
    if (d.temp > 70) out.push('tooHot');
  }
  if (d.temp < LUKEWARM && !out.includes('notHotEnough')) out.push('lukewarm');
  // A clean, pointed heart is a heart to a customer even when its dip is shallow (the practice
  // review is the fussy one).
  const artOk =
    want === 'heart'
      ? heart >= 0.55 && ((d.pattern?.heartness ?? 0) >= 0.5 || (d.pattern?.tip ?? 0) >= 0.7)
      : art >= ART_PASS;
  if (want && !artOk) out.push('noHeart');
  // Poured what they asked for, a finger short of the rim is fine: that's where the art stopped.
  if (d.spill > 0.05 || d.fill < (want && artOk ? 0.7 : 0.8)) out.push('messy');
  if (d.espresso.faults.length > 0) out.push('badShot');
  if (d.type === 'cappuccino') {
    const q = 0.3 * esp + 0.35 * milk + 0.2 * temp + 0.15 * cup;
    if (milk < 0.45) out.push('noFoam');
    return q;
  }
  const w = o.heart
    ? { esp: 0.2, milk: 0.15, temp: 0.15, art: 0.4, cup: 0.1 }
    : { esp: 0.3, milk: 0.2, temp: 0.2, art: 0.15, cup: 0.15 };
  return w.esp * esp + w.milk * milk + w.temp * temp + w.art * art + w.cup * cup;
}

function longBlackQuality(d: MadeDrink, out: Complaint[]): number {
  const esp = d.espresso.total;
  const iced = isIced(d.type);
  const strength = band(d.water, LONG_BLACK_WATER[0], LONG_BLACK_WATER[1], 0.25, 0.2);
  if (d.water > LONG_BLACK_WATER[1] + 0.05) out.push('weak');
  if (d.water < LONG_BLACK_WATER[0] - 0.08) out.push('strong');
  const temp = iced
    ? band(d.ice ?? 0, ICE_TARGET[0], ICE_TARGET[1], 3, 3) * band(d.temp, 0, 8, 1, 10)
    : band(d.temp, 60, 75, 15, 10);
  if (iced && ((d.ice ?? 0) < ICE_TARGET[0] - 1 || d.temp > MELTED)) out.push('notCold');
  if (!iced && d.temp < LUKEWARM) out.push('lukewarm');
  if (d.spill > 0.05) out.push('messy');
  if (d.espresso.faults.length > 0) out.push('badShot');
  return 0.45 * esp + 0.35 * strength + 0.2 * temp - (d.spill > 0.05 ? 0.15 : 0);
}

/** Judge a drink handed to a customer. */
export function evaluateServe(order: Order, drink: MadeDrink, ctx: ServeContext): ServeResult {
  if (drink.type !== order.type) {
    return {
      accepted: false,
      correct: false,
      quality: 0,
      satisfaction: 0,
      tipCents: 0,
      complaints: ['wrongDrink'],
    };
  }
  // The wrong milk is handed back too: oat or soy is often an intolerance, not a whim.
  if (isMilkDrink(drink.type) && (drink.milkType ?? 'full') !== (order.milk ?? 'full')) {
    return {
      accepted: false,
      correct: false,
      quality: 0,
      satisfaction: 0,
      tipCents: 0,
      complaints: ['wrongMilk'],
    };
  }
  const complaints: Complaint[] = [];
  let quality = isMilkDrink(drink.type)
    ? flatWhiteQuality(drink, order, complaints)
    : longBlackQuality(drink, complaints);
  if (complaints.includes('lukewarm')) quality *= 0.75;
  quality = clamp(quality);
  // Speed: anything past ~40% of their patience starts to cost satisfaction.
  const waitRatio = ctx.patience > 0 ? ctx.waited / ctx.patience : 1;
  if (waitRatio > 0.6) complaints.push('slow');
  const speed = clamp(1 - Math.max(0, waitRatio - 0.4) / 0.6);
  const raw = 100 * (0.75 * quality + 0.25 * speed);
  const satisfaction = Math.round(clamp(raw * ctx.tolerance, 0, 100));
  const correct = !complaints.some(
    (c) => c === 'notHotEnough' || c === 'noHeart' || c === 'tooHot',
  );
  const tipFrac = clamp((satisfaction - 55) / 40);
  const tipCents = Math.round((ctx.tipCents * tipFrac) / 10) * 10;
  return { accepted: true, correct, quality, satisfaction, tipCents, complaints };
}

/** Which of a customer's delighted lines fits the drink they were handed. */
export type Reaction = 'heart' | 'flatWhite' | 'longBlack';

/** A long black, a flat white, or a flat white with the heart they asked for. */
export function reactionFor(drink: MadeDrink, order: Order): Reaction {
  if (!isMilkDrink(drink.type)) return 'longBlack';
  return drink.pattern !== null && artOf(order) === 'heart' ? 'heart' : 'flatWhite';
}

/** Patience drain multiplier for where the customer is. `station` is the espresso station's
 *  phase: anything but idle or a drink waiting on the pass means a drink is being made. */
export function drainRate(atRegisterUntaken: boolean, station = 'idle'): number {
  if (!atRegisterUntaken) return 1;
  return station === 'idle' || station === 'ready' ? REGISTER_DRAIN : REGISTER_DRAIN_BUSY;
}

// ------------------------------------------------------------------ shift summary

export interface ServeRecord {
  customer: string;
  accepted: boolean;
  correct: boolean;
  /** Seconds from reaching the register to getting an accepted drink. */
  waited: number;
  satisfaction: number;
  tipCents: number;
}

export type ShiftGrade = 'excellent' | 'good' | 'okay' | 'poor' | 'disaster';

export interface ShiftSummary {
  customers: number;
  ordersCompleted: number;
  correctOrders: number;
  walkouts: number;
  /** Mean seconds to serve, over completed orders (0 if none). */
  avgServeSeconds: number;
  /** Mean satisfaction over all customers; walkouts count as 0. */
  satisfaction: number;
  tipsCents: number;
  /** Drinks binned or left on the pass. */
  wasted: number;
  grade: ShiftGrade;
}

export function gradeShift(satisfaction: number, walkouts: number): ShiftGrade {
  if (walkouts >= 3 || satisfaction < 25) return 'disaster';
  if (walkouts === 0 && satisfaction >= 80) return 'excellent';
  if (walkouts <= 1 && satisfaction >= 65) return 'good';
  if (satisfaction >= 45) return 'okay';
  return 'poor';
}

export function summariseShift(
  records: readonly ServeRecord[],
  customers: number,
  wasted: number,
): ShiftSummary {
  const done = records.filter((r) => r.accepted);
  const walkouts = customers - done.length;
  const satisfaction =
    customers > 0 ? Math.round(done.reduce((s, r) => s + r.satisfaction, 0) / customers) : 0;
  const avg = done.length > 0 ? done.reduce((s, r) => s + r.waited, 0) / done.length : 0;
  return {
    customers,
    ordersCompleted: done.length,
    correctOrders: done.filter((r) => r.correct).length,
    walkouts,
    avgServeSeconds: Math.round(avg * 10) / 10,
    satisfaction,
    tipsCents: done.reduce((s, r) => s + r.tipCents, 0),
    wasted,
    grade: gradeShift(satisfaction, walkouts),
  };
}

const AUD = new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD' });
export const formatCents = (c: number): string => AUD.format(c / 100);
