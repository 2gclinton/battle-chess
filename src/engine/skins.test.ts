import { afterEach, describe, expect, it } from 'vitest';
import { ARMIES, ART, PALETTE, PIECE_TYPES, pixels, SKINS, skinsFor, wear } from './sprites';

const colours = (army: 'hero' | 'skel', look: 'classic' | 'character' = 'character'): string => PIECE_TYPES.map((t) => pixels(army, t, look).map((p) => p[2]).join('')).join('|');

describe('skins', () => {
  afterEach(() => {
    wear('hero', undefined);
    wear('skel', undefined);
  });

  it('gives each army a free first skin and unique ids', () => {
    for (const army of ARMIES) {
      expect(skinsFor(army)[0]?.price).toBe(0);
      expect(skinsFor(army).length).toBeGreaterThanOrEqual(3);
    }
    expect(new Set(SKINS.map((s) => s.id)).size).toBe(SKINS.length);
  });

  it('only swaps colours the army really uses, so every paid skin is visible', () => {
    for (const skin of SKINS) {
      const used = new Set(Object.values(ART[skin.army]).flat().join(''));
      for (const key of Object.keys(skin.swap)) {
        expect(PALETTE[key], `${skin.id} swaps unknown key ${key}`).toBeDefined();
        expect(used.has(key), `${skin.id} swaps ${key}, which ${skin.army} never uses`).toBe(true);
      }
      if (skin.price > 0) {
        const plain = colours(skin.army);
        wear(skin.army, skin.id);
        expect(colours(skin.army)).not.toBe(plain);
        wear(skin.army, undefined);
      }
    }
  });

  it('never changes a shape, the other army, or the classic chess pieces', () => {
    const shape = (army: 'hero' | 'skel'): string => PIECE_TYPES.map((t) => pixels(army, t).map((p) => `${p[0]},${p[1]}`).join(' ')).join('|');
    const before = { hero: shape('hero'), skel: colours('skel'), classic: colours('hero', 'classic') };
    wear('hero', 'hero-crimson');
    expect(shape('hero')).toBe(before.hero);
    expect(colours('skel')).toBe(before.skel);
    expect(colours('hero', 'classic')).toBe(before.classic);
  });

  it('ignores a skin that belongs to the other army', () => {
    const plain = colours('hero');
    wear('hero', 'skel-frost');
    expect(colours('hero')).toBe(plain);
  });
});
