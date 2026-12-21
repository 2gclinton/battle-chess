import type { Army, PieceType } from './types';

/**
 * Coins and what they have unlocked, kept on this device. Coins are earned by playing.
 * The rules here are pure, so they can be tested without a browser; load and save are at the bottom.
 */

export interface Wallet {
  coins: number;
  /** Ids of everything bought, such as `attack:hero:n:2`. */
  owned: string[];
  /** Coins paid for with real money that are already in `coins` (see accountSync.ts). */
  credited: number;
}

/** Every new player starts with enough for one cheap unlock. */
export const STARTING_COINS = 60;
/** The price of a piece's first, second, third and fourth attack. The first is free for everyone. */
export const ATTACK_PRICES = [0, 40, 80, 120] as const;
export const REWARDS = {
  capture: 2,
  gameFinished: 10,
  /** Extra for beating the computer, by level. */
  beatComputer: { beginner: 15, easy: 25, medium: 40, hard: 60 } as Record<string, number>,
  wonOnline: 30,
} as const;

export const attackId = (army: Army, type: PieceType, index: number): string => `attack:${army}:${type}:${index}`;
export const attackPrice = (index: number): number => ATTACK_PRICES[index] ?? ATTACK_PRICES[ATTACK_PRICES.length - 1]!;

export const newWallet = (): Wallet => ({ coins: STARTING_COINS, owned: [], credited: 0 });

export function ownsAttack(w: Wallet, army: Army, type: PieceType, index: number): boolean {
  return attackPrice(index) === 0 || w.owned.includes(attackId(army, type, index));
}

/** The attacks a piece may use in a game: the free one plus any bought. Never empty. */
export function usableAttacks(w: Wallet, army: Army, type: PieceType, count: number): number[] {
  const picks: number[] = [];
  for (let i = 0; i < count; i++) if (ownsAttack(w, army, type, i)) picks.push(i);
  return picks.length ? picks : [0];
}

export function earn(w: Wallet, coins: number): Wallet {
  return coins > 0 ? { ...w, coins: w.coins + Math.floor(coins) } : w;
}

/** Buys something, or returns null if it is already owned or costs more than the wallet holds. */
export function buy(w: Wallet, id: string, price: number): Wallet | null {
  if (w.owned.includes(id) || price < 0 || price > w.coins) return null;
  return { ...w, coins: w.coins - price, owned: [...w.owned, id] };
}

/** What a finished game pays. `won` is null when two people shared the device. */
export function gameReward(game: { computerLevel?: string; online?: boolean; won: boolean | null }): number {
  let coins: number = REWARDS.gameFinished;
  if (game.won && game.computerLevel) coins += REWARDS.beatComputer[game.computerLevel] ?? 0;
  if (game.won && game.online) coins += REWARDS.wonOnline;
  return coins;
}

const KEY = 'battle-chess.wallet.v1';

/** Reads anything, returns a sound wallet. Storage on a phone can hold old or damaged data. */
export function parseWallet(raw: unknown): Wallet {
  if (!raw || typeof raw !== 'object') return newWallet();
  const w = raw as Partial<Wallet>;
  const coins = typeof w.coins === 'number' && Number.isFinite(w.coins) && w.coins >= 0 ? Math.floor(w.coins) : STARTING_COINS;
  const owned = Array.isArray(w.owned) ? [...new Set(w.owned.filter((id): id is string => typeof id === 'string'))] : [];
  const credited = typeof w.credited === 'number' && Number.isFinite(w.credited) && w.credited > 0 ? Math.floor(w.credited) : 0;
  return { coins, owned, credited };
}

export function loadWallet(): Wallet {
  try {
    return parseWallet(JSON.parse(localStorage.getItem(KEY) ?? 'null'));
  } catch {
    return newWallet();
  }
}

export function saveWallet(w: Wallet): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(w));
  } catch {
    /* Coins earned this visit are lost if the device will not store them. */
  }
}
