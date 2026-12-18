// What the hands touch in VR: grinder, machine, portafilter, cup (with the real coffee surface from
// world/coffeeSurface), milk jug, the pass, the buttons and the two streams. Static parts are merged
// per material (AGENTS.md §7); the movable props are plain groups that grab.ts poses. update()
// reads the bar and never writes it (AGENTS.md §4 rule 5).

import * as THREE from 'three';
import { ESPRESSO_FILL, surfaceRadius } from '../sim/latte/field';
import { PITCHER_MILK } from '../sim/latte/pitcher';
import { clamp } from '../sim/math';
import type { VrBar } from '../core/vrBar';
import { createCoffeeSurface } from '../world/coffeeSurface';
import { CT, CUP, LAYOUT, liquidDrop } from '../world/layout';
import { canvasTexture, disposeTree, StaticBuilder, std } from '../world/util';

const GROUP_X = LAYOUT.group.x;
const GROUP_Z = LAYOUT.machine.z + 0.27;

/** Where things sit in the VR bar (metres, world). The player stands behind the counter facing -z. */
export const VR_LAYOUT = {
  /** Player origin on the floor. */
  stand: new THREE.Vector3(-0.95, 0, -0.18),
  /** The rig slides along the counter between these x values (left stick). */
  slide: [-1.6, 0.3] as const,
  grinder: LAYOUT.grinder,
  /** Portafilter basket centre while it sits in the grinder fork. */
  grinderFork: new THREE.Vector3(LAYOUT.grinder.x, CT + 0.15, LAYOUT.grinder.z + 0.15),
  grindButton: new THREE.Vector3(LAYOUT.grinder.x + 0.09, CT + 0.24, LAYOUT.grinder.z + 0.1),
  machine: LAYOUT.machine,
  /** Portafilter basket centre locked in the left group head. */
  groupLock: new THREE.Vector3(GROUP_X, CT + 0.135, GROUP_Z),
  /** Where the espresso leaves the portafilter spouts. */
  spout: new THREE.Vector3(GROUP_X, CT + 0.103, GROUP_Z),
  /** Cup base on the drip tray under the group. */
  cupUnderGroup: new THREE.Vector3(GROUP_X, CT + 0.035, GROUP_Z),
  brewButton: new THREE.Vector3(GROUP_X, CT + 0.34, LAYOUT.machine.z + 0.262),
  cupHome: new THREE.Vector3(-0.98, CT, -0.62),
  jugHome: new THREE.Vector3(-0.62, CT, -0.64),
  /** The café's pour mat doubles as the pass. */
  pass: new THREE.Vector3(LAYOUT.cup.x, LAYOUT.cup.y, LAYOUT.cup.z),
  resetButton: new THREE.Vector3(LAYOUT.cup.x + 0.26, CT + 0.015, -0.62),
  board: new THREE.Vector3(-0.25, 1.98, -1.26),
};

/** Spout tip of the jug, in jug space (spout points along local +x, handle on -x). */
export const JUG_SPOUT = new THREE.Vector3(0.058, 0.118, 0);
/** Where a hand grabs each prop, in prop space. */
export const GRAB_POINT = {
  portafilter: new THREE.Vector3(0, 0, 0.1),
  cup: new THREE.Vector3(0, 0.035, 0),
  jug: new THREE.Vector3(-0.055, 0.06, 0),
};
const CUP_RIM_Y = 0.006 + CUP.height;
const RIM = CUP.rimR - CUP.wall;

export interface PokeButton {
  id: 'grind' | 'brew' | 'reset';
  pos: THREE.Vector3;
  radius: number;
  /** Direction the button face points (it moves in along -normal when pressed). */
  normal: THREE.Vector3;
  cap: THREE.Mesh;
}

export interface VrProps {
  portafilter: THREE.Group;
  cup: THREE.Group;
  jug: THREE.Group;
  buttons: PokeButton[];
  /** World position of the cup's rim centre (after the cup moved this frame). */
  cupRim(out: THREE.Vector3): THREE.Vector3;
  /** How far the coffee sits below the rim right now, m. */
  surfaceDrop(bar: Readonly<VrBar>): number;
  update(bar: Readonly<VrBar>, pressed: ReadonlySet<PokeButton['id']>, now: number): void;
  dispose(): void;
}

function label(text: string, w = 0.09): THREE.Mesh {
  const tex = canvasTexture(256, 64, (g, cw, ch) => {
    g.fillStyle = '#16100c';
    g.fillRect(0, 0, cw, ch);
    g.fillStyle = '#f4ead8';
    g.font = '800 40px Figtree, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, cw / 2, ch / 2 + 2);
  });
  return new THREE.Mesh(
    new THREE.PlaneGeometry(w, w / 4),
    new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }),
  );
}

function makeButton(
  id: PokeButton['id'],
  pos: THREE.Vector3,
  normal: THREE.Vector3,
  colour: string,
  parent: THREE.Object3D,
): PokeButton {
  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.024, 0.018, 24),
    std({ color: colour, roughness: 0.35, emissive: colour, emissiveIntensity: 0.25 }),
  );
  cap.position.copy(pos);
  cap.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
  parent.add(cap);
  const tag = label(id.toUpperCase());
  tag.position.copy(pos).addScaledVector(normal, 0.002);
  if (normal.y > 0.9) {
    tag.rotation.x = -Math.PI / 2;
    tag.position.z += 0.042;
  } else tag.position.y += 0.04;
  parent.add(tag);
  return { id, pos, radius: 0.03, normal, cap };
}

export function buildVrProps(scene: THREE.Scene): VrProps {
  const root = new THREE.Group();
  scene.add(root);
  const steelM = std({ color: '#c7ccd1', metalness: 0.9, roughness: 0.25 });
  const blackM = std({ color: '#161616', roughness: 0.5 });
  const redM = std({ color: '#b33a2e', roughness: 0.4 });
  const ceramicM = std({ color: '#f7f4ee', roughness: 0.22, side: THREE.DoubleSide });

  // ------------------------------------------------------------ static: machine, grinder, pass
  const sb = new StaticBuilder();
  const m = LAYOUT.machine;
  sb.box(0.86, 0.44, 0.5, steelM, m.x, m.y + 0.26, m.z);
  sb.box(0.88, 0.045, 0.52, redM, m.x, m.y + 0.5, m.z);
  sb.box(0.82, 0.03, 0.24, blackM, m.x, m.y + 0.016, m.z + 0.3);
  for (const dx of [-0.2, 0.2]) {
    sb.cyl(0.058, 0.052, 0.08, steelM, m.x + dx, m.y + 0.19, GROUP_Z);
    sb.box(0.12, 0.05, 0.03, blackM, m.x + dx, m.y + 0.36, m.z + 0.255);
  }
  const g = LAYOUT.grinder;
  sb.box(0.2, 0.36, 0.24, blackM, g.x, g.y + 0.18, g.z);
  sb.cyl(
    0.1,
    0.05,
    0.18,
    std({ color: '#3a2a20', roughness: 0.3, transparent: true, opacity: 0.85 }),
    g.x,
    g.y + 0.45,
    g.z,
  );
  sb.box(0.06, 0.05, 0.08, steelM, g.x, g.y + 0.24, g.z + 0.14);
  sb.box(0.1, 0.012, 0.06, steelM, g.x, g.y + 0.115, g.z + 0.16); // fork
  sb.build(root, false, true);
  const p = VR_LAYOUT.pass;
  const passTag = label('PASS', 0.12);
  passTag.rotation.x = -Math.PI / 2;
  passTag.position.set(p.x, p.y + 0.0015, p.z + 0.1);
  root.add(passTag);

  const buttons = [
    makeButton('grind', VR_LAYOUT.grindButton, new THREE.Vector3(0, 0, 1), '#3fa34d', root),
    makeButton('brew', VR_LAYOUT.brewButton, new THREE.Vector3(0, 0, 1), '#e0a526', root),
    makeButton('reset', VR_LAYOUT.resetButton, new THREE.Vector3(0, 1, 0), '#c0392b', root),
  ];

  // ------------------------------------------------------------ portafilter
  const portafilter = new THREE.Group();
  const basket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.03, 0.026, 24, 1, true),
    steelM,
  );
  basket.material.side = THREE.DoubleSide;
  const grounds = new THREE.Mesh(
    new THREE.CircleGeometry(0.033, 24),
    std({ color: '#3b2516', roughness: 1 }),
  );
  grounds.rotation.x = -Math.PI / 2;
  const pfBase = new THREE.Mesh(new THREE.CircleGeometry(0.03, 24), steelM);
  pfBase.rotation.x = Math.PI / 2;
  pfBase.position.y = -0.013;
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.014, 0.13, 12), blackM);
  handle.rotation.x = Math.PI / 2 - 0.12;
  handle.position.set(0, -0.006, 0.1);
  const spouts = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.006, 0.02, 10), steelM);
  spouts.position.y = -0.023;
  portafilter.add(basket, grounds, pfBase, handle, spouts);
  root.add(portafilter);

  // ------------------------------------------------------------ cup (+ the real coffee surface)
  const cup = new THREE.Group();
  const cupWall = new THREE.Mesh(
    new THREE.CylinderGeometry(CUP.rimR, CUP.baseR, CUP.height, 32, 1, true),
    ceramicM,
  );
  cupWall.position.y = 0.006 + CUP.height / 2;
  const cupBase = new THREE.Mesh(new THREE.CircleGeometry(CUP.baseR, 24), ceramicM);
  cupBase.rotation.x = -Math.PI / 2;
  cupBase.position.y = 0.007;
  const cupHandle = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.005, 8, 16, Math.PI), ceramicM);
  cupHandle.rotation.z = -Math.PI / 2;
  cupHandle.position.set(CUP.rimR + 0.002, 0.006 + CUP.height * 0.55, 0);
  const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.006, 32), ceramicM);
  saucer.position.y = 0.003;
  const coffee = createCoffeeSurface();
  cup.add(cupWall, cupBase, cupHandle, saucer, coffee.mesh);
  root.add(cup);

  // ------------------------------------------------------------ jug
  const jug = new THREE.Group();
  const jugBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.045, 0.115, 28, 1, true),
    steelM,
  );
  jugBody.material = steelM.clone();
  jugBody.material.side = THREE.DoubleSide;
  jugBody.position.y = 0.0575;
  const jugBottom = new THREE.Mesh(new THREE.CircleGeometry(0.045, 24), steelM);
  jugBottom.rotation.x = -Math.PI / 2;
  const jugSpout = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.03, 12, 1, true), steelM);
  jugSpout.rotation.z = -Math.PI / 2 - 0.5;
  jugSpout.position.set(0.045, 0.108, 0);
  const jugHandle = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.08, 0.016), blackM);
  jugHandle.position.set(-0.055, 0.06, 0);
  const milkTop = new THREE.Mesh(
    new THREE.CircleGeometry(0.037, 24),
    std({ color: '#f6f1e7', roughness: 0.35 }),
  );
  milkTop.rotation.x = -Math.PI / 2;
  jug.add(jugBody, jugBottom, jugSpout, jugHandle, milkTop);
  root.add(jug);

  // ------------------------------------------------------------ streams (unit cylinders, scaled)
  const streamGeo = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true);
  streamGeo.translate(0, -0.5, 0); // hangs down from its origin
  const espressoStream = new THREE.Mesh(streamGeo, std({ color: '#5a3216', roughness: 0.3 }));
  const milkStream = new THREE.Mesh(streamGeo, std({ color: '#f8f3ea', roughness: 0.3 }));
  espressoStream.visible = milkStream.visible = false;
  root.add(espressoStream, milkStream);

  const tmpA = new THREE.Vector3();
  const tmpB = new THREE.Vector3();

  const surfaceDrop = (bar: Readonly<VrBar>): number => liquidDrop(cupFill(bar));
  function cupFill(bar: Readonly<VrBar>): number {
    if (bar.pour.milkIn > 0) return bar.pour.fill;
    return ESPRESSO_FILL * clamp(bar.cupEspresso / 30);
  }
  function cupRim(out: THREE.Vector3): THREE.Vector3 {
    cup.updateMatrixWorld();
    return out.set(0, CUP_RIM_Y, 0).applyMatrix4(cup.matrixWorld);
  }

  return {
    portafilter,
    cup,
    jug,
    buttons,
    cupRim,
    surfaceDrop,
    update(bar, pressed, now) {
      // Buttons sink when pressed.
      for (const b of buttons)
        b.cap.position.copy(b.pos).addScaledVector(b.normal, pressed.has(b.id) ? -0.006 : 0);
      grounds.visible = bar.espresso.dose > 0.5;
      grounds.position.y = -0.012 + 0.018 * clamp(bar.espresso.dose / 20);

      // Coffee in the cup.
      const fill = cupFill(bar);
      coffee.mesh.visible = fill > 0.01;
      const rs = surfaceRadius(fill) * RIM * 0.985;
      coffee.mesh.scale.set(rs, rs, 1);
      coffee.mesh.position.y = CUP_RIM_Y - liquidDrop(fill);
      if (bar.pour.milkIn > 0) coffee.setFoam(bar.pour.foam, bar.pour.version);
      else coffee.clear();
      coffee.setTone(clamp((fill - ESPRESSO_FILL) / (1 - ESPRESSO_FILL)) * 0.72);
      const s = bar.stream;
      const rsF = surfaceRadius(bar.pour.fill);
      coffee.setImpact(s.x / rsF, s.y / rsF, s.flow, clamp((s.height - 1.1) / 3.5));
      coffee.setTime(now);
      coffee.setGuide(0);

      // Milk left in the jug.
      milkTop.position.y = 0.012 + 0.07 * clamp(bar.jugMilk / PITCHER_MILK);

      // Espresso stream: from the spouts down to whatever is below (cup surface or drip tray).
      espressoStream.visible = bar.espresso.extracting && bar.espresso.shotTime > 4;
      if (espressoStream.visible) {
        const bottom = bar.cupAt === 'group' ? cupRim(tmpA).y - liquidDrop(fill) : CT + 0.03;
        const len = Math.max(0.005, VR_LAYOUT.spout.y - bottom);
        espressoStream.position.copy(VR_LAYOUT.spout);
        espressoStream.scale.set(0.0022, len, 0.0022);
      }

      // Milk stream: straight down from the spout tip to the surface it lands on.
      milkStream.visible = s.flow > 0;
      if (milkStream.visible) {
        jug.updateMatrixWorld();
        tmpA.copy(JUG_SPOUT).applyMatrix4(jug.matrixWorld);
        const rim = cupRim(tmpB);
        const inside = Math.hypot(s.x, s.y) < 1;
        const bottom = inside ? rim.y - liquidDrop(fill) : CT;
        const r = 0.0015 + 0.0035 * s.flow;
        milkStream.position.copy(tmpA);
        milkStream.scale.set(r, Math.max(0.004, tmpA.y - bottom), r);
      }
    },
    dispose() {
      coffee.dispose();
      disposeTree(root);
      root.removeFromParent();
    },
  };
}
