import { describe, expect, it } from 'vitest';
import { CARD_IDS } from './brawl';
import { gameXp, levelFor, levelProgress, newPowers, parseXp, POWER_LEVEL, unlockedPowers, xpForLevel } from './progress';

describe('experience and levels', () => {
  it('starts at level 1 and asks for more experience each level', () => {
    expect(levelFor(0)).toBe(1);
    expect(xpForLevel(2)).toBe(100);
    expect(levelFor(99)).toBe(1);
    expect(levelFor(100)).toBe(2);
    expect(levelFor(xpForLevel(10))).toBe(10);
    for (let level = 2; level < 12; level++) expect(xpForLevel(level + 1) - xpForLevel(level)).toBeGreaterThan(xpForLevel(level) - xpForLevel(level - 1));
  });

  it('reports progress inside the current level', () => {
    expect(levelProgress(150)).toEqual({ level: 2, into: 50, span: 200 });
  });

  it('gives every power a level, with exactly three to start so a hand can always be dealt', () => {
    for (const id of CARD_IDS) expect(POWER_LEVEL[id]).toBeGreaterThanOrEqual(1);
    expect(unlockedPowers(0)).toHaveLength(3);
    expect(unlockedPowers(xpForLevel(10)).sort()).toEqual([...CARD_IDS].sort());
  });

  it('unlocks powers only by passing their level', () => {
    expect(unlockedPowers(99)).not.toContain('freeze');
    expect(unlockedPowers(100)).toContain('freeze');
    expect(newPowers(90, 110)).toEqual(['freeze', 'boost']);
    expect(newPowers(110, 120)).toEqual([]);
    expect(newPowers(0, xpForLevel(4))).toEqual(['freeze', 'boost', 'fortify', 'drain', 'swap']);
  });

  it('pays more experience for harder wins and the same for any finished game', () => {
    expect(gameXp({ won: null })).toBe(gameXp({ computerLevel: 'hard', won: false }));
    expect(gameXp({ computerLevel: 'hard', won: true })).toBeGreaterThan(gameXp({ computerLevel: 'easy', won: true }));
  });

  it('repairs damaged saved data', () => {
    expect(parseXp(null)).toBe(0);
    expect(parseXp({ xp: -4 })).toBe(0);
    expect(parseXp({ xp: '9' })).toBe(0);
    expect(parseXp({ xp: 12.8 })).toBe(12);
  });
});
