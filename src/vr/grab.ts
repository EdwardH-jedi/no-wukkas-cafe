// Grabbing and poking. Squeeze near a prop's grab point to pick it up (it keeps the offset it had
// in your hand, so it never jumps); let go near one of its snap zones and it clicks into place,
// anywhere else and it settles upright on the counter. Buttons are pressed by touching them with a
// fingertip, or by pulling the trigger with the hand right next to them.

import * as THREE from 'three';
import type { VrSpot } from '../core/vrBar';
import { CT } from '../world/layout';
import type { HandSide, VrHand } from './context';
import type { PokeButton } from './props';

export type PropId = 'portafilter' | 'cup' | 'jug';

export interface SnapZone {
  spot: VrSpot;
  pos: THREE.Vector3;
  /** Rotation about world up when snapped. */
  yaw: number;
  /** Horizontal snap radius, m. */
  radius: number;
}

export interface Grabbable {
  id: PropId;
  obj: THREE.Object3D;
  grabPoint: THREE.Vector3;
  zones: SnapZone[];
  home: { pos: THREE.Vector3; yaw: number; spot: VrSpot };
  spot: VrSpot;
  heldBy: HandSide | null;
  /** Prop pose in hand space while held. */
  offset: THREE.Matrix4;
}

const GRAB_REACH = 0.09;
const SNAP_HEIGHT = 0.12;
const SQUEEZE_ON = 0.6;
const SQUEEZE_OFF = 0.35;

export interface Grabber {
  items: Grabbable[];
  /** Button ids held down this frame. */
  pressed: Set<PokeButton['id']>;
  /** …and the ones that went down this frame. */
  justPressed: Set<PokeButton['id']>;
  update(hands: readonly VrHand[]): void;
  /** Put every prop back where it started. */
  resetAll(): void;
  /** Place a prop in a zone (or home) without a hand. */
  place(item: Grabbable, zone: SnapZone | null): void;
  held(side: HandSide): Grabbable | null;
}

export function createGrabber(items: Grabbable[], buttons: PokeButton[]): Grabber {
  const tmpV = new THREE.Vector3();
  const tmpM = new THREE.Matrix4();
  const tmpQ = new THREE.Quaternion();
  const tmpS = new THREE.Vector3();
  const gripW = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const gripping: Record<HandSide, boolean> = { left: false, right: false };
  const pressed = new Set<PokeButton['id']>();
  const justPressed = new Set<PokeButton['id']>();

  function place(item: Grabbable, zone: SnapZone | null): void {
    const pos = zone ? zone.pos : item.home.pos;
    item.obj.position.copy(pos);
    item.obj.quaternion.setFromAxisAngle(up, zone ? zone.yaw : item.home.yaw);
    item.spot = zone ? zone.spot : item.home.spot;
    item.heldBy = null;
    item.obj.updateMatrixWorld();
  }

  function release(item: Grabbable, hand: VrHand): void {
    item.heldBy = null;
    const p = item.obj.position;
    for (const z of item.zones) {
      if (
        Math.hypot(p.x - z.pos.x, p.z - z.pos.z) < z.radius &&
        Math.abs(p.y - z.pos.y) < SNAP_HEIGHT
      ) {
        place(item, z);
        hand.pulse(0.6, 40);
        return;
      }
    }
    // Settle upright on the counter, keeping the heading.
    tmpV.set(0, 0, -1).applyQuaternion(item.obj.quaternion);
    const yaw = Math.atan2(-tmpV.x, -tmpV.z);
    item.obj.quaternion.setFromAxisAngle(up, yaw);
    item.obj.position.y = CT;
    item.spot = 'bench';
    item.obj.updateMatrixWorld();
  }

  function nearest(hand: VrHand): Grabbable | null {
    let best: Grabbable | null = null;
    let bestD = GRAB_REACH;
    for (const it of items) {
      if (it.heldBy) continue;
      it.obj.updateMatrixWorld();
      gripW.setFromMatrixPosition(hand.grip.matrixWorld);
      const d = tmpV.copy(it.grabPoint).applyMatrix4(it.obj.matrixWorld).distanceTo(gripW);
      if (d < bestD) {
        bestD = d;
        best = it;
      }
    }
    return best;
  }

  return {
    items,
    pressed,
    justPressed,
    place,
    held: (side) => items.find((i) => i.heldBy === side) ?? null,
    resetAll() {
      for (const it of items) place(it, null);
    },
    update(hands) {
      for (const hand of hands) {
        if (!hand.connected) continue;
        hand.grip.updateMatrixWorld();
        const was = gripping[hand.side];
        const now = was ? hand.squeeze > SQUEEZE_OFF : hand.squeeze > SQUEEZE_ON;
        gripping[hand.side] = now;
        const holding = items.find((i) => i.heldBy === hand.side) ?? null;
        if (now && !was && !holding) {
          const it = nearest(hand);
          if (it) {
            it.heldBy = hand.side;
            it.spot = 'hand';
            it.offset.copy(hand.grip.matrixWorld).invert().multiply(it.obj.matrixWorld);
            hand.pulse(0.4, 30);
          }
        } else if (!now && was && holding) release(holding, hand);
      }
      // Held props follow their hand.
      for (const it of items) {
        if (!it.heldBy) continue;
        const hand = hands.find((h) => h.side === it.heldBy);
        if (!hand) continue;
        tmpM.copy(hand.grip.matrixWorld).multiply(it.offset);
        tmpM.decompose(it.obj.position, tmpQ, tmpS);
        it.obj.quaternion.copy(tmpQ);
        it.obj.updateMatrixWorld();
      }
      // Buttons: fingertip inside, or trigger pulled with a free hand right next to it.
      justPressed.clear();
      for (const b of buttons) {
        let by: VrHand | null = null;
        for (const hand of hands) {
          if (!hand.connected) continue;
          gripW.setFromMatrixPosition(hand.grip.matrixWorld);
          if (
            hand.tip.distanceTo(b.pos) < b.radius ||
            (hand.trigger > 0.6 &&
              !items.some((i) => i.heldBy === hand.side) &&
              gripW.distanceTo(b.pos) < b.radius * 2.5)
          )
            by = hand;
        }
        const down = by !== null;
        if (by && !pressed.has(b.id)) {
          justPressed.add(b.id);
          by.pulse(0.3, 20);
        }
        if (down) pressed.add(b.id);
        else pressed.delete(b.id);
      }
    },
  };
}
