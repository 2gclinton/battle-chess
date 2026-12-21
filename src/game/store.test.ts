import { describe, expect, it } from 'vitest';
import { grownUpQuestion, inWords } from './coinPacks';
import {
  buyBundle, buyDeal, bundles, featuredBundles, FEATURED_BUNDLES, catalog, claimGift, dayKey, DEAL_COUNT, giftFor, GIFT_MAX, maxPieceLevel, newStoreState,
  nextUpgrade, parseStoreState, pickDeals, pieceLevel, refresh, salePrice,
} from './store';
import { buy, newWallet, type Wallet } from './wallet';

const rich = (): Wallet => ({ coins: 100000, owned: [], credited: 0 });

describe('store', () => {
  it('sells only paid items, each once', () => {
    const items = catalog();
    expect(items.every((it) => it.price > 0)).toBe(true);
    expect(new Set(items.map((it) => it.id)).size).toBe(items.length);
    expect(items.some((it) => it.kind === 'skin') && items.some((it) => it.kind === 'emote')).toBe(true);
  });

  it('upgrades a piece one attack at a time up to its top level', () => {
    let w = rich();
    expect(pieceLevel(w, 'hero', 'n')).toBe(1);
    for (let lvl = 2; lvl <= maxPieceLevel('hero', 'n'); lvl++) {
      const next = nextUpgrade(w, 'hero', 'n')!;
      w = buy(w, next.id, next.price)!;
      expect(pieceLevel(w, 'hero', 'n')).toBe(lvl);
    }
    expect(nextUpgrade(w, 'hero', 'n')).toBeNull();
    expect(pieceLevel(w, 'skel', 'n')).toBe(1);
  });

  it('keeps the same deals all day and changes them the next day', () => {
    const w = newWallet();
    const a = pickDeals(w, '2026-12-21');
    expect(a).toHaveLength(DEAL_COUNT);
    expect(pickDeals(w, '2026-12-21')).toEqual(a);
    expect(pickDeals(w, '2026-12-22')).not.toEqual(a);
    const s = refresh(newStoreState(), w, '2026-12-21');
    expect(refresh(s, rich(), '2026-12-21')).toBe(s);
  });

  it('never offers something already owned, and sells a deal at its discount once', () => {
    const day = '2026-12-21';
    const first = pickDeals(newWallet(), day)[0]!;
    const w: Wallet = { coins: 1000, owned: [first], credited: 0 };
    expect(pickDeals(w, day)).not.toContain(first);
    const s = refresh(newStoreState(), { coins: 1000, owned: [], credited: 0 }, day);
    const item = catalog().find((it) => it.id === s.deals[0])!;
    const after = buyDeal(s, { coins: 1000, owned: [], credited: 0 }, item.id)!;
    expect(after.coins).toBe(1000 - salePrice(item.price, 50));
    expect(buyDeal(s, after, item.id)).toBeNull();
    expect(buyDeal(s, after, 'attack:hero:n:9')).toBeNull();
  });

  it('prices a bundle below its parts and only for what is still locked', () => {
    const w = rich();
    const knight = bundles(w).find((b) => b.id === 'bundle:hero-n')!;
    expect(knight.items).toHaveLength(3);
    expect(knight.price).toBeLessThan(knight.full);
    const part = buy(w, knight.items[0]!.id, knight.items[0]!.price)!;
    const smaller = bundles(part).find((b) => b.id === 'bundle:hero-n')!;
    expect(smaller.items).toHaveLength(2);
    expect(buyBundle(part, knight)).toBeNull();
    const done = buyBundle(part, smaller)!;
    expect(pieceLevel(done, 'hero', 'n')).toBe(4);
    expect(bundles(done).find((b) => b.id === 'bundle:hero-n')).toBeUndefined();
    expect(buyBundle({ coins: 1, owned: [], credited: 0 }, knight)).toBeNull();
  });

  it('features a few bundles a day', () => {
    const a = featuredBundles(newWallet(), '2026-12-21');
    expect(a).toHaveLength(FEATURED_BUNDLES);
    expect(featuredBundles(newWallet(), '2026-12-21')).toEqual(a);
  });

  it('gives one free gift a day, growing with a streak and resetting after a missed day', () => {
    let s = newStoreState();
    let w = newWallet();
    const days = ['2026-12-30', '2026-12-31', '2027-01-01'];
    for (const [i, day] of days.entries()) {
      const got = claimGift(s, w, day)!;
      expect(got.coins).toBe(giftFor(i + 1));
      ({ state: s, wallet: w } = got);
      expect(claimGift(s, w, day)).toBeNull();
    }
    expect(s.streak).toBe(3);
    expect(claimGift(s, w, '2027-01-03')!.coins).toBe(giftFor(1));
    expect(giftFor(100)).toBe(GIFT_MAX);
  });

  it('reads damaged saved state safely', () => {
    expect(parseStoreState(null)).toEqual(newStoreState());
    expect(parseStoreState({ day: 3, deals: ['a', 4, 'b'], streak: -2 })).toEqual({ day: '', deals: ['a', 'b'], giftDay: '', streak: 0 });
  });

  it('names days by the local calendar', () => {
    expect(dayKey(new Date(2027, 0, 5, 23, 59))).toBe('2027-01-05');
  });

  it('asks grown-ups a sum in words with a positive answer', () => {
    expect(inWords(47)).toBe('forty-seven');
    expect(inWords(13)).toBe('thirteen');
    for (let i = 0; i < 50; i++) {
      const r = Math.random();
      const q = grownUpQuestion(() => r);
      expect(q.answer).toBeGreaterThan(0);
      expect(q.question).not.toMatch(/\d/);
    }
  });
});
