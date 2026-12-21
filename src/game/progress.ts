import { CARD_IDS, type CardId } from './brawl';

/**
 * Experience and levels. Experience comes only from playing and can never be bought,
 * so the powers it unlocks show how much someone has played, not what they spent.
 * Coins are separate and pay for attacks, skins and emotes.
 */

export const XP = {
  capture: 5,
  powerPlayed: 5,
  gameFinished: 30,
  /** Extra for beating the computer, by level. */
  beatComputer: { beginner: 20, easy: 35, medium: 55, hard: 80 } as Record<string, number>,
  wonOnline: 50,
} as const;

/** Total experience needed to reach a level. Level 1 needs none; each level after takes 100 more than the one before. */
export const xpForLevel = (level: number): number => 50 * Math.max(0, level - 1) * Math.max(1, level);

export function levelFor(xp: number): number {
  let level = 1;
  while (xpForLevel(level + 1) <= xp) level++;
  return level;
}

/** How far through the current level, for a progress bar. */
export function levelProgress(xp: number): { level: number; into: number; span: number } {
  const level = levelFor(xp);
  return { level, into: xp - xpForLevel(level), span: xpForLevel(level + 1) - xpForLevel(level) };
}

/** The level at which each power joins the library. Three are there from the start so Brawl can always deal a hand. */
export const POWER_LEVEL: Record<CardId, number> = {
  shield: 1,
  sprint: 1,
  rally: 1,
  freeze: 2,
  boost: 2,
  fortify: 3,
  drain: 3,
  swap: 4,
  leap: 5,
  shove: 6,
  mirror: 7,
  recall: 8,
  knighting: 9,
  wind: 10,
};

export const POWERS_IN_ORDER: CardId[] = [...CARD_IDS].sort((a, b) => POWER_LEVEL[a] - POWER_LEVEL[b]);
export const unlockedPowers = (xp: number): CardId[] => POWERS_IN_ORDER.filter((id) => POWER_LEVEL[id] <= levelFor(xp));
/** Powers gained by going from one amount of experience to another. */
export const newPowers = (before: number, after: number): CardId[] => POWERS_IN_ORDER.filter((id) => POWER_LEVEL[id] > levelFor(before) && POWER_LEVEL[id] <= levelFor(after));

export function gameXp(game: { computerLevel?: string; online?: boolean; won: boolean | null }): number {
  let xp: number = XP.gameFinished;
  if (game.won && game.computerLevel) xp += XP.beatComputer[game.computerLevel] ?? 0;
  if (game.won && game.online) xp += XP.wonOnline;
  return xp;
}

const KEY = 'battle-chess.progress.v1';

export function parseXp(raw: unknown): number {
  const xp = raw && typeof raw === 'object' ? (raw as { xp?: unknown }).xp : undefined;
  return typeof xp === 'number' && Number.isFinite(xp) && xp > 0 ? Math.floor(xp) : 0;
}

export function loadXp(): number {
  try {
    return parseXp(JSON.parse(localStorage.getItem(KEY) ?? 'null'));
  } catch {
    return 0;
  }
}

export function saveXp(xp: number): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ xp }));
  } catch {
    /* Experience earned this visit is lost if the device will not store it. */
  }
}
