// Player settings: difficulty, subtitle rule, learning mode and the latte-art pour sensitivity.
// Per-viewer conveniences kept in localStorage (wrapped: private mode or blocked storage just means
// defaults).

import { DIFFICULTY, type Difficulty, type SubtitleMode } from '../sim/listening';

export interface ListenSettings {
  /** 2: learning mode off by default (Session A). Older saves predate it and are dropped. */
  version: 2;
  difficulty: Difficulty;
  /** 'auto' follows the difficulty (Easy: always, Normal: after two repeats, Hard: off);
   *  'always' is the accessibility setting. */
  subtitles: 'auto' | SubtitleMode;
  /** Show the transcript with the key words marked once an order is rung up. Off by default:
   *  the shift report's "Listen again" list is the learning loop. */
  learning: boolean;
  /** Latte-art pour sensitivity: how strongly the pour input drives the flow (1 = as tuned).
   *  The settings slider writes it; the pour input reads it. A v2 blob saved before it existed
   *  just gets the default. */
  pourSensitivity: number;
  /** Subtitles at all (accessibility, Phase 7): off hides every caption, orders included; the
   *  game is then by ear alone. Missing (saved before it existed) = on. */
  captions?: boolean;
  /** HUD and subtitle text size (accessibility, Phase 7). Missing = 'm', the size as designed. */
  textSize?: TextSize;
  /** Colour-blind-safe state colours (accessibility, M8-3; `data-palette`). Missing = off. */
  colourBlind?: boolean;
  /** Reduce motion in-game (accessibility, M8-3; `data-motion`), on top of the OS setting.
   *  Missing = off. */
  reduceMotion?: boolean;
}

export type TextSize = 's' | 'm' | 'l';
/** How much each text size scales the HUD's text blocks (`--text-scale`, ui/a11y.ts). */
export const TEXT_SCALE: Readonly<Record<TextSize, number>> = { s: 0.9, m: 1, l: 1.2 };
const textSizeOf = (v: unknown): TextSize => (v === 's' || v === 'l' ? v : 'm');

/** The pour-sensitivity slider's range. */
export const POUR_SENSITIVITY = { min: 0.5, max: 2, step: 0.1, default: 1 } as const;

/** A slider value as a setting: inside the range and on its 0.1 steps (a range input can report
 *  0.7999…, and junk falls back to the default). */
export function roundPourSensitivity(v: number): number {
  if (!Number.isFinite(v)) return POUR_SENSITIVITY.default;
  const c = Math.min(POUR_SENSITIVITY.max, Math.max(POUR_SENSITIVITY.min, v));
  return Math.round(c / POUR_SENSITIVITY.step) / Math.round(1 / POUR_SENSITIVITY.step);
}

/** The slider's readout, e.g. "1.0×" (1 is the pour as tuned). */
export const pourSensitivityLabel = (v: number): string => `${roundPourSensitivity(v).toFixed(1)}×`;

const pourSensitivityOf = (v: unknown): number =>
  typeof v === 'number' && Number.isFinite(v)
    ? Math.min(POUR_SENSITIVITY.max, Math.max(POUR_SENSITIVITY.min, v))
    : POUR_SENSITIVITY.default;

const KEY = 'nwc.listen.v1';

export function loadListenSettings(): ListenSettings {
  const d: ListenSettings = {
    version: 2,
    difficulty: 'normal',
    subtitles: 'auto',
    learning: false,
    pourSensitivity: POUR_SENSITIVITY.default,
    captions: true,
    textSize: 'm',
    colourBlind: false,
    reduceMotion: false,
  };
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return d;
    const s = JSON.parse(raw) as Partial<ListenSettings>;
    // Saved before learning mode went off by default: start again from the defaults.
    if (s.version !== 2) return d;
    return {
      version: 2,
      difficulty: s.difficulty && s.difficulty in DIFFICULTY ? s.difficulty : d.difficulty,
      subtitles:
        s.subtitles === 'always' ||
        s.subtitles === 'afterRepeat' ||
        s.subtitles === 'off' ||
        s.subtitles === 'auto'
          ? s.subtitles
          : d.subtitles,
      learning: typeof s.learning === 'boolean' ? s.learning : d.learning,
      pourSensitivity: pourSensitivityOf(s.pourSensitivity),
      captions: s.captions !== false,
      textSize: textSizeOf(s.textSize),
      colourBlind: s.colourBlind === true,
      reduceMotion: s.reduceMotion === true,
    };
  } catch {
    return d;
  }
}

export function saveListenSettings(s: ListenSettings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* settings just won't persist */
  }
}

export function subtitleMode(s: ListenSettings): SubtitleMode {
  return s.subtitles === 'auto' ? DIFFICULTY[s.difficulty].subtitles : s.subtitles;
}
