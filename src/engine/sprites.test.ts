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

describe('classic pieces', () => {
  it('are 16 by 16 and use only their three colours', async () => {
    const { CLASSIC, CLASSIC_COLOURS, PIECE_TYPES, pixels } = await import('./sprites');
    for (const type of PIECE_TYPES) {
      expect(CLASSIC[type]).toHaveLength(16);
      for (const row of CLASSIC[type]) expect(row).toMatch(/^[.kfs]{16}$/);
      // Light body for the Heroes, dark body for the Skeletons.
      const hero = new Set(pixels('hero', type, 'classic').map((p) => p[2]));
      const skel = new Set(pixels('skel', type, 'classic').map((p) => p[2]));
      expect(hero.has(CLASSIC_COLOURS.hero.f!)).toBe(true);
      expect(skel.has(CLASSIC_COLOURS.skel.f!)).toBe(true);
    }
  });
});
