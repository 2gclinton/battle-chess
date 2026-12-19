import { describe, expect, it } from 'vitest';
import { ARMIES, ART, PALETTE, PIECE_TYPES, SPRITE_SIZE, pixels } from './sprites';

describe('sprite grids', () => {
  for (const army of ARMIES) {
    for (const type of PIECE_TYPES) {
      it(`${army} ${type} is a ${SPRITE_SIZE} by ${SPRITE_SIZE} grid of known colours`, () => {
        const rows = ART[army][type];
        expect(rows).toHaveLength(SPRITE_SIZE);
        for (const row of rows) {
          expect(row).toHaveLength(SPRITE_SIZE);
          for (const key of row) expect(key === '.' || key in PALETTE).toBe(true);
        }
        expect(pixels(army, type).length).toBeGreaterThan(40);
      });
    }
  }
});
