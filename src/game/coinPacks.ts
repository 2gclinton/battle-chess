/** The grown-up check shown before any real-money step. Coin pack data is in coinPackData.ts. */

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
