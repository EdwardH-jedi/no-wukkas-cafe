import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { atlasUVs, metreUVs, reflectRoom, StaticBuilder, std } from '../../src/world/util';

describe('StaticBuilder', () => {
  it('merges plain paints that shine alike into one vertex-coloured mesh', () => {
    const b = new StaticBuilder();
    b.box(1, 1, 1, std({ color: '#ff0000', roughness: 0.7 }), 0, 0, 0);
    b.box(1, 1, 1, std({ color: '#0000ff', roughness: 0.8 }), 2, 0, 0);
    b.box(1, 1, 1, std({ color: '#cccccc', roughness: 0.3, metalness: 0.9 }), 4, 0, 0);
    const root = new THREE.Group();
    const meshes = b.build(root, true, true);
    expect(meshes).toHaveLength(2); // matt paint, shiny metal
    const colour = meshes[0]!.geometry.getAttribute('color');
    expect(colour.count).toBe(48); // both matt boxes survived the merge, corners still shared
    expect(meshes[0]!.geometry.index?.count).toBe(72);
    expect([colour.getX(0), colour.getZ(0)]).toEqual([1, 0]);
    expect([colour.getX(47), colour.getZ(47)]).toEqual([0, 1]);
  });

  it('splits a paint by zone, so a part of the room out of view can be culled', () => {
    const b = new StaticBuilder();
    const paint = std({ color: '#ff0000' });
    for (const x of [-3, 3, 4]) b.box(1, 1, 1, paint, x, 0, 0);
    const meshes = b.build(new THREE.Group(), false, false, (x) => (x < 0 ? 0 : 1));
    expect(meshes.map((m) => m.geometry.index?.count)).toEqual([36, 72]);
    meshes.forEach((m) => m.geometry.computeBoundingBox());
    expect(meshes[0]!.geometry.boundingBox!.max.x).toBeLessThan(0);
    expect(meshes[1]!.geometry.boundingBox!.min.x).toBeGreaterThan(0);
  });

  it('keeps textured, see-through and unlit materials on their own meshes', () => {
    const b = new StaticBuilder();
    const map = new THREE.Texture();
    const own = [
      std({ map }),
      std({ transparent: true, opacity: 0.5 }),
      new THREE.MeshBasicMaterial({ color: '#fff' }),
    ];
    for (const m of own) b.box(1, 1, 1, m, 0, 0, 0);
    b.box(1, 1, 1, std({ color: '#123456' }), 0, 0, 0);
    b.box(1, 1, 1, std({ color: '#654321', side: THREE.DoubleSide }), 0, 0, 0); // not culled
    const meshes = b.build(new THREE.Group(), false, false);
    expect(meshes.map((m) => m.material).filter((m) => own.includes(m as never))).toEqual(own);
    expect(meshes).toHaveLength(5);
  });
});

describe('UV helpers', () => {
  it('metreUVs keeps the texture scale on every face of a box', () => {
    const uv = metreUVs(new THREE.BoxGeometry(5, 0.06, 0.8), 5, 0.06, 0.8).getAttribute('uv');
    const max = (from: number): [number, number] => {
      const idx = [0, 1, 2, 3].map((i) => from + i);
      return [Math.max(...idx.map((i) => uv.getX(i))), Math.max(...idx.map((i) => uv.getY(i)))];
    };
    const near = (got: [number, number], want: [number, number]): void =>
      got.forEach((v, i) => expect(v).toBeCloseTo(want[i] as number, 5));
    near(max(8), [5, 0.8]); // top: w × d
    near(max(16), [5, 0.06]); // front edge: w × h, not the whole texture squashed into 6 cm
  });

  it('atlasUVs maps a plane onto its picture, canvas y running down', () => {
    const uv = atlasUVs(new THREE.PlaneGeometry(1, 1), [100, 0, 50, 25], [200, 100]).getAttribute(
      'uv',
    );
    expect([uv.getX(0), uv.getY(0)]).toEqual([0.5, 1]); // top left
    expect([uv.getX(3), uv.getY(3)]).toEqual([0.75, 0.75]); // bottom right
  });
});

describe('reflectRoom', () => {
  it('gives the room to metal and glass only: matt surfaces are lit by the fill light', () => {
    const env = new THREE.Texture();
    const root = new THREE.Group();
    const [steel, glass, wood] = [
      std({ metalness: 0.85, roughness: 0.25 }),
      std({ transparent: true, roughness: 0.05 }),
      std({ roughness: 0.5 }),
    ];
    for (const m of [steel!, glass!, wood!]) root.add(new THREE.Mesh(new THREE.BoxGeometry(), m));
    reflectRoom(root, env);
    expect([steel!.envMap, glass!.envMap, wood!.envMap]).toEqual([env, env, null]);
  });
});
