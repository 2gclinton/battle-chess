import { describe, expect, it } from 'vitest';
import { mergeWallets, parseServerWallet } from './accountSync';

describe('account sync', () => {
  it('adds paid coins once, however often it syncs', () => {
    const local = { coins: 100, owned: ['a'], credited: 0 };
    const first = mergeWallets(local, null, 300);
    expect(first).toEqual({ wallet: { coins: 400, owned: ['a'], credited: 300 }, arrived: 300 });
    const again = mergeWallets(first.wallet, first.wallet, 300);
    expect(again.arrived).toBe(0);
    expect(again.wallet.coins).toBe(400);
  });

  it('brings an account onto a new phone without losing either side', () => {
    const server = { coins: 900, owned: ['a', 'b'], credited: 300 };
    const phone = { coins: 60, owned: ['c'], credited: 0 };
    const { wallet, arrived } = mergeWallets(phone, server, 1300);
    expect(arrived).toBe(1000);
    expect(wallet.coins).toBe(1900);
    expect(wallet.owned.sort()).toEqual(['a', 'b', 'c']);
    expect(wallet.credited).toBe(1300);
  });

  it('rejects junk and trims odd values', () => {
    expect(parseServerWallet(null)).toBeNull();
    expect(parseServerWallet({ coins: 5 })).toBeNull();
    expect(parseServerWallet({ coins: -3, owned: ['x', 7, 'x'], credited: 2.9 })).toEqual({ coins: 0, owned: ['x'], credited: 2 });
  });
});
