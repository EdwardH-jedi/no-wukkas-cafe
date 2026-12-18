// VR entry (vr.html): the café room, the VR bar props, two hands and the frame loop. With a headset
// (WebXR immersive-vr) the hands are the controllers; without one it is a desktop preview with
// simulated hands, and ?auto=1 lets the bot play the whole loop. docs/VR-PLAN.md has the plan.

import '@fontsource/bowlby-one/400.css';
import '@fontsource/figtree/600.css';
import '@fontsource/figtree/800.css';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { VRButton } from 'three/addons/webxr/VRButton.js';
import { consumeFrame, createClock, STEP, tickStep } from '../core/clock';
import { createVrBar, emptyVrBarInput, stepVrBar, type VrBarEvent } from '../core/vrBar';
import { PITCHER_MILK } from '../sim/latte/pitcher';
import { buildCafe } from '../world/cafe';
import { CT } from '../world/layout';
import { createBoard } from './board';
import type { HandSide, VrContext, VrHand, VrSystem } from './context';
import { createGrabber, type Grabbable } from './grab';
import { createXrInput } from './input';
import { buildVrProps, GRAB_POINT, JUG_SPOUT, VR_LAYOUT } from './props';
import { createBot, createSimHands, type Bot } from './simHands';
import { VR_SYSTEMS } from './systems';

const SLIDE_SPEED = 0.9; // m/s at full stick

function handModel(side: HandSide): THREE.Object3D {
  const g = new THREE.Group();
  const colour = side === 'left' ? '#5d8fd6' : '#e08a4a';
  const mat = new THREE.MeshStandardMaterial({ color: colour, roughness: 0.6 });
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.03, 0.075), mat);
  palm.position.set(0, -0.005, 0.005);
  const finger = new THREE.Mesh(new THREE.SphereGeometry(0.009, 10, 8), mat);
  finger.position.set(0, -0.02, -0.07);
  g.add(palm, finger);
  return g;
}

export async function startVr(): Promise<void> {
  const params = new URLSearchParams(location.search);
  await Promise.race([
    document.fonts.load('400 40px "Bowlby One"'),
    new Promise((r) => setTimeout(r, 1500)), // cosmetic only
  ]).catch(() => undefined);

  const canvas = document.getElementById('gl') as HTMLCanvasElement;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = false; // VR budget (docs/VR-PLAN.md §3)
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType('local-floor');
  renderer.xr.setFramebufferScaleFactor(1);
  renderer.xr.setFoveation(1);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#1d1611');
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new RoomEnvironment();
  scene.environment = pmrem.fromScene(envScene, 0.04).texture;
  scene.environmentIntensity = 0.42;
  envScene.dispose();
  pmrem.dispose();

  const cafe = buildCafe(scene);
  void document.fonts.ready.then(() => cafe.refreshText());
  const props = buildVrProps(scene);
  const board = createBoard(VR_LAYOUT.board);
  scene.add(board.mesh);

  const rig = new THREE.Group();
  rig.position.copy(VR_LAYOUT.stand);
  scene.add(rig);
  const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.02, 60);
  // Desktop preview: a step back so the whole bar is in view (the headset overrides this pose).
  camera.position.set(0.15, 1.85, 0.75);
  rig.add(camera);
  camera.lookAt(-0.75, 1.3, -0.9);
  const listener = new THREE.AudioListener();
  camera.add(listener);

  // Hands: XR controllers while presenting, simulated hands otherwise.
  const xr = createXrInput(renderer, rig, handModel);
  const sim = createSimHands(scene, handModel);
  const hands: VrHand[] = [...sim];
  const useHands = (list: readonly VrHand[]): void => {
    hands.length = 0;
    hands.push(...list);
    for (const h of sim) h.grip.visible = list === sim;
  };

  // Grabbables and their snap zones.
  const items: Grabbable[] = [
    {
      id: 'portafilter',
      obj: props.portafilter,
      grabPoint: GRAB_POINT.portafilter,
      zones: [
        { spot: 'grinder', pos: VR_LAYOUT.grinderFork, yaw: 0, radius: 0.08 },
        { spot: 'group', pos: VR_LAYOUT.groupLock, yaw: 0, radius: 0.08 },
      ],
      home: { pos: VR_LAYOUT.grinderFork, yaw: 0, spot: 'grinder' },
      spot: 'grinder',
      heldBy: null,
      offset: new THREE.Matrix4(),
    },
    {
      id: 'cup',
      obj: props.cup,
      grabPoint: GRAB_POINT.cup,
      zones: [
        { spot: 'group', pos: VR_LAYOUT.cupUnderGroup, yaw: 0, radius: 0.07 },
        { spot: 'pass', pos: VR_LAYOUT.pass, yaw: 0, radius: 0.12 },
      ],
      home: { pos: VR_LAYOUT.cupHome, yaw: 0, spot: 'bench' },
      spot: 'bench',
      heldBy: null,
      offset: new THREE.Matrix4(),
    },
    {
      id: 'jug',
      obj: props.jug,
      grabPoint: GRAB_POINT.jug,
      zones: [],
      home: { pos: VR_LAYOUT.jugHome, yaw: Math.PI, spot: 'bench' },
      spot: 'bench',
      heldBy: null,
      offset: new THREE.Matrix4(),
    },
  ];
  const grabber = createGrabber(items, props.buttons);
  grabber.resetAll();
  const cupItem = items[1] as Grabbable;
  const jugItem = items[2] as Grabbable;
  const pfItem = items[0] as Grabbable;

  const bar = createVrBar();
  const input = emptyVrBarInput();
  const clock = createClock();
  const listeners: ((e: VrBarEvent) => void)[] = [];
  const systems: VrSystem[] = [];

  const ctx: VrContext = {
    renderer,
    scene,
    camera,
    rig,
    listener,
    hands,
    bar,
    onBarEvent: (cb) => listeners.push(cb),
    anchors: {
      counterTopY: CT,
      orderPanel: new THREE.Vector3(0.45, 1.45, -1.0),
      customerSpot: new THREE.Vector3(-0.15, 0, -1.68),
    },
    addSystem: (s) => systems.push(s),
  };
  for (const make of VR_SYSTEMS) systems.push(make(ctx));

  // Jug pose relative to the cup → the bar's JugPose (reused every step).
  const jugPose = {
    dx: 0,
    dy: 0,
    dz: 0,
    cupYaw: 0,
    surfaceDrop: 0,
    tilt: 0,
    milk: 1,
    milkFull: PITCHER_MILK,
  };
  const rimW = new THREE.Vector3();
  const spoutW = new THREE.Vector3();
  const sDir = new THREE.Vector3();
  const uDir = new THREE.Vector3();
  const fDir = new THREE.Vector3();
  function readJug(): typeof jugPose | null {
    if (!jugItem.heldBy) return null;
    props.cupRim(rimW);
    props.jug.updateMatrixWorld();
    spoutW.copy(JUG_SPOUT).applyMatrix4(props.jug.matrixWorld);
    jugPose.dx = spoutW.x - rimW.x;
    jugPose.dy = spoutW.y - rimW.y;
    jugPose.dz = spoutW.z - rimW.z;
    fDir.set(0, 0, -1).applyQuaternion(props.cup.quaternion);
    jugPose.cupYaw = Math.atan2(-fDir.x, -fDir.z);
    jugPose.surfaceDrop = props.surfaceDrop(bar);
    sDir.set(1, 0, 0).applyQuaternion(props.jug.quaternion);
    uDir.set(0, 1, 0).applyQuaternion(props.jug.quaternion);
    jugPose.tilt = Math.atan2(-sDir.y, uDir.y);
    return jugPose;
  }

  let bot: Bot | null = params.get('auto') === '1' ? createBot(sim, grabber, bar, props) : null;
  let lastResets = 0;
  let pouringBuzz = 0;

  function fixedStep(): void {
    bot?.step(STEP);
    grabber.update(hands);
    input.portafilterAt = pfItem.spot;
    input.cupAt = cupItem.spot;
    input.grindHeld = grabber.pressed.has('grind');
    input.brewPressed = input.brewPressed || grabber.justPressed.has('brew');
    input.resetPressed = input.resetPressed || grabber.justPressed.has('reset');
    input.jug = readJug();
    stepVrBar(bar, input, STEP);
    input.brewPressed = false;
    input.resetPressed = false;
    tickStep(clock);
    for (const e of bar.events) {
      for (const cb of listeners) cb(e);
      if (e.type === 'served') hands.forEach((h) => h.pulse(0.8, 120));
    }
    bar.events.length = 0;
    if (bar.resets !== lastResets) {
      lastResets = bar.resets;
      grabber.resetAll();
    }
  }

  let last = performance.now();
  renderer.setAnimationLoop((now) => {
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    if (renderer.xr.isPresenting) {
      xr.poll();
      // Slide along the counter with either stick.
      let sx = 0;
      for (const h of hands) if (Math.abs(h.stick.x) > 0.2) sx = h.stick.x;
      rig.position.x = THREE.MathUtils.clamp(
        rig.position.x + sx * SLIDE_SPEED * dt,
        VR_LAYOUT.slide[0],
        VR_LAYOUT.slide[1],
      );
    }
    const steps = consumeFrame(clock, dt);
    for (let i = 0; i < steps; i++) fixedStep();
    // Rumble the jug hand with the stream (cosmetic).
    pouringBuzz += dt;
    if (bar.stream.flow > 0 && pouringBuzz > 0.05 && jugItem.heldBy) {
      pouringBuzz = 0;
      hands.find((h) => h.side === jugItem.heldBy)?.pulse(0.08 + 0.25 * bar.stream.flow, 60);
    }
    props.update(bar, grabber.pressed, clock.time);
    board.update(bar, dt);
    for (const s of systems) s.update(dt, clock.time);
    renderer.render(scene, camera);
  });

  renderer.xr.addEventListener('sessionstart', () => {
    bot = null;
    useHands(xr.hands);
    void listener.context.resume();
  });
  renderer.xr.addEventListener('sessionend', () => useHands(sim));

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  const status = document.getElementById('vr-status');
  const btn = VRButton.createButton(renderer, {
    optionalFeatures: ['local-floor', 'bounded-floor'],
  });
  document.body.appendChild(btn);
  if (status)
    status.textContent = navigator.xr
      ? 'Put the headset on and press ENTER VR. Without one, add ?auto=1 to watch the bot make a flat white.'
      : 'No WebXR here: open this page in the Quest Browser over HTTPS (npm run dev:vr). Add ?auto=1 to watch the bot.';

  if (import.meta.env.DEV)
    (window as unknown as { __vr: unknown }).__vr = {
      bar,
      hands,
      grabber,
      get bot() {
        return bot;
      },
      drawCalls: () => renderer.info.render.calls,
    };
}

void startVr();
