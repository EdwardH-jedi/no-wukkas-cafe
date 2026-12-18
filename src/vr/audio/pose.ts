// A head's pose as the Web Audio listener wants it: position, forward and up. Pure maths on a
// three.js matrix, so it is testable without an AudioContext.

import * as THREE from 'three';

export interface ListenerPose {
  pos: THREE.Vector3;
  forward: THREE.Vector3;
  up: THREE.Vector3;
}

export const newPose = (): ListenerPose => ({
  pos: new THREE.Vector3(),
  forward: new THREE.Vector3(),
  up: new THREE.Vector3(),
});

/** Fill `out` from `head` (its world matrix). three.js cameras look down -z, with +y up. */
export function readPose(head: THREE.Object3D, out: ListenerPose): ListenerPose {
  head.updateWorldMatrix(true, false);
  const e = head.matrixWorld.elements;
  out.pos.set(e[12] as number, e[13] as number, e[14] as number);
  out.forward.set(-(e[8] as number), -(e[9] as number), -(e[10] as number)).normalize();
  out.up.set(e[4] as number, e[5] as number, e[6] as number).normalize();
  return out;
}

/** Move an AudioListener to `p`. Safari before 14.1 lacks the AudioParam fields. */
export function applyListener(l: AudioListener, p: ListenerPose, t: number): void {
  if (l.positionX) {
    l.positionX.setValueAtTime(p.pos.x, t);
    l.positionY.setValueAtTime(p.pos.y, t);
    l.positionZ.setValueAtTime(p.pos.z, t);
    l.forwardX.setValueAtTime(p.forward.x, t);
    l.forwardY.setValueAtTime(p.forward.y, t);
    l.forwardZ.setValueAtTime(p.forward.z, t);
    l.upX.setValueAtTime(p.up.x, t);
    l.upY.setValueAtTime(p.up.y, t);
    l.upZ.setValueAtTime(p.up.z, t);
  } else {
    l.setPosition(p.pos.x, p.pos.y, p.pos.z);
    l.setOrientation(p.forward.x, p.forward.y, p.forward.z, p.up.x, p.up.y, p.up.z);
  }
}
