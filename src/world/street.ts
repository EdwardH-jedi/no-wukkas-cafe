// Crown Street through the shop window: one painted backdrop. From behind the counter only the band
// between about 0.2 m and 3.5 m on the plane shows through the glass, so everything that says
// "Surry Hills at 6:40 am" is painted in there: low sun, terraces with iron lace, jacarandas in
// bloom, the footpath, a couple of parked cars and the power lines.

import { decoRng as R, type Draw2D } from './util';

/** The plane, metres: 22 wide, from 0.4 m below the floor up to 4.6 m. */
export const STREET = { width: 22, top: 4.6, bottom: -0.4 };
export const STREET_PX = [3072, 698] as const;

const PPM = STREET_PX[0] / STREET.width;
const px = (m: number): number => m * PPM;
const Y = (m: number): number => (STREET.top - m) * PPM;
const GROUND = 0.86; // where the houses meet the footpath
const KERB = 0.6;

type G = CanvasRenderingContext2D;

interface Paint {
  wall: string;
  trim: string;
  door: string;
}

const PAINTS: readonly Paint[] = [
  { wall: '#d8a07c', trim: '#f6ead6', door: '#2f5d50' },
  { wall: '#e9dcc0', trim: '#ffffff', door: '#8c2f39' },
  { wall: '#9db4ae', trim: '#f4efe2', door: '#d08a2e' },
  { wall: '#c77f6f', trim: '#f3e2cc', door: '#22344a' },
  { wall: '#f0c987', trim: '#fff6e4', door: '#3e6b5a' },
  { wall: '#b9c4cf', trim: '#ffffff', door: '#a83a2c' },
];

/** A sash window or French door: dark glass catching the sky, pale frame. */
function pane(g: G, x: number, y: number, w: number, h: number, trim: string, lit: boolean): void {
  g.fillStyle = trim;
  g.fillRect(x - 4, y - 4, w + 8, h + 8);
  const gl = g.createLinearGradient(x, y, x + w, y + h);
  gl.addColorStop(0, lit ? '#ffd590' : '#6f8796');
  gl.addColorStop(1, lit ? '#e0964a' : '#35454f');
  g.fillStyle = gl;
  g.fillRect(x, y, w, h);
  g.fillStyle = trim;
  g.fillRect(x + w / 2 - 1.5, y, 3, h);
  g.fillRect(x, y + h * 0.45, w, 3);
}

/** A run of cast-iron lace: scallops with a ring in each, hanging from (or standing on) a rail. */
function lace(g: G, x: number, y: number, w: number, h: number, up: boolean): void {
  const n = Math.max(4, Math.round(w / (h * 0.95)));
  const step = w / n;
  g.lineWidth = 2;
  g.fillRect(x, up ? y + h - 3 : y, w, 3);
  for (let i = 0; i < n; i++) {
    const cx = x + (i + 0.5) * step;
    g.beginPath();
    g.arc(cx, up ? y + h : y, step * 0.48, up ? Math.PI : 0, up ? 0 : Math.PI);
    g.stroke();
    g.beginPath();
    g.arc(cx, up ? y + h * 0.66 : y + h * 0.34, step * 0.16, 0, 7);
    g.stroke();
  }
}

function terrace(g: G, x: number, w: number, p: Paint): void {
  const base = Y(GROUND);
  const tall = px(R.range(2.15, 2.4));
  const top = base - tall;
  const first = base - tall * 0.47; // the upstairs floor line
  g.fillStyle = p.wall;
  g.fillRect(x, top, w, tall);
  // Morning light comes from the left: each front falls off toward its right-hand party wall.
  const shade = g.createLinearGradient(x, 0, x + w, 0);
  shade.addColorStop(0, 'rgba(255,236,200,.28)');
  shade.addColorStop(0.5, 'rgba(255,236,200,0)');
  shade.addColorStop(1, 'rgba(60,36,40,.22)');
  g.fillStyle = shade;
  g.fillRect(x, top, w, tall);

  // Parapet, pediment and chimney.
  g.fillStyle = p.trim;
  g.fillRect(x - 3, top - 4, w + 6, 10);
  g.beginPath();
  g.arc(x + w / 2, top - 2, w * 0.17, Math.PI, 0);
  g.fill();
  g.fillStyle = p.wall;
  g.beginPath();
  g.arc(x + w / 2, top - 2, w * 0.11, Math.PI, 0);
  g.fill();
  g.fillStyle = '#9c5a43';
  g.fillRect(x + w * 0.8, top - 34, 20, 32);
  g.fillStyle = '#c98a5e';
  for (const c of [2, 11]) g.fillRect(x + w * 0.8 + c, top - 44, 7, 11);

  // Upstairs: French doors behind an iron-lace balcony.
  const lit = R.next() < 0.3;
  pane(g, x + w * 0.16, top + 30, w * 0.24, first - top - 40, p.trim, lit);
  pane(g, x + w * 0.6, top + 30, w * 0.24, first - top - 40, p.trim, false);
  g.fillStyle = 'rgba(40,28,34,.3)'; // shade under the balcony roof and floor
  g.fillRect(x + 4, top + 12, w - 8, 18);
  g.fillRect(x + 4, first + 6, w - 8, 20);
  g.fillStyle = p.trim;
  g.strokeStyle = p.trim;
  lace(g, x + 6, top + 12, w - 12, 17, false);
  lace(g, x + 6, first - 30, w - 12, 24, true);
  for (let i = 0; i <= 14; i++) g.fillRect(x + 6 + (i * (w - 14)) / 14, first - 30, 2, 30);
  g.fillRect(x + 2, first - 6, w - 4, 8);
  g.fillRect(x + 6, first - 34, w - 12, 4);
  for (const k of [0, 0.5, 1]) g.fillRect(x + 5 + k * (w - 14), top + 8, 4, base - top - 8);
  lace(g, x + 6, first + 4, w - 12, 15, false);

  // Downstairs: a door with a fanlight, a window, the little front fence.
  const dw = w * 0.2;
  const dh = base - first - 40;
  g.fillStyle = p.trim;
  g.fillRect(x + w * 0.14 - 4, base - dh - 14, dw + 8, dh + 14);
  g.fillStyle = '#ffdf9c';
  g.fillRect(x + w * 0.14, base - dh - 10, dw, 9);
  g.fillStyle = p.door;
  g.fillRect(x + w * 0.14, base - dh, dw, dh);
  g.fillStyle = 'rgba(255,255,255,.14)';
  g.fillRect(x + w * 0.14 + 5, base - dh + 7, dw - 10, dh * 0.36);
  g.fillRect(x + w * 0.14 + 5, base - dh * 0.5, dw - 10, dh * 0.36);
  pane(g, x + w * 0.5, base - dh - 2, w * 0.36, dh * 0.72, p.trim, !lit && R.next() < 0.5);
  g.fillStyle = '#2b3531';
  for (let i = 0; i <= 18; i++) g.fillRect(x + 4 + (i * (w - 10)) / 18, base - 26, 2, 28);
  g.fillRect(x + 4, base - 22, w - 8, 2);
}

/** A jacaranda: forked trunk, then blossom dabbed on from the shaded underside to the sunlit top. */
function jacaranda(g: G, cx: number, s: number): void {
  const base = Y(KERB + 0.12);
  const crown = base - px(1.75) * s;
  g.strokeStyle = '#4b3a35';
  g.lineCap = 'round';
  for (const [dx, lw] of [
    [0, 13],
    [-56, 8],
    [52, 8],
    [-20, 6],
  ] as const) {
    g.lineWidth = lw * s;
    g.beginPath();
    g.moveTo(cx, base);
    g.quadraticCurveTo(cx + dx * 0.1, base - px(0.9) * s, cx + dx * s, crown + 10);
    g.stroke();
  }
  const tones = ['#5d4691', '#7558ad', '#8f70c6', '#a98adb', '#c4a9ea'];
  tones.forEach((c, k) => {
    g.fillStyle = c;
    for (let i = 0; i < 120; i++) {
      const a = R.range(0, Math.PI * 2);
      const r = Math.sqrt(R.next());
      const x = cx + Math.cos(a) * r * px(1.15) * s - k * 5;
      const y = crown + Math.sin(a) * r * px(0.55) * s - k * 9 * s;
      g.globalAlpha = 0.8;
      g.beginPath();
      g.ellipse(x, y, R.range(7, 17 - k * 1.8) * s, R.range(5, 12 - k * 1.2) * s, a, 0, 7);
      g.fill();
    }
  });
  g.globalAlpha = 1;
  // Fallen blossom on the footpath.
  g.fillStyle = '#9a7bcf';
  for (let i = 0; i < 46; i++)
    g.fillRect(cx + R.range(-130, 130) * s, Y(R.range(KERB + 0.03, GROUND - 0.03)), 5, 2.5);
}

/** A parked car, side on: no make, no badge. */
function car(g: G, x: number, colour: string, ute: boolean): void {
  const road = Y(0.4);
  const L = px(2.5);
  g.fillStyle = 'rgba(20,16,20,.4)';
  g.beginPath();
  g.ellipse(x + L / 2, road + 2, L * 0.53, 9, 0, 0, 7);
  g.fill();
  const cabin = ute ? [0.26, 0.34, 0.5, 0.55] : [0.18, 0.32, 0.68, 0.84];
  g.fillStyle = colour;
  g.beginPath();
  g.moveTo(x + L * 0.01, road - 20);
  g.quadraticCurveTo(x, road - 56, x + L * 0.1, road - 62);
  g.lineTo(x + L * (cabin[0] as number), road - 66);
  g.lineTo(x + L * (cabin[1] as number), road - 106);
  g.lineTo(x + L * (cabin[2] as number), road - 106);
  g.lineTo(x + L * (cabin[3] as number), road - 66);
  g.lineTo(x + L * 0.97, road - 62);
  g.quadraticCurveTo(x + L, road - 40, x + L * 0.99, road - 18);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(255,255,255,.22)';
  g.fillRect(x + L * 0.04, road - 60, L * 0.92, 5);
  g.fillStyle = '#33454f';
  g.beginPath();
  g.moveTo(x + L * ((cabin[0] as number) + 0.035), road - 68);
  g.lineTo(x + L * ((cabin[1] as number) + 0.012), road - 100);
  g.lineTo(x + L * ((cabin[2] as number) - 0.012), road - 100);
  g.lineTo(x + L * ((cabin[3] as number) - 0.035), road - 68);
  g.closePath();
  g.fill();
  g.fillStyle = colour;
  g.fillRect(x + L * (((cabin[1] as number) + (cabin[2] as number)) / 2), road - 104, 7, 40);
  g.fillStyle = '#ffe9b8';
  g.fillRect(x + 2, road - 48, 10, 10);
  g.fillStyle = '#c23b2c';
  g.fillRect(x + L - 12, road - 50, 9, 12);
  for (const k of [0.2, 0.8]) {
    g.fillStyle = '#191614';
    g.beginPath();
    g.arc(x + L * k, road - 16, 20, 0, 7);
    g.fill();
    g.fillStyle = '#a5a9ab';
    g.beginPath();
    g.arc(x + L * k, road - 16, 10, 0, 7);
    g.fill();
  }
}

export const drawStreet: Draw2D = (g, w, h) => {
  const sky = g.createLinearGradient(0, 0, 0, Y(1.4));
  sky.addColorStop(0, '#8fbfe0');
  sky.addColorStop(0.45, '#cfdfe2');
  sky.addColorStop(1, '#ffdca6');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  // The city's towers, hazy behind the rooftops.
  g.fillStyle = 'rgba(133,152,176,.45)';
  for (let x = 40; x < w; x += R.range(70, 190))
    g.fillRect(x, Y(R.range(3.15, 3.75)), R.range(36, 92), px(3));
  const glow = g.createRadialGradient(w * 0.3, Y(3.1), 10, w * 0.3, Y(3.1), w * 0.3);
  glow.addColorStop(0, 'rgba(255,240,196,.95)');
  glow.addColorStop(0.25, 'rgba(255,214,140,.5)');
  glow.addColorStop(1, 'rgba(255,200,120,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, w, h);

  // The far side of the street: terraces in pairs, with a lane between some.
  let x = -30;
  for (let i = 0; x < w; i++) {
    const tw = px(R.range(1.35, 1.6));
    terrace(g, x, tw, PAINTS[i % PAINTS.length] as Paint);
    x += tw + (i % 3 === 2 ? px(0.35) : 0);
  }

  // Footpath, kerb and road.
  g.fillStyle = '#b7aea2';
  g.fillRect(0, Y(GROUND), w, px(GROUND - KERB));
  g.fillStyle = 'rgba(60,50,48,.28)';
  for (let k = 0; k < w; k += px(0.62)) g.fillRect(k, Y(GROUND), 2, px(GROUND - KERB));
  g.fillStyle = '#d9d2c6';
  g.fillRect(0, Y(KERB), w, 7);
  const road = g.createLinearGradient(0, Y(KERB), 0, h);
  road.addColorStop(0, '#4a4b50');
  road.addColorStop(1, '#63615f');
  g.fillStyle = road;
  g.fillRect(0, Y(KERB) + 7, w, h);
  g.fillStyle = 'rgba(246,236,214,.75)';
  for (let k = 20; k < w; k += px(1.1)) g.fillRect(k, Y(0.2), px(0.55), 5);

  jacaranda(g, w * 0.2, 1);
  jacaranda(g, w * 0.46, 1.12);
  jacaranda(g, w * 0.67, 0.9);
  jacaranda(g, w * 0.9, 1.05);
  car(g, w * 0.28, '#d8d2c4', false);
  car(g, w * 0.545, '#3d6f8e', true);
  car(g, w * 0.76, '#b5483a', false);

  // A timber power pole and its lines.
  g.fillStyle = '#5b4a40';
  g.fillRect(w * 0.385, 0, 11, Y(KERB));
  g.fillRect(w * 0.385 - 44, Y(3.45), 99, 7);
  g.strokeStyle = 'rgba(40,34,34,.65)';
  g.lineWidth = 2;
  for (const d of [-40, 0, 46]) {
    for (const [a, b] of [
      [0, 0.385],
      [0.385, 1],
    ] as const) {
      g.beginPath();
      g.moveTo(w * a + d, Y(3.48));
      g.quadraticCurveTo(w * ((a + b) / 2), Y(3.2), w * b + d, Y(3.48));
      g.stroke();
    }
  }
  // Early haze: warm, thickest toward the sun.
  const haze = g.createLinearGradient(0, 0, w, 0);
  haze.addColorStop(0, 'rgba(255,220,164,.22)');
  haze.addColorStop(0.35, 'rgba(255,222,170,.3)');
  haze.addColorStop(1, 'rgba(255,226,190,.06)');
  g.fillStyle = haze;
  g.fillRect(0, 0, w, h);
};
