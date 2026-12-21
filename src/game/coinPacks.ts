/**
 * Coin packs for real money. They are shown in the store but can only be bought once a payment
 * service is set up (VITE_PAYMENTS_URL at build time). Until then the store says "Coming soon".
 * Prices are placeholders until the owner sets them in the payment service.
 */

export interface CoinPack {
  id: string;
  name: string;
  coins: number;
  /** Extra coins on top, shown as a bonus. */
  bonus: number;
  /** Display price only. The payment service holds the real one. */
  price: string;
}

export const COIN_PACKS: CoinPack[] = [
  { id: 'pouch', name: 'Pouch of coins', coins: 300, bonus: 0, price: '$0.99' },
  { id: 'sack', name: 'Sack of coins', coins: 900, bonus: 100, price: '$2.99' },
  { id: 'chest', name: 'Chest of coins', coins: 1800, bonus: 400, price: '$5.99' },
];

export const PAYMENTS_URL: string = (import.meta.env.VITE_PAYMENTS_URL as string | undefined) ?? '';

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

export function inWords(n: number): string {
  if (n < 20) return WORDS[n]!;
  const t = TENS[Math.floor(n / 10)]!;
  return n % 10 ? `${t}-${WORDS[n % 10]}` : t;
}

/**
 * A grown-up check before any real-money step: a sum written in words, which a young child
 * cannot easily read or work out. `rand` is a number from 0 to 1, passed in for testing.
 */
export function grownUpQuestion(rand: () => number): { question: string; answer: number } {
  const a = 21 + Math.floor(rand() * 60);
  const b = 11 + Math.floor(rand() * (a - 12));
  return { question: `What is ${inWords(a)} minus ${inWords(b)}?`, answer: a - b };
}
