// The VR presentation layer: a world-space order board and positional voices. `createVrPresentation`
// builds both for a host (the VR shell, or the flat game's `?vrpreview=1`) and returns one system.

import type * as THREE from 'three';
import type { Rush } from '../core/rush';
import type { AudioManager } from '../audio/types';
import { cafeLocate } from './audio/locate';
import { createSpatialVoice } from './audio/spatialVoice';
import type { VrHost, VrSystem } from './host';
import { createOrderPanel } from './orders/orderPanel';

export interface VrPresentationDeps {
  getRush: () => Rush | null;
  audio: Pick<AudioManager, 'voiceRoute'>;
  crowd: { mouthPos(speaker: string, out: THREE.Vector3): boolean };
}

export function createVrPresentation(host: VrHost, deps: VrPresentationDeps): VrSystem {
  const panel = createOrderPanel(host, deps.getRush);
  const voice = createSpatialVoice(host, deps.audio, cafeLocate(deps.crowd));
  return {
    update(dt, now) {
      panel.update(dt, now);
      voice.update(dt, now);
    },
    dispose() {
      panel.dispose?.();
      voice.dispose?.();
    },
  };
}
