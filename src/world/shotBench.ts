// The shot bench in 3D: a portafilter in the middle and right group heads, the espresso running
// into shot glasses, and the glasses waiting on their tray. Reads the sim's Bench and poses it;
// every glass is an instance, so a full rack costs the same three draws as one glass.

import * as THREE from 'three';
import { extractionLevel } from '../sim/espresso';
import { freshness, PREP_TIME, type Bench } from '../sim/bench';
import { clamp, smoothstep } from '../sim/math';
import { CT, LAYOUT } from './layout';
import { steel } from './machine';
import { reducedMotion } from './motion';
import { disposeTree, StaticBuilder, std } from './util';

/** World x of the bench's group heads (the left one is the hand-pulled shot's). */
export const BENCH_X = [LAYOUT.machine.x, LAYOUT.machine.x + 0.2] as const;
const GROUP_Z = LAYOUT.machine.z + 0.27;
const GLASS_Y = CT + 0.035; // on the drip tray's grate
const PORTA_Y = CT + 0.133;
const GLASS = { r: 0.02, base: 0.016, h: 0.048 };
/** The tray, between the steam wand and the pour mat. */
const TRAY = new THREE.Vector3(-0.42, CT, -0.72);
const MAX_GLASSES = 12;
const FULL_YIELD = 34;

export interface ShotBenchView {
  /** `bench` null: no shift on (the glasses are put away). */
  update(bench: Bench | null, now: number): void;
  dispose(): void;
}

export function buildShotBench(scene: THREE.Scene): ShotBenchView {
  const root = new THREE.Group();
  scene.add(root);
  const steelM = steel();
  const blackM = std({ color: '#141414', roughness: 0.5 });

  // Portafilters: basket, twin spouts, handle toward the barista.
  const portas = BENCH_X.map((x) => {
    const g = new THREE.Group();
    const b = new StaticBuilder();
    const grip = Math.PI / 2 - 0.12;
    b.cyl(0.05, 0.044, 0.03, steelM, 0, 0, 0, 28);
    b.cyl(0.043, 0.03, 0.014, steelM, 0, -0.021, 0, 24);
    b.add(new THREE.CylinderGeometry(0.0115, 0.013, 0.04, 14), steelM, 0, 0.001, 0.066, grip);
    b.add(new THREE.CylinderGeometry(0.0155, 0.0125, 0.12, 16), blackM, 0, -0.008, 0.142, grip);
    for (const s of [-1, 1])
      b.add(new THREE.CylinderGeometry(0.0048, 0.004, 0.02, 10), steelM, s * 0.011, -0.03, 0);
    b.build(g, false, false);
    g.position.set(x, PORTA_Y, GROUP_Z);
    root.add(g);
    return g;
  });

  const tray = new THREE.Group();
  const tb = new StaticBuilder();
  tb.box(0.13, 0.008, 0.19, blackM, 0, 0.004, 0);
  tb.build(tray, false, true);
  tray.position.copy(TRAY);
  root.add(tray);

  // Glasses: shell, coffee, crema.
  const inst = (geo: THREE.BufferGeometry, mat: THREE.Material): THREE.InstancedMesh => {
    const m = new THREE.InstancedMesh(geo, mat, MAX_GLASSES);
    m.frustumCulled = false;
    m.count = 0;
    root.add(m);
    return m;
  };
  const shellG = new THREE.CylinderGeometry(GLASS.r, GLASS.base, GLASS.h, 20, 1, true);
  shellG.translate(0, GLASS.h / 2, 0);
  const shells = inst(
    shellG,
    new THREE.MeshStandardMaterial({
      color: '#e6f1f2',
      transparent: true,
      opacity: 0.34,
      roughness: 0.08,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  shells.renderOrder = 2;
  const coffeeG = new THREE.CylinderGeometry(GLASS.r - 0.0025, GLASS.base - 0.0015, 1, 18);
  coffeeG.translate(0, 0.5, 0);
  const coffee = inst(coffeeG, std({ color: '#2b1207', roughness: 0.35 }));
  const cremaG = new THREE.CylinderGeometry(GLASS.r - 0.002, GLASS.r - 0.0025, 1, 18);
  cremaG.translate(0, 0.5, 0);
  const crema = inst(cremaG, std({ color: '#ffffff', roughness: 0.5 }));
  const streamG = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true);
  streamG.translate(0, -0.5, 0);
  const streams = inst(streamG, std({ color: '#ffffff', roughness: 0.2 }));

  const m = new THREE.Matrix4();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const col = new THREE.Color();
  const DARK = new THREE.Color('#3a1a09');
  const GOLDEN = new THREE.Color('#c98a3c');
  const PALE = new THREE.Color('#dcb878');
  const DEAD = new THREE.Color('#5b3a24');
  let n = 0;

  const glass = (x: number, y: number, z: number, fill: number, tone: THREE.Color): void => {
    if (n >= MAX_GLASSES) return;
    shells.setMatrixAt(n, m.compose(p.set(x, y, z), q, s.set(1, 1, 1)));
    const h = Math.max(0.0001, fill * GLASS.h * 0.72);
    const foam = Math.max(0.0001, fill * 0.007);
    coffee.setMatrixAt(n, m.compose(p.set(x, y + 0.002, z), q, s.set(1, h, 1)));
    crema.setMatrixAt(n, m.compose(p.set(x, y + 0.002 + h, z), q, s.set(1, foam, 1)));
    crema.setColorAt(n, tone);
    n++;
  };

  return {
    update(bench, now) {
      n = 0;
      let st = 0;
      tray.visible = bench !== null;
      const jit = reducedMotion() ? 0 : 1;
      for (let i = 0; i < portas.length; i++) {
        const porta = portas[i] as THREE.Group;
        const g = bench?.groups[i];
        const x = BENCH_X[i] as number;
        // Dosing: the portafilter drops out, comes back up and twists home.
        const k = g?.state === 'prep' ? clamp((g.time * (bench?.prepSpeed ?? 1)) / PREP_TIME) : 1;
        const out = 1 - smoothstep(0.45, 0.85, k) - (k < 0.15 ? 1 - k / 0.15 : 0);
        porta.position.y = PORTA_Y - 0.055 * Math.max(0, out);
        porta.position.z = GROUP_Z + 0.05 * Math.max(0, out);
        porta.rotation.y = 0.45 * (1 - smoothstep(0.8, 1, k)) - 0.12;
        if (!bench || !g || (g.state !== 'pulling' && g.state !== 'rest')) continue;
        if (g.state === 'rest' && (g.grade === 'sour' || g.grade === 'bitter')) continue;
        const e = g.espresso;
        const fill = clamp(e.yield / FULL_YIELD);
        const lvl = extractionLevel(e);
        if (lvl < 0.5) col.lerpColors(DARK, GOLDEN, lvl / 0.5);
        else col.lerpColors(GOLDEN, PALE, (lvl - 0.5) / 0.5);
        const twin = bench.perPull > 1;
        for (const side of twin ? [-1, 1] : [0])
          glass(x + side * 0.021, GLASS_Y, GROUP_Z, fill, col);
        if (g.state === 'pulling' && e.shotTime > 4)
          for (const side of [-1, 1]) {
            const top = PORTA_Y - 0.04;
            const len = top - (GLASS_Y + 0.002 + fill * GLASS.h * 0.72);
            const r = 0.0012 + 0.0004 * Math.sin(now * 40 + side + i) * jit;
            p.set(x + side * (twin ? 0.018 : 0.009), top, GROUP_Z);
            streams.setMatrixAt(st, m.compose(p, q, s.set(r, len, r)));
            streams.setColorAt(st++, col);
          }
      }
      if (bench)
        for (let i = 0; i < bench.rack.length; i++) {
          const shot = bench.rack[i];
          if (!shot) continue;
          col.lerpColors(DEAD, shot.perfect ? PALE : GOLDEN, (freshness(shot) - 0.55) / 0.45);
          const x = TRAY.x + (i % 2 === 0 ? -0.03 : 0.03);
          glass(x, CT + 0.008, TRAY.z + 0.06 - Math.floor(i / 2) * 0.06, 0.95, col);
        }
      for (const mesh of [shells, coffee, crema]) {
        mesh.count = n;
        mesh.instanceMatrix.needsUpdate = true;
      }
      streams.count = st;
      streams.instanceMatrix.needsUpdate = true;
      if (crema.instanceColor) crema.instanceColor.needsUpdate = true;
      if (streams.instanceColor) streams.instanceColor.needsUpdate = true;
    },
    dispose() {
      scene.remove(root);
      disposeTree(root);
    },
  };
}
