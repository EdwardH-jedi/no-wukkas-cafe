// The player's "reduce motion" setting: the OS one (`prefers-reduced-motion`) OR the in-game toggle
// (Settings → Reduce motion, `data-motion` on <html> from ui/a11y.ts), read live so turning either
// on or off applies at once. The café keeps what carries information (the bird walks in, steam
// shows the wand is open, customers nod, cheer or shake their heads at a drink, Gaz's head bobs
// while he talks, the bin lid lifts) and drops the rest: bobbing, pecking, flapping, drifting
// puffs, idle breathing and sway, the title camera's drift, and eased camera moves (they cut).

const query =
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;

/** True when the player has asked for less motion (OS setting or in-game toggle). */
export const reducedMotion = (): boolean =>
  query?.matches === true ||
  (typeof document !== 'undefined' && document.documentElement.dataset.motion === 'reduce');
