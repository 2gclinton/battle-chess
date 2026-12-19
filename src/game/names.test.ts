import { describe, expect, it } from 'vitest';
import { ADJECTIVES, ANIMALS, groupName, nickname, PLACES, validIndex } from './names';

describe('names', () => {
  it('has no repeated words, so two positions never read the same', () => {
    for (const list of [ADJECTIVES, ANIMALS, PLACES]) expect(new Set(list).size).toBe(list.length);
  });

  it('builds a name from positions and never fails on a bad one', () => {
    expect(nickname(0, 0)).toBe('Brave Otter');
    expect(groupName(1, 0)).toBe('Clever Castle');
    expect(nickname(-1, 9999)).toMatch(/^[A-Z][a-z]+ [A-Z][a-z]+$/);
    expect(nickname(Number.NaN, 2.5)).toMatch(/^[A-Z][a-z]+ [A-Z][a-z]+$/);
  });

  it('accepts only whole positions inside a list', () => {
    expect(validIndex(0, ADJECTIVES)).toBe(true);
    expect(validIndex(ADJECTIVES.length, ADJECTIVES)).toBe(false);
    expect(validIndex(1.5, ADJECTIVES)).toBe(false);
    expect(validIndex('1', ADJECTIVES)).toBe(false);
    expect(validIndex(-1, ADJECTIVES)).toBe(false);
  });
});
