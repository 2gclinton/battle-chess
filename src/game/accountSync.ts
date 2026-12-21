/**
 * Keeps a signed-in player's coins and unlocks the same on every phone.
 * The server holds the last saved wallet and `bought`, every coin ever paid for. `credited` in a
 * wallet counts the paid coins already added to it, so a purchase arrives exactly once.
 * Pure rules, shared by the phone and the server.
 */

export interface SyncedWallet {
  coins: number;
  owned: string[];
  credited: number;
}

const MAX_COINS = 10_000_000;
const MAX_ITEMS = 500;

const count = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(MAX_COINS, Math.floor(v)) : 0);

/** Checks a wallet sent to or read from the server. Returns null if it is not a wallet at all. */
export function parseServerWallet(raw: unknown): SyncedWallet | null {
  if (!raw || typeof raw !== 'object') return null;
  const w = raw as Partial<Record<keyof SyncedWallet, unknown>>;
  if (!Array.isArray(w.owned)) return null;
  const owned = [...new Set(w.owned.filter((id): id is string => typeof id === 'string' && id.length <= 64))].slice(0, MAX_ITEMS);
  return { coins: count(w.coins), owned, credited: count(w.credited) };
}

/**
 * Joins this phone's wallet with the account's. Unlocks from both are kept, the larger coin
 * balance wins, and any paid coins not yet added are added now. `arrived` is how many that was.
 */
export function mergeWallets(local: SyncedWallet, server: SyncedWallet | null, bought: number): { wallet: SyncedWallet; arrived: number } {
  const owned = [...new Set([...local.owned, ...(server?.owned ?? [])])];
  let coins = Math.max(local.coins, server?.coins ?? 0);
  const credited = Math.max(local.credited, server?.credited ?? 0);
  const arrived = Math.max(0, count(bought) - credited);
  coins = Math.min(MAX_COINS, coins + arrived);
  return { wallet: { coins, owned, credited: credited + arrived }, arrived };
}
