// Words for the latte-art designs: names, what each one is, the moves that pour it (assisted
// jug: position and one button) and what to change when a part of it came out weak.

import type { DesignId } from '../sim/latte/designs';

export interface DesignStep {
  title: string;
  how: string;
}

export type WeakSpot = 'shape' | 'layers' | 'symmetry' | 'position' | 'contrast' | 'fill' | 'spill';

export interface DesignCopy {
  name: string;
  /** One line on the picker. */
  line: string;
  steps: readonly DesignStep[];
  /** The fix when the outline or the layers are the weakest part. */
  shape: string;
  layers: string;
}

export const DESIGN_COPY: Record<DesignId, DesignCopy> = {
  heart: {
    name: 'Heart',
    line: 'One steady pour, one push through.',
    steps: [
      { title: 'Fill', how: 'Hold in the middle until the jug drops.' },
      { title: 'Hold still', how: 'Just short of the middle. Let the white bloom.' },
      { title: 'Push through', how: 'Flick forward to the far edge and let go.' },
    ],
    shape: 'Let the white bloom wider, then push through in one quick, straight flick.',
    layers: 'Keep the jug still while it blooms. Any wiggle leaves lines in a heart.',
  },
  tulip: {
    name: 'Tulip',
    line: 'Three separate pushes, stacked.',
    steps: [
      { title: 'Fill', how: 'Hold until the jug drops, then let go.' },
      { title: 'First push', how: 'Press past the middle, count one, let go.' },
      { title: 'Second push', how: 'Same again, a little closer to you.' },
      { title: 'Third push', how: 'Near your side. Keep holding this time.' },
      { title: 'Push through', how: 'Flick forward through all three and let go.' },
    ],
    shape: 'Give each push about a second, each one a little closer to you than the last.',
    layers: 'Let go fully between pushes. The gap is what draws the line.',
  },
  rosetta: {
    name: 'Rosetta',
    line: 'Wiggle, drift back, cut through.',
    steps: [
      { title: 'Fill', how: 'Hold in the middle until the jug drops.' },
      { title: 'Wiggle', how: 'Side to side in an even beat. Each swing lays a leaf.' },
      { title: 'Drift back', how: 'Keep the beat, come toward you, make the swings smaller.' },
      { title: 'Cut through', how: 'At your edge, flick forward up the middle and let go.' },
    ],
    shape: 'Start wide past the middle, then shrink the swings as you come back toward you.',
    layers: 'Keep the wiggle even and keep moving back. Every swing is a leaf.',
  },
  ripple: {
    name: 'Ripple heart',
    line: 'A heart wearing a collar of ripples.',
    steps: [
      { title: 'Fill', how: 'Hold in the middle until the jug drops.' },
      { title: 'Wiggle', how: 'Quick, even swings, hardly drifting back.' },
      { title: 'Hold still', how: 'Stop near your side. Let one round blob bloom.' },
      { title: 'Push through', how: 'Flick forward through the lot and let go.' },
    ],
    shape: 'After the wiggle, stop dead near your side for a full second before the push.',
    layers: 'More swings before you stop. You want five ripples or more on each side.',
  },
  swan: {
    name: 'Swan',
    line: 'A wing, a neck, a head. Show-off stuff.',
    steps: [
      { title: 'Fill', how: 'Hold a touch left of the middle until the jug drops.' },
      { title: 'Wing', how: 'Wiggle on the left, drifting back and in. Let go at the bottom.' },
      { title: 'Neck', how: 'Press again bottom right and draw up the right side.' },
      { title: 'Head', how: 'Stop at the top to swell the head, flick right for the beak.' },
    ],
    shape: 'Leave a clear brown gap between the wing and the neck, and stop for the head.',
    layers: 'More swings in the wing, all on the left half of the cup.',
  },
};

export const WEAK_TEXT: Record<Exclude<WeakSpot, 'shape' | 'layers'>, string> = {
  symmetry: 'One side is heavier. Swing the same distance left and right of the middle.',
  position: 'It sits off to one side. Line the jug up with the middle of the cup.',
  contrast: 'The white went beige. Stay down low while you draw.',
  fill: 'The cup isn’t full. Pour a little longer before you finish.',
  spill: 'Milk on the bench. Let go before the cup reaches the brim.',
};
