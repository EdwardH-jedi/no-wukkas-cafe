// Gaz, the owner. Built from primitives; the face is a small canvas texture redrawn only when
// his mood, mouth or blink changes (CLAUDE.md three.js notes). Poses blend smoothly; gestures
// play on top when he says something.

import * as THREE from 'three';
import type { Gesture, Mood } from '../sim/owner';
import { clamp } from '../sim/math';
import { LAYOUT } from './layout';
import { reducedMotion } from './motion';
import { buildOwnerBody } from './ownerBody';
import { disposeTree } from './util';

interface Pose {
  rShX: number;
  rShZ: number;
  rElb: number;
  lShX: number;
  lShZ: number;
  lElb: number;
  lean: number;
  twist: number;
  shrug: number;
}

const POSES: Record<string, Pose> = {
  crossed: {
    rShX: -0.42,
    rShZ: 0.3,
    rElb: -1.95,
    lShX: -0.48,
    lShZ: -0.3,
    lElb: -1.85,
    lean: 0,
    twist: 0,
    shrug: 0,
  },
  hips: {
    rShX: 0.05,
    rShZ: -0.16,
    rElb: -0.35,
    lShX: 0.05,
    lShZ: 0.16,
    lElb: -0.35,
    lean: -0.02,
    twist: 0,
    shrug: 0,
  },
  leanIn: {
    rShX: -0.75,
    rShZ: 0.08,
    rElb: -0.35,
    lShX: -0.75,
    lShZ: -0.08,
    lElb: -0.35,
    lean: 0.28,
    twist: 0,
    shrug: 0,
  },
  holdCup: {
    rShX: -0.6,
    rShZ: 0.22,
    rElb: -1.1,
    lShX: -0.6,
    lShZ: -0.22,
    lElb: -1.1,
    lean: 0.03,
    twist: 0,
    shrug: 0,
  },
  point: {
    rShX: -1.35,
    rShZ: -0.05,
    rElb: -0.15,
    lShX: 0.15,
    lShZ: 0.55,
    lElb: -1.5,
    lean: 0.05,
    twist: 0.12,
    shrug: 0,
  },
  throwHands: {
    rShX: -0.6,
    rShZ: -1.15,
    rElb: -1.35,
    lShX: -0.6,
    lShZ: 1.15,
    lElb: -1.35,
    lean: -0.05,
    twist: 0,
    shrug: 0.03,
  },
  facepalm: {
    rShX: -1.15,
    rShZ: 0.42,
    rElb: -2.35,
    lShX: 0.1,
    lShZ: 0.5,
    lElb: -1.45,
    lean: 0.12,
    twist: 0,
    shrug: 0,
  },
  thumbsUp: {
    rShX: -0.95,
    rShZ: -0.1,
    rElb: -1.25,
    lShX: 0.15,
    lShZ: 0.55,
    lElb: -1.5,
    lean: 0,
    twist: 0.1,
    shrug: 0,
  },
  tapWatch: {
    rShX: -0.7,
    rShZ: 0.35,
    rElb: -1.75,
    lShX: -0.85,
    lShZ: -0.2,
    lElb: -1.55,
    lean: 0.04,
    twist: 0,
    shrug: 0,
  },
  shrug: {
    rShX: -0.35,
    rShZ: -0.35,
    rElb: -1.5,
    lShX: -0.35,
    lShZ: 0.35,
    lElb: -1.5,
    lean: 0,
    twist: 0,
    shrug: 0.05,
  },
};

const GESTURE_POSE: Partial<Record<Gesture, string>> = {
  point: 'point',
  throwHands: 'throwHands',
  facepalm: 'facepalm',
  thumbsUp: 'thumbsUp',
  tapWatch: 'tapWatch',
  shrug: 'shrug',
  leanIn: 'leanIn',
};

/** What Gaz's body needs each frame. Day 1's Trial satisfies it; Day 2 passes its own. */
export interface OwnerScene {
  phase: string;
  speech: { current: unknown };
  owner: { frustration: number };
}

/** A line he says (mood + gesture drive his face and arms). */
export interface OwnerLine {
  mood: Mood;
  gesture: Gesture;
  duration: number;
}

export interface OwnerView {
  root: THREE.Group;
  /** World position of his face (camera target). */
  readonly head: THREE.Vector3;
  onSay(line: OwnerLine, now: number): void;
  /** `voice`: loudness of his recorded line (0..1) drives the mouth; -1 = no clip, animate. */
  update(t: OwnerScene, dt: number, now: number, look: THREE.Vector3, voice?: number): void;
  /** Redraw the apron once web fonts are ready (AGENTS.md §8). */
  refreshText(): void;
  dispose(): void;
}

type Mouth = 'closed' | 'open' | 'wide';

export function buildOwner(scene: THREE.Scene): OwnerView {
  const root = new THREE.Group();
  root.position.copy(LAYOUT.owner);
  root.rotation.y = -1.05;
  scene.add(root);

  const { body, torso, headG, rArm, lArm, thumb, refreshText } = buildOwnerBody(root);
  // Face canvas.
  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = faceCanvas.height = 256;
  const fg = faceCanvas.getContext('2d') as CanvasRenderingContext2D;
  const faceT = new THREE.CanvasTexture(faceCanvas);
  faceT.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.Mesh(
    new THREE.SphereGeometry(0.1205, 24, 16, Math.PI / 2 - 0.95, 1.9, Math.PI / 2 - 0.85, 1.7),
    new THREE.MeshStandardMaterial({
      map: faceT,
      transparent: true,
      roughness: 0.6,
      depthWrite: false,
    }),
  );
  face.scale.set(0.95, 1.06, 1);
  headG.add(face);

  // Stubble: drawn once, composited under every redraw.
  const stubble = document.createElement('canvas');
  stubble.width = stubble.height = 256;
  {
    const g = stubble.getContext('2d') as CanvasRenderingContext2D;
    let s = 7;
    const rnd = (): number => (s = (s * 16807) % 2147483647) / 2147483647;
    g.fillStyle = 'rgba(90,80,72,0.28)';
    for (let i = 0; i < 1400; i++) {
      const a = rnd() * Math.PI;
      const r = 50 + rnd() * 40;
      const x = 128 + Math.cos(a) * r * 0.95;
      const y = 150 + Math.sin(a) * r * 0.75;
      if (y > 150) g.fillRect(x, y, 1.6, 1.6);
    }
  }

  // What the canvas shows; redraw only when something changes (no per-frame string keys).
  let shown = { mood: '' as string, mouth: '' as string, blink: false, gx: 99, gy: 99 };
  const drawFace = (mood: Mood, mouth: Mouth, blink: boolean, gx = 0, gy = 0): void => {
    if (
      mood === shown.mood &&
      mouth === shown.mouth &&
      blink === shown.blink &&
      gx === shown.gx &&
      gy === shown.gy
    )
      return;
    shown = { mood, mouth, blink, gx, gy };
    const g = fg;
    g.clearRect(0, 0, 256, 256);
    g.drawImage(stubble, 0, 0);
    if (mood === 'furious') {
      g.fillStyle = 'rgba(220,70,60,.35)';
      g.beginPath();
      g.ellipse(70, 150, 22, 12, 0, 0, 7);
      g.ellipse(186, 150, 22, 12, 0, 0, 7);
      g.fill();
    } else if (mood === 'pleased' || mood === 'impressed') {
      g.fillStyle = 'rgba(230,110,110,.25)';
      g.beginPath();
      g.ellipse(70, 150, 18, 10, 0, 0, 7);
      g.ellipse(186, 150, 18, 10, 0, 0, 7);
      g.fill();
    }
    // Eyes.
    const ey = 112;
    const wide = mood === 'shocked' ? 1.35 : mood === 'impressed' ? 1.15 : 1;
    const eyes: Array<[number, number]> = [
      [0, 92],
      [1, 164],
    ];
    for (const [i, x] of eyes) {
      let lid = 0;
      if (blink) lid = 1;
      else if (mood === 'smug') lid = 0.45;
      else if (mood === 'sceptical' && i === 1) lid = 0.4;
      else if (mood === 'annoyed' || mood === 'furious') lid = 0.25;
      g.fillStyle = '#fbf7f0';
      g.beginPath();
      g.ellipse(x, ey, 19, 14 * wide, 0, 0, 7);
      g.fill();
      // Iris and pupil sit where he's looking: the eyes get there before the head does.
      const px = x + 1 + gx;
      const py = ey + 1 + gy;
      g.fillStyle = '#4a6a7a';
      g.beginPath();
      g.arc(px, py, 9.5 * Math.min(wide, 1.1), 0, 7);
      g.fill();
      g.fillStyle = '#111';
      g.beginPath();
      g.arc(px, py, 4.6, 0, 7);
      g.fill();
      g.fillStyle = '#fff';
      g.beginPath();
      g.arc(px + 3, py - 3, 1.8, 0, 7);
      g.fill();
      if (lid > 0) {
        g.fillStyle = '#d99f80';
        g.fillRect(x - 21, ey - 16 * wide, 42, 30 * wide * lid + 1);
        g.strokeStyle = '#7a4a36';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(x - 19, ey - 16 * wide + 30 * wide * lid);
        g.lineTo(x + 19, ey - 16 * wide + 30 * wide * lid);
        g.stroke();
      }
    }
    // Bushy grey eyebrows.
    g.strokeStyle = '#6e665e';
    g.lineCap = 'round';
    g.lineWidth = 13;
    const brow = (x0: number, y0: number, x1: number, y1: number): void => {
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x1, y1);
      g.stroke();
    };
    switch (mood) {
      case 'furious':
        brow(70, 84, 110, 100);
        brow(186, 84, 146, 100);
        break;
      case 'annoyed':
        brow(72, 88, 110, 96);
        brow(184, 88, 146, 96);
        break;
      case 'shocked':
        brow(72, 76, 110, 70);
        brow(184, 76, 146, 70);
        break;
      case 'sceptical':
        brow(72, 92, 110, 92);
        brow(146, 80, 184, 72);
        break;
      case 'impressed':
        brow(72, 82, 110, 78);
        brow(184, 82, 146, 78);
        break;
      case 'smug':
        brow(72, 92, 110, 88);
        brow(146, 84, 184, 88);
        break;
      default:
        brow(72, 90, 110, 88);
        brow(184, 90, 146, 88);
    }
    // Moustache.
    g.fillStyle = '#7d756c';
    g.beginPath();
    g.ellipse(112, 168, 26, 9, 0.18, 0, 7);
    g.ellipse(144, 168, 26, 9, -0.18, 0, 7);
    g.fill();
    // Mouth.
    g.strokeStyle = '#6b2a22';
    g.fillStyle = '#5a1e16';
    g.lineWidth = 5;
    const my = 186;
    if (mouth !== 'closed') {
      const h = mouth === 'wide' ? 16 : 9;
      g.beginPath();
      g.ellipse(128, my, mood === 'shocked' ? 12 : 18, h, 0, 0, 7);
      g.fill();
      if (mood === 'furious') {
        g.fillStyle = '#f2ece2';
        g.fillRect(112, my - h * 0.6, 32, 5);
      }
    } else {
      g.beginPath();
      switch (mood) {
        case 'pleased':
        case 'impressed':
          g.arc(128, my - 12, 20, 0.35, Math.PI - 0.35);
          break;
        case 'smug':
        case 'sceptical':
          g.moveTo(108, my + 2);
          g.quadraticCurveTo(132, my + 4, 150, my - 6);
          break;
        case 'annoyed':
        case 'furious':
          g.arc(128, my + 16, 18, Math.PI + 0.5, -0.5);
          break;
        case 'shocked':
          g.ellipse(128, my, 9, 11, 0, 0, 7);
          break;
        default:
          g.moveTo(110, my);
          g.lineTo(146, my);
      }
      g.stroke();
    }
    faceT.needsUpdate = true;
  };
  drawFace('sceptical', 'closed', false);

  // ------------------------------------------------------------ animation state
  const cur: Pose = { ...(POSES.hips as Pose) };
  let gesture: Gesture = 'none';
  let gestureStart = -10;
  let mood: Mood = 'sceptical';
  let moodUntil = 0;
  let nextBlink = 2.5;
  let blinkUntil = 0;
  let headYaw = 0;
  let headPitch = 0;
  const head = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const inv = new THREE.Matrix4();
  const poseKeys = Object.keys(cur) as Array<keyof Pose>;

  const blend = (target: Pose, k: number): void => {
    for (const key of poseKeys) cur[key] += (target[key] - cur[key]) * k;
  };

  return {
    root,
    head,
    onSay(line, now) {
      mood = line.mood;
      moodUntil = now + line.duration + 2.2;
      if (line.gesture !== 'none') {
        gesture = line.gesture;
        gestureStart = now;
      }
    },
    update(t, dt, now, look, voice = -1) {
      // Base pose for the phase, gesture on top for ~1.9 s.
      let base = 'crossed';
      if (
        t.phase === 'title' ||
        t.phase === 'intro' ||
        t.phase === 'verdict' ||
        t.phase === 'summary'
      )
        base = 'hips';
      else if (t.phase === 'inspect' || t.phase === 'feedback') base = 'holdCup';
      else if (t.phase === 'pour') base = 'leanIn';
      const gAge = now - gestureStart;
      const gPose = GESTURE_POSE[gesture];
      const useGesture = gPose !== undefined && gAge < 1.9 && base !== 'holdCup';
      blend((useGesture ? POSES[gPose] : POSES[base]) as Pose, 1 - Math.exp(-dt * 7));
      thumb.visible = useGesture && gesture === 'thumbsUp';

      // Reduced motion: no breathing or sway; gestures, nods and the talk bob stay (they say something).
      const still = reducedMotion() ? 0 : 1;
      const breathe = Math.sin(now * 1.6) * 0.008 * still;
      torso.rotation.x = cur.lean + breathe * 0.5;
      torso.rotation.y = cur.twist;
      torso.position.y = 0.9 + breathe * 0.4 + cur.shrug * 0.3;
      rArm.shoulder.rotation.set(cur.rShX, 0, cur.rShZ);
      lArm.shoulder.rotation.set(cur.lShX, 0, cur.lShZ);
      rArm.shoulder.position.y = 0.56 + cur.shrug;
      lArm.shoulder.position.y = 0.56 + cur.shrug;
      rArm.elbow.rotation.x = cur.rElb;
      lArm.elbow.rotation.x = cur.lElb;
      body.position.x = Math.sin(now * 0.5) * 0.008 * still;

      // Head: look at the target, plus nods/shakes.
      root.updateMatrixWorld();
      inv.copy(torso.matrixWorld).invert();
      tmp.copy(look).applyMatrix4(inv).sub(headG.position);
      const rawYaw = Math.atan2(tmp.x, tmp.z);
      const rawPitch = -Math.atan2(tmp.y, Math.hypot(tmp.x, tmp.z));
      const wantYaw = clamp(rawYaw, -0.9, 0.9);
      const wantPitch = clamp(rawPitch, -0.45, 0.6);
      const k = 1 - Math.exp(-dt * 6);
      headYaw += (wantYaw - headYaw) * k;
      headPitch += (wantPitch - headPitch) * k;
      let nod = 0;
      let shake = 0;
      if (gAge < 1.4 && gesture === 'nod') nod = Math.sin(gAge * 14) * 0.12 * (1 - gAge / 1.4);
      if (gAge < 1.4 && gesture === 'shakeHead')
        shake = Math.sin(gAge * 16) * 0.18 * (1 - gAge / 1.4);
      if (gAge < 1.9 && gesture === 'facepalm') nod += 0.25;
      if (gAge < 1.9 && gesture === 'tapWatch') nod += 0.3;
      const speaking = t.speech.current !== null;
      const talkBob = speaking ? Math.sin(now * 11) * 0.025 : 0;
      headG.rotation.set(
        headPitch + nod + talkBob,
        headYaw + shake,
        mood === 'sceptical' ? 0.06 : 0,
        'YXZ',
      );
      headG.getWorldPosition(head);

      // Face.
      if (now > moodUntil) {
        if (t.owner.frustration >= 3.5) mood = 'annoyed';
        else mood = t.phase === 'pour' || t.phase === 'steam' ? 'neutral' : 'sceptical';
      }
      if (now > nextBlink) {
        blinkUntil = now + 0.12;
        nextBlink = now + 2.2 + ((now * 7.31) % 2.8);
      }
      let mouth: Mouth = 'closed';
      if (speaking && voice >= 0) mouth = voice > 0.42 ? 'wide' : voice > 0.1 ? 'open' : 'closed';
      else if (speaking) {
        const step = Math.floor(now * 9.5) % 3;
        mouth = step === 0 ? 'closed' : step === 1 ? 'open' : 'wide';
      }
      // Gaze: the eyes lead the head toward the target (and cover what the neck can't), with a
      // small deterministic saccade every couple of seconds so he doesn't stare like a statue.
      const sacc = Math.floor(now / 1.9);
      const jx = ((sacc * 7) % 3) - 1;
      const jy = ((sacc * 5) % 3) - 1;
      const gx = Math.round(clamp((rawYaw - headYaw) * 14, -6, 6)) + jx;
      const gy = Math.round(clamp((rawPitch - headPitch) * 12, -4, 4)) + jy;
      drawFace(mood, mouth, now < blinkUntil, gx, gy);
    },
    refreshText,
    dispose() {
      disposeTree(root);
      faceT.dispose();
      scene.remove(root);
    },
  };
}
