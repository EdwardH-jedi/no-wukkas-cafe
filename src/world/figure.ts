// The toolkit for building people: bodies lofted through oval rings instead of capsules, limbs that
// taper, and a collector that merges the pieces of one rigid part. wardrobe.ts dresses the
// customers with it, ownerBody.ts builds Gaz; humans.ts and owner.ts pose and animate them.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bakeColour, indexed } from './util';

/** One oval slice of a body: height, half width, half depth, and how far forward it sits. */
export type Ring = readonly [y: number, w: number, d: number, z: number];

const mix = (p: readonly number[], t: number): number => {
  const [a, b, c, d] = p as [number, number, number, number];
  return (
    0.5 *
    (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)
  );
};

/** The oval at height `y`, smooth between the rings (bottom to top). */
function slice(rings: readonly Ring[], y: number): [number, number, number] {
  const last = rings.length - 1;
  let i = 0;
  while (i < last - 1 && y > (rings[i + 1] as Ring)[0]) i++;
  const at = (k: number): Ring => rings[Math.min(last, Math.max(0, k))] as Ring;
  const t = Math.min(1, Math.max(0, (y - at(i)[0]) / (at(i + 1)[0] - at(i)[0])));
  const near = [at(i - 1), at(i), at(i + 1), at(i + 2)];
  return [1, 2, 3].map((k) =>
    mix(
      near.map((r) => r[k] as number),
      t,
    ),
  ) as [number, number, number];
}

export interface Wrap {
  /** Heights it covers. */
  y: readonly [number, number];
  /** The angles it covers at height `y`, radians from dead ahead, +x positive. Default: all round. */
  arc?: (y: number) => readonly [number, number];
  /** Metres off the body: cloth over cloth. */
  off?: number;
  seg?: readonly [number, number];
  /** Angle the texture spans either side of centre (so a print keeps its proportions). */
  print?: number;
}

/** A skin stretched over the rings: a whole torso, or a piece of clothing lying on it. */
export function wrap(rings: readonly Ring[], o: Wrap): THREE.BufferGeometry {
  const [su, sv] = o.seg ?? [28, 16];
  const g = new THREE.PlaneGeometry(1, 1, su, sv);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  const off = o.off ?? 0;
  for (let i = 0; i < p.count; i++) {
    const y = o.y[0] + (p.getY(i) + 0.5) * (o.y[1] - o.y[0]);
    const [a0, a1] = o.arc?.(y) ?? [-Math.PI, Math.PI];
    const a = a0 + (p.getX(i) + 0.5) * (a1 - a0);
    const [w, d, z] = slice(rings, y);
    p.setXYZ(i, Math.sin(a) * (w + off), y, Math.cos(a) * (d + off) + z * Math.max(0, Math.cos(a)));
    if (o.print) uv.setX(i, 0.5 + a / (2 * o.print));
  }
  g.computeVertexNormals();
  return g;
}

const UP = new THREE.Vector3(0, 1, 0);
export type P3 = readonly [number, number, number];

/** A tapering round limb from `a` (radius `ra`) to `b` (radius `rb`). */
export function limb(a: P3, b: P3, ra: number, rb: number, seg = 12): THREE.BufferGeometry {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const dir = to.clone().sub(from);
  const g = new THREE.CylinderGeometry(rb, ra, dir.length(), seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize()));
  return g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
}

export const ball = (r: number, at: P3, s: P3 = [1, 1, 1], seg = 10): THREE.BufferGeometry =>
  new THREE.SphereGeometry(r, seg, Math.ceil(seg * 0.7)).scale(...s).translate(...at);

// Shared by every customer; never disposed with one person.
let bodyMat: THREE.MeshStandardMaterial | null = null;
const material = (): THREE.MeshStandardMaterial =>
  (bodyMat ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }));

const tmpC = new THREE.Color();

/** Pieces of one rigid part of a person, merged into a single vertex-coloured mesh. */
export class Parts {
  private list: THREE.BufferGeometry[] = [];
  put(geo: THREE.BufferGeometry, colour: string): void {
    const g = indexed(geo);
    g.deleteAttribute('uv');
    bakeColour(g, tmpC.set(colour));
    this.list.push(g);
  }
  mesh(): THREE.Mesh {
    const merged = mergeGeometries(this.list, false) as THREE.BufferGeometry;
    this.list.forEach((g) => g.dispose());
    this.list = [];
    return new THREE.Mesh(merged, material());
  }
}

/** A colour, darker or lighter. */
export const shade = (colour: string, k: number): string =>
  `#${new THREE.Color(colour).multiplyScalar(k).getHexString()}`;
