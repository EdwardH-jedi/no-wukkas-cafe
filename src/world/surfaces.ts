// The café's surfaces, painted on canvases: boards, brick, tiles, terrazzo, contact shadows.
// Each texture covers a fixed patch of wall or floor in metres, so nothing stretches.

import * as THREE from 'three';
import { decoRng as R, type Draw2D } from './util';

/** Oak boards: 12 across 1.8 m, ends staggered. */
export const drawFloor: Draw2D = (g, w, h) => {
  const bw = w / 12;
  for (let i = 0; i < 12; i++) {
    const x = i * bw;
    for (let y = 0; y < h;) {
      const len = h - y < h * 0.5 ? h - y : R.range(h * 0.28, h * 0.5);
      g.fillStyle = `hsl(${R.range(25, 31)},${R.range(34, 44)}%,${R.range(36, 46)}%)`;
      g.fillRect(x, y, bw, len + 1);
      g.strokeStyle = 'rgba(62,34,16,.16)';
      for (let k = 0; k < 7; k++) {
        const gx = x + R.range(3, bw - 3);
        g.lineWidth = R.range(0.6, 2);
        g.beginPath();
        g.moveTo(gx, y);
        g.bezierCurveTo(
          gx + R.range(-5, 5),
          y + len * 0.3,
          gx + R.range(-5, 5),
          y + len * 0.7,
          gx,
          y + len,
        );
        g.stroke();
      }
      g.fillStyle = 'rgba(30,16,8,.55)';
      g.fillRect(x, y + len - 2, bw, 2.5);
      g.fillStyle = 'rgba(255,220,170,.12)';
      g.fillRect(x, y + 0.5, bw, 1.5);
      y += len;
    }
    // Slide the column down, wrapping, so the ends don't line up and the sheet still tiles.
    const off = Math.round(R.range(0, h));
    const col = g.getImageData(Math.round(x), 0, Math.ceil(bw), h);
    g.putImageData(col, Math.round(x), off);
    g.putImageData(col, Math.round(x), off - h);
    g.fillStyle = 'rgba(30,16,8,.55)';
    g.fillRect(x - 1, 0, 2.2, h);
  }
};

/** Old bricks in pale mortar: 8 stretchers across 1.9 m. */
export const drawBrick: Draw2D = (g, w, h) => {
  g.fillStyle = '#b9aa98';
  g.fillRect(0, 0, w, h);
  const bw = w / 8;
  const bh = h / 24;
  for (let r = 0; r < 24; r++)
    for (let c = 0; c < 8; c++) {
      const x = c * bw + (r % 2 ? bw / 2 : 0);
      const fill = `hsl(${R.range(10, 22)},${R.range(32, 46)}%,${R.range(40, 56)}%)`;
      const inset = R.range(2, 4);
      for (const ox of x + bw > w ? [x, x - w] : [x]) {
        g.fillStyle = 'rgba(70,48,36,.5)'; // the brick's shadow on the mortar
        g.fillRect(ox + inset, r * bh + inset + 2, bw - inset * 2 + 1, bh - inset * 2 + 2);
        g.fillStyle = fill;
        g.fillRect(ox + inset, r * bh + inset, bw - inset * 2, bh - inset * 2);
        g.fillStyle = 'rgba(255,228,200,.2)';
        g.fillRect(ox + inset, r * bh + inset, bw - inset * 2, 2);
      }
    }
  for (let i = 0; i < 5200; i++) {
    g.fillStyle = i % 2 ? 'rgba(255,240,220,.13)' : 'rgba(50,26,16,.16)';
    g.fillRect(R.range(0, w), R.range(0, h), R.range(1, 4), R.range(1, 3));
  }
};

/** Hand-glazed tiles, 8 × 16 to a 1.2 m square, stacked; no two fired alike. */
export const drawTile: Draw2D = (g, w, h) => {
  g.fillStyle = '#e6dfd0';
  g.fillRect(0, 0, w, h);
  const tw = w / 8;
  const th = h / 16;
  for (let r = 0; r < 16; r++)
    for (let c = 0; c < 8; c++) {
      const x = c * tw + 2;
      const y = r * th + 2;
      const l = R.range(50, 61);
      const hue = R.range(146, 160);
      const gl = g.createLinearGradient(x, y, x + tw * 0.4, y + th);
      gl.addColorStop(0, `hsl(${hue},19%,${l + 7}%)`);
      gl.addColorStop(0.5, `hsl(${hue},21%,${l}%)`);
      gl.addColorStop(1, `hsl(${hue},24%,${l - 7}%)`);
      g.fillStyle = gl;
      g.fillRect(x, y, tw - 4, th - 4);
      g.fillStyle = 'rgba(255,255,255,.28)';
      g.fillRect(x, y, tw - 4, 2);
      g.fillStyle = 'rgba(20,44,34,.2)';
      g.fillRect(x, y + th - 7, tw - 4, 3);
    }
};

/** Terrazzo: marble chips in pale cement, 0.45 m to the sheet so they hold up close to the cup. */
export const drawTerrazzo: Draw2D = (g, w, h) => {
  g.fillStyle = '#ddd4c4';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 5000; i++) {
    g.fillStyle = i % 2 ? 'rgba(255,255,255,.25)' : 'rgba(140,126,106,.16)';
    g.fillRect(R.range(0, w), R.range(0, h), R.range(1, 4), R.range(1, 4));
  }
  const tones = [
    '#cf7350',
    '#4a7a68',
    '#dfb162',
    '#8f887d',
    '#c7beae',
    '#46576c',
    '#fbf8f1',
    '#b9ae9b',
  ];
  for (let i = 0; i < 620; i++) {
    const big = i % 9 === 0;
    const r = big ? R.range(11, 19) : R.range(2.5, 8);
    const x = R.range(0, w);
    const y = R.range(0, h);
    const turn = R.range(0, 6);
    const n = 5 + R.int(3);
    const pts = Array.from({ length: n }, (_, k) => {
      const a = turn + (k / n) * Math.PI * 2 + R.range(-0.25, 0.25);
      const q = r * R.range(0.62, 1);
      return [Math.cos(a) * q, Math.sin(a) * q * 0.8] as const;
    });
    g.fillStyle = R.pick(tones);
    // Chips over an edge come back in on the other side, so the sheet tiles.
    for (const ox of [-w, 0, w])
      for (const oy of [-h, 0, h]) {
        if (x + ox < -20 || x + ox > w + 20 || y + oy < -20 || y + oy > h + 20) continue;
        g.beginPath();
        for (const [px, py] of pts) g.lineTo(x + ox + px, y + oy + py);
        g.closePath();
        g.fill();
      }
  }
};

/** Contact shadows: a round one and a soft-edged square one, side by side. */
export const drawBlobs: Draw2D = (g) => {
  const r = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  r.addColorStop(0, 'rgba(22,12,6,.62)');
  r.addColorStop(0.45, 'rgba(22,12,6,.3)');
  r.addColorStop(1, 'rgba(22,12,6,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  g.shadowColor = 'rgba(22,12,6,.62)';
  g.shadowBlur = 24;
  g.shadowOffsetX = 400; // draw only the shadow: the square itself is off the sheet
  g.fillStyle = '#000';
  g.fillRect(128 + 26 - 400, 26, 76, 76);
};

export const tiled = (t: THREE.CanvasTexture, metres: number): THREE.CanvasTexture => {
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.setScalar(1 / metres);
  t.anisotropy = 8;
  return t;
};
