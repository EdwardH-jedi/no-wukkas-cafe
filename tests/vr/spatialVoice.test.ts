import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { cafeLocate } from '../../src/vr/audio/locate';
import { newPose, readPose } from '../../src/vr/audio/pose';
import { distanceGain, createSpatialVoice, PANNER } from '../../src/vr/audio/spatialVoice';
import { LAYOUT } from '../../src/world/layout';

const param = () => {
  const p = { value: 0, setValueAtTime: (v: number) => void (p.value = v) };
  return p;
};
const fakeCtx = () => {
  const listener = {
    positionX: param(),
    positionY: param(),
    positionZ: param(),
    forwardX: param(),
    forwardY: param(),
    forwardZ: param(),
    upX: param(),
    upY: param(),
    upZ: param(),
  };
  const made: unknown[] = [];
  const ctx = {
    currentTime: 0,
    listener,
    createPanner() {
      const p = {
        positionX: param(),
        positionY: param(),
        positionZ: param(),
        connect: (n: unknown) => void (p.out = n),
        disconnect() {},
        out: null as unknown,
        panningModel: '',
        distanceModel: '',
        refDistance: 0,
        rolloffFactor: 0,
        maxDistance: 0,
      };
      made.push(p);
      return p;
    },
  };
  return { ctx: ctx as unknown as AudioContext, listener, made };
};

describe('spatial voice', () => {
  it('reads a head pose: position, forward (-z) and up', () => {
    const head = new THREE.Object3D();
    head.position.set(1, 1.6, 2);
    head.rotation.y = Math.PI / 2; // turned left: forward becomes -x
    const p = readPose(head, newPose());
    expect(p.pos.toArray()).toEqual([1, 1.6, 2]);
    expect(p.forward.x).toBeCloseTo(-1);
    expect(p.forward.z).toBeCloseTo(0);
    expect(p.up.y).toBeCloseTo(1);
  });

  it('never louder than the flat game, quieter with distance', () => {
    expect(distanceGain(0.3)).toBe(1);
    expect(distanceGain(PANNER.refDistance)).toBe(1);
    expect(distanceGain(2)).toBeLessThan(1);
    expect(distanceGain(5)).toBeLessThan(distanceGain(2));
    // The register (about 1.1 m away) is as clear as before.
    expect(distanceGain(1.1)).toBe(1);
  });

  it('routes a located speaker through a panner at their mouth and others flat', () => {
    const { ctx, made } = fakeCtx();
    const audio = { voiceRoute: null as import('../../src/audio/types').VoiceRoute | null };
    const head = new THREE.Object3D();
    const who = new THREE.Vector3(2, 1.55, -3);
    const sys = createSpatialVoice(
      { scene: new THREE.Object3D(), camera: head },
      audio,
      (s, out) => (s === 'dazza' ? (out.copy(who), true) : false),
    );
    const out = {} as AudioNode;
    const node = audio.voiceRoute!('dazza', ctx, out) as unknown as {
      positionX: { value: number };
      out: unknown;
    };
    expect(node).toBe(made[0]);
    expect(node.out).toBe(out);
    expect(node.positionX.value).toBe(2);
    expect(audio.voiceRoute!('narrator', ctx, out)).toBe(out);
    // The same speaker reuses their panner and follows them.
    who.set(-1, 1.55, -2);
    sys.update(0.016, 0);
    expect(audio.voiceRoute!('dazza', ctx, out)).toBe(node);
    expect(node.positionX.value).toBe(-1);
    sys.dispose?.();
    expect(audio.voiceRoute).toBeNull();
  });

  it('places Gaz at his spot and customers where the crowd says', () => {
    const crowd = {
      mouthPos: (s: string, o: THREE.Vector3) =>
        s === 'priya' ? (o.set(0, 1.5, -1.7), true) : false,
    };
    const loc = cafeLocate(crowd);
    const v = new THREE.Vector3();
    expect(loc('gaz', v)).toBe(true);
    expect(v.x).toBe(LAYOUT.owner.x);
    expect(loc('priya', v)).toBe(true);
    expect(loc('ghost', v)).toBe(false);
  });
});
