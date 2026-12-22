// Keyboard handling for the menu screens. The game's window key handler treats Space as "hold to
// pour" (except on a focused control outside the play HUD: controlOwnsSpace) and Enter as "next"
// (on the title, that starts the trial). Keys pressed on a control inside a menu belong to that
// control, so they are stopped here, before they bubble up to the window.

import { DEFAULT_KEYS, type KeyMap } from '../../sim/contracts/save';

const CONTROL = 'button, input, select, textarea, a[href]';

/** The key the game should see for `k` (KeyboardEvent.key, lower case) under the player's key map
 *  (Settings → Keys, Phase 7): a key they chose for an action stands for that action's default
 *  (Space, R or 1); every other key, the defaults included, is itself. */
export function aliasKey(keys: KeyMap, k: string): string {
  for (const a of ['action', 'replay', 'serve'] as const) if (keys[a] === k) return DEFAULT_KEYS[a];
  return k;
}

/** How a key reads in Settings: "Space", "J", "1". */
export const keyLabel = (k: string): string => (k === ' ' ? 'Space' : k.toUpperCase());

/** Containers whose controls are clicked mid-play (action bar, register, tickets, top bar, jug
 *  buttons): a click leaves them focused, and Space there stays the game's "hold to pour". */
export const PLAY_AREA = '[data-play]';

/** Does Space belong to the focused control rather than the game? A visible button, slider or
 *  link outside the play HUD (a result card, a menu): Space presses it, as anywhere on the web.
 *  A hidden control that kept focus (the title's Start button once the trial runs) does not. */
export function controlOwnsSpace(target: EventTarget | null): boolean {
  const t = target as Partial<Pick<Element, 'closest' | 'getClientRects'>> | null;
  if (typeof t?.closest !== 'function' || typeof t.getClientRects !== 'function') return false;
  return (
    t.closest(CONTROL) !== null && t.closest(PLAY_AREA) === null && t.getClientRects().length > 0
  );
}

const FOCUSABLE =
  'button:not(:disabled), input:not(:disabled), select:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])';

export interface MenuKeyOptions {
  /** Esc: close the screen (or go back). */
  escape?: () => void;
  /** A screen over everything else: every key pressed inside stays inside, and Tab cycles
   *  through its own controls instead of reaching the screen behind it. */
  modal?: boolean;
}

/** The controls Tab can reach inside `el`, in order (hidden ones left out). */
export function focusables(el: HTMLElement): HTMLElement[] {
  return [...el.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((x) => x.getClientRects().length);
}

/** Install the menu key rules on `el` (replacing any earlier ones: safe to call on every draw). */
export function menuKeys(el: HTMLElement, opts: MenuKeyOptions = {}): void {
  el.onkeydown = (e) => {
    // A hidden screen can still hold focus (the title's Start button after the trial begins): its
    // keys are the game's again, Space to pour included.
    if (el.getClientRects().length === 0) return;
    if (e.key === 'Escape' && opts.escape) {
      e.preventDefault();
      e.stopPropagation();
      opts.escape();
      return;
    }
    if (opts.modal && e.key === 'Tab') {
      const all = focusables(el);
      const first = all[0];
      const last = all[all.length - 1];
      if (first && last) {
        const at = document.activeElement;
        if (e.shiftKey && (at === first || !el.contains(at))) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && (at === last || !el.contains(at))) {
          e.preventDefault();
          first.focus();
        }
      }
    }
    // A fold's heading (the title's Controls) opens with Space or Enter too.
    const onControl =
      e.target instanceof Element && e.target.closest(`${CONTROL}, summary`) !== null;
    if (opts.modal || (onControl && (e.key === ' ' || e.key === 'Enter'))) e.stopPropagation();
  };
}

/** Focus `el` without scrolling the page (a no-op for a missing or hidden element). */
export function focusQuietly(el: Element | null | undefined): void {
  if (el instanceof HTMLElement && el.isConnected) el.focus({ preventScroll: true });
}
