// The chalkboard behind the machine: what to do next, the live numbers (dose, shot time, yield,
// milk) and the score once the cup is on the pass. A canvas texture redrawn a few times a second,
// only when its text changed.

import * as THREE from 'three';
import type { VrBar, VrStep } from '../core/vrBar';
import { DOSE_TARGET, SHOT_TARGET } from '../sim/espresso';
import { PITCHER_MILK } from '../sim/latte/pitcher';
import { canvasTexture, redraw, type Draw2D } from '../world/util';

const STEPS: { id: VrStep; text: string }[] = [
  {
    id: 'grind',
    text: `Grind ${DOSE_TARGET[0]}–${DOSE_TARGET[1]} g: portafilter in the grinder, hold GRIND`,
  },
  { id: 'lock', text: 'Lock the portafilter into the left group head' },
  { id: 'cup', text: 'Put the cup on the drip tray under it' },
  { id: 'brew', text: `Press BREW, press again at ${SHOT_TARGET[0]}–${SHOT_TARGET[1]} s` },
  { id: 'pour', text: 'Cup in one hand, jug in the other: tilt and pour a heart' },
  { id: 'serve', text: 'Put the cup down on the PASS' },
];
const ORDER: VrStep[] = ['grind', 'lock', 'cup', 'brew', 'brewing', 'pour', 'serve', 'served'];

const FAULT_TEXT: Record<string, string> = {
  noArt: 'no art showed up',
  blob: 'a blob, not a heart',
  split: 'the heart split',
  muddy: 'muddy: pour lower to draw',
  noTip: 'no point: lift and pull through',
  noCleft: 'no cleft at the top',
  lopsided: 'lopsided',
  offCentre: 'off centre',
  tooSmall: 'too small',
  tooBig: 'too big',
  overflow: 'overflowed',
  spill: 'milk spilled',
  underfilled: 'cup not full',
  shotShort: 'shot too short',
  shotLong: 'shot too long',
  doseLight: 'dose too light',
  doseHeavy: 'dose too heavy',
};

export interface Board {
  mesh: THREE.Mesh;
  update(bar: Readonly<VrBar>, dt: number): void;
  dispose(): void;
}

export function createBoard(pos: THREE.Vector3): Board {
  const W = 1024;
  const H = 560;
  let lines: string[] = [];
  let key = '';
  let since = 1;

  const draw: Draw2D = (g, w, h) => {
    g.fillStyle = '#1f2a24';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#8a6a44';
    g.lineWidth = 14;
    g.strokeRect(7, 7, w - 14, h - 14);
    g.textBaseline = 'top';
    let y = 34;
    for (const l of lines) {
      const head = l.startsWith('#');
      const now = l.startsWith('>');
      const done = l.startsWith('✓');
      g.font = head
        ? '400 46px "Bowlby One", sans-serif'
        : `${now ? 800 : 600} 30px Figtree, sans-serif`;
      g.fillStyle = head ? '#f4ead8' : now ? '#ffd36b' : done ? '#8fbf95' : '#d9d2c3';
      g.fillText(head ? l.slice(1) : l, 44, y);
      y += head ? 66 : 42;
    }
  };
  const tex = canvasTexture(W, H, draw);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.9, (0.9 * H) / W),
    new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }),
  );
  mesh.position.copy(pos);

  function compose(bar: Readonly<VrBar>): string[] {
    const e = bar.espresso;
    const out: string[] = ['#Flat white, by hand'];
    if (bar.result) {
      const a = bar.result.attempt;
      out.push(`#${a.total} / 100  ·  ${a.band.toUpperCase()}`);
      out.push(
        `Art ${Math.round(a.art)}/70 · cup ${Math.round(a.cup)}/10 · espresso ${Math.round(a.espresso)}/8`,
      );
      out.push(
        `Shot ${e.shotTime.toFixed(0)} s · dose ${e.dose.toFixed(1)} g · ${bar.cupEspresso.toFixed(0)} g in the cup`,
      );
      const faults = a.faults.slice(0, 3).map((f) => FAULT_TEXT[f] ?? f);
      out.push(faults.length ? `Notes: ${faults.join(', ')}` : 'Notes: Gaz would hire you.');
      out.push('>Press RESET (by the pass) to go again');
      return out;
    }
    const at = ORDER.indexOf(bar.step);
    for (const s of STEPS) {
      const i = ORDER.indexOf(s.id);
      const current = s.id === bar.step || (s.id === 'brew' && bar.step === 'brewing');
      out.push(`${current ? '>' : i < at ? '✓' : ' '} ${s.text}`);
    }
    out.push(
      `Dose ${e.dose.toFixed(1)} g · shot ${e.shotTime.toFixed(0)} s · ${bar.cupEspresso.toFixed(0)} g in cup · milk ${Math.round((100 * bar.jugMilk) / PITCHER_MILK)}%`,
    );
    return out;
  }

  return {
    mesh,
    update(bar, dt) {
      since += dt;
      if (since < 0.2) return;
      since = 0;
      const next = compose(bar);
      const k = next.join('\n');
      if (k === key) return;
      key = k;
      lines = next;
      redraw(tex, draw);
    },
    dispose() {
      mesh.geometry.dispose();
      (mesh.material as THREE.MeshBasicMaterial).dispose();
      tex.dispose();
    },
  };
}
