import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng, type Rng } from '../core/rng';

/** Cosmetic randomness for textures/props, still seeded so the café looks the same every run. */
export const decoRng: Rng = createRng(0xcafe);

export type Draw2D = (g: CanvasRenderingContext2D, w: number, h: number) => void;

export function canvasTexture(
  w: number,
  h: number,
  draw: Draw2D,
  repeat?: [number, number],
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  return t;
}

/** Redraw a canvas texture in place (e.g. once web fonts have loaded). */
export function redraw(t: THREE.CanvasTexture, draw: Draw2D): void {
  const c = t.image as HTMLCanvasElement;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  g.clearRect(0, 0, c.width, c.height);
  draw(g, c.width, c.height);
  t.needsUpdate = true;
}

export function std(p: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0, ...p });
}

/** Give what shines a room to reflect. Looking the room up is the dearest part of drawing a pixel,
 *  so matt surfaces, where it hardly shows, go without: the fill light in cafe.ts stands in. */
export function reflectRoom(root: THREE.Object3D, env: THREE.Texture): void {
  root.traverse((o) => {
    const m = o instanceof THREE.Mesh ? (o.material as THREE.Material) : null;
    if (!(m instanceof THREE.MeshStandardMaterial)) return;
    if (m.metalness < 0.4 && m.roughness > 0.15) return;
    m.envMap = env;
    m.envMapIntensity = 0.42;
  });
}

const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpE = new THREE.Euler();
const tmpS = new THREE.Vector3();
const tmpP = new THREE.Vector3();

/** Plain paint: untextured, opaque and not glowing, so its colour can be baked into the vertices
 *  and the geometry can share a mesh with other colours. */
const isPaint = (m: THREE.Material): m is THREE.MeshStandardMaterial =>
  m instanceof THREE.MeshStandardMaterial &&
  !m.map &&
  !m.transparent &&
  !m.vertexColors &&
  m.emissive.getHex() === 0;

/** Every vertex of `g` in one colour. */
export function bakeColour(g: THREE.BufferGeometry, c: THREE.Color): void {
  const n = g.getAttribute('position').count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(col, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
}

/** Box UVs in metres instead of 0–1 per face, so a texture keeps its scale on every side. */
export function metreUVs(g: THREE.BoxGeometry, w: number, h: number, d: number): THREE.BoxGeometry {
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  // Face order: ±x, ±y, ±z, four vertices each.
  const size = [
    [d, h],
    [d, h],
    [w, d],
    [w, d],
    [w, h],
    [w, h],
  ] as const;
  for (let i = 0; i < uv.count; i++) {
    const [su, sv] = size[Math.floor(i / 4)] as readonly [number, number];
    uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  }
  return g;
}

/** Point a plane's UVs at one picture of an atlas: (x, y, w, h) in canvas pixels, y down. */
export function atlasUVs<T extends THREE.BufferGeometry>(
  g: T,
  [x, y, w, h]: readonly [number, number, number, number],
  [tw, th]: readonly [number, number],
): T {
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, (x + uv.getX(i) * w) / tw, 1 - (y + (1 - uv.getY(i)) * h) / th);
  return g;
}

/** Give a geometry without an index a plain one, so it merges with the indexed rest. Shared corners
 *  stay shared: several times fewer vertices to draw than a merge of loose triangles. */
export function indexed(g: THREE.BufferGeometry): THREE.BufferGeometry {
  if (!g.index) g.setIndex(Array.from({ length: g.getAttribute('position').count }, (_, i) => i));
  return g;
}

/**
 * Collects static geometry in world space and merges it per material, so the whole café costs
 * one draw call per material instead of one per prop (AGENTS.md §7). Plain paints go further: any
 * colours that shine alike (roughness to the nearest quarter, metal or not, one- or two-sided)
 * share one mesh.
 */
export class StaticBuilder {
  private groups = new Map<THREE.Material, THREE.BufferGeometry[]>();

  /** Takes `geo` over (it's moved into place and disposed after the merge): one per call. */
  add(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x = 0,
    y = 0,
    z = 0,
    rx = 0,
    ry = 0,
    rz = 0,
    s: [number, number, number] = [1, 1, 1],
  ): void {
    tmpE.set(rx, ry, rz);
    tmpQ.setFromEuler(tmpE);
    tmpM.compose(tmpP.set(x, y, z), tmpQ, tmpS.set(s[0], s[1], s[2]));
    const g = indexed(geo).applyMatrix4(tmpM);
    if (!g.getAttribute('uv')) {
      g.setAttribute(
        'uv',
        new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count * 2), 2),
      );
    }
    let list = this.groups.get(mat);
    if (!list) {
      list = [];
      this.groups.set(mat, list);
    }
    list.push(g);
  }

  box(
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    ry = 0,
  ): void {
    this.add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, 0, ry);
  }

  cyl(
    rt: number,
    rb: number,
    h: number,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    seg = 18,
  ): void {
    this.add(new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y, z);
  }

  /** `zone` splits the paints by where a piece stands (its centre), so a part of the room that's out
   *  of view is skipped whole instead of drawn with the rest. */
  build(
    parent: THREE.Object3D,
    cast: boolean,
    receive: boolean,
    zone: (x: number, z: number) => number = () => 0,
  ): THREE.Mesh[] {
    const out: THREE.Mesh[] = [];
    const meshes = new Map<THREE.Material, THREE.BufferGeometry[]>();
    const paints = new Map<string, THREE.Material>();
    for (const [mat, list] of this.groups) {
      if (!isPaint(mat)) {
        meshes.set(mat, list);
        continue;
      }
      const roughness = Math.round(mat.roughness * 4) / 4;
      const metalness = mat.metalness > 0.45 ? 0.85 : 0;
      for (const g of list) {
        bakeColour(g, mat.color);
        g.computeBoundingBox();
        const c = (g.boundingBox as THREE.Box3).getCenter(tmpP);
        const key = `${roughness}|${metalness}|${mat.side}|${zone(c.x, c.z)}`;
        let shared = paints.get(key);
        if (!shared) {
          shared = std({ roughness, metalness, side: mat.side, vertexColors: true });
          paints.set(key, shared);
          meshes.set(shared, []);
        }
        (meshes.get(shared) as THREE.BufferGeometry[]).push(g);
      }
    }
    for (const [mat, list] of meshes) {
      const merged = mergeGeometries(list, false);
      list.forEach((g) => g.dispose());
      if (!merged) continue;
      const m = new THREE.Mesh(merged, mat);
      m.castShadow = cast;
      m.receiveShadow = receive;
      m.matrixAutoUpdate = false;
      parent.add(m);
      out.push(m);
    }
    this.groups.clear();
    return out;
  }
}

/** Dispose every geometry, material and texture under `root`. */
export function disposeTree(root: THREE.Object3D): void {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const mats = Array.isArray(mesh.material)
      ? mesh.material
      : mesh.material
        ? [mesh.material]
        : [];
    for (const m of mats) {
      for (const v of Object.values(m)) if (v instanceof THREE.Texture) v.dispose();
      m.dispose();
    }
  });
}
