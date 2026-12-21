import { describe, expect, it } from 'vitest';
import { ATTACK_PRICES, attackId, buy, earn, gameReward, newWallet, ownsAttack, parseWallet, STARTING_COINS, usableAttacks } from './wallet';

describe('wallet', () => {
  it('starts with the first attack of every piece and nothing else', () => {
    const w = newWallet();
    expect(w.coins).toBe(STARTING_COINS);
    expect(ownsAttack(w, 'hero', 'n', 0)).toBe(true);
    expect(ownsAttack(w, 'skel', 'q', 3)).toBe(false);
    expect(usableAttacks(w, 'hero', 'n', 4)).toEqual([0]);
  });

  it('buys an attack once, for its price, for one army only', () => {
    const id = attackId('hero', 'n', 1);
    const w = buy(newWallet(), id, ATTACK_PRICES[1])!;
    expect(w.coins).toBe(STARTING_COINS - ATTACK_PRICES[1]);
    expect(usableAttacks(w, 'hero', 'n', 4)).toEqual([0, 1]);
    expect(usableAttacks(w, 'skel', 'n', 4)).toEqual([0]);
    expect(buy(w, id, ATTACK_PRICES[1])).toBeNull();
  });

  it('refuses a purchase it cannot afford and leaves the wallet alone', () => {
    const w = newWallet();
    expect(buy(w, attackId('hero', 'k', 3), ATTACK_PRICES[3])).toBeNull();
    expect(w).toEqual(newWallet());
  });

  it('never loses coins by earning', () => {
    expect(earn(newWallet(), 7).coins).toBe(STARTING_COINS + 7);
    expect(earn(newWallet(), -50).coins).toBe(STARTING_COINS);
    expect(earn(newWallet(), 2.9).coins).toBe(STARTING_COINS + 2);
  });

  it('pays more for harder wins', () => {
    const shared = gameReward({ won: null });
    const lost = gameReward({ computerLevel: 'hard', won: false });
    const easy = gameReward({ computerLevel: 'easy', won: true });
    const hard = gameReward({ computerLevel: 'hard', won: true });
    expect(lost).toBe(shared);
    expect(easy).toBeGreaterThan(lost);
    expect(hard).toBeGreaterThan(easy);
    expect(gameReward({ online: true, won: true })).toBeGreaterThan(shared);
  });

  it('repairs damaged saved data', () => {
    expect(parseWallet(null)).toEqual(newWallet());
    expect(parseWallet('nonsense')).toEqual(newWallet());
    expect(parseWallet({ coins: -5, owned: 'x' })).toEqual(newWallet());
    expect(parseWallet({ coins: 12.7, owned: ['a', 'a', 3] })).toEqual({ coins: 12, owned: ['a'], credited: 0 });
  });
});
