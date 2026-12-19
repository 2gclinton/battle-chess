/** Board geometry and drawing, in world pixels. One square is 22 pixels; a 16 pixel sprite sits 3 pixels in. */
export const SQUARE = 22;
export const SPRITE_INSET = 3;

const THEME = { light: '#d8c79a', dark: '#7f9a62', lightSpeck: '#cbb986', darkSpeck: '#718b55' };

/** Top-left world position of a sprite standing on the square at this column and row (row 0 is the top). */
export function squareOrigin(col: number, row: number): { x: number; y: number } {
  return { x: col * SQUARE + SPRITE_INSET, y: row * SQUARE + SPRITE_INSET };
}

export function drawSquares(ctx: CanvasRenderingContext2D, cols: number, rows: number): void {
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const light = (c + r) % 2 === 0;
      const x = c * SQUARE;
      const y = r * SQUARE;
      ctx.fillStyle = light ? THEME.light : THEME.dark;
      ctx.fillRect(x, y, SQUARE, SQUARE);
      ctx.fillStyle = light ? THEME.lightSpeck : THEME.darkSpeck;
      const h = (c * 7 + r * 13) % 5;
      ctx.fillRect(x + 3 + h, y + 4 + ((h * 3) % 9), 2, 1);
      ctx.fillRect(x + 14 - h, y + 15 - ((h * 2) % 6), 1, 1);
      ctx.fillRect(x + 9, y + 18 - h, 2, 1);
    }
  }
}
