// M8-3: "Reduce motion" is the OS setting OR the in-game toggle (`data-motion` on <html>), and the
// camera cuts between shots instead of gliding while it's on.
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { STEP } from '../../src/core/clock';
import { createCameraRig, type CameraFocus } from '../../src/world/camera';
import { colourBlind, reducedMotion } from '../../src/world/motion';

const setToggle = (motion?: string): void =>
  void vi.stubGlobal('document', { documentElement: { dataset: motion ? { motion } : {} } });

const focus: CameraFocus = {
  cupRim: new THREE.Vector3(-0.6, 1.2, -0.6),
  ownerHead: new THREE.Vector3(0.62, 1.62, -0.12),
};

/** Settle on the service shot, switch to the grinder, and return the camera after one frame and
 *  after two seconds. */
function grindCut(): [THREE.Vector3, THREE.Vector3] {
  const rig = createCameraRig();
  rig.resize(1280, 800);
  let now = 0;
  const run = (phase: string, seconds: number): THREE.Vector3 => {
    for (let t = 0; t < seconds; t += STEP) {
      now += STEP;
      rig.update(phase, t, STEP, now, focus, 0, 0, false);
    }
    return rig.camera.position.clone();
  };
  run('service', 3);
  const first = run('grind', STEP / 2);
  return [first, run('grind', 2)];
}

describe('reduced motion (M8-3)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('off without the OS setting or the toggle; on with the toggle', () => {
    expect(reducedMotion()).toBe(false); // node: no matchMedia, no document
    setToggle('auto');
    expect(reducedMotion()).toBe(false);
    setToggle('reduce');
    expect(reducedMotion()).toBe(true);
    setToggle();
    expect(reducedMotion()).toBe(false);
  });

  it('the 3D colour-blind switch follows data-palette', () => {
    expect(colourBlind()).toBe(false);
    vi.stubGlobal('document', { documentElement: { dataset: { palette: 'cb' } } });
    expect(colourBlind()).toBe(true);
    vi.stubGlobal('document', { documentElement: { dataset: { palette: 'default' } } });
    expect(colourBlind()).toBe(false);
  });

  it('the camera glides to a new shot normally, and cuts to it with reduce motion on', () => {
    const [glideFirst, glideEnd] = grindCut();
    expect(glideFirst.distanceTo(glideEnd)).toBeGreaterThan(0.05);
    setToggle('reduce');
    const [cutFirst, cutEnd] = grindCut();
    expect(cutFirst.distanceTo(cutEnd)).toBeLessThan(1e-6);
    expect(cutEnd.distanceTo(glideEnd)).toBeLessThan(0.01); // same place, just no glide
  });
});
