// XR controllers → VrHand. Grip pose from the controller's grip space, buttons and stick from its
// gamepad (xr-standard mapping: 0 trigger, 1 squeeze, axes 2/3 thumbstick). Handedness comes from
// the input source, so a hand that connects late or swaps index still lands on the right side.

import * as THREE from 'three';
import type { HandSide, VrHand } from './context';

/** Poke point ahead of the grip, in grip space (roughly the index fingertip on a Touch controller). */
export const TIP_OFFSET = new THREE.Vector3(0, -0.02, -0.07);

interface XrHand extends VrHand {
  source: XRInputSource | null;
}

function makeHand(side: HandSide, grip: THREE.Object3D): XrHand {
  const hand: XrHand = {
    side,
    connected: false,
    grip,
    tip: new THREE.Vector3(),
    trigger: 0,
    squeeze: 0,
    stick: { x: 0, y: 0 },
    source: null,
    pulse(intensity, ms) {
      const act = hand.source?.gamepad?.hapticActuators?.[0] as
        { pulse?: (v: number, d: number) => Promise<boolean> } | undefined;
      void act?.pulse?.(intensity, ms)?.catch(() => undefined);
    },
  };
  return hand;
}

export interface XrInput {
  hands: readonly VrHand[];
  /** Read buttons and poses; call once per frame before the bar steps. */
  poll(): void;
}

/** Builds both hands and parents their grip spaces (with `handModel` meshes) under `rig`. */
export function createXrInput(
  renderer: THREE.WebGLRenderer,
  rig: THREE.Group,
  handModel: (side: HandSide) => THREE.Object3D,
): XrInput {
  const slots = [0, 1].map((i) => renderer.xr.getControllerGrip(i));
  const left = makeHand('left', new THREE.Group());
  const right = makeHand('right', new THREE.Group());
  const bySide = { left, right };
  left.grip.add(handModel('left'));
  right.grip.add(handModel('right'));
  // The grip objects three updates live in the slots; each hand mirrors whichever slot holds its
  // side, so models never jump between hands.
  const slotOf: Record<HandSide, THREE.Object3D | null> = { left: null, right: null };
  slots.forEach((slot) => {
    rig.add(slot);
    slot.addEventListener('connected', (ev) => {
      const src = (ev as unknown as { data: XRInputSource }).data;
      if (src.handedness !== 'left' && src.handedness !== 'right') return;
      const h = bySide[src.handedness];
      h.source = src;
      h.connected = true;
      slotOf[src.handedness] = slot;
    });
    slot.addEventListener('disconnected', () => {
      for (const side of ['left', 'right'] as const)
        if (slotOf[side] === slot) {
          slotOf[side] = null;
          bySide[side].connected = false;
          bySide[side].source = null;
        }
    });
  });
  rig.add(left.grip, right.grip);

  return {
    hands: [left, right],
    poll() {
      for (const h of [left, right]) {
        const slot = slotOf[h.side];
        h.grip.visible = h.connected;
        if (!slot) continue;
        h.grip.position.copy(slot.position);
        h.grip.quaternion.copy(slot.quaternion);
        h.grip.updateMatrixWorld();
        h.tip.copy(TIP_OFFSET).applyMatrix4(h.grip.matrixWorld);
        const gp = h.source?.gamepad;
        h.trigger = gp?.buttons[0]?.value ?? 0;
        h.squeeze = gp?.buttons[1]?.value ?? 0;
        h.stick.x = gp?.axes[2] ?? 0;
        h.stick.y = gp?.axes[3] ?? 0;
      }
    },
  };
}
