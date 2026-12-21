import { drawSquares, SQUARE, squareOrigin } from '../engine/board';
import { sprite, type Look, type PieceType } from '../engine/sprites';
import type { CardId } from '../game/brawl';
import { el } from './dom';

/**
 * A tiny before-and-after picture of each power, drawn with the game's own squares and pieces.
 * Grids read top row first. Capitals are Heroes, small letters Skeletons, dots empty squares.
 * The Heroes play from the bottom, so "your first row" is the bottom row.
 */
interface Demo {
  before: string[];
  after: string[];
  /** A square to mark in the after picture, by column and row. */
  mark?: { col: number; row: number; kind: 'shield' | 'ice' | 'new' };
}

export const DEMOS: Partial<Record<CardId, Demo>> = {
  shield: { before: ['.p.', 'N..', '...'], after: ['.p.', 'N..', '...'], mark: { col: 0, row: 1, kind: 'shield' } },
  freeze: { before: ['.n.', '...', '.P.'], after: ['.n.', '...', '.P.'], mark: { col: 1, row: 0, kind: 'ice' } },
  swap: { before: ['...', '...', 'NB.'], after: ['...', '...', 'BN.'] },
  rally: { before: ['...', 'P.P', '...'], after: ['...', 'PPP', '...'], mark: { col: 1, row: 1, kind: 'new' } },
  sprint: { before: ['...', '...', '.P.', '...'], after: ['.P.', '...', '...', '...'] },
  wind: { before: ['.p.', 'N..', '...'], after: ['.p.', '...', '..N'] },
  fortify: { before: ['...', '.P.', '...'], after: ['...', '...', '.P.'] },
  leap: { before: ['...', 'PP.', 'B..'], after: ['.B.', 'PP.', '...'] },
  shove: { before: ['...', '.n.', '.P.'], after: ['.n.', '...', '.P.'] },
  mirror: { before: ['....', 'N...'], after: ['....', '...N'] },
  recall: { before: ['.R.', '...', '...'], after: ['...', '...', '..R'] },
  knighting: { before: ['...', '.P.', '...'], after: ['...', '.N.', '...'] },
};

const GAP = 18;

function drawGrid(c: CanvasRenderingContext2D, grid: string[], ox: number, oy: number, look: Look, changed: Set<string>, mark?: Demo['mark']): void {
  c.save();
  c.translate(ox, oy);
  drawSquares(c, grid[0]!.length, grid.length);
  for (const key of changed) {
    const [col, row] = key.split(',').map(Number) as [number, number];
    c.fillStyle = 'rgba(246, 201, 69, 0.45)';
    c.fillRect(col * SQUARE, row * SQUARE, SQUARE, SQUARE);
  }
  if (mark?.kind === 'ice') {
    c.fillStyle = 'rgba(127, 212, 255, 0.7)';
    c.fillRect(mark.col * SQUARE, mark.row * SQUARE, SQUARE, SQUARE);
  }
  grid.forEach((line, row) => {
    [...line].forEach((ch, col) => {
      if (ch === '.') return;
      const o = squareOrigin(col, row);
      c.drawImage(sprite(ch === ch.toUpperCase() ? 'hero' : 'skel', ch.toLowerCase() as PieceType, look).img, o.x, o.y);
    });
  });
  if (mark?.kind === 'shield') {
    c.fillStyle = '#f6c945';
    const x = mark.col * SQUARE;
    const y = mark.row * SQUARE;
    for (const [dx, dy, w, h] of [[0, 0, SQUARE, 2], [0, SQUARE - 2, SQUARE, 2], [0, 0, 2, SQUARE], [SQUARE - 2, 0, 2, SQUARE]] as const) c.fillRect(x + dx, y + dy, w, h);
  }
  c.restore();
}

/** Draws the before picture, an arrow, and the after picture side by side. */
export function powerDemo(id: CardId, look: Look): HTMLElement {
  const d = DEMOS[id];
  if (!d) return clockDemo(id);
  const cols = d.before[0]!.length;
  const rows = d.before.length;
  const w = cols * SQUARE;
  const h = rows * SQUARE;
  const canvas = el('canvas', { className: 'demo', width: w * 2 + GAP, height: h });
  canvas.setAttribute('aria-hidden', 'true');
  const c = canvas.getContext('2d')!;
  const changed = new Set<string>();
  d.after.forEach((line, row) => [...line].forEach((ch, col) => ch !== d.before[row]![col] && changed.add(`${col},${row}`)));
  if (d.mark) changed.add(`${d.mark.col},${d.mark.row}`);
  if (d.mark && d.mark.kind !== 'new') changed.delete(`${d.mark.col},${d.mark.row}`);
  drawGrid(c, d.before, 0, 0, look, new Set(), undefined);
  drawGrid(c, d.after, w + GAP, 0, look, changed, d.mark);
  // A chunky pixel arrow between the two pictures.
  const ax = w + 3;
  const ay = Math.round(h / 2);
  c.fillStyle = '#f6c945';
  c.fillRect(ax, ay - 1, 8, 3);
  for (let i = 0; i < 5; i++) c.fillRect(ax + 8 + i, ay - 4 + i, 1, 9 - i * 2);
  return canvas;
}

/** The time powers show two clocks: yours or theirs, before and after. */
function clockDemo(id: CardId): HTMLElement {
  const [who, from, to] = id === 'drain' ? ['Theirs', '3:00', '2:24'] : ['Yours', '3:00', '3:36'];
  const box = el('div', { className: 'demo clockdemo' }, [el('small', { textContent: who }), el('span', { className: 'cface', textContent: from }), el('b', { textContent: '→' }), el('span', { className: id === 'drain' ? 'cface down' : 'cface up', textContent: to })]);
  box.setAttribute('aria-hidden', 'true');
  return box;
}
