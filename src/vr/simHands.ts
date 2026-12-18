// Desktop preview hands, and the ?auto=1 bot that plays the whole loop with them: grind, lock in,
// cup under, brew, pour Gaz's demo heart through the same jug mapping a real hand goes through,
// serve. It exercises grab.ts and the bar exactly as a headset would (squeeze, poke, release), so
// it doubles as the headless smoke test and the screenshot source. Steps in fixed STEPs.

import * as THREE from 'three';
import { PITCHER_MILK } from '../sim/latte/pitcher';
import type { PourInput } from '../sim/latte/field';
import { createVrDemoPour, stepVrDemoPour, type VrDemoPour } from '../sim/vr/demoPour';
import { pourToJug, type JugPose } from '../sim/vr/pourPose';
import { VR_RIM, type VrBar } from '../core/vrBar';
import type { HandSide, VrHand } from './context';
import type { Grabber, Grabbable, PropId, SnapZone } from './grab';
import { TIP_OFFSET } from './input';
import { JUG_SPOUT, VR_LAYOUT, type PokeButton } from './props';

export interface SimHand extends VrHand {
  /** Recompute the fingertip after moving the grip. */
  sync(): void;
}

export function createSimHands(
  scene: THREE.Scene,
  model: (side: HandSide) => THREE.Object3D,
): SimHand[] {
  const make = (side: HandSide, x: number): SimHand => {
    const grip = new THREE.Group();
    grip.add(model(side));
    grip.position.set(VR_LAYOUT.stand.x + x, 1.2, VR_LAYOUT.stand.z - 0.2);
    scene.add(grip);
    const h: SimHand = {
      side,
      connected: true,
      grip,
      tip: new THREE.Vector3(),
      trigger: 0,
      squeeze: 0,
      stick: { x: 0, y: 0 },
      pulse: () => undefined,
      sync() {
        grip.updateMatrixWorld();
        h.tip.copy(TIP_OFFSET).applyMatrix4(grip.matrixWorld);
      },
    };
    h.sync();
    return h;
  };
  return [make('left', -0.22), make('right', 0.22)];
}

interface Pose {
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
}

/** One bot task: returns true once it's finished. */
type Task = (dt: number) => boolean;

export interface Bot {
  /** Advance one fixed step (before the grabber and the bar step). */
  step(dt: number): void;
  done: boolean;
  /** Name of the task running now (debug). */
  current: string;
}

export function createBot(
  hands: SimHand[],
  grabber: Grabber,
  bar: Readonly<VrBar>,
  props: {
    cupRim(out: THREE.Vector3): THREE.Vector3;
    surfaceDrop(b: Readonly<VrBar>): number;
    buttons: PokeButton[];
  },
): Bot {
  const [L, R] = hands as [SimHand, SimHand];
  const item = (id: PropId): Grabbable => grabber.items.find((i) => i.id === id) as Grabbable;
  const zone = (id: PropId, spot: string): SnapZone =>
    item(id).zones.find((z) => z.spot === spot) as SnapZone;
  const button = (id: PokeButton['id']): PokeButton =>
    props.buttons.find((b) => b.id === id) as PokeButton;
  const up = new THREE.Vector3(0, 1, 0);
  const ident = new THREE.Quaternion();
  const tmpM = new THREE.Matrix4();
  const tmpM2 = new THREE.Matrix4();
  const tmpS = new THREE.Vector3(1, 1, 1);
  const rest = (h: SimHand): Pose => ({
    pos: new THREE.Vector3(
      VR_LAYOUT.stand.x + (h === L ? -0.25 : 0.25),
      1.02,
      VR_LAYOUT.stand.z - 0.22,
    ),
    quat: new THREE.Quaternion(),
  });

  /** Grip pose that puts the fingertip on a button, pointing into it. */
  const pokePose = (b: PokeButton, depth: number): Pose => {
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), b.normal);
    const tip = b.pos.clone().addScaledVector(b.normal, -depth);
    return { pos: tip.sub(TIP_OFFSET.clone().applyQuaternion(quat)), quat };
  };
  /** Grip pose at a prop's grab point. */
  const grabPose = (id: PropId): Pose => {
    const it = item(id);
    it.obj.updateMatrixWorld();
    return { pos: it.grabPoint.clone().applyMatrix4(it.obj.matrixWorld), quat: ident.clone() };
  };
  /** Grip pose that puts the prop the hand holds at `pos` with heading `yaw` (and `quat` if given). */
  const carryPose = (h: SimHand, id: PropId, pos: THREE.Vector3, q: THREE.Quaternion): Pose => {
    tmpM.compose(pos, q, tmpS);
    tmpM2.copy(item(id).offset).invert();
    tmpM.multiply(tmpM2);
    const out: Pose = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
    tmpM.decompose(out.pos, out.quat, new THREE.Vector3());
    void h;
    return out;
  };

  const move = (h: SimHand, target: () => Pose, secs: number): Task => {
    let t = 0;
    let from: Pose | null = null;
    let to: Pose | null = null;
    return (dt) => {
      if (!from) {
        from = { pos: h.grip.position.clone(), quat: h.grip.quaternion.clone() };
        to = target();
      }
      t = Math.min(1, t + dt / secs);
      const u = t * t * (3 - 2 * t);
      h.grip.position.lerpVectors(from.pos, (to as Pose).pos, u);
      h.grip.quaternion.slerpQuaternions(from.quat, (to as Pose).quat, u);
      h.sync();
      return t >= 1;
    };
  };
  const set =
    (fn: () => void): Task =>
    () => {
      fn();
      return true;
    };
  const wait = (secs: number): Task => {
    let t = 0;
    return (dt) => (t += dt) >= secs;
  };
  const until =
    (cond: () => boolean): Task =>
    () =>
      cond();
  const squeeze = (h: SimHand, v: number): Task => set(() => (h.squeeze = v));

  const pourSpot = new THREE.Vector3(VR_LAYOUT.stand.x - 0.05, 1.12, VR_LAYOUT.stand.z - 0.3);
  const cupQuat = new THREE.Quaternion().setFromAxisAngle(up, 0.3);
  const demo: VrDemoPour = createVrDemoPour();
  const stream: PourInput = { x: 0, y: 0, height: 7, flow: 0 };
  const jp: JugPose = {
    dx: 0,
    dy: 0,
    dz: 0,
    cupYaw: 0,
    surfaceDrop: 0,
    tilt: 0,
    milk: 1,
    milkFull: 1,
  };
  const rim = new THREE.Vector3();
  const qYaw = new THREE.Quaternion().setFromAxisAngle(up, Math.PI); // spout faces -x (toward the cup)
  const qTilt = new THREE.Quaternion();
  const zAxis = new THREE.Vector3(0, 0, 1);
  /** Jug pose for the demo's stream right now. */
  const jugPoseFor = (s: PourInput): Pose => {
    props.cupRim(rim);
    pourToJug(s, VR_RIM, 0.3, props.surfaceDrop(bar), bar.jugMilk, PITCHER_MILK, jp);
    qTilt.setFromAxisAngle(zAxis, -jp.tilt);
    const quat = qYaw.clone().multiply(qTilt);
    const spout = rim.clone().add(new THREE.Vector3(jp.dx, jp.dy, jp.dz));
    return { pos: spout.sub(JUG_SPOUT.clone().applyQuaternion(quat)), quat };
  };
  const pour: Task = () => {
    stepVrDemoPour(demo, stream);
    const j = jugPoseFor(stream);
    const p = carryPose(R, 'jug', j.pos, j.quat);
    R.grip.position.copy(p.pos);
    R.grip.quaternion.copy(p.quat);
    R.sync();
    return demo.done;
  };

  const tasks: [string, Task][] = [
    ['look', wait(0.6)],
    ['grind: reach', move(L, () => pokePose(button('grind'), -0.01), 0.7)],
    ['grind: hold', move(L, () => pokePose(button('grind'), 0.008), 0.15)],
    ['grind: dosing', until(() => bar.espresso.dose >= 18.9)],
    ['grind: let go', move(L, () => rest(L), 0.6)],
    ['portafilter: reach', move(R, () => grabPose('portafilter'), 0.8)],
    ['portafilter: grab', squeeze(R, 1)],
    [
      'portafilter: lock',
      move(
        R,
        () => carryPose(R, 'portafilter', zone('portafilter', 'group').pos, new THREE.Quaternion()),
        1.0,
      ),
    ],
    ['portafilter: release', squeeze(R, 0)],
    ['portafilter: hand back', move(R, () => rest(R), 0.5)],
    ['cup: reach', move(L, () => grabPose('cup'), 0.7)],
    ['cup: grab', squeeze(L, 1)],
    [
      'cup: under group',
      move(L, () => carryPose(L, 'cup', zone('cup', 'group').pos, new THREE.Quaternion()), 0.9),
    ],
    ['cup: release', squeeze(L, 0)],
    ['brew: reach', move(L, () => pokePose(button('brew'), -0.01), 0.5)],
    ['brew: press', move(L, () => pokePose(button('brew'), 0.008), 0.12)],
    ['brew: let go', move(L, () => pokePose(button('brew'), -0.07), 0.2)],
    ['brew: timing', until(() => bar.espresso.shotTime >= 27.5)],
    ['brew: stop', move(L, () => pokePose(button('brew'), 0.008), 0.08)],
    ['brew: stopped', until(() => !bar.espresso.extracting)],
    ['brew: away', move(L, () => grabPose('cup'), 0.5)],
    ['cup: grab again', squeeze(L, 1)],
    ['cup: to pour spot', move(L, () => carryPose(L, 'cup', pourSpot, cupQuat), 0.9)],
    ['jug: reach', move(R, () => grabPose('jug'), 0.8)],
    ['jug: grab', squeeze(R, 1)],
    [
      'jug: over the cup',
      move(
        R,
        () =>
          carryPose(
            R,
            'jug',
            jugPoseFor({ ...stream, x: 0.1, y: -0.3, height: 7, flow: 0 }).pos,
            jugPoseFor({ x: 0, y: 0, height: 7, flow: 0 }).quat,
          ),
        0.9,
      ),
    ],
    ['pour', pour],
    [
      'jug: back',
      move(
        R,
        () => carryPose(R, 'jug', VR_LAYOUT.jugHome.clone().setY(VR_LAYOUT.jugHome.y + 0.02), qYaw),
        0.8,
      ),
    ],
    ['jug: put down', squeeze(R, 0)],
    [
      'serve: to pass',
      move(L, () => carryPose(L, 'cup', zone('cup', 'pass').pos, new THREE.Quaternion()), 1.1),
    ],
    ['serve: release', squeeze(L, 0)],
    ['hands: rest', move(L, () => rest(L), 0.6)],
    ['hands: rest', move(R, () => rest(R), 0.6)],
  ];
  let i = 0;
  const bot: Bot = {
    done: false,
    current: tasks[0]?.[0] ?? '',
    step(dt) {
      const t = tasks[i];
      if (!t) {
        bot.done = true;
        return;
      }
      bot.current = t[0];
      if (t[1](dt)) i++;
    },
  };
  return bot;
}
