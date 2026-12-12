// Everything in the café with words or pictures on it, on two canvases: the printed sheet (menu
// board, poster, frames, noticeboard, coffee labels) and the see-through sheet (the neon sign and the
// lettering on the window). One canvas each means one draw call each. All of it is redrawn once the
// web fonts are in (AGENTS.md §8).

import type { Draw2D } from './util';

type Rect = readonly [number, number, number, number];
type G = CanvasRenderingContext2D;

export const PRINT_PX = [2048, 1024] as const;
export const PRINT = {
  menu: [0, 0, 1024, 640],
  board: [0, 640, 1024, 384],
  poster: [1024, 0, 512, 700],
  labelA: [1024, 700, 256, 324],
  labelB: [1280, 700, 256, 324],
  anatomy: [1536, 0, 512, 512],
  banksia: [1536, 512, 512, 512],
} satisfies Record<string, Rect>;

export const GLOW_PX = [1024, 512] as const;
export const GLOW = {
  neon: [0, 0, 1024, 256],
  window: [0, 256, 1024, 256],
} satisfies Record<string, Rect>;

const DISPLAY = '"Bowlby One", "Arial Black", sans-serif';
const BODY = 'Figtree, sans-serif';

const MENU: ReadonlyArray<readonly [string, string]> = [
  ['Flat white', '5.20'],
  ['Latte / Cap', '5.20'],
  ['Long black', '4.80'],
  ['Magic', '5.00'],
  ['Piccolo', '4.60'],
  ['Mocha', '5.80'],
  ['Chai latte', '5.50'],
  ['Iced long black', '5.40'],
  ['Hot chocky', '5.00'],
  ['Babycino', '2.00'],
];

function menu(g: G, w: number, h: number): void {
  g.fillStyle = '#6d4c33';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#1c2622';
  g.fillRect(22, 22, w - 44, h - 44);
  // Chalk dust: wiped sweeps, then yesterday's ghosts.
  g.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    g.strokeStyle = `rgba(255,255,255,${0.012 + (i % 4) * 0.006})`;
    g.lineWidth = 34;
    const y = 50 + ((i * 83) % (h - 100));
    g.beginPath();
    g.moveTo(60 + ((i * 131) % 300), y);
    g.quadraticCurveTo(w / 2, y + ((i * 37) % 60) - 30, w - 60 - ((i * 71) % 260), y + 12);
    g.stroke();
  }
  g.textAlign = 'center';
  g.fillStyle = '#f3efe6';
  g.font = `62px ${DISPLAY}`;
  g.fillText('Coffee', w / 2, 106);
  g.strokeStyle = '#e3a55f';
  g.lineWidth = 4;
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(w / 2 + s * 170, 88);
    g.quadraticCurveTo(w / 2 + s * 270, 66, w / 2 + s * 400, 88);
    g.stroke();
  }
  g.font = `600 31px ${BODY}`;
  MENU.forEach(([name, price], i) => {
    const x = 70 + (i < 5 ? 0 : 1) * 470;
    const y = 190 + (i % 5) * 70;
    g.textAlign = 'left';
    g.fillStyle = '#f3efe6';
    g.fillText(name, x, y);
    const from = x + g.measureText(name).width + 14;
    g.textAlign = 'right';
    g.fillStyle = '#f0c060';
    g.fillText(price, x + 404, y);
    g.fillStyle = 'rgba(243,239,230,.45)';
    for (let d = from; d < x + 330; d += 13) g.fillRect(d, y - 4, 3, 3);
  });
  g.fillStyle = '#9fc9b3';
  g.font = `italic 600 28px ${BODY}`;
  g.textAlign = 'center';
  g.fillText('Now hiring baristas. Ask Gaz (at your own risk).', w / 2, h - 58);
}

function poster(g: G, w: number, h: number): void {
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#f2b25e');
  sky.addColorStop(0.62, '#e46f4a');
  sky.addColorStop(1, '#b8463a');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#ffe2a6';
  g.beginPath();
  g.arc(w * 0.5, h * 0.52, 84, 0, 7);
  g.fill();
  // The harbour, then the bridge over it.
  g.fillStyle = '#24445f';
  g.fillRect(0, h * 0.82, w, h * 0.18);
  g.fillStyle = 'rgba(255,214,150,.5)';
  for (let i = 0; i < 15; i++)
    g.fillRect(w * 0.5 - 62 + ((i * 29) % 60), h * 0.83 + i * 8, 70 - i * 3, 3);
  g.strokeStyle = '#1a2330';
  g.fillStyle = '#1a2330';
  const deck = h * 0.78;
  const arch = (r: number, lw: number): void => {
    g.lineWidth = lw;
    g.beginPath();
    g.ellipse(w / 2, deck + 20, w * 0.42, r, 0, Math.PI, 0);
    g.stroke();
  };
  arch(205, 9);
  arch(168, 6);
  g.lineWidth = 3;
  for (let i = 1; i < 18; i++) {
    const a = Math.PI + (i * Math.PI) / 18;
    const x = w / 2 + Math.cos(a) * w * 0.42;
    g.beginPath();
    g.moveTo(x, deck + 20 + Math.sin(a) * 205);
    g.lineTo(x, deck);
    g.stroke();
  }
  g.fillRect(0, deck - 4, w, 14);
  for (const k of [0.04, 0.87]) g.fillRect(w * k, deck - 66, 44, 130);
  g.fillStyle = '#fff6e6';
  g.textAlign = 'center';
  g.font = `64px ${DISPLAY}`;
  g.fillText('Sydney', w / 2, 112);
  g.font = `600 26px ${BODY}`;
  g.fillText('Crown St, Surry Hills', w / 2, 158);
  g.strokeStyle = '#fbf5e8';
  g.lineWidth = 22;
  g.strokeRect(0, 0, w, h);
}

/** What's in a flat white, as a cutaway cup. */
function anatomy(g: G, w: number, h: number): void {
  g.fillStyle = '#f3ead8';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#2a211a';
  g.textAlign = 'center';
  g.font = `44px ${DISPLAY}`;
  g.fillText('Flat white', w / 2, 92);
  g.save();
  g.beginPath();
  g.moveTo(130, 160);
  g.quadraticCurveTo(138, 372, 206, 388);
  g.lineTo(306, 388);
  g.quadraticCurveTo(374, 372, 382, 160);
  g.closePath();
  g.clip();
  const layers: ReadonlyArray<readonly [string, number, number]> = [
    ['#fff8ea', 160, 190],
    ['#d9a566', 190, 318],
    ['#4a2813', 318, 390],
  ];
  for (const [c, a, b] of layers) {
    g.fillStyle = c;
    g.fillRect(100, a, 320, b - a);
  }
  g.restore();
  g.strokeStyle = '#2a211a';
  g.lineWidth = 7;
  g.beginPath();
  g.moveTo(130, 160);
  g.quadraticCurveTo(138, 372, 206, 388);
  g.lineTo(306, 388);
  g.quadraticCurveTo(374, 372, 382, 160);
  g.closePath();
  g.stroke();
  g.beginPath();
  g.arc(394, 236, 38, -1.3, 1.5);
  g.stroke();
  g.font = `600 23px ${BODY}`;
  g.fillStyle = '#2a211a';
  g.fillText('a thin cap of foam', w / 2 - 4, 184);
  g.fillText('silky milk', w / 2 - 4, 262);
  g.fillStyle = '#f7e6cc';
  g.fillText('double shot', w / 2 - 4, 360);
  g.fillStyle = '#b3452f';
  g.font = `600 24px ${BODY}`;
  g.fillText('Not a latte. Don’t ask Gaz.', w / 2, 452);
}

/** A banksia in two inks. */
function banksia(g: G, w: number, h: number): void {
  g.fillStyle = '#e9e4d4';
  g.fillRect(0, 0, w, h);
  g.translate(w / 2, h / 2 + 30);
  g.strokeStyle = '#4d3b2c';
  g.lineWidth = 12;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(0, 210);
  g.quadraticCurveTo(-12, 120, 0, 40);
  g.stroke();
  for (let i = 0; i < 18; i++) {
    const a = Math.PI * (0.06 + (i / 17) * 0.88);
    const side = i % 2 ? 1 : 0.86;
    g.save();
    g.translate(0, 74);
    g.rotate(a - Math.PI / 2);
    g.fillStyle = i % 3 ? '#4f7a5c' : '#35584a';
    g.beginPath();
    g.ellipse(0, 112 * side, 15, 104 * side, 0, 0, 7);
    g.fill();
    g.strokeStyle = '#dfe6cf';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, 20);
    g.lineTo(0, 206 * side);
    g.stroke();
    g.restore();
  }
  g.fillStyle = '#c9822f';
  g.beginPath();
  g.ellipse(0, -44, 60, 122, 0, 0, 7);
  g.fill();
  for (let r = 0; r < 19; r++)
    for (let c = -4; c <= 4; c++) {
      const y = -158 + r * 12.4;
      const k = Math.sqrt(Math.max(0, 1 - ((y + 44) / 122) ** 2));
      g.fillStyle = (r + c) % 2 ? '#f0b552' : '#e49a35';
      g.beginPath();
      g.ellipse(c * 15 * k + (r % 2 ? 5 : 0), y, 7, 9, 0, 0, 7);
      g.fill();
    }
  g.setTransform(1, 0, 0, 1, 0, 0);
}

/** The corkboard by the door: the neighbourhood's bits of paper. */
function board(g: G, w: number, h: number): void {
  g.fillStyle = '#5d4230';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#c39a68';
  g.fillRect(18, 18, w - 36, h - 36);
  for (let i = 0; i < 900; i++) {
    g.fillStyle = i % 2 ? 'rgba(90,58,30,.28)' : 'rgba(240,212,164,.3)';
    g.fillRect(20 + ((i * 181.3) % (w - 42)), 20 + ((i * 67.9) % (h - 42)), 4, 3);
  }
  const note = (
    x: number,
    y: number,
    nw: number,
    nh: number,
    tilt: number,
    paper: string,
    ink: string,
    head: string,
    lines: readonly string[],
  ): void => {
    g.save();
    g.translate(x, y);
    g.rotate(tilt);
    g.fillStyle = 'rgba(40,24,12,.3)';
    g.fillRect(5, 7, nw, nh);
    g.fillStyle = paper;
    g.fillRect(0, 0, nw, nh);
    g.fillStyle = ink;
    g.textAlign = 'center';
    g.font = `26px ${DISPLAY}`;
    g.fillText(head, nw / 2, 48, nw - 20);
    g.font = `600 18px ${BODY}`;
    lines.forEach((l, i) => g.fillText(l, nw / 2, 82 + i * 25, nw - 18));
    g.fillStyle = '#c8402f';
    g.beginPath();
    g.arc(nw / 2, 10, 8, 0, 7);
    g.fill();
    g.restore();
  };
  note(60, 56, 190, 250, -0.05, '#fbf4e2', '#2b2119', 'Lost cat', [
    'Ginger. Grumpy.',
    'Answers to',
    '“Biscuit”.',
  ]);
  note(282, 44, 230, 176, 0.03, '#f2c766', '#4a2a12', 'Trivia', [
    'Tuesdays, 7 pm',
    'upstairs at the pub',
  ]);
  note(300, 242, 200, 112, -0.02, '#cfe0ea', '#1d3346', 'Room to let', ['Ask at no. 14']);
  note(546, 52, 206, 284, 0.045, '#b8432f', '#ffeccf', 'Street fair', [
    'Saturday',
    'Crown St',
    'Bring the dog',
  ]);
  note(786, 60, 186, 210, -0.035, '#e6efdd', '#2f4a3a', 'Guitar', [
    'lessons',
    'All levels,',
    'patient teacher',
  ]);
}

const label = (
  g: G,
  w: number,
  h: number,
  paper: string,
  ink: string,
  name: string,
  notes: string,
): void => {
  g.fillStyle = paper;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = ink;
  g.lineWidth = 6;
  g.strokeRect(14, 14, w - 28, h - 28);
  g.fillStyle = ink;
  g.textAlign = 'center';
  g.font = `36px ${DISPLAY}`;
  g.fillText(name, w / 2, 112, w - 50);
  g.beginPath();
  g.ellipse(w / 2, 178, 30, 42, 0.5, 0, 7);
  g.fill();
  g.strokeStyle = paper;
  g.beginPath();
  g.moveTo(w / 2 - 18, 148);
  g.quadraticCurveTo(w / 2 + 16, 176, w / 2 - 2, 214);
  g.stroke();
  g.font = `600 22px ${BODY}`;
  g.fillText(notes, w / 2, 274, w - 46);
};

const at = (g: G, r: Rect, draw: (g: G, w: number, h: number) => void): void => {
  // A layer per picture: each resets its own transform and can't paint over its neighbours.
  const c = document.createElement('canvas');
  c.width = r[2];
  c.height = r[3];
  draw(c.getContext('2d') as G, r[2], r[3]);
  g.drawImage(c, r[0], r[1]);
};

export const drawPrints: Draw2D = (g) => {
  at(g, PRINT.menu, menu);
  at(g, PRINT.board, board);
  at(g, PRINT.poster, poster);
  at(g, PRINT.anatomy, anatomy);
  at(g, PRINT.banksia, banksia);
  at(g, PRINT.labelA, (c, w, h) => label(c, w, h, '#f3ead8', '#7a2e20', 'House', 'choc, caramel'));
  at(g, PRINT.labelB, (c, w, h) =>
    label(c, w, h, '#234a3d', '#f0cf86', 'Single', 'citrus, floral'),
  );
};

/** The neon tube: a wide halo, a tight one, then the near-white core. */
function neon(g: G, w: number, h: number): void {
  g.font = `italic 400 116px ${DISPLAY}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  for (const [blur, colour, lw, stroke] of [
    [46, '#ff5a2c', 16, 'rgba(255,96,50,.35)'],
    [20, '#ff7a45', 9, 'rgba(255,130,80,.85)'],
    [6, '#ffb48c', 4, '#fff1e2'],
  ] as const) {
    g.shadowColor = colour;
    g.shadowBlur = blur;
    g.strokeStyle = stroke;
    g.lineWidth = lw;
    g.strokeText('no wukkas', w / 2, h / 2);
  }
}

/** The lettering on the glass, for the street: from in here it reads backwards, dark on the light. */
function windowSign(g: G, w: number): void {
  g.translate(w, 0);
  g.scale(-1, 1);
  g.textAlign = 'center';
  g.fillStyle = 'rgba(27,44,38,.86)';
  g.font = `72px ${DISPLAY}`;
  g.fillText('No Wukkas Café', w / 2, 104, w - 60);
  g.font = `600 40px ${BODY}`;
  g.fillText('Coffee from 7, every morning', w / 2, 172, w - 60);
  g.fillRect(w / 2 - 250, 204, 500, 5);
}

export const drawGlow: Draw2D = (g) => {
  at(g, GLOW.neon, neon);
  at(g, GLOW.window, windowSign);
};
