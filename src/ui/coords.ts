import { SQUARE } from '../engine/board';

/** A 3 by 5 pixel font for the board's edge labels, so they stay sharp at any zoom. */
const GLYPHS: Record<string, string[]> = {
  a: ['...', '.##', '#.#', '#.#', '.##'],
  b: ['#..', '##.', '#.#', '#.#', '##.'],
  c: ['...', '.##', '#..', '#..', '.##'],
  d: ['..#', '.##', '#.#', '#.#', '.##'],
  e: ['...', '.#.', '###', '#..', '.##'],
  f: ['.##', '#..', '##.', '#..', '#..'],
  g: ['.##', '#.#', '.##', '..#', '##.'],
  h: ['#..', '##.', '#.#', '#.#', '#.#'],
  1: ['.#.', '##.', '.#.', '.#.', '###'],
  2: ['##.', '..#', '.#.', '#..', '###'],
  3: ['##.', '..#', '.#.', '..#', '##.'],
  4: ['#.#', '#.#', '###', '..#', '..#'],
  5: ['###', '#..', '##.', '..#', '##.'],
  6: ['.##', '#..', '###', '#.#', '###'],
  7: ['###', '..#', '.#.', '.#.', '.#.'],
  8: ['###', '#.#', '###', '#.#', '###'],
};
const ON_LIGHT = '#8a8459';
const ON_DARK = '#c9c08e';

function glyph(ctx: CanvasRenderingContext2D, ch: string, x: number, y: number): void {
  GLYPHS[ch]!.forEach((row, dy) => [...row].forEach((p, dx) => p === '#' && ctx.fillRect(x + dx, y + dy, 1, 1)));
}

/** Files along the bottom edge and ranks up the left edge, in the corners the sprites leave free. */
export function drawCoordinates(ctx: CanvasRenderingContext2D, flipped: boolean): void {
  for (let i = 0; i < 8; i++) {
    const file = String.fromCharCode(97 + (flipped ? 7 - i : i));
    const rank = String(flipped ? i + 1 : 8 - i);
    // Bottom row square in column i, and left column square in row i.
    ctx.fillStyle = (i + 7) % 2 === 0 ? ON_LIGHT : ON_DARK;
    glyph(ctx, file, i * SQUARE + SQUARE - 3, 7 * SQUARE + SQUARE - 6);
    ctx.fillStyle = i % 2 === 0 ? ON_LIGHT : ON_DARK;
    glyph(ctx, rank, 0, i * SQUARE + 1);
  }
}
