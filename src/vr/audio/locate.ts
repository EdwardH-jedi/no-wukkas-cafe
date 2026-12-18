// Where each voice comes from in the café: customers from their mouths (the crowd knows where they
// stand), Gaz from his spot on the staff side. Anyone else is unplaced and stays flat.

import type * as THREE from 'three';
import { LAYOUT } from '../../world/layout';
import type { Locate } from './spatialVoice';

/** Gaz's mouth height, metres. */
const GAZ_MOUTH_Y = 1.62;

export function cafeLocate(crowd: { mouthPos(s: string, out: THREE.Vector3): boolean }): Locate {
  return (speaker, out) => {
    if (speaker === 'gaz') {
      out.copy(LAYOUT.owner).setY(GAZ_MOUTH_Y);
      return true;
    }
    return crowd.mouthPos(speaker, out);
  };
}
