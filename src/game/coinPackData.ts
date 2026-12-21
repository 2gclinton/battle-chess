/**
 * Coin packs sold for real money. The server and the phone both import this file, so the price
 * a player sees is the price Stripe charges. Amounts are in US cents.
 */

export interface CoinPack {
  id: string;
  name: string;
  coins: number;
  /** Extra coins on top, shown as a bonus. */
  bonus: number;
  cents: number;
}

export const COIN_PACKS: CoinPack[] = [
  { id: 'pouch', name: 'Pouch of coins', coins: 300, bonus: 0, cents: 99 },
  { id: 'sack', name: 'Sack of coins', coins: 900, bonus: 100, cents: 299 },
  { id: 'chest', name: 'Chest of coins', coins: 1800, bonus: 400, cents: 599 },
];

export const CURRENCY = 'usd';
/** The most packs one account can buy in 24 hours. A guard against a child running up a bill. */
export const PACKS_PER_DAY = 3;

export const packById = (id: unknown): CoinPack | undefined => COIN_PACKS.find((p) => p.id === id);
export const packCoins = (p: CoinPack): number => p.coins + p.bonus;
export const packPrice = (p: CoinPack): string => `$${(p.cents / 100).toFixed(2)}`;
