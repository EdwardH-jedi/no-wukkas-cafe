// What each customer wears, from their CustomerLook: the torso with its clothes, and the head with
// hair, hat and glasses. Geometry only (figure.ts); humans.ts animates it.

import * as THREE from 'three';
import type { CustomerLook } from '../data/customers';
import { ball, limb, shade, wrap, type P3, type Parts, type Ring, type Wrap } from './figure';

/** Neck pivot height (before the per-person height scale). */
export const NECK = 1.54;

const HIVIS = '#f36f1c';
const REFLECT = '#dfe4e4';

/** Torso, arms and clothes, feet at y 0. The neck's top is the head's pivot. */
export function dress(p: Parts, look: CustomerLook): void {
  const b = look.build;
  const hivis = look.top === 'hivis';
  const top = hivis ? HIVIS : look.top;
  const outfit = look.outfit ?? 'jumper';
  const body = (
    [
      [0.83, 0.15, 0.106, 0],
      [0.93, 0.158, 0.112, 0],
      [1.06, 0.15, 0.107, 0.004],
      [1.2, 0.163, 0.114, 0.006],
      [1.33, 0.179, 0.116, 0.004],
      [1.42, 0.174, 0.1, 0],
      [1.475, 0.135, 0.08, 0],
      [1.51, 0.074, 0.062, 0],
      [1.535, 0.052, 0.052, 0],
    ] as const
  ).map(([y, w, d, z]): Ring => [y, w * b, d * b, z]);
  const wear = (colour: string, o: Wrap): void => p.put(wrap(body, o), colour);
  /** A panel down the front, `a` radians either side of centre. */
  const front = (a: number) => (): readonly [number, number] => [-a, a];
  /** A V opening from a point at `y0` to `a` radians either side at `y1`. */
  const vee =
    (y0: number, y1: number, a: number) =>
    (y: number): readonly [number, number] => {
      const k = Math.max(0, (y - y0) / (y1 - y0)) * a;
      return [-k, k];
    };

  wear(top, { y: [0.83, 1.535], seg: [28, 26] });
  p.put(limb([0, 1.48, 0], [0, 1.585, 0.004], 0.054, 0.048, 14), look.skin);
  wear(shade(top, 0.8), { y: [0.83, 0.855], off: 0.003, seg: [28, 1] }); // hem

  switch (hivis ? 'hivis' : outfit) {
    case 'hivis':
      for (const y of [1.02, 1.2]) wear(REFLECT, { y: [y, y + 0.042], off: 0.003, seg: [28, 1] });
      for (const s of [-1, 1])
        wear(REFLECT, {
          y: [1.24, 1.5],
          arc: () => [s * 0.72 - 0.15, s * 0.72 + 0.15],
          off: 0.003,
          seg: [3, 10],
        });
      wear('#22314a', { y: [1.3, 1.53], arc: vee(1.3, 1.53, 0.9), off: 0.007, seg: [12, 16] });
      wear(look.skin, { y: [1.4, 1.535], arc: vee(1.4, 1.535, 0.8), off: 0.008, seg: [12, 16] });
      break;
    case 'scrubs':
      wear(shade(top, 0.72), {
        y: [1.31, 1.53],
        arc: vee(1.31, 1.5, 0.75),
        off: 0.006,
        seg: [12, 16],
      });
      wear(look.skin, { y: [1.345, 1.535], arc: vee(1.345, 1.5, 0.62), off: 0.007, seg: [12, 16] });
      wear(shade(top, 0.82), { y: [1.2, 1.29], arc: () => [0.35, 0.95], off: 0.003, seg: [4, 2] }); // pocket
      for (const s of [-1, 1])
        p.put(limb([s * 0.055, 1.49, 0.062], [0, 1.2, 0.128 * b], 0.004, 0.004, 5), '#f0b93c');
      p.put(new THREE.BoxGeometry(0.05, 0.07, 0.005).translate(0, 1.165, 0.126 * b), '#f7f5ef');
      p.put(
        new THREE.BoxGeometry(0.022, 0.026, 0.007).translate(-0.008, 1.17, 0.126 * b),
        '#7fa9b5',
      );
      break;
    case 'cardigan': {
      const blouse = '#f6efe2';
      p.put(
        new THREE.TorusGeometry(0.058, 0.012, 7, 22)
          .rotateX(Math.PI / 2 - 0.12)
          .translate(0, 1.515, 0.004),
        shade(top, 0.78),
      );
      wear(blouse, {
        y: [0.84, 1.5],
        arc: (y) => front(0.12 + Math.max(0, y - 1.15) * 1.6)(),
        off: 0.006,
        seg: [8, 14],
      });
      for (const s of [-1, 1])
        wear(shade(top, 0.78), {
          y: [0.84, 1.5],
          arc: (y) => {
            const a = s * (0.15 + Math.max(0, y - 1.15) * 1.6);
            return [a - 0.05, a + 0.05];
          },
          off: 0.009,
          seg: [2, 14],
        });
      for (const y of [0.92, 1.01, 1.1])
        p.put(ball(0.009, [0.026, y, 0.118 * b], [1, 1, 0.5], 8), '#f1d9a0');
      for (let i = 0; i < 15; i++) {
        const a = -1.1 + (i / 14) * 2.2; // a string of beads
        p.put(
          ball(
            0.0085,
            [Math.sin(a) * 0.075, 1.475 - Math.cos(a) * 0.035, 0.03 + Math.cos(a) * 0.062],
            [1, 1, 1],
            8,
          ),
          '#fbf7ee',
        );
      }
      break;
    }
    case 'blazer':
      wear('#f7f4ee', { y: [1.1, 1.53], arc: vee(1.1, 1.5, 0.7), off: 0.006, seg: [12, 16] });
      wear(look.skin, { y: [1.42, 1.535], arc: vee(1.42, 1.53, 0.62), off: 0.008, seg: [12, 16] });
      for (const s of [-1, 1])
        wear(shade(top, 1.35), {
          y: [1.1, 1.5],
          // Lapels: wide at the chest, narrowing to the button.
          arc: (y) => {
            const a = ((y - 1.1) / 0.4) * 0.7;
            const w = 0.04 + Math.sin(Math.min(1, (y - 1.1) / 0.4) * 2.4) * 0.27;
            return s > 0 ? [a, a + w] : [-a - w, -a];
          },
          off: 0.007,
          seg: [3, 12],
        });
      p.put(ball(0.01, [0, 1.07, 0.121 * b], [1, 1, 0.5], 8), shade(top, 0.5));
      for (const s of [-1, 1])
        wear(shade(top, 0.75), {
          y: [0.95, 0.965],
          arc: () => [s * 0.9 - 0.28, s * 0.9 + 0.28],
          off: 0.004,
          seg: [4, 1],
        });
      break;
    default:
      // A knitted jumper: ribbed neck and hem.
      p.put(
        new THREE.TorusGeometry(0.058, 0.013, 8, 24)
          .rotateX(Math.PI / 2 - 0.12)
          .translate(0, 1.515, 0.004),
        shade(top, 0.88),
      );
      wear(shade(top, 0.88), { y: [0.84, 0.9], off: 0.004, seg: [28, 1] });
  }

  // Arms, hanging relaxed, hands a little forward.
  const bare = !hivis && outfit === 'scrubs';
  for (const s of [-1, 1]) {
    const shoulder: P3 = [s * 0.172 * b, 1.418, 0];
    const elbow: P3 = [s * 0.222 * b, 1.18, -0.012];
    const wrist: P3 = [s * 0.222 * b, 0.96, 0.052];
    p.put(ball(0.0535 * b, shoulder), top);
    if (bare) {
      const mid: P3 = [s * 0.201 * b, 1.28, -0.007];
      p.put(limb(shoulder, mid, 0.054 * b, 0.056 * b), top);
      p.put(limb(mid, elbow, 0.041 * b, 0.038 * b), look.skin);
    } else p.put(limb(shoulder, elbow, 0.053 * b, 0.044 * b), top);
    const fore = bare ? look.skin : top;
    p.put(ball((bare ? 0.038 : 0.044) * b, elbow), fore);
    p.put(limb(elbow, wrist, (bare ? 0.038 : 0.044) * b, (bare ? 0.027 : 0.037) * b), fore);
    if (!bare) {
      const cuff = outfit === 'blazer' ? '#f7f4ee' : shade(top, 0.82);
      p.put(limb([wrist[0], 0.968, 0.05], [wrist[0], 0.945, 0.0565], 0.0385 * b, 0.036 * b), cuff);
    }
    if (hivis)
      p.put(
        limb(
          [s * 0.2185 * b, 1.215, -0.0105],
          [s * 0.2275 * b, 1.18, -0.012],
          0.0478 * b,
          0.0475 * b,
        ),
        REFLECT,
      );
    // Hand: palm, curled fingers, thumb.
    p.put(ball(0.034, [wrist[0], 0.912, 0.064], [0.72, 1.15, 0.95]), look.skin);
    p.put(ball(0.026, [wrist[0] - s * 0.003, 0.876, 0.07], [0.72, 0.95, 1.1]), look.skin);
    p.put(
      limb(
        [wrist[0] - s * 0.012, 0.925, 0.085],
        [wrist[0] - s * 0.02, 0.885, 0.1],
        0.011,
        0.009,
        8,
      ),
      look.skin,
    );
  }

  if (look.bag) {
    const x = 0.212 * b;
    p.put(
      new THREE.BoxGeometry(0.07, 0.25, 0.27).rotateZ(0.06).translate(x + 0.03, 0.93, -0.06),
      look.bag,
    );
    p.put(
      new THREE.BoxGeometry(0.074, 0.012, 0.274).rotateZ(0.06).translate(x + 0.023, 1.05, -0.06),
      shade(look.bag, 0.7),
    );
    for (const z of [-0.12, 0.0])
      p.put(
        limb([x + 0.02, 1.05, z], [0.16 * b, 1.47, z * 0.4 - 0.01], 0.008, 0.008, 6),
        shade(look.bag, 0.7),
      );
  }
}

/** Head oval (the face canvas in humans.ts lies on it), and the hair's outline just off it. */
const SKULL_Y = 1.66;
const HAIR: readonly Ring[] = [
  [1.34, 0.118, 0.1, -0.02],
  [1.46, 0.126, 0.11, -0.01],
  [1.56, 0.128, 0.122, 0],
  [1.65, 0.1255, 0.1305, 0],
  [1.71, 0.117, 0.123, 0],
  [1.76, 0.083, 0.09, 0],
  [1.792, 0.035, 0.038, 0],
  [1.797, 0.004, 0.004, 0],
];

/** Head, hair, hat and glasses, around the neck pivot. */
export function head(p: Parts, look: CustomerLook): void {
  const put = (g: THREE.BufferGeometry, colour: string): void =>
    p.put(g.translate(0, -NECK, 0), colour);
  put(ball(0.118, [0, 0, 0], [0.95, 1.06, 1], 28).translate(0, SKULL_Y, 0), look.skin);
  for (const s of [-1, 1]) {
    put(ball(0.026, [s * 0.112, 1.65, -0.005], [0.5, 1, 0.8]), look.skin);
    put(ball(0.014, [s * 0.1195, 1.65, 0.001], [0.4, 1, 0.8], 8), shade(look.skin, 0.82));
  }
  put(ball(0.02, [0, 1.645, 0.115]), shade(look.skin, 0.96));

  const c = look.hairC;
  /** Hair from a hairline `face` radians either side of centre at height `y`, all round the back;
   *  the inside too, where it hangs clear of the head. */
  const fall = (
    y0: number,
    y1: number,
    face: (y: number) => number,
    off = 0,
    seg: [number, number] = [32, 14],
  ): void => {
    put(wrap(HAIR, { y: [y0, y1], arc: (y) => [face(y), Math.PI * 2 - face(y)], off, seg }), c);
    put(
      wrap(HAIR, {
        y: [y0, y1],
        arc: (y) => [Math.PI * 2 - face(y), face(y)],
        off: off - 0.001,
        seg,
      }),
      shade(c, 0.55),
    );
  };
  /** The top: a cap down to a hairline that dips at the temples. */
  const crown = (line: number, off = 0): void =>
    put(wrap(HAIR, { y: [line, 1.797], off, seg: [36, 10] }), c);
  const temple = (y: number): number => 0.72 + Math.max(0, 1.72 - y) * 4.2;

  switch (look.hair) {
    case 'short':
      crown(1.722);
      fall(1.612, 1.73, (y) => Math.min(1.85, temple(y)), -0.006);
      break;
    case 'pony':
      crown(1.722);
      fall(1.612, 1.73, (y) => Math.min(1.8, temple(y)), -0.006);
      put(ball(0.024, [0, 1.725, -0.125]), '#d8604a'); // the band
      put(limb([0, 1.725, -0.14], [0, 1.66, -0.195], 0.026, 0.036), c);
      put(ball(0.036, [0, 1.66, -0.195]), c);
      put(limb([0, 1.66, -0.195], [0, 1.47, -0.185], 0.036, 0.01), c);
      break;
    case 'curly':
      crown(1.74, -0.004);
      for (let i = 0; i < 46; i++) {
        // Golden-angle steps down the back and sides, stopping at the face.
        const a = i * 2.4;
        const y = 1.8 - (i / 45) * 0.2;
        const k = Math.sqrt(Math.max(0, 1 - ((y - SKULL_Y) / 0.142) ** 2));
        if (Math.cos(a) > 0.42 && y < 1.735) continue;
        put(
          ball(
            0.027 + (i % 3) * 0.004,
            [Math.sin(a) * 0.124 * k, y, Math.cos(a) * 0.124 * k - 0.006],
            [1, 1, 1],
            7,
          ),
          i % 4 ? c : shade(c, 0.93),
        );
      }
      break;
    case 'long':
      crown(1.725, 0.002);
      fall(
        1.35,
        1.735,
        (y) => (y > 1.6 ? Math.min(1.12, temple(y)) : 1.12 + (1.6 - y) * 2.4),
        0.004,
        [32, 22],
      );
      break;
    case 'bob':
      crown(1.725, 0.003);
      fall(1.535, 1.735, (y) => Math.min(1.02, temple(y)), 0.007);
      break;
    default:
      break;
  }

  if (look.hat === 'hardhat') {
    const shell = '#f5d23a';
    put(
      new THREE.SphereGeometry(0.142, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2)
        .scale(1, 0.92, 1.06)
        .translate(0, 1.7, 0),
      shell,
    );
    put(
      new THREE.CylinderGeometry(0.152, 0.156, 0.012, 32)
        .scale(1, 1, 1.08)
        .translate(0, 1.7, 0.006),
      shell,
    );
    put(
      new THREE.CylinderGeometry(0.1, 0.1, 0.01, 24, 1, false, -1.2, 2.4)
        .scale(1.15, 1, 1)
        .translate(0, 1.699, 0.085),
      shell,
    );
    for (const x of [-0.036, 0, 0.036])
      // ridges over the top
      put(
        new THREE.TorusGeometry(0.143, 0.007, 6, 24, Math.PI)
          .rotateY(Math.PI / 2)
          .scale(1, 0.92, 1.05)
          .translate(x, 1.702 - Math.abs(x) * 0.12, 0),
        shade(shell, 0.94),
      );
  } else if (look.hat === 'cap') {
    const cap = look.hatC ?? '#223344';
    put(
      new THREE.SphereGeometry(0.132, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 1.69, 0),
      cap,
    );
    put(new THREE.BoxGeometry(0.15, 0.012, 0.11).translate(0, 1.7, 0.15), shade(cap, 0.8));
  }
  if (look.glasses) {
    for (const s of [-1, 1]) {
      put(
        new THREE.TorusGeometry(0.0265, 0.0034, 8, 28).translate(s * 0.043, 1.675, 0.12),
        '#1a1a1a',
      );
      put(limb([s * 0.069, 1.68, 0.115], [s * 0.113, 1.675, 0.005], 0.003, 0.003, 6), '#1a1a1a');
    }
    put(new THREE.BoxGeometry(0.03, 0.005, 0.005).translate(0, 1.68, 0.122), '#1a1a1a');
  }
  if (look.sunnies) {
    // Pushed up into the hair.
    const up = (g: THREE.BufferGeometry): THREE.BufferGeometry =>
      g.rotateX(-0.85).translate(0, 1.762, 0.092);
    for (const s of [-1, 1]) {
      put(up(ball(0.03, [s * 0.036, 0, 0], [1, 0.72, 0.3], 18)), '#2a211f');
      put(
        up(
          new THREE.TorusGeometry(0.0285, 0.0035, 8, 24)
            .scale(1, 0.74, 1)
            .translate(s * 0.036, 0, 0.002),
        ),
        '#0f0d0c',
      );
    }
    put(up(new THREE.BoxGeometry(0.02, 0.006, 0.006)), '#0f0d0c');
  }
}
