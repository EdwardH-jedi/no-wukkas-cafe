// Paints a BoardModel onto a 2D canvas: the texture of the world-space order board. Sizes are for a
// headset: the smallest text is ~3 cm tall on a 1.6 m board, readable at arm's length. Pure
// drawing, no state: the caller decides when to repaint (boardKey).

import type { BoardModel, PatienceLevel, TicketModel } from './boardModel';

export const BOARD_W = 2048;
export const BOARD_H = 896;
const HEAD_H = 168;
const GAP = 28;
const MAX_COLS = 5;

const INK = '#2a1f18';
const PAPER = '#f6f0e2';
const BOARD = '#1d1611';
const CREAM = '#f3e7cf';
const LEVEL: Record<PatienceLevel, string> = { ok: '#5fa152', warn: '#e0a030', bad: '#d4553f' };
const FONT = 'Figtree, system-ui, sans-serif';
const DISPLAY = '"Bowlby One", Impact, sans-serif';

/** Break `text` into lines no wider than `maxW` px in the context's current font. */
export function wrap(g: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const lines: string[] = [];
  let cur = '';
  for (const word of text.split(' ')) {
    const next = cur ? `${cur} ${word}` : word;
    if (cur && g.measureText(next).width > maxW) {
      lines.push(cur);
      cur = word;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}

function chip(g: CanvasRenderingContext2D, x: number, label: string, value: string, hot = false) {
  g.textAlign = 'left';
  g.fillStyle = 'rgba(243,231,207,0.62)';
  g.font = `600 30px ${FONT}`;
  g.fillText(label.toUpperCase(), x, 66);
  g.fillStyle = hot ? '#ff8a73' : CREAM;
  g.font = `800 64px ${FONT}`;
  g.fillText(value, x, 134);
}

function ticket(
  g: CanvasRenderingContext2D,
  t: TicketModel,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  g.fillStyle = PAPER;
  g.beginPath();
  g.roundRect(x, y, w, h, 18);
  g.fill();
  g.fillStyle = INK;
  g.textAlign = 'left';
  const pad = 26;
  let ty = y + 70;
  g.font = `800 52px ${FONT}`;
  g.fillText(`#${t.no} ${t.name}`, x + pad, ty, w - pad * 2);
  if (t.tag) {
    ty += 46;
    g.fillStyle = '#6b5a4a';
    g.font = `500 32px ${FONT}`;
    g.fillText(t.tag, x + pad, ty, w - pad * 2);
    g.fillStyle = INK;
  }
  g.font = `700 46px ${FONT}`;
  ty += 62;
  for (const line of wrap(g, t.order, w - pad * 2).slice(0, 6)) {
    g.fillText(line, x + pad, ty);
    ty += 54;
  }
  if (t.note) {
    g.fillStyle = '#9a3b2b';
    g.font = `700 34px ${FONT}`;
    g.fillText(`↩ ${t.note}`, x + pad, y + h - 78);
  }
  // Patience: a bar, and the word, so colour is never the only signal.
  const by = y + h - 50;
  g.fillStyle = 'rgba(42,31,24,0.16)';
  g.beginPath();
  g.roundRect(x + pad, by, w - pad * 2, 22, 11);
  g.fill();
  g.fillStyle = LEVEL[t.level];
  g.beginPath();
  g.roundRect(x + pad, by, Math.max(22, (w - pad * 2) * t.patience), 22, 11);
  g.fill();
}

export function drawBoard(g: CanvasRenderingContext2D, m: BoardModel): void {
  g.clearRect(0, 0, BOARD_W, BOARD_H);
  g.fillStyle = BOARD;
  g.beginPath();
  g.roundRect(0, 0, BOARD_W, BOARD_H, 36);
  g.fill();
  // Header: which shift, then the chips.
  g.textBaseline = 'alphabetic';
  g.fillStyle = CREAM;
  g.textAlign = 'left';
  g.font = `400 54px ${DISPLAY}`;
  g.fillText(m.day, 48, 104);
  chip(g, 1010, 'Time', m.clock);
  chip(g, 1250, 'Served', m.served);
  chip(g, 1510, 'Walk-outs', m.walkouts, m.walkoutsHot);
  chip(g, 1790, 'Tips', m.tips);
  g.fillStyle = 'rgba(243,231,207,0.18)';
  g.fillRect(48, HEAD_H, BOARD_W - 96, 3);

  const top = HEAD_H + 28;
  const h = BOARD_H - top - 40;
  if (m.tickets.length === 0) {
    g.fillStyle = 'rgba(243,231,207,0.7)';
    g.textAlign = 'center';
    g.font = `600 52px ${FONT}`;
    g.fillText(
      m.live ? 'No tickets. Take an order at the register.' : 'Doors closed.',
      BOARD_W / 2,
      top + h / 2,
    );
    return;
  }
  const shown = m.tickets.slice(0, MAX_COLS);
  const w = Math.min(380, (BOARD_W - 96 - GAP * (MAX_COLS - 1)) / MAX_COLS + 0);
  shown.forEach((t, i) => ticket(g, t, 48 + i * (w + GAP), top, w, h));
  if (m.behind > 0 || m.tickets.length > MAX_COLS) {
    const more = m.behind + Math.max(0, m.tickets.length - MAX_COLS);
    g.fillStyle = CREAM;
    g.textAlign = 'right';
    g.font = `700 40px ${FONT}`;
    g.fillText(`+${more} more`, BOARD_W - 48, BOARD_H - 8);
  }
}
