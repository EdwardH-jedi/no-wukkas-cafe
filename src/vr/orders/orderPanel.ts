// The VR order board: the docket rail and the shift chips as one world-space panel hung beside the
// station, instead of the screen-space HUD (which a headset can't show). It reads the live Rush each
// frame, repaints its canvas only when something visible changed, and turns slowly to face the head.

import * as THREE from 'three';
import type { Rush } from '../../core/rush';
import type { VrHost, VrSystem } from '../host';
import { BOARD_H, BOARD_W, drawBoard } from './boardCanvas';
import { boardKey, boardModel } from './boardModel';

/** Where the board hangs when the host gives no anchor: beside the pass, at reading height. */
export const DEFAULT_PANEL_POS = new THREE.Vector3(0.35, 1.5, -0.95);
/** Board width in metres (height follows the canvas). */
export const PANEL_WIDTH = 1.4;
/** How fast it turns to face the head, 1/s. Slow on purpose: a fast-moving panel is nauseating. */
const TURN = 2.5;

export interface OrderPanel extends VrSystem {
  readonly object: THREE.Mesh;
}

export function createOrderPanel(host: VrHost, getRush: () => Rush | null): OrderPanel {
  const canvas = document.createElement('canvas');
  canvas.width = BOARD_W;
  canvas.height = BOARD_H;
  const g = canvas.getContext('2d') as CanvasRenderingContext2D;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false });
  const geo = new THREE.PlaneGeometry(PANEL_WIDTH, (PANEL_WIDTH * BOARD_H) / BOARD_W);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'vr-order-panel';
  mesh.position.copy(host.anchors?.orderPanel ?? DEFAULT_PANEL_POS);
  host.scene.add(mesh);

  let key = '';
  void document.fonts?.ready.then(() => {
    key = ''; // repaint with the real fonts
  });
  const head = new THREE.Vector3();

  return {
    object: mesh,
    update(dt) {
      const r = getRush();
      mesh.visible = r !== null;
      if (!r) return;
      const m = boardModel(r);
      const k = boardKey(m);
      if (k !== key) {
        key = k;
        drawBoard(g, m);
        tex.needsUpdate = true;
      }
      // Face the head (yaw only), eased.
      host.camera.getWorldPosition(head);
      const want = Math.atan2(head.x - mesh.position.x, head.z - mesh.position.z);
      const diff = Math.atan2(Math.sin(want - mesh.rotation.y), Math.cos(want - mesh.rotation.y));
      mesh.rotation.y += diff * Math.min(1, dt * TURN);
    },
    dispose() {
      mesh.removeFromParent();
      geo.dispose();
      mat.dispose();
      tex.dispose();
    },
  };
}
