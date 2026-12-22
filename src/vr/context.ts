// Shared interfaces of the VR mode (docs/VR-PLAN.md §4). Sibling features (order panel, spatial
// audio, …) are built against these and registered in systems.ts, so they never need to edit
// main.ts.

import type * as THREE from 'three';
import type { VrBar, VrBarEvent } from '../core/vrBar';

/** Anything that runs once per rendered frame. */
export interface VrSystem {
  update(dt: number, now: number): void;
  dispose?(): void;
}

export type HandSide = 'left' | 'right';

/** One hand: an XR controller, or a simulated hand in the desktop preview. */
export interface VrHand {
  side: HandSide;
  connected: boolean;
  /** World pose of the hand (grip space). */
  grip: THREE.Object3D;
  /** World position used to poke buttons (a little ahead of the grip). */
  tip: THREE.Vector3;
  /** 0–1. */
  trigger: number;
  /** 0–1 (grip button). */
  squeeze: number;
  stick: { x: number; y: number };
  /** Haptic buzz; a no-op where unsupported. Cosmetic, may use real time. */
  pulse(intensity: number, ms: number): void;
}

export interface VrAnchors {
  /** World height of the counter top (world/layout CT). */
  counterTopY: number;
  /** Where an order panel reads well from the player's spot. */
  orderPanel: THREE.Vector3;
  /** Where a customer stands across the counter. */
  customerSpot: THREE.Vector3;
}

export interface VrContext {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  /** The XR camera while presenting, the preview camera otherwise. */
  camera: THREE.PerspectiveCamera;
  /** Player origin (local-floor). Slides along the counter with the left stick. */
  rig: THREE.Group;
  /** Attached to the camera. */
  listener: THREE.AudioListener;
  hands: readonly VrHand[];
  /** core/vrBar state: read only. */
  bar: Readonly<VrBar>;
  onBarEvent(cb: (e: VrBarEvent) => void): void;
  anchors: VrAnchors;
  addSystem(s: VrSystem): void;
}
