// The café room: built once, merged per material, never touched again. The shell, the counter, the
// lights and what hangs on the walls are here; decor.ts fills the room, prints.ts draws everything
// with words on it, surfaces.ts paints the floor and walls, street.ts the view.
import * as THREE from 'three';
import {
  counterTop,
  cupboards,
  furnish,
  glassM,
  PAINT,
  pastryCabinet,
  pendant,
  plant,
  pourMat,
  wallShelves,
  type Builders,
} from './decor';
import { CT, LAYOUT } from './layout';
import { drawGlow, drawPrints, GLOW, GLOW_PX, PRINT, PRINT_PX } from './prints';
import { drawStreet, STREET, STREET_PX } from './street';
import { drawBlobs, drawBrick, drawFloor, drawTerrazzo, drawTile, tiled } from './surfaces';
import { atlasUVs, canvasTexture, metreUVs, redraw, StaticBuilder, std } from './util';

export interface Cafe {
  /** Redraw text textures once web fonts are ready (AGENTS.md §8). */
  refreshText(): void;
  /** Chairs down for a day's trade, or still up on the tables (before opening). */
  setOpen(open: boolean): void;
  /** Draw the sun's shadows again (they're kept between frames). */
  refreshShadows(): void;
}

const RX = 4.6;
const FZ = -7; // front (street) wall
const BZ = 1.7; // back wall behind the player
const H = 3.3;
const DEPTH = BZ - FZ;
const MID = (BZ + FZ) / 2;
const SILL = 0.75;
const HEAD = H - 0.55; // top of the shop window

/** A flat panel with its UVs in metres. */
const panel = (w: number, h: number): THREE.PlaneGeometry => {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h);
  return g;
};

// ------------------------------------------------------------------ the room

function buildShell(room: StaticBuilder, shell: StaticBuilder): void {
  const floorM = std({ map: tiled(canvasTexture(1024, 1024, drawFloor), 1.8), roughness: 0.5 });
  const brickM = std({ map: tiled(canvasTexture(1024, 1024, drawBrick), 1.9), roughness: 0.95 });
  const tileM = std({ map: tiled(canvasTexture(512, 512, drawTile), 1.2), roughness: 0.22 });
  const plasterM = std({ color: '#e7dcc8', roughness: 1 });
  const ceilingM = std({ color: '#cbbda6', roughness: 1 });

  room.add(panel(RX * 2, DEPTH), floorM, 0, 0, MID, -Math.PI / 2);
  room.add(panel(RX * 2, DEPTH), ceilingM, 0, H, MID, Math.PI / 2);
  room.add(panel(DEPTH, H), brickM, -RX, H / 2, MID, 0, Math.PI / 2);
  room.add(panel(DEPTH, H), plasterM, RX, H / 2, MID, 0, -Math.PI / 2);
  room.add(panel(RX * 2, H), plasterM, 0, H / 2, BZ, 0, Math.PI);
  // Right-hand wall: tiles to elbow height under a timber rail.
  room.add(
    metreUVs(new THREE.BoxGeometry(0.02, 1.2, DEPTH), 0.02, 1.2, DEPTH),
    tileM,
    RX - 0.01,
    0.6,
    MID,
  );
  room.box(0.045, 0.05, DEPTH, PAINT.wood, RX - 0.02, 1.225, MID);
  room.box(0.03, 0.12, DEPTH, PAINT.darkWood, -RX + 0.015, 0.06, MID);
  // Ceiling: boards, beams across, and the air-conditioning duct.
  for (let x = -RX; x < RX; x += 0.28)
    room.box(0.008, 0.004, DEPTH, PAINT.darkWood, x, H - 0.001, MID);
  for (const z of [-6.1, -4.4, -2.7, -1.0])
    room.box(RX * 2, 0.2, 0.13, PAINT.darkWood, 0, H - 0.1, z);
  room.add(
    new THREE.CylinderGeometry(0.17, 0.17, DEPTH, 24),
    PAINT.steel,
    3.3,
    H - 0.42,
    MID,
    Math.PI / 2,
  );
  for (let z = FZ + 0.6; z < BZ; z += 1.1)
    room.add(new THREE.TorusGeometry(0.172, 0.01, 3, 18), PAINT.steel, 3.3, H - 0.42, z);

  // The shopfront, and above and beside it enough wall (out of sight) to keep the low sun out of
  // everywhere but the window.
  shell.box(RX * 2, SILL, 0.2, PAINT.frame, 0, SILL / 2, FZ);
  shell.box(RX * 2, 3.6, 0.2, PAINT.frame, 0, HEAD + 1.8, FZ);
  shell.box(4.4, 7, 0.2, PAINT.frame, -RX - 2.2, 2.5, FZ);
  for (const x of [-RX + 0.25, RX - 0.25]) shell.box(0.5, H, 0.2, PAINT.frame, x, H / 2, FZ);
  for (const x of [-2.2, 0, 1.4, 2.6])
    shell.box(0.08, HEAD - SILL, 0.14, PAINT.frame, x, (HEAD + SILL) / 2, FZ);
  shell.box(RX * 2, 0.05, 0.1, PAINT.frame, 0, 2.3, FZ); // transom
  shell.box(RX * 2, 0.06, 0.06, PAINT.frame, 0, HEAD, FZ + 0.11);
  shell.box(5.6, 0.04, 0.36, PAINT.wood, -1.6, SILL + 0.03, FZ + 0.16); // sill
  for (let x = -3.9; x < 4.3; x += 0.8)
    for (const s of [-1, 1])
      room.box(0.02, 0.5, 0.012, PAINT.cabinet, x + s * 0.3, 0.4, FZ + 0.104);
  // Door: push bar and mat.
  room.add(new THREE.CylinderGeometry(0.014, 0.014, 0.9, 14), PAINT.brass, 1.53, 1.3, FZ + 0.14);
  room.box(1.1, 0.014, 0.65, PAINT.rubber, 2.0, 0.007, FZ + 0.62);
}

function buildCounter(b: Builders): void {
  const { props, blobs } = b;
  const topM = std({ map: tiled(canvasTexture(1024, 1024, drawTerrazzo), 0.45), roughness: 0.3 });
  const top = (w: number, d: number, x: number, y: number, z: number): void =>
    props.add(metreUVs(new THREE.BoxGeometry(w, 0.06, d), w, 0.06, d), topM, x, y, z);
  props.box(5.2, 0.98, 0.66, PAINT.cabinet, -0.2, 0.49, -0.92);
  top(5.3, 0.8, -0.2, CT - 0.03, -0.9);
  props.box(5.2, 0.05, 0.05, PAINT.brass, -0.2, 0.12, -1.27); // the customers' foot rail
  cupboards(props, -2.8, -0.585, 8, 0.65);
  // A tea towel over the edge of a door.
  props.box(0.2, 0.3, 0.01, PAINT.linen, 0.11, 0.78, -0.515);
  for (const x of [0.03, 0.048, 0.172, 0.19])
    props.box(0.008, 0.301, 0.011, PAINT.coral, x, 0.78, -0.515);
  // Return counter on the right, where the pastry cabinet lives.
  props.box(0.7, 0.98, 1.6, PAINT.cabinet, 2.75, 0.49, -0.35);
  top(0.8, 1.7, 2.75, CT - 0.03, -0.35);
  for (const z of [-0.06, 0.36])
    for (const [h, d, y, dz] of [
      [0.07, 0.4, 0.9, 0],
      [0.07, 0.4, 0.16, 0],
      [0.8, 0.07, 0.53, -0.165],
      [0.8, 0.07, 0.53, 0.165],
    ] as const)
      props.box(0.014, h, d, PAINT.cabinet, 2.395, y, z - 0.08 + dz);
  pourMat(b, LAYOUT.cup.x, LAYOUT.cup.z);
  // Knock box between the grinder and the machine.
  props.cyl(0.07, 0.064, 0.12, PAINT.steel, -1.55, CT + 0.06, -0.72, 32);
  props.add(
    new THREE.TorusGeometry(0.07, 0.005, 5, 28),
    PAINT.rubber,
    -1.55,
    CT + 0.12,
    -0.72,
    Math.PI / 2,
  );
  props.cyl(0.064, 0.064, 0.004, PAINT.soil, -1.55, CT + 0.112, -0.72, 28);
  props.add(
    new THREE.CylinderGeometry(0.009, 0.009, 0.132, 14),
    PAINT.rubber,
    -1.55,
    CT + 0.12,
    -0.72,
    0,
    0,
    Math.PI / 2,
  );
  blobs.square(LAYOUT.machine.x, CT, -0.93, 1.06, 0.8);
  blobs.round(-1.55, CT, -0.72, 0.26);
  blobs.square(LAYOUT.grinder.x, CT, LAYOUT.grinder.z + 0.02, 0.36, 0.42);
  // Back bench and shelves behind the player.
  props.box(4.2, 0.9, 0.6, PAINT.darkWood, -0.3, 0.45, 1.3);
  top(4.3, 0.65, -0.3, 0.92, 1.3);
}

/** Frames and boards on the walls, the neon and the window lettering. */
function hangPictures(b: Builders, printM: THREE.Material, glowM: THREE.Material): void {
  const { quiet, glow } = b;
  const right = (
    r: (typeof PRINT)[keyof typeof PRINT],
    y: number,
    z: number,
    w: number,
    frame: THREE.Material,
  ): void => {
    const h = (w * r[3]) / r[2];
    quiet.box(0.026, h + 0.07, w + 0.07, frame, RX - 0.013, y, z);
    const g = atlasUVs(new THREE.PlaneGeometry(w, h), r, PRINT_PX);
    quiet.add(g, printM, RX - 0.0275, y, z, 0, -Math.PI / 2);
  };
  right(PRINT.board, 1.8, -5.55, 1.45, PAINT.wood);
  right(PRINT.banksia, 1.86, -2.5, 0.58, PAINT.wood);
  right(PRINT.anatomy, 1.72, -1.78, 0.5, PAINT.iron);
  right(PRINT.poster, 1.92, -0.92, 0.78, PAINT.wood);
  // The menu hangs over the brick, with a picture light.
  quiet.box(0.03, 1.5, 2.4, PAINT.darkWood, -RX + 0.03, 2.0, -2.6);
  quiet.add(
    atlasUVs(new THREE.PlaneGeometry(2.4, 1.5), PRINT.menu, PRINT_PX),
    printM,
    -RX + 0.047,
    2.0,
    -2.6,
    0,
    Math.PI / 2,
  );
  quiet.add(
    new THREE.CylinderGeometry(0.018, 0.018, 1.1, 14),
    PAINT.brass,
    -RX + 0.2,
    2.86,
    -2.6,
    Math.PI / 2,
  );
  for (const s of [-0.4, 0.4]) quiet.box(0.2, 0.012, 0.012, PAINT.brass, -RX + 0.1, 2.86, -2.6 + s);
  wallShelves(b, RX, -3.8, (which, x, y, z, w, h) =>
    quiet.add(
      atlasUVs(new THREE.PlaneGeometry(w, h), which ? PRINT.labelB : PRINT.labelA, PRINT_PX),
      printM,
      x,
      y,
      z,
      0,
      -Math.PI / 2,
    ),
  );
  glow.add(
    atlasUVs(new THREE.PlaneGeometry(2.8, 0.7), GLOW.neon, GLOW_PX),
    glowM,
    -0.8,
    H - 0.3,
    FZ + 0.16,
  );
  glow.add(
    atlasUVs(new THREE.PlaneGeometry(1.7, 0.425), GLOW.window, GLOW_PX),
    glowM,
    -3.15,
    1.95,
    FZ + 0.03,
  );
}

export function buildCafe(scene: THREE.Scene): Cafe {
  const room = new StaticBuilder(); // receives shadows
  const shell = new StaticBuilder(); // the shopfront: casts them too
  const chairsUp = new StaticBuilder();
  const chairsDown = new StaticBuilder();
  const ground = new StaticBuilder();
  const blobM = new THREE.MeshBasicMaterial({
    map: canvasTexture(256, 128, drawBlobs),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  });
  const blob =
    (cell: 0 | 1) =>
    (x: number, y: number, z: number, w: number, d = w) =>
      ground.add(
        atlasUVs(new THREE.PlaneGeometry(w, d), [cell * 128, 0, 128, 128], [256, 128]),
        blobM,
        x,
        y + 0.0015,
        z,
        -Math.PI / 2,
      );
  const b: Builders = {
    props: new StaticBuilder(),
    quiet: new StaticBuilder(),
    glass: new StaticBuilder(),
    glow: new StaticBuilder(),
    blobs: { round: (x, y, z, d) => blob(0)(x, y, z, d), square: blob(1) },
  };

  buildShell(room, shell);
  buildCounter(b);
  counterTop(b);
  const cabinet = new StaticBuilder(); // on its own: out of view from the machine and the till
  pastryCabinet({ ...b, props: cabinet }, 2.75, -0.35);
  furnish(b, chairsUp, chairsDown);
  for (const [x, z, s] of [
    [-4.1, -6.35, 1.45],
    [4.1, -6.35, 1.25],
    [-4.1, 0.9, 1.5],
    [4.05, -2.2, 1.1],
  ] as const)
    plant(b, x, z, s);
  // Window bench and its stools.
  b.props.box(5.4, 0.045, 0.4, PAINT.wood, -1.6, 1.0, FZ + 0.4);
  for (const x of [-3.5, -2.1, -0.9, 0.5]) {
    b.props.cyl(0.16, 0.15, 0.035, PAINT.wood, x, 0.7, FZ + 0.82, 24);
    for (let k = 0; k < 4; k++) {
      const a = Math.PI / 4 + (k * Math.PI) / 2;
      const leg = new THREE.CylinderGeometry(0.011, 0.011, 0.7, 8).rotateX(0.13);
      b.props.add(
        leg.rotateY(a + Math.PI),
        PAINT.iron,
        x + Math.sin(a) * 0.14,
        0.345,
        FZ + 0.82 + Math.cos(a) * 0.14,
      );
    }
    b.blobs.round(x, 0, FZ + 0.82, 0.6);
  }

  const printT = canvasTexture(PRINT_PX[0], PRINT_PX[1], drawPrints);
  printT.anisotropy = 8;
  const glowT = canvasTexture(GLOW_PX[0], GLOW_PX[1], drawGlow);
  hangPictures(
    b,
    std({ map: printT, roughness: 0.9 }),
    new THREE.MeshBasicMaterial({
      map: glowT,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
  );

  // The shop window, and the street behind it.
  b.glass.add(
    new THREE.PlaneGeometry(RX * 2 - 1, HEAD - SILL),
    glassM,
    0,
    (HEAD + SILL) / 2,
    FZ + 0.02,
  );
  const street = new THREE.Mesh(
    new THREE.PlaneGeometry(STREET.width, STREET.top - STREET.bottom),
    new THREE.MeshBasicMaterial({
      map: canvasTexture(STREET_PX[0], STREET_PX[1], drawStreet),
      toneMapped: false,
    }),
  );
  street.position.set(0, (STREET.top + STREET.bottom) / 2, FZ - 5);
  scene.add(street);

  // ---------------------------------------------------------------- light
  // Three lamps, lit by one light in the middle: every light is paid for at every pixel.
  for (const x of [-1.5, 1.1]) pendant(b, x, H, -0.75);
  const lamps = new THREE.PointLight('#ffc98a', 5, 0, 2);
  lamps.position.copy(pendant(b, -0.2, H, -0.75));
  scene.add(lamps);
  scene.add(new THREE.HemisphereLight('#fff1dc', '#6a4c38', 0.62));
  // What the room itself gives back, brightest from above and behind the player (fitted to the
  // environment map that only the shiny things still reflect: reflectRoom).
  const fill = new THREE.HemisphereLight('#ffffff', '#808080', 2.6);
  fill.position.set(0.1, 0.75, 0.66);
  scene.add(fill);
  // Early sun, low over the terraces: it comes in through the shop window and lies across the floor.
  const sun = new THREE.DirectionalLight('#ffcd94', 6);
  sun.target.position.set(0, 1.5, -2.6);
  const el = 0.225;
  const az = 0.5;
  sun.position
    .set(-Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el))
    .multiplyScalar(13)
    .add(sun.target.position);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, {
    left: -6,
    right: 6,
    top: 3.2,
    bottom: -3.2,
    near: 1,
    far: 24,
  });
  // Only what stands still casts in the sun (station.ts's moving parts don't), so its shadows are
  // drawn once and again when the chairs come down, not every frame.
  sun.shadow.autoUpdate = false;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);
  const work = new THREE.SpotLight('#fff0dc', 6.5, 4, 0.75, 0.6, 2);
  work.position.set(-0.6, 2.6, 0.4);
  work.target.position.set(-0.8, CT, -0.8);
  scene.add(work, work.target);

  // Merged meshes all sit at the origin, so three.js can't sort them front to back. Drawing the far
  // things last (renderOrder) lets what stands in front hide them before they're lit: the walls and
  // floor fill the screen, and most of it is behind something.
  const behind = (order: number, meshes: THREE.Mesh[]): THREE.Mesh[] => {
    for (const m of meshes) m.renderOrder = order;
    return meshes;
  };
  street.renderOrder = 3;
  behind(2, [
    ...room.build(scene, false, true),
    ...shell.build(scene, true, true),
    ...ground.build(scene, false, false),
  ]);
  /** The customers' floor, the counter, and what stands either side of the player. */
  const zone = (x: number, z: number): number => (z < -1.4 ? 0 : x > 1.6 ? 1 : x < -2.4 ? 2 : 3);
  behind(1, [
    ...b.props.build(scene, true, true, zone),
    ...b.quiet.build(scene, false, true, zone),
    ...cabinet.build(scene, true, true),
  ]);
  b.glass.build(scene, false, false);
  b.glow.build(scene, false, false);
  const up = behind(1, chairsUp.build(scene, true, true));
  const down = behind(1, chairsDown.build(scene, true, true));
  const refreshShadows = (): void => {
    sun.shadow.needsUpdate = true;
  };
  let isOpen: boolean | null = null;
  const setOpen = (open: boolean): void => {
    if (open === isOpen) return;
    isOpen = open;
    for (const m of up) m.visible = !open;
    for (const m of down) m.visible = open;
    refreshShadows();
  };
  setOpen(false);

  return {
    refreshText() {
      redraw(printT, drawPrints);
      redraw(glowT, drawGlow);
    },
    setOpen,
    refreshShadows,
  };
}
