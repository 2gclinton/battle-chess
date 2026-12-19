/**
 * Elo ratings for games between two people. Pure maths with no storage, so the online
 * room can use it when ratings are switched on, and it can be tested on its own.
 * Games against the computer are never rated.
 */

export const START_RATING = 1200;
/** New players move quickly towards their real strength, then settle. */
export const PROVISIONAL_GAMES = 20;
const K_PROVISIONAL = 40;
const K_SETTLED = 20;
/** Nobody drops below this, so a bad run never feels hopeless. */
export const RATING_FLOOR = 100;

export interface Rated {
  rating: number;
  games: number;
}

/** The share of points a player is expected to score against an opponent, from 0 to 1. */
export function expectedScore(rating: number, opponent: number): number {
  return 1 / (1 + 10 ** ((opponent - rating) / 400));
}

const kFactor = (games: number): number => (games < PROVISIONAL_GAMES ? K_PROVISIONAL : K_SETTLED);

/** `score` is the first player's result: 1 for a win, 0.5 for a draw, 0 for a loss. */
export function rateGame(a: Rated, b: Rated, score: 0 | 0.5 | 1): [Rated, Rated] {
  const next = (p: Rated, other: Rated, s: number): Rated => ({
    rating: Math.max(RATING_FLOOR, Math.round(p.rating + kFactor(p.games) * (s - expectedScore(p.rating, other.rating)))),
    games: p.games + 1,
  });
  return [next(a, b, score), next(b, a, 1 - score)];
}

export const newPlayer = (): Rated => ({ rating: START_RATING, games: 0 });
