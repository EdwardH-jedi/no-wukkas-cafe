// Positional customer voices for VR. Every voice clip already ends in the game's voice analyser
// (mouth movement, the voice bus); this puts a PannerNode in front of it per speaker, so a customer's
// words come from where they stand, Gaz's from his side of the bar, and the world turns with the head.
//
// It rides the game's own AudioContext (AudioManager.voiceRoute), not a second one: the same
// buses, ducking, pause and iOS/Quest unlock rules apply. The panner never makes a voice louder than
// the flat game's (reference distance 1.2 m, inverse rolloff), only quieter with distance, so an
// order at the register is as clear as before and the queue is a murmur behind it.

import * as THREE from 'three';
import type { AudioManager } from '../../audio/types';
import type { VrHost, VrSystem } from '../host';
import { applyListener, newPose, readPose } from './pose';

/** Where a speaker's mouth is now, or false if they aren't in the room. */
export type Locate = (speaker: string, out: THREE.Vector3) => boolean;

export const PANNER = {
  refDistance: 1.2,
  rolloffFactor: 0.7,
  maxDistance: 14,
} as const;

/** The panner's reading of the distance, to check the loudness rule without a browser. */
export function distanceGain(d: number): number {
  const { refDistance: ref, rolloffFactor: k } = PANNER;
  return ref / (ref + k * (Math.max(d, ref) - ref));
}

function setPannerPos(p: PannerNode, v: THREE.Vector3, t: number): void {
  if (p.positionX) {
    p.positionX.setValueAtTime(v.x, t);
    p.positionY.setValueAtTime(v.y, t);
    p.positionZ.setValueAtTime(v.z, t);
  } else p.setPosition(v.x, v.y, v.z);
}

export function createSpatialVoice(
  host: VrHost,
  audio: Pick<AudioManager, 'voiceRoute'>,
  locate: Locate,
): VrSystem {
  const panners = new Map<string, PannerNode>();
  let owner: BaseAudioContext | null = null;
  const pose = newPose();
  const at = new THREE.Vector3();

  audio.voiceRoute = (speaker, ctx, out) => {
    // A speaker we can't place (narration, someone already gone) keeps the flat route.
    if (!locate(speaker, at)) return out;
    if (owner !== ctx) {
      panners.clear();
      owner = ctx;
    }
    let p = panners.get(speaker);
    if (!p) {
      p = ctx.createPanner();
      p.panningModel = 'HRTF';
      p.distanceModel = 'inverse';
      p.refDistance = PANNER.refDistance;
      p.rolloffFactor = PANNER.rolloffFactor;
      p.maxDistance = PANNER.maxDistance;
      p.connect(out);
      panners.set(speaker, p);
    }
    setPannerPos(p, at, ctx.currentTime);
    return p;
  };

  return {
    update() {
      const ctx = owner;
      if (!ctx) return;
      const t = ctx.currentTime;
      applyListener(ctx.listener, readPose(host.camera, pose), t);
      for (const [speaker, p] of panners) if (locate(speaker, at)) setPannerPos(p, at, t);
    },
    dispose() {
      audio.voiceRoute = null;
      for (const p of panners.values()) p.disconnect();
      panners.clear();
      owner = null;
    },
  };
}
