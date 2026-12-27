// What fills the café room: tables and chairs, plants, the pastry cabinet, shelves, the bits and
// pieces on the counter, the pendants. Static geometry only, added to the builders cafe.ts merges.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CT, POUR_MAT } from './layout';
import { decoRng as R, StaticBuilder, std } from './util';

export const PAINT = {
  frame: std({ color: '#2b3f38', roughness: 0.5 }),
  cabinet: std({ color: '#39594c', roughness: 0.5 }),
  wood: std({ color: '#8a5f3b', roughness: 0.5 }),
  darkWood: std({ color: '#4a3324', roughness: 0.5 }),
  brass: std({ color: '#c9a45c', metalness: 0.85, roughness: 0.25 }),
  steel: std({ color: '#b9bec2', metalness: 0.85, roughness: 0.25 }),
  iron: std({ color: '#22201e', roughness: 0.5 }),
  rubber: std({ color: '#1b1c1e', roughness: 1 }),
  stone: std({ color: '#e9e1d2', roughness: 0.5 }),
  china: std({ color: '#f5f1e8', roughness: 0.25 }),
  coral: std({ color: '#c9563a', roughness: 0.5 }),
  clay: std({ color: '#c4704a', roughness: 0.75 }),
  soil: std({ color: '#33241a', roughness: 1 }),
  cream: std({ color: '#f0e3c8', roughness: 0.75 }),
  linen: std({ color: '#efe7d8', roughness: 1 }),
};

/** Soft dark patches where things meet the floor or the counter: the sun's shadow map can't. */
export interface Blobs {
  round(x: number, y: number, z: number, d: number): void;
  square(x: number, y: number, z: number, w: number, d: number): void;
}

export interface Builders {
  /** Casts and receives shadows. */
  props: StaticBuilder;
  /** Small or overhead things whose shadows nobody would miss (one draw call cheaper each). */
  quiet: StaticBuilder;
  glass: StaticBuilder;
  glow: StaticBuilder;
  blobs: Blobs;
}

export const glassM = std({
  color: '#dcecf0',
  transparent: true,
  opacity: 0.13,
  roughness: 0.05,
  depthWrite: false,
});
/** Lamp light you look straight into: bulbs and the inside of the shades. */
export const bulbM = new THREE.MeshBasicMaterial({ color: '#ffdda0' });

const V2 = (p: ReadonlyArray<readonly [number, number]>): THREE.Vector2[] =>
  p.map(([x, y]) => new THREE.Vector2(x, y));

// ------------------------------------------------------------------ tables

const TABLES: ReadonlyArray<{ x: number; z: number; chairs: readonly number[] }> = [
  // Chair angles keep the way to the door and the queue clear (crowd.ts).
  { x: -2.6, z: -3.4, chairs: [0.5, 0.5 + Math.PI] },
  { x: -0.4, z: -4.3, chairs: [-1.2, -2.7] },
  { x: 3.4, z: -3.6, chairs: [0.3, 0.3 + Math.PI] },
  { x: -2.9, z: -5.5, chairs: [1.4, 1.4 + Math.PI] },
  { x: 1.2, z: -5.7, chairs: [-1.5] },
];

/** A bentwood café chair; its feet at y 0, facing -z. */
function chair(b: StaticBuilder, m: THREE.Matrix4): void {
  const put = (g: THREE.BufferGeometry, mat: THREE.Material, t?: THREE.Matrix4): void => {
    if (t) g.applyMatrix4(t);
    b.add(g.applyMatrix4(m), mat);
  };
  const tube = (p: readonly THREE.Vector3[], r: number, seg = 4): THREE.BufferGeometry =>
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3([...p]), seg, r, 3);
  const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
  put(new THREE.CylinderGeometry(0.185, 0.175, 0.03, 14).translate(0, 0.45, 0), PAINT.coral);
  put(
    new THREE.TorusGeometry(0.14, 0.008, 3, 10).rotateX(Math.PI / 2).translate(0, 0.2, 0),
    PAINT.iron,
  );
  for (const s of [-1, 1]) {
    put(
      tube([v(s * 0.11, 0.44, -0.12), v(s * 0.15, 0.2, -0.16), v(s * 0.17, 0, -0.19)], 0.011),
      PAINT.iron,
    );
    put(
      tube([v(s * 0.11, 0.44, 0.12), v(s * 0.14, 0.2, 0.17), v(s * 0.16, 0, 0.22)], 0.011),
      PAINT.iron,
    );
  }
  // The back: one bent hoop, and a smaller one inside it.
  for (const [w, h, r] of [
    [0.17, 0.43, 0.012],
    [0.095, 0.33, 0.008],
  ] as const)
    put(
      tube(
        [
          v(-w, 0.45, 0.13),
          v(-w, 0.45 + h * 0.6, 0.17),
          v(0, 0.45 + h, 0.2),
          v(w, 0.45 + h * 0.6, 0.17),
          v(w, 0.45, 0.13),
        ],
        r,
        10,
      ),
      PAINT.iron,
    );
}

/** The tables, with the chairs either down for the day or still up on the tops (before opening). */
export function furnish(b: Builders, up: StaticBuilder, down: StaticBuilder): void {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  for (const { x, z, chairs } of TABLES) {
    b.props.cyl(0.4, 0.385, 0.028, PAINT.stone, x, 0.735, z, 28);
    b.props.add(new THREE.TorusGeometry(0.4, 0.009, 3, 28), PAINT.brass, x, 0.735, z, Math.PI / 2);
    b.props.cyl(0.026, 0.032, 0.7, PAINT.iron, x, 0.37, z, 8);
    b.props.cyl(0.06, 0.24, 0.03, PAINT.iron, x, 0.02, z, 18);
    b.blobs.round(x, 0, z, 1.5);
    for (const a of chairs) {
      const pos = new THREE.Vector3(x + Math.sin(a) * 0.5, 0, z + Math.cos(a) * 0.5);
      q.setFromEuler(new THREE.Euler(0, a, 0));
      chair(down, m.compose(pos, q, one));
    }
    // Before opening: turned over, seat on the table top, the back hanging over the edge.
    for (const a of [0.4, 0.4 + Math.PI]) {
      q.setFromEuler(new THREE.Euler(Math.PI, a + Math.PI, 0, 'YXZ'));
      const pos = new THREE.Vector3(x + Math.sin(a) * 0.28, 1.215, z + Math.cos(a) * 0.28);
      chair(up, m.compose(pos, q, one));
    }
  }
}

// ------------------------------------------------------------------ plants

const LEAF = [
  std({ color: '#3d7a50', roughness: 0.5, side: THREE.DoubleSide }),
  std({ color: '#2d6144', roughness: 0.5, side: THREE.DoubleSide }),
  std({ color: '#5b9560', roughness: 0.5, side: THREE.DoubleSide }),
] as const;

/** One leaf, growing up from the origin, arching over toward +z. */
function leaf(len: number, width: number, bend: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(1, 1, 2, 5).translate(0, 0.5, 0);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i);
    const x = p.getX(i) * width * Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.94)) ** 0.8;
    p.setXYZ(i, x, len * (t - bend * 0.35 * t * t), len * bend * t * t + Math.abs(x) * 0.3);
  }
  g.computeVertexNormals();
  return g;
}

export function plant(b: Builders, x: number, z: number, s: number): void {
  const pot = [
    [0.1, 0],
    [0.125, 0.01],
    [0.165, 0.3],
    [0.185, 0.3],
    [0.185, 0.35],
    [0.16, 0.35],
    [0.15, 0.31],
  ] as const;
  b.props.add(new THREE.LatheGeometry(V2(pot), 24), PAINT.clay, x, 0, z, 0, 0, 0, [s, s, s]);
  b.props.cyl(0.15 * s, 0.15 * s, 0.01, PAINT.soil, x, 0.315 * s, z, 20);
  b.blobs.round(x, 0, z, 0.75 * s);
  for (let i = 0; i < 17; i++) {
    const k = i / 16;
    const a = i * 2.4;
    const stem = (0.12 + (1 - k) * 0.5 + R.range(0, 0.1)) * s;
    const lean = 0.12 + k * 0.55;
    const sx = x + Math.sin(a) * stem * Math.sin(lean) * 0.8;
    const sz = z + Math.cos(a) * stem * Math.sin(lean) * 0.8;
    const top = 0.31 * s + stem * Math.cos(lean);
    b.props.add(
      new THREE.CylinderGeometry(0.004 * s, 0.006 * s, stem * 1.02, 4, 1, true),
      LEAF[1],
      (x + sx) / 2,
      (0.31 * s + top) / 2,
      (z + sz) / 2,
      Math.cos(a) * lean * 0.8,
      0,
      -Math.sin(a) * lean * 0.8,
    );
    const g = leaf(R.range(0.34, 0.5) * s, R.range(0.17, 0.24) * s, 0.35 + k * 0.6);
    g.rotateX(lean * 0.9).rotateY(a);
    b.props.add(g, LEAF[i % 3] as THREE.Material, sx, top, sz);
  }
}

// ------------------------------------------------------------------ pastry cabinet

/** Lamingtons, Anzac biscuits and croissants behind glass, on the return counter. */
export function pastryCabinet(b: Builders, x: number, z: number): void {
  const { props, glass } = b;
  props.add(new RoundedBoxGeometry(0.7, 0.05, 1.2, 2, 0.012), PAINT.darkWood, x, CT + 0.025, z);
  props.box(0.7, 0.03, 1.2, PAINT.darkWood, x, CT + 0.505, z);
  for (const dx of [-0.335, 0.335])
    for (const dz of [-0.585, 0.585])
      props.box(0.016, 0.45, 0.016, PAINT.brass, x + dx, CT + 0.27, z + dz);
  for (const y of [0.056, 0.27]) props.box(0.62, 0.01, 1.12, PAINT.china, x, CT + y, z);
  glass.box(0.69, 0.44, 1.19, glassM, x, CT + 0.27, z);
  // A strip of warm light under the lid.
  b.glow.box(0.5, 0.006, 1.0, bulbM, x, CT + 0.486, z);

  const choc = std({ color: '#4a2a18', roughness: 0.75 });
  const coconut = std({ color: '#efe6d6', roughness: 1 });
  const oat = std({ color: '#b97a3e', roughness: 1 });
  const crust = std({ color: '#cf8f45', roughness: 0.5 });
  const crustDark = std({ color: '#a8642a', roughness: 0.5 });
  for (let i = 0; i < 10; i++) {
    const lx = x - 0.2 + (i % 2) * 0.12;
    const lz = z - 0.5 + Math.floor(i / 2) * 0.1;
    const ry = R.range(-0.15, 0.15);
    props.add(new RoundedBoxGeometry(0.08, 0.055, 0.07, 1, 0.008), choc, lx, CT + 0.09, lz, 0, ry);
    for (let k = 0; k < 16; k++)
      props.add(
        new THREE.PlaneGeometry(0.008, 0.003).rotateX(-Math.PI / 2),
        coconut,
        lx + R.range(-0.035, 0.035),
        CT + 0.119,
        lz + R.range(-0.03, 0.03),
        0,
        R.range(0, 3),
      );
  }
  for (let i = 0; i < 12; i++)
    props.add(
      new THREE.SphereGeometry(0.042, 11, 3, 0, Math.PI * 2, 0, Math.PI / 2),
      oat,
      x - 0.2 + (i % 3) * 0.1,
      CT + 0.061 + (i >= 9 ? 0.013 : 0),
      z + 0.12 + (Math.floor(i / 3) % 3) * 0.1,
      0,
      i,
      0,
      [1, 0.34, 1],
    );
  for (let i = 0; i < 8; i++) {
    // A croissant: fat segments along an arc, tapering to the tips.
    const cx = x - 0.16 + (i % 2) * 0.2;
    const cz = z - 0.42 + Math.floor(i / 2) * 0.2;
    const turn = R.range(-0.4, 0.4);
    for (let k = -3; k <= 3; k++) {
      const a = turn + k * 0.36;
      props.add(
        new THREE.SphereGeometry(0.034 - Math.abs(k) * 0.0055, 7, 4),
        k % 2 ? crustDark : crust,
        cx + Math.sin(a) * 0.065,
        CT + 0.298,
        cz + Math.cos(a) * 0.065 - 0.05,
        0,
        a,
        0,
        [0.78, 0.9, 1.15],
      );
    }
  }
}

// ------------------------------------------------------------------ counter and shelves

/** Takeaway cups, nested: the bottom one whole, then the rims of the rest up a core. */
function cupStack(b: StaticBuilder, x: number, y: number, z: number, n: number): void {
  const rims = (n - 1) * 0.013;
  b.cyl(0.0385, 0.029, 0.1, PAINT.china, x, y + 0.05, z, 18);
  b.cyl(0.0388, 0.0334, 0.048, PAINT.coral, x, y + 0.0565, z, 18);
  b.add(
    new THREE.CylinderGeometry(0.0375, 0.0375, rims, 14, 1, true),
    PAINT.china,
    x,
    y + 0.1 + rims / 2,
    z,
  );
  for (let i = 0; i < n; i++)
    b.cyl(0.0422, 0.0392, 0.008, PAINT.china, x, y + 0.098 + i * 0.013, z, 14);
}

/** The customers' edge of the counter: card reader, tip jar, takeaway cups, a vase of wattle. */
export function counterTop(b: Builders): void {
  const { props, glass, blobs } = b;
  const Z = -1.12;
  // Card reader on its stand, its screen toward the customer.
  props.cyl(0.045, 0.05, 0.012, PAINT.iron, 0.2, CT + 0.006, Z, 24);
  props.cyl(0.01, 0.01, 0.07, PAINT.iron, 0.2, CT + 0.045, Z, 10);
  props.add(
    new RoundedBoxGeometry(0.078, 0.16, 0.024, 2, 0.01),
    PAINT.iron,
    0.2,
    CT + 0.12,
    Z,
    0.75,
    0,
    0,
  );
  blobs.round(0.2, CT, Z, 0.2);
  // Tip jar: a few coins and a fiver.
  glass.cyl(0.05, 0.046, 0.13, glassM, 0.42, CT + 0.067, Z - 0.02, 24);
  props.add(
    new THREE.TorusGeometry(0.05, 0.003, 4, 20),
    PAINT.steel,
    0.42,
    CT + 0.132,
    Z - 0.02,
    Math.PI / 2,
  );
  for (let i = 0; i < 26; i++)
    props.add(
      new THREE.CylinderGeometry(0.012, 0.012, 0.0025, 7),
      i % 3 ? PAINT.brass : PAINT.steel,
      0.42 + R.range(-0.03, 0.03),
      CT + 0.008 + i * 0.0016,
      Z - 0.02 + R.range(-0.03, 0.03),
      R.range(-0.35, 0.35),
      0,
      R.range(-0.35, 0.35),
    );
  props.add(
    new THREE.PlaneGeometry(0.05, 0.03),
    std({ color: '#c98aa8', roughness: 1, side: THREE.DoubleSide }),
    0.425,
    CT + 0.075,
    Z - 0.02,
    0.5,
    0.6,
    0.9,
  );
  blobs.round(0.42, CT, Z - 0.02, 0.2);
  // Takeaway cups and lids.
  for (const [dx, n] of [
    [0, 9],
    [0.1, 6],
    [0.2, 11],
  ] as const)
    cupStack(props, 1.0 + dx, CT, Z - 0.03, n);
  blobs.square(1.1, CT, Z - 0.03, 0.4, 0.2);
  // Golden wattle in a little bottle.
  const wx = 0.72;
  props.add(
    new THREE.LatheGeometry(
      V2([
        [0, 0],
        [0.03, 0],
        [0.034, 0.01],
        [0.032, 0.06],
        [0.013, 0.085],
        [0.015, 0.11],
      ]),
      20,
    ),
    PAINT.cabinet,
    wx,
    CT,
    Z,
  );
  blobs.round(wx, CT, Z, 0.16);
  const wattle = std({ color: '#f2c230', roughness: 1 });
  for (let i = 0; i < 6; i++) {
    const a = i * 1.1;
    const lean = 0.18 + (i % 3) * 0.13;
    const stem = new THREE.CylinderGeometry(0.0014, 0.002, 0.2, 5).translate(0, 0.1, 0);
    props.add(stem.rotateX(lean).rotateY(a), LEAF[2], wx, CT + 0.09, Z);
    for (let k = 0; k < 9; k++) {
      const t = 0.08 + k * 0.0145;
      const r = Math.sin(lean) * t;
      props.add(
        new THREE.SphereGeometry(R.range(0.006, 0.0095), 5, 3),
        wattle,
        wx + Math.sin(a) * r + R.range(-0.012, 0.012),
        CT + 0.09 + Math.cos(lean) * t,
        Z + Math.cos(a) * r + R.range(-0.012, 0.012),
      );
    }
    props.add(
      leaf(0.09, 0.016, 0.3)
        .rotateX(0.9)
        .rotateY(a + 0.6),
      LEAF[1],
      wx,
      CT + 0.12,
      Z,
    );
  }
}

/** The pour mat: ribbed rubber. The tops of the ribs are where LAYOUT.cup stands. */
export function pourMat(b: Builders, x: number, z: number): void {
  const { w, d } = POUR_MAT;
  b.props.box(w, 0.004, d, PAINT.rubber, x, CT + 0.002, z);
  for (let i = 0; i < Math.floor((w - 0.02) / 0.011); i++)
    b.props.box(0.005, 0.004, d - 0.02, PAINT.rubber, x - w / 2 + 0.014 + i * 0.011, CT + 0.006, z);
  for (const s of [-1, 1]) {
    b.props.box(w, 0.009, 0.007, PAINT.rubber, x, CT + 0.0045, z + s * (d / 2 - 0.0035));
    b.props.box(0.007, 0.009, d, PAINT.rubber, x + s * (w / 2 - 0.0035), CT + 0.0045, z);
  }
  b.blobs.square(x, CT, z, w + 0.07, d + 0.07);
}

/** Two timber shelves on the right-hand wall: coffee to take home, house cups, something green. */
export function wallShelves(
  b: Builders,
  x: number,
  z: number,
  label: (which: 0 | 1, x: number, y: number, z: number, w: number, h: number) => void,
): void {
  const { props } = b;
  for (const y of [1.5, 1.98]) {
    props.box(0.24, 0.032, 1.7, PAINT.wood, x - 0.12, y, z);
    for (const s of [-1, 1]) {
      props.box(0.2, 0.012, 0.018, PAINT.brass, x - 0.11, y - 0.022, z + s * 0.7);
      props.box(0.012, 0.16, 0.018, PAINT.brass, x - 0.008, y - 0.09, z + s * 0.7);
    }
  }
  for (let i = 0; i < 7; i++) {
    const bz = z - 0.72 + i * 0.155;
    const which = i % 2 ? 1 : 0;
    const paper = which ? PAINT.cabinet : PAINT.cream;
    props.add(new RoundedBoxGeometry(0.08, 0.19, 0.12, 1, 0.012), paper, x - 0.12, 1.611, bz);
    props.box(0.014, 0.035, 0.12, paper, x - 0.12, 1.715, bz);
    label(which, x - 0.1605, 1.6, bz, 0.085, 0.108);
  }
  for (let i = 0; i < 6; i++) {
    const cz = z + 0.42 + (i % 3) * 0.14;
    const y = 1.516 + Math.floor(i / 3) * 0.068;
    const cup = i % 2 ? PAINT.china : PAINT.coral;
    props.cyl(0.048, 0.033, 0.066, cup, x - 0.12, y + 0.033, cz, 20);
    props.add(
      new THREE.TorusGeometry(0.018, 0.005, 4, 10),
      cup,
      x - 0.12,
      y + 0.035,
      cz + 0.055,
      0,
      Math.PI / 2,
    );
  }
  for (const [dz, r] of [
    [-0.55, 0.075],
    [0.1, 0.06],
    [0.6, 0.07],
  ] as const) {
    props.cyl(r, r * 0.8, 0.12, dz > 0.3 ? PAINT.china : PAINT.clay, x - 0.12, 2.056, z + dz, 20);
    for (let i = 0; i < 13; i++) {
      const g = leaf(R.range(0.13, 0.24), R.range(0.05, 0.075), R.range(0.5, 1.3));
      g.rotateX(R.range(0.1, 0.9)).rotateY(i * 2.4);
      props.add(g, LEAF[i % 3] as THREE.Material, x - 0.12, 2.11, z + dz);
    }
  }
}

/** Under-bench cupboards on the staff side, `n` doors wide from `x0`, fronts at `z`. */
export function cupboards(b: StaticBuilder, x0: number, z: number, n: number, w: number): void {
  b.box(n * w, 0.09, 0.02, PAINT.iron, x0 + (n * w) / 2, 0.045, z - 0.03);
  for (let i = 0; i < n; i++) {
    const x = x0 + (i + 0.5) * w;
    b.box(w - 0.012, 0.8, 0.02, PAINT.cabinet, x, 0.53, z + 0.008);
    // Shaker frame around a set-in panel.
    for (const s of [-1, 1]) {
      b.box(w - 0.012, 0.07, 0.012, PAINT.cabinet, x, 0.53 + s * 0.365, z + 0.023);
      b.box(0.07, 0.8, 0.012, PAINT.cabinet, x + s * (w / 2 - 0.041), 0.53, z + 0.023);
    }
    b.add(
      new THREE.CylinderGeometry(0.006, 0.006, 0.16, 10),
      PAINT.brass,
      x,
      0.895,
      z + 0.05,
      0,
      0,
      Math.PI / 2,
    );
    for (const s of [-1, 1]) b.box(0.008, 0.008, 0.03, PAINT.brass, x + s * 0.06, 0.895, z + 0.038);
  }
}

// ------------------------------------------------------------------ pendants

/** An enamel dome: bottle green outside, cream and lit inside. Returns where the bulb hangs. */
export function pendant(b: Builders, x: number, ceiling: number, z: number): THREE.Vector3 {
  const y = ceiling - 1.1;
  const dome = [
    [0.03, 0.2],
    [0.045, 0.185],
    [0.06, 0.15],
    [0.13, 0.09],
    [0.185, 0.02],
    [0.19, 0],
  ] as const;
  b.quiet.cyl(0.004, 0.004, 0.9, PAINT.iron, x, ceiling - 0.45, z, 6);
  b.quiet.cyl(0.022, 0.03, 0.05, PAINT.brass, x, y + 0.225, z, 20);
  b.quiet.cyl(0.05, 0.05, 0.02, PAINT.brass, x, ceiling - 0.01, z, 24);
  b.quiet.add(new THREE.LatheGeometry(V2([...dome].reverse()), 24), PAINT.frame, x, y, z);
  b.quiet.add(new THREE.TorusGeometry(0.19, 0.004, 3, 24), PAINT.brass, x, y, z, Math.PI / 2);
  const inner = new THREE.LatheGeometry(
    V2(dome.map(([r, h]) => [r - 0.004, h - 0.004] as const)),
    24,
  );
  b.glow.add(inner, shadeInsideM, x, y, z);
  b.glow.add(new THREE.SphereGeometry(0.04, 12, 7), bulbM, x, y + 0.045, z);
  return new THREE.Vector3(x, y - 0.03, z);
}
const shadeInsideM = new THREE.MeshBasicMaterial({ color: '#d9a866' });
