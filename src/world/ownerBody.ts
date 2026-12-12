// Gaz's body: a barrel chest, a canvas apron, a tea towel over the shoulder, sleeves shoved up and a
// watch to tap. Geometry only; owner.ts poses the parts and draws the face.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { clamp } from '../sim/math';
import { limb, wrap, type Ring, type Wrap } from './figure';
import { canvasTexture, redraw, StaticBuilder, std, type Draw2D } from './util';

export interface Arm {
  shoulder: THREE.Group;
  elbow: THREE.Group;
}

export interface OwnerBody {
  body: THREE.Group;
  /** Pivots at the hips. */
  torso: THREE.Group;
  headG: THREE.Group;
  rArm: Arm;
  lArm: Arm;
  /** Shown for the thumbs-up. */
  thumb: THREE.Mesh;
  refreshText(): void;
}

export function buildOwnerBody(root: THREE.Object3D): OwnerBody {
  const skin = std({ color: '#e2ad8c', roughness: 0.5 });
  const shirt = std({ color: '#3b4048', roughness: 0.75 });
  const seam = std({ color: '#2b2f36', roughness: 0.75 });
  const strapM = std({ color: '#26392f', roughness: 1 });
  const denim = std({ color: '#2c3a52', roughness: 0.75 });
  const boot = std({ color: '#4a3222', roughness: 0.5 });
  const sole = std({ color: '#1a1410', roughness: 0.75 });
  const hairM = std({ color: '#9a948c', roughness: 1 });
  const noseM = std({ color: '#e19b84', roughness: 0.5 });
  const brassM = std({ color: '#c9a45c', metalness: 0.85, roughness: 0.25 });
  const linen = std({ color: '#e9e6dc', roughness: 1 });
  const stripeM = std({ color: '#4f8fbd', roughness: 1 });

  /** One rigid part of him: whatever `make` adds, merged (a draw call per surface, not per piece). */
  const part = (parent: THREE.Object3D, make: (sb: StaticBuilder) => void): void => {
    const sb = new StaticBuilder();
    make(sb);
    sb.build(parent, false, false);
  };

  const body = new THREE.Group();
  root.add(body);
  part(body, (sb) => {
    for (const s of [-1, 1]) {
      sb.add(limb([s * 0.095, 0.93, 0], [s * 0.1, 0.47, 0.01], 0.092, 0.07, 18), denim);
      sb.add(limb([s * 0.1, 0.47, 0.01], [s * 0.102, 0.09, 0], 0.07, 0.066, 18), denim);
      sb.add(limb([s * 0.102, 0.125, 0], [s * 0.102, 0.085, 0], 0.071, 0.07, 18), seam); // turn-ups
      sb.add(
        new THREE.SphereGeometry(0.056, 18, 12),
        boot,
        s * 0.104,
        0.055,
        0.055,
        0,
        0,
        0,
        [1, 0.9, 2.35],
      );
      sb.add(new RoundedBoxGeometry(0.108, 0.024, 0.27, 2, 0.01), sole, s * 0.104, 0.012, 0.055);
    }
  });

  const torso = new THREE.Group(); // pivots at the hips
  torso.position.y = 0.9;
  body.add(torso);
  // Barrel chest, a bit of a belly. Heights are from the hips.
  const TORSO: readonly Ring[] = [
    [-0.36, 0.205, 0.165, 0.02],
    [-0.08, 0.178, 0.14, 0.012],
    [0.03, 0.184, 0.152, 0.02],
    [0.13, 0.194, 0.166, 0.034],
    [0.23, 0.192, 0.162, 0.026],
    [0.35, 0.196, 0.15, 0.01],
    [0.47, 0.2, 0.134, 0],
    [0.545, 0.172, 0.11, 0],
    [0.6, 0.112, 0.085, 0],
    [0.645, 0.074, 0.07, 0],
    [0.68, 0.066, 0.066, 0],
  ];
  const APRON_HALF = 1.18;
  const apronArc = (y: number): readonly [number, number] => {
    const k = clamp((y - 0.2) / 0.1, 0, 1);
    const a = APRON_HALF + (0.56 - APRON_HALF) * k * k * (3 - 2 * k);
    return [-a, a];
  };
  const drawApron: Draw2D = (g, w, h) => {
    g.fillStyle = '#2f4a3a';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) {
      g.fillStyle = y % 8 ? 'rgba(255,255,255,.015)' : 'rgba(0,0,0,.025)'; // canvas weave
      g.fillRect(0, y, w, 2);
    }
    g.fillStyle = 'rgba(243,196,80,.95)';
    g.font = '400 50px "Bowlby One", "Arial Black", sans-serif';
    g.textAlign = 'center';
    g.fillText('No', w / 2, 190, 200);
    g.fillText('Wukkas', w / 2, 244, 208);
    // The pocket: two bays, stitched.
    g.fillStyle = 'rgba(0,0,0,.14)';
    g.fillRect(118, 470, 276, 8);
    g.strokeStyle = 'rgba(226,202,140,.75)';
    g.lineWidth = 3;
    g.setLineDash([9, 6]);
    g.strokeRect(118, 478, 276, 178);
    g.beginPath();
    g.moveTo(300, 478);
    g.lineTo(300, 656);
    g.stroke();
    g.setLineDash([]);
  };
  const apronT = canvasTexture(512, 960, drawApron);
  const apronM = std({ map: apronT, roughness: 0.95, side: THREE.DoubleSide });
  part(torso, (sb) => {
    const wear = (m: THREE.Material, o: Wrap): void => sb.add(wrap(TORSO, o), m);
    wear(shirt, { y: [-0.08, 0.68], seg: [36, 24] });
    wear(apronM, { y: [-0.34, 0.5], arc: apronArc, off: 0.013, seg: [24, 30], print: APRON_HALF });
    wear(strapM, { y: [0.1, 0.122], off: 0.0155, seg: [36, 1] }); // apron strings
    for (const s of [-1, 1])
      sb.add(limb([s * 0.104, 0.49, 0.128], [s * 0.07, 0.635, 0.035], 0.008, 0.008, 8), strapM);
    // Collar, placket and buttons above the bib.
    sb.add(
      new THREE.TorusGeometry(0.071, 0.017, 10, 28),
      shirt,
      0,
      0.665,
      0.002,
      Math.PI / 2 - 0.15,
      0,
      0,
      [1, 1, 1.5],
    );
    sb.add(limb([0, 0.64, 0], [0, 0.77, 0.004], 0.062, 0.057, 18), skin);
    // Tea towel over his left shoulder.
    const towel = (y0: number, y1: number, m: THREE.Material, off: number): void =>
      wear(m, { y: [y0, y1], arc: () => [0.62, 1.16], off, seg: [5, 8] });
    towel(0.24, 0.585, linen, 0.02);
    for (const y of [0.27, 0.3, 0.33]) towel(y, y + 0.014, stripeM, 0.0215);
    wear(linen, { y: [0.36, 0.585], arc: () => [1.95, 2.5], off: 0.016, seg: [5, 6] });
    sb.add(
      new RoundedBoxGeometry(0.082, 0.014, 0.185, 2, 0.006),
      linen,
      0.112,
      0.606,
      0,
      0,
      0,
      -0.62,
    );
  });

  // Arms: shoulder → upper arm → elbow → forearm → hand.
  const makeArm = (side: number): Arm => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.222, 0.545, 0);
    torso.add(shoulder);
    part(shoulder, (sb) => {
      sb.add(new THREE.SphereGeometry(0.068, 20, 14), shirt, 0, -0.012, 0, 0, 0, 0, [0.95, 1, 1]);
      sb.add(limb([0, -0.01, 0], [0, -0.25, 0], 0.066, 0.056, 20), shirt);
      // Sleeves shoved up to the elbow.
      sb.add(
        new THREE.TorusGeometry(0.053, 0.011, 8, 24),
        shirt,
        0,
        -0.25,
        0,
        Math.PI / 2,
        0,
        0,
        [1, 1, 1.5],
      );
      sb.add(new THREE.SphereGeometry(0.048, 16, 12), skin, 0, -0.28, 0);
    });
    const elbow = new THREE.Group();
    elbow.position.y = -0.28;
    shoulder.add(elbow);
    part(elbow, (sb) => {
      sb.add(limb([0, 0.01, 0], [0, -0.09, 0], 0.047, 0.05, 18), skin);
      sb.add(limb([0, -0.09, 0], [0, -0.225, 0], 0.05, 0.034, 18), skin);
      sb.add(
        new THREE.SphereGeometry(0.042, 18, 14),
        skin,
        0,
        -0.25,
        0,
        0,
        0,
        0,
        [0.95, 1.05, 0.66],
      );
      for (let i = 0; i < 4; i++) {
        const x = -0.027 + i * 0.018;
        sb.add(
          limb(
            [x, -0.268, 0.004],
            [x * 0.92, -0.308 + Math.abs(i - 1.6) * 0.006, 0.02],
            0.0105,
            0.009,
            10,
          ),
          skin,
        );
        sb.add(
          new THREE.SphereGeometry(0.0092, 10, 8),
          skin,
          x * 0.92,
          -0.31 + Math.abs(i - 1.6) * 0.006,
          0.021,
        );
      }
      if (side > 0) {
        // The watch he taps.
        sb.add(
          new THREE.TorusGeometry(0.036, 0.007, 8, 24),
          sole,
          0,
          -0.2,
          0,
          Math.PI / 2,
          0,
          0,
          [1, 1, 1.4],
        );
        sb.add(
          new THREE.CylinderGeometry(0.019, 0.019, 0.012, 20),
          brassM,
          0,
          -0.2,
          0.039,
          Math.PI / 2,
        );
        sb.add(
          new THREE.CylinderGeometry(0.0155, 0.0155, 0.0135, 20),
          linen,
          0,
          -0.2,
          0.039,
          Math.PI / 2,
        );
      }
    });
    return { shoulder, elbow };
  };
  const rArm = makeArm(-1); // his right is -x (he faces +z)
  const lArm = makeArm(1);
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.035, 4, 10), skin);
  thumb.position.set(0.035, -0.26, 0.02);
  thumb.visible = false;
  rArm.elbow.add(thumb);

  // Head: grey short back and sides, bald on top. The front ±0.95 rad is his face.
  const headG = new THREE.Group();
  headG.position.y = 0.82;
  torso.add(headG);
  part(headG, (sb) => {
    sb.add(new THREE.SphereGeometry(0.118, 32, 24), skin, 0, 0, 0, 0, 0, 0, [0.95, 1.06, 1]);
    for (const [r, from, len] of [
      [0.1235, 0.33, 0.25],
      [0.1215, 0.29, 0.31], // a shorter layer fades the edge
    ] as const)
      sb.add(
        new THREE.SphereGeometry(
          r,
          32,
          12,
          Math.PI / 2 + 0.98,
          Math.PI * 2 - 1.96,
          Math.PI * from,
          Math.PI * len,
        ),
        hairM,
        0,
        0,
        0,
        0,
        0,
        0,
        [0.97, 1.06, 1],
      );
    for (const s of [-1, 1]) {
      sb.add(
        new THREE.SphereGeometry(0.03, 14, 10),
        skin,
        s * 0.115,
        -0.005,
        -0.005,
        0,
        0,
        0,
        [0.5, 1, 0.8],
      );
      sb.add(
        new THREE.SphereGeometry(0.016, 10, 8),
        noseM,
        s * 0.124,
        -0.004,
        0.002,
        0,
        0,
        0,
        [0.4, 1, 0.8],
      );
    }
    sb.add(
      new THREE.SphereGeometry(0.026, 18, 14),
      noseM,
      0,
      -0.01,
      0.118,
      0,
      0,
      0,
      [0.85, 1, 1.1],
    );
    for (const s of [-1, 1])
      sb.add(new THREE.SphereGeometry(0.012, 12, 8), noseM, s * 0.018, -0.02, 0.116);
  });

  return { body, torso, headG, rArm, lArm, thumb, refreshText: () => redraw(apronT, drawApron) };
}
