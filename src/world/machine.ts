// The espresso machine and the grinder: the station's fixed gear. Geometry only; station.ts poses
// what moves (the grinder's buzz, the shot light) and owns the portafilter, cup and jug. Where the
// hands work is fixed by LAYOUT and station.ts: the group heads sit at x ±0.2, z +0.27, the wand's
// tip and the hot-water spout hang where WAND_TIP and WATER_TAP say.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { LAYOUT } from './layout';
import { atlasUVs, canvasTexture, redraw, StaticBuilder, std, type Draw2D } from './util';

export interface Machine {
  grinder: THREE.Group;
  /** Ground coffee falling from the chute (shown while grinding). */
  groundsStream: THREE.Mesh;
  /** The pump light beside the left group's buttons. */
  shotLight: THREE.MeshStandardMaterial;
  /** Redraw the name plate once web fonts are ready (AGENTS.md §8). */
  refreshText(): void;
}

export const steel = (): THREE.MeshStandardMaterial =>
  std({ color: '#c7ccd1', metalness: 0.9, roughness: 0.25 });

const ATLAS = [1024, 512] as const;
const GAUGE = [0, 0, 256, 256] as const;
const PLATE = [256, 0, 256, 96] as const;
const BEANS = [512, 0, 512, 256] as const;
const SPLASH = [0, 256, 1024, 256] as const;

/** Gauge dial, name plate, roasted beans and the brushed splashback, on one sheet. */
const drawPanel: Draw2D = (g) => {
  g.fillStyle = '#f4f1ea';
  g.fillRect(0, 0, 256, 256);
  g.translate(128, 128);
  g.lineCap = 'butt';
  g.strokeStyle = '#74a98c';
  g.lineWidth = 12;
  g.beginPath();
  g.arc(0, 0, 92, -Math.PI * 0.62, -Math.PI * 0.2);
  g.stroke();
  g.strokeStyle = '#b33a2e';
  g.beginPath();
  g.arc(0, 0, 92, -Math.PI * 0.2, Math.PI * 0.2);
  g.stroke();
  g.strokeStyle = '#2a2420';
  for (let i = 0; i <= 14; i++) {
    const a = Math.PI * (0.8 + (i / 14) * 1.4);
    const long = i % 2 === 0;
    g.lineWidth = long ? 5 : 3;
    g.beginPath();
    g.moveTo(Math.cos(a) * 104, Math.sin(a) * 104);
    g.lineTo(Math.cos(a) * (long ? 78 : 90), Math.sin(a) * (long ? 78 : 90));
    g.stroke();
  }
  g.fillStyle = '#2a2420';
  g.font = '600 24px Figtree, sans-serif';
  g.textAlign = 'center';
  g.fillText('bar', 0, 62);
  g.strokeStyle = '#1a1512';
  g.lineWidth = 8;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(-14, 16);
  g.lineTo(52, -58);
  g.stroke();
  g.beginPath();
  g.arc(0, 0, 13, 0, 7);
  g.fill();
  g.setTransform(1, 0, 0, 1, 0, 0);

  g.fillStyle = '#1d2a25';
  g.fillRect(256, 0, 256, 96);
  g.strokeStyle = '#e6c27a';
  g.lineWidth = 4;
  g.strokeRect(264, 8, 240, 80);
  g.fillStyle = '#f0d08c';
  g.font = '400 34px "Bowlby One", "Arial Black", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('No Wukkas', 384, 50, 216);

  // Fixed scatters below (no RNG needed): golden-angle steps over the cell.
  g.fillStyle = '#1f0f06';
  g.fillRect(512, 0, 512, 256);
  g.save();
  g.beginPath();
  g.rect(512, 0, 512, 256);
  g.clip();
  for (let i = 0; i < 1100; i++) {
    g.save();
    g.translate(512 + ((i * 197.3) % 512), (i * 61.7) % 256);
    g.scale(1, 1.4); // the hopper is wider round than tall
    g.rotate(i * 2.4);
    g.fillStyle = ['#54290f', '#6a3b1b', '#43210e'][i % 3] as string;
    g.beginPath();
    g.ellipse(0, 0, 8.5, 5.6, 0, 0, 7);
    g.fill();
    g.strokeStyle = '#1c0d05';
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(-7, 0);
    g.quadraticCurveTo(0, 2.4, 7, 0);
    g.stroke();
    g.restore();
  }
  g.restore();

  // Brushed steel: dim under the hood and behind the group heads, bright where the lamp gets in.
  const fall = g.createLinearGradient(0, 256, 0, 512);
  fall.addColorStop(0, '#4c4e50');
  fall.addColorStop(0.3, '#858889');
  fall.addColorStop(0.72, '#a9acac');
  fall.addColorStop(1, '#757877');
  g.fillStyle = fall;
  g.fillRect(0, 256, 1024, 256);
  for (let i = 0; i < 420; i++) {
    g.fillStyle = i % 2 ? 'rgba(255,255,255,.07)' : 'rgba(30,32,34,.07)';
    g.fillRect((i * 331.7) % 1024, 256 + ((i * 61.7) % 256), 120 + ((i * 47) % 400), 1);
  }
  for (const x of [256, 768]) {
    const shade = g.createRadialGradient(x, 330, 10, x, 330, 150);
    shade.addColorStop(0, 'rgba(26,24,24,.5)');
    shade.addColorStop(1, 'rgba(26,24,24,0)');
    g.fillStyle = shade;
    g.fillRect(x - 150, 256, 300, 230);
  }
};

/** A side-on outline (z forward, y up) pulled out to `width` along x, centred, smooth on curves. */
function profile(points: THREE.Shape, width: number): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(points, {
    depth: width,
    bevelEnabled: false,
    curveSegments: 10,
  });
  g.rotateY(-Math.PI / 2);
  g.translate(width / 2, 0, 0);
  return toCreasedNormals(g, 0.6);
}

/** The machine's side: a rounded hood leaning out over the group heads, a splashback set behind. */
const hoodShape = (grow = 0): THREE.Shape => {
  const s = new THREE.Shape();
  const b = -0.25 - grow;
  const f = 0.27 + grow;
  const t = 0.49 + grow;
  s.moveTo(b, 0.31 - grow);
  s.lineTo(b, t - 0.05);
  s.quadraticCurveTo(b, t, b + 0.05, t);
  s.lineTo(f - 0.12, t);
  s.quadraticCurveTo(f - 0.02, t - 0.005, f, t - 0.1);
  s.lineTo(f, 0.33 - grow);
  s.quadraticCurveTo(f, 0.31 - grow, f - 0.02, 0.31 - grow);
  s.closePath();
  return s;
};

const GROUP_PROFILE = [
  [0, 0.15],
  [0.047, 0.15],
  [0.056, 0.156],
  [0.058, 0.162],
  [0.058, 0.186],
  [0.053, 0.194],
  [0.051, 0.2],
  [0.05, 0.224],
  [0.044, 0.24],
  [0.036, 0.252],
  [0.036, 0.315],
] as const;

const lathe = (points: ReadonlyArray<readonly [number, number]>, seg: number) =>
  new THREE.LatheGeometry(
    points.map(([r, y]) => new THREE.Vector2(r, y)),
    seg,
  );

export function buildMachine(root: THREE.Object3D, ceramicM: THREE.Material): Machine {
  const steelM = steel();
  const blackM = std({ color: '#171513', roughness: 0.5 });
  const enamelM = std({ color: '#a8301f', roughness: 0.25 });
  const trayM = std({ color: '#2b2b2b', metalness: 0.7, roughness: 0.5 });
  const brassM = std({ color: '#c9a45c', metalness: 0.85, roughness: 0.25 });
  const panelT = canvasTexture(ATLAS[0], ATLAS[1], drawPanel);
  const panelM = std({ map: panelT, roughness: 0.45 });

  // ------------------------------------------------------------ espresso machine
  const machine = new THREE.Group();
  machine.position.copy(LAYOUT.machine);
  root.add(machine);
  const b = new StaticBuilder();
  // Hood, its two cheeks, the splashback under it and the base.
  b.add(profile(hoodShape(), 0.81), enamelM);
  for (const s of [-1, 1]) b.add(profile(hoodShape(0.008), 0.018), steelM, s * 0.414);
  b.box(0.8, 0.3, 0.43, steelM, 0, 0.18, -0.03);
  b.box(0.81, 0.006, 0.006, brassM, 0, 0.318, 0.271);
  for (const x of [-0.404, 0.404]) b.box(0.012, 0.28, 0.44, blackM, x, 0.18, -0.03);
  b.add(atlasUVs(new THREE.PlaneGeometry(0.79, 0.3), SPLASH, ATLAS), panelM, 0, 0.18, 0.1853);
  // Seams and screws on the splashback.
  for (const x of [-0.1, 0.1]) b.box(0.002, 0.26, 0.002, blackM, x, 0.18, 0.1855);
  for (const x of [-0.37, -0.12, 0.12, 0.37])
    for (const y of [0.065, 0.285])
      b.add(new THREE.CylinderGeometry(0.005, 0.005, 0.003, 12), steelM, x, y, 0.186, Math.PI / 2);
  for (const x of [-0.36, 0.36])
    for (const z of [-0.2, 0.36]) b.cyl(0.018, 0.022, 0.02, blackM, x, 0.01, z, 14);

  // Cup shelf: a lipped plate, its gallery rail and the cups warming on it.
  b.add(new RoundedBoxGeometry(0.74, 0.012, 0.32, 1, 0.005), steelM, 0, 0.496, -0.06);
  for (const x of [-0.35, -0.117, 0.117, 0.35])
    for (const z of [-0.2, 0.08]) b.cyl(0.004, 0.004, 0.05, steelM, x, 0.52, z, 8);
  for (const z of [-0.2, 0.08])
    b.add(new THREE.CylinderGeometry(0.004, 0.004, 0.7, 8), steelM, 0, 0.545, z, 0, 0, Math.PI / 2);
  for (const x of [-0.35, 0.35])
    b.add(new THREE.CylinderGeometry(0.004, 0.004, 0.28, 8), steelM, x, 0.545, -0.06, Math.PI / 2);
  const cup = [
    [0.019, 0],
    [0.03, 0.022],
    [0.037, 0.05],
    [0.027, 0.02],
  ] as const;
  for (let i = 0; i < 7; i++)
    for (const z of [-0.14, -0.045, 0.04]) {
      if ((i * 3 + Math.round(z * 100)) % 5 === 0) continue; // a few are out being used
      const x = -0.285 + i * 0.095;
      b.add(lathe(cup, 12), ceramicM, x, 0.503, z);
      if ((i + (z < -0.1 ? 1 : 0)) % 2 === 0) b.add(lathe(cup, 12), ceramicM, x, 0.529, z);
    }

  // Drip tray with a proper grate.
  b.add(new RoundedBoxGeometry(0.82, 0.026, 0.25, 2, 0.006), steelM, 0, 0.015, 0.3);
  b.box(0.79, 0.002, 0.22, trayM, 0, 0.0285, 0.3);
  for (let i = 0; i < 34; i++) b.box(0.007, 0.004, 0.216, steelM, -0.38 + i * 0.02303, 0.032, 0.3);
  for (const z of [0.23, 0.37]) b.box(0.78, 0.003, 0.006, steelM, 0, 0.0305, z);

  // Group heads: a chrome bell on a neck, bolts round the collar.
  // The middle one sits under the dials, so it has no buttons of its own.
  for (const x of [-0.2, 0, 0.2]) {
    b.add(lathe(GROUP_PROFILE, 30), steelM, x, 0, 0.27);
    b.add(new THREE.TorusGeometry(0.0575, 0.0022, 5, 30), blackM, x, 0.174, 0.27, Math.PI / 2);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      b.cyl(0.005, 0.005, 0.006, trayM, x + Math.sin(a) * 0.042, 0.243, 0.27 + Math.cos(a) * 0.042);
    }
    if (x === 0) continue;
    // Shot buttons over each group.
    b.add(new RoundedBoxGeometry(0.136, 0.034, 0.012, 2, 0.005), blackM, x, 0.362, 0.272);
    for (let i = 0; i < 4; i++)
      b.add(
        new THREE.CylinderGeometry(0.0085, 0.0085, 0.006, 16),
        std({ color: '#efe6d6', roughness: 0.5 }),
        x - 0.02 + i * 0.024,
        0.362,
        0.279,
        Math.PI / 2,
      );
  }
  // Steam wand: ball joint, pipe, rubber grip and tip. Its knob is on the hood beside it.
  const wandLen = Math.hypot(0.25, 0.08);
  const lean = -Math.atan2(0.08, 0.25);
  b.add(new THREE.SphereGeometry(0.016, 18, 12), steelM, 0.45, 0.42, 0.24);
  b.box(0.04, 0.018, 0.018, steelM, 0.43, 0.42, 0.235);
  b.add(new THREE.CylinderGeometry(0.0055, 0.0055, wandLen, 14), steelM, 0.45, 0.295, 0.28, lean);
  b.add(new THREE.CylinderGeometry(0.0095, 0.0095, 0.07, 14), blackM, 0.45, 0.352, 0.262, lean);
  b.add(new THREE.SphereGeometry(0.0072, 14, 10), steelM, 0.45, 0.171, 0.32);
  for (const [x, r] of [
    [0.345, 0.024],
    [-0.345, 0.02],
  ] as const) {
    b.add(new THREE.CylinderGeometry(r, r * 0.92, 0.026, 12), blackM, x, 0.378, 0.284, Math.PI / 2);
    b.add(
      new THREE.CylinderGeometry(r * 0.5, r * 0.5, 0.028, 18),
      brassM,
      x,
      0.378,
      0.285,
      Math.PI / 2,
    );
  }
  // Hot-water spout: from the hood's left corner out over where the long black's cup waits.
  b.add(new THREE.SphereGeometry(0.014, 16, 12), steelM, -0.46, 0.42, 0.24);
  b.box(0.04, 0.016, 0.016, steelM, -0.437, 0.42, 0.235);
  b.add(
    new THREE.CylinderGeometry(0.007, 0.007, 0.195, 14),
    steelM,
    -0.43,
    0.33,
    0.26,
    -Math.atan2(0.04, 0.18),
    0,
    Math.atan2(0.06, 0.18),
  );

  // Dials and the name plate.
  for (const x of [-0.046, 0.046]) {
    b.add(new THREE.CylinderGeometry(0.04, 0.042, 0.012, 32), steelM, x, 0.372, 0.273, Math.PI / 2);
    b.add(atlasUVs(new THREE.CircleGeometry(0.036, 32), GAUGE, ATLAS), panelM, x, 0.372, 0.2796);
  }
  b.add(atlasUVs(new THREE.PlaneGeometry(0.15, 0.056), PLATE, ATLAS), panelM, 0, 0.235, 0.1862);
  b.build(machine, true, true);

  const shotLight = new THREE.MeshStandardMaterial({
    color: '#331100',
    emissive: '#ff8a3a',
    emissiveIntensity: 0,
  });
  const light = new THREE.Mesh(new THREE.SphereGeometry(0.0065, 12, 10), shotLight);
  light.position.set(-0.25, 0.362, 0.278);
  machine.add(light);

  // ------------------------------------------------------------ grinder
  const grinder = new THREE.Group();
  grinder.position.copy(LAYOUT.grinder);
  root.add(grinder);
  const gb = new StaticBuilder();
  const bodyM = std({ color: '#201d1b', roughness: 0.4 });
  gb.add(new RoundedBoxGeometry(0.19, 0.2, 0.2, 3, 0.03), bodyM, 0, 0.25, -0.02);
  gb.add(new RoundedBoxGeometry(0.15, 0.2, 0.15, 2, 0.02), bodyM, 0, 0.1, -0.045);
  gb.add(new RoundedBoxGeometry(0.2, 0.022, 0.3, 2, 0.009), bodyM, 0, 0.011, 0.03);
  gb.add(new RoundedBoxGeometry(0.15, 0.006, 0.11, 1, 0.002), steelM, 0, 0.024, 0.115);
  gb.add(new RoundedBoxGeometry(0.13, 0.1, 0.01, 1, 0.004), steelM, 0, 0.275, 0.081);
  for (const x of [-0.03, 0.03])
    gb.add(
      new THREE.CylinderGeometry(0.011, 0.011, 0.008, 18),
      brassM,
      x,
      0.295,
      0.088,
      Math.PI / 2,
    );
  // Chute, the fork the portafilter rests on, and the grind-size collar.
  gb.add(new THREE.CylinderGeometry(0.026, 0.017, 0.05, 20), blackM, 0, 0.225, 0.135);
  gb.box(0.05, 0.03, 0.06, blackM, 0, 0.24, 0.105);
  for (const s of [-1, 1]) gb.box(0.008, 0.008, 0.09, steelM, s * 0.036, 0.1, 0.07);
  gb.cyl(0.072, 0.078, 0.022, steelM, 0, 0.36, 0, 32);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    gb.box(0.003, 0.014, 0.004, blackM, Math.sin(a) * 0.076, 0.36, Math.cos(a) * 0.076, a);
  }
  gb.cyl(0.109, 0.107, 0.014, blackM, 0, 0.605, 0, 32);
  gb.cyl(0.018, 0.018, 0.02, blackM, 0, 0.621, 0, 18);
  // Beans: a full hopper, the top layer heaped.
  const beanUV = <T extends THREE.BufferGeometry>(g: T): T => atlasUVs(g, BEANS, ATLAS);
  gb.add(beanUV(new THREE.CylinderGeometry(0.089, 0.05, 0.16, 28, 1, true)), panelM, 0, 0.442, 0);
  gb.add(
    beanUV(new THREE.SphereGeometry(0.089, 28, 8, 0, Math.PI * 2, 0, Math.PI / 2)),
    panelM,
    0,
    0.521,
    0,
    0,
    0,
    0,
    [1, 0.22, 1],
  );
  gb.build(grinder, true, true);
  const hopper = new THREE.Mesh(
    new THREE.CylinderGeometry(0.105, 0.056, 0.235, 32, 1, true),
    new THREE.MeshStandardMaterial({
      color: '#d8b48c',
      transparent: true,
      opacity: 0.22,
      roughness: 0.08,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  hopper.position.set(0, 0.484, 0);
  grinder.add(hopper);
  const groundsStream = new THREE.Mesh(
    new THREE.CylinderGeometry(0.004, 0.006, 0.07, 10),
    std({ color: '#4a2a14', roughness: 0.9 }),
  );
  groundsStream.position.set(0, 0.185, 0.14);
  grinder.add(groundsStream);

  return {
    grinder,
    groundsStream,
    shotLight,
    refreshText: () => redraw(panelT, drawPanel),
  };
}
