// What the VR presentation modules need from the VR shell, and nothing more. The shell
// (src/vr/context.ts, owned by the "VR espresso and pour" work) satisfies `VrHost` structurally:
// pass its VrContext. Every module here is a `VrSystem`: built once, `update`d every frame,
// `dispose`d when the session ends. Nothing in src/vr/orders or src/vr/audio imports the flat
// game's boot or HUD wiring, so the flat game is unaffected.

import type * as THREE from 'three';

export interface VrHost {
  readonly scene: THREE.Object3D;
  /** The head: in an XR session this is the pose camera (renderer.xr.getCamera()). */
  readonly camera: THREE.Object3D;
  readonly anchors?: { readonly orderPanel?: THREE.Vector3 };
}

export interface VrSystem {
  update(dt: number, now: number): void;
  dispose?(): void;
}
