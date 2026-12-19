import { describe, expect, it } from 'vitest';
import { expectedScore, newPlayer, rateGame, RATING_FLOOR, START_RATING } from './rating';

describe('Elo rating', () => {
  it('expects equal players to split the points, and the two sides to add up to one', () => {
    expect(expectedScore(1500, 1500)).toBe(0.5);
    expect(expectedScore(1700, 1300) + expectedScore(1300, 1700)).toBeCloseTo(1);
    expect(expectedScore(1600, 1200)).toBeCloseTo(0.909, 3);
  });

  it('moves two new players by the same amount in opposite directions', () => {
    const [winner, loser] = rateGame(newPlayer(), newPlayer(), 1);
    expect(winner).toEqual({ rating: START_RATING + 20, games: 1 });
    expect(loser).toEqual({ rating: START_RATING - 20, games: 1 });
  });

  it('leaves equal players where they are after a draw', () => {
    const [a, b] = rateGame({ rating: 1400, games: 50 }, { rating: 1400, games: 50 }, 0.5);
    expect([a.rating, b.rating]).toEqual([1400, 1400]);
  });

  it('rewards an upset more than an expected win', () => {
    const strong = { rating: 1800, games: 50 };
    const weak = { rating: 1200, games: 50 };
    const [upset] = rateGame(weak, strong, 1);
    const [expected] = rateGame(strong, weak, 1);
    expect(upset.rating - weak.rating).toBeGreaterThan(expected.rating - strong.rating);
    expect(expected.rating).toBeGreaterThanOrEqual(strong.rating);
  });

  it('moves a settled player less than a new one', () => {
    const [fresh] = rateGame({ rating: 1200, games: 0 }, { rating: 1200, games: 0 }, 1);
    const [settled] = rateGame({ rating: 1200, games: 40 }, { rating: 1200, games: 40 }, 1);
    expect(fresh.rating - 1200).toBeGreaterThan(settled.rating - 1200);
  });

  it('never drops below the floor', () => {
    const [low] = rateGame({ rating: RATING_FLOOR + 3, games: 5 }, { rating: RATING_FLOOR + 3, games: 5 }, 0);
    expect(low.rating).toBe(RATING_FLOOR);
  });
});
