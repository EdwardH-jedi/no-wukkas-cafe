// The menu's recipes: what each drink is made of and how it differs at the station. Every rule that
// used to ask "is it a flat white?" asks this table instead, so a new drink is a row here (plus its
// name in the customers' mouths, data/voice/segments.ts). Pure data and small predicates.

import { ESPRESSO_FILL } from './latte/field';

export type DrinkType =
  'flatWhite' | 'longBlack' | 'cappuccino' | 'latte' | 'piccolo' | 'icedLongBlack';

export interface Recipe {
  name: string;
  /** Made with steamed milk: a carton, a temperature and a pour. */
  milk: boolean;
  /** Smooth enough on top for latte art (a cappuccino's foam is not: it gets chocolate). */
  art: boolean;
  /** Ice goes into the glass before the water. */
  iced: boolean;
  /** Foam the milk wants (aeration, 0–1). */
  foam: readonly [number, number];
  /** How full the cup is once the shot is in it: a small glass starts fuller, so it takes less milk. */
  shotFill: number;
}

/** Silky microfoam: flat white, latte, piccolo. */
const SILKY: readonly [number, number] = [0.3, 0.6];
/** A cappuccino wants a proper head of foam. */
const FOAMY: readonly [number, number] = [0.6, 0.85];

export const RECIPES: Readonly<Record<DrinkType, Recipe>> = {
  flatWhite: {
    name: 'flat white',
    milk: true,
    art: true,
    iced: false,
    foam: SILKY,
    shotFill: ESPRESSO_FILL,
  },
  longBlack: {
    name: 'long black',
    milk: false,
    art: false,
    iced: false,
    foam: SILKY,
    shotFill: ESPRESSO_FILL,
  },
  cappuccino: {
    name: 'cappuccino',
    milk: true,
    art: false,
    iced: false,
    foam: FOAMY,
    shotFill: ESPRESSO_FILL,
  },
  latte: { name: 'latte', milk: true, art: true, iced: false, foam: SILKY, shotFill: 0.16 },
  piccolo: { name: 'piccolo', milk: true, art: true, iced: false, foam: SILKY, shotFill: 0.38 },
  icedLongBlack: {
    name: 'iced long black',
    milk: false,
    art: false,
    iced: true,
    foam: SILKY,
    shotFill: ESPRESSO_FILL,
  },
};

export const DRINK_TYPES = Object.keys(RECIPES) as DrinkType[];

export const isMilkDrink = (d: DrinkType | null | undefined): boolean => !!d && RECIPES[d].milk;
export const takesArt = (d: DrinkType | null | undefined): boolean => !!d && RECIPES[d].art;
export const isIced = (d: DrinkType | null | undefined): boolean => !!d && RECIPES[d].iced;

/** Ice cubes for an iced long black: this many, and the glass holds no more than ICE_MAX. */
export const ICE_TARGET: readonly [number, number] = [3, 4];
export const ICE_MAX = 6;

/** A line written for a flat white or a long black, said about another drink: "Mine's a flat
 *  white." → "Mine's an iced long black." */
export function aboutDrink(line: string, d: DrinkType): string {
  const name = RECIPES[d].name;
  const an = /^[aeiou]/.test(name) ? 'an' : 'a';
  return line
    .replace(/\b([Aa])n? (?:flat white|long black)/g, (_, a: string) =>
      a === 'A' ? `${an.charAt(0).toUpperCase()}${an.slice(1)} ${name}` : `${an} ${name}`,
    )
    .replace(/Flat white|Long black/g, `${name.charAt(0).toUpperCase()}${name.slice(1)}`)
    .replace(/flat white|long black/g, name);
}
