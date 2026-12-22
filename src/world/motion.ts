// The player's "reduce motion" setting: the OS one (`prefers-reduced-motion`) OR the in-game toggle
// (Settings → Reduce motion, `data-motion` on <html> from ui/a11y.ts), read live so turning either
// on or off applies at once. The café keeps what carries information (the bird walks in, steam
// shows the wand is open, customers nod, cheer or shake their heads at a drink, Gaz's head bobs
// while he talks, the bin lid lifts, the cup and jug are carried, the pour stream follows the jug)
// and drops the rest: bobbing, pecking, flapping, drifting puffs, idle breathing and sway, the
// grinder's buzz, stream flicker, the jug's screech shake, the aim's pulse, the title camera's
// drift, and eased camera moves (they cut).

const query =
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;

/** True when the player has asked for less motion (OS setting or in-game toggle). */
export const reducedMotion = (): boolean =>
  query?.matches === true ||
  (typeof document !== 'undefined' && document.documentElement.dataset.motion === 'reduce');

/** True when Settings → Colour-blind-safe colours is on (`data-palette` from ui/a11y.ts): the few
 *  state colours drawn in 3D (the pour aim) follow the HUD's palette. */
export const colourBlind = (): boolean =>
  typeof document !== 'undefined' && document.documentElement.dataset.palette === 'cb';
