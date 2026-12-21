import { ATTACKS } from '../engine/duel';
import { PIECE_TYPES, SKINS } from '../engine/sprites';
import { EMOTES, emoteOwnedId } from './emotes';
import type { Army, PieceType } from './types';
import { attackId, attackPrice, buy, earn, ownsAttack, type Wallet } from './wallet';

/**
 * The store: piece upgrades, daily deals, bundles and the free daily gift.
 * Everything is sold for coins at a price shown up front. Nothing is random, so there are no mystery boxes.
 * Rules are pure for testing; load and save are at the bottom.
 */

export type ItemKind = 'attack' | 'skin' | 'emote';

export interface Item {
  id: string;
  kind: ItemKind;
  name: string;
  price: number;
  army?: Army;
  type?: PieceType;
}

/** Every item that costs coins. Free items are owned by everyone and are not sold. */
export function catalog(): Item[] {
  const items: Item[] = [];
  for (const army of ['hero', 'skel'] as Army[])
    for (const type of PIECE_TYPES)
      ATTACKS[army][type].forEach((a, i) => {
        if (attackPrice(i) > 0) items.push({ id: attackId(army, type, i), kind: 'attack', name: a.name, price: attackPrice(i), army, type });
      });
  for (const s of SKINS) if (s.price > 0) items.push({ id: `skin:${s.id}`, kind: 'skin', name: s.name, price: s.price, army: s.army });
  for (const e of EMOTES) if (e.price > 0) items.push({ id: emoteOwnedId(e.id), kind: 'emote', name: `"${e.phrase}"`, price: e.price });
  return items;
}

/* ---------- Piece upgrades ---------- */

/** A piece's level is how many of its attacks are unlocked: level 1 has only the free one. */
export function pieceLevel(w: Wallet, army: Army, type: PieceType): number {
  const count = ATTACKS[army][type].length;
  let level = 0;
  for (let i = 0; i < count; i++) if (ownsAttack(w, army, type, i)) level++;
  return level;
}

export const maxPieceLevel = (army: Army, type: PieceType): number => ATTACKS[army][type].length;

/** The next attack an upgrade unlocks (the first one not owned), or null at the top level. */
export function nextUpgrade(w: Wallet, army: Army, type: PieceType): Item | null {
  const count = ATTACKS[army][type].length;
  for (let i = 0; i < count; i++)
    if (!ownsAttack(w, army, type, i)) return { id: attackId(army, type, i), kind: 'attack', name: ATTACKS[army][type][i]!.name, price: attackPrice(i), army, type };
  return null;
}

/* ---------- Daily deals ---------- */

export const DEAL_COUNT = 3;
/** The first deal of the day is the big one. */
export const DEAL_DISCOUNTS = [50, 30, 30] as const;

/** A day as the player's own calendar sees it, such as `2026-12-21`. Deals and the gift change at local midnight. */
export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Small seeded random numbers, so a day's deals are the same each time the store opens. */
function seeded(text: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const salePrice = (price: number, percentOff: number): number => Math.max(5, Math.round((price * (100 - percentOff)) / 100 / 5) * 5);

/** Picks the day's deals from items the player does not own yet. At most one per kind of item where possible, for variety. */
export function pickDeals(w: Wallet, day: string): string[] {
  const rand = seeded(day);
  const pool = catalog().filter((it) => !w.owned.includes(it.id));
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  const picks: Item[] = [];
  for (const it of pool) if (picks.length < DEAL_COUNT && !picks.some((p) => p.kind === it.kind)) picks.push(it);
  for (const it of pool) if (picks.length < DEAL_COUNT && !picks.includes(it)) picks.push(it);
  // Dearest first, so the biggest discount lands on the item where it matters most.
  return picks.sort((a, b) => b.price - a.price).map((it) => it.id);
}

/* ---------- Bundles ---------- */

export const BUNDLE_PERCENT_OFF = 25;

export interface Bundle {
  id: string;
  name: string;
  items: Item[];
  /** Full price of the items still to unlock. */
  full: number;
  price: number;
}

/** Bundles hold whatever is still locked in a group, so a bundle never charges for something already owned. */
export function bundles(w: Wallet): Bundle[] {
  const all = catalog().filter((it) => !w.owned.includes(it.id));
  const groups: Array<[string, string, (it: Item) => boolean]> = [
    ['hero-skins', 'Hero wardrobe', (it) => it.kind === 'skin' && it.army === 'hero'],
    ['skel-skins', 'Skeleton wardrobe', (it) => it.kind === 'skin' && it.army === 'skel'],
    ['emotes', 'All the emotes', (it) => it.kind === 'emote'],
  ];
  const names: Record<PieceType, string> = { p: 'Pawn', n: 'Knight', b: 'Bishop', r: 'Rook', q: 'Queen', k: 'King' };
  for (const army of ['hero', 'skel'] as Army[])
    for (const type of PIECE_TYPES)
      groups.push([`${army}-${type}`, `${army === 'hero' ? 'Hero' : 'Skeleton'} ${names[type].toLowerCase()} max-out`, (it) => it.kind === 'attack' && it.army === army && it.type === type]);
  return groups
    .map(([id, name, test]) => {
      const items = all.filter(test);
      const full = items.reduce((sum, it) => sum + it.price, 0);
      return { id: `bundle:${id}`, name, items, full, price: salePrice(full, BUNDLE_PERCENT_OFF) };
    })
    .filter((b) => b.items.length >= 2);
}

export const FEATURED_BUNDLES = 3;

/** The few bundles on show today, rotating each day so the shop stays short. */
export function featuredBundles(w: Wallet, day: string): Bundle[] {
  const list = bundles(w);
  const rand = seeded(`bundles:${day}`);
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [list[i], list[j]] = [list[j]!, list[i]!];
  }
  return list.slice(0, FEATURED_BUNDLES);
}

/** Buys every item in a bundle at once, or returns null if the wallet is short. */
export function buyBundle(w: Wallet, b: Bundle): Wallet | null {
  if (b.items.length === 0 || b.price > w.coins || b.items.some((it) => w.owned.includes(it.id))) return null;
  return { ...w, coins: w.coins - b.price, owned: [...w.owned, ...b.items.map((it) => it.id)] };
}

/* ---------- The store's own day-to-day state ---------- */

export interface StoreState {
  /** The day the deals below were picked for. */
  day: string;
  deals: string[];
  /** The last day the free gift was collected, and how many days in a row. */
  giftDay: string;
  streak: number;
}

export const GIFT_BASE = 20;
export const GIFT_STEP = 5;
export const GIFT_MAX = 50;
/** Coming back each day grows the gift, up to a limit. Missing a day starts again. */
export const giftFor = (streak: number): number => Math.min(GIFT_MAX, GIFT_BASE + GIFT_STEP * Math.max(0, streak - 1));

const yesterday = (day: string): string => {
  const [y, m, d] = day.split('-').map(Number);
  return dayKey(new Date(y!, m! - 1, d! - 1));
};

export const newStoreState = (): StoreState => ({ day: '', deals: [], giftDay: '', streak: 0 });

/** Brings the state up to today: new deals after midnight. */
export function refresh(s: StoreState, w: Wallet, day: string): StoreState {
  return s.day === day ? s : { ...s, day, deals: pickDeals(w, day) };
}

export const giftReady = (s: StoreState, day: string): boolean => s.giftDay !== day;
/** The streak the next gift would count as. */
export const nextStreak = (s: StoreState, day: string): number => (s.giftDay === yesterday(day) ? s.streak + 1 : 1);

export function claimGift(s: StoreState, w: Wallet, day: string): { state: StoreState; wallet: Wallet; coins: number } | null {
  if (!giftReady(s, day)) return null;
  const streak = nextStreak(s, day);
  const coins = giftFor(streak);
  return { state: { ...s, giftDay: day, streak }, wallet: earn(w, coins), coins };
}

/** Buys one of today's deals at its sale price. */
export function buyDeal(s: StoreState, w: Wallet, id: string): Wallet | null {
  const slot = s.deals.indexOf(id);
  const item = catalog().find((it) => it.id === id);
  if (slot < 0 || !item) return null;
  return buy(w, id, salePrice(item.price, DEAL_DISCOUNTS[slot] ?? 30));
}

const KEY = 'battle-chess.store.v1';

export function parseStoreState(raw: unknown): StoreState {
  if (!raw || typeof raw !== 'object') return newStoreState();
  const r = raw as Partial<StoreState>;
  const str = (v: unknown): string => (typeof v === 'string' ? v : '');
  return {
    day: str(r.day),
    deals: Array.isArray(r.deals) ? r.deals.filter((d): d is string => typeof d === 'string').slice(0, DEAL_COUNT) : [],
    giftDay: str(r.giftDay),
    streak: typeof r.streak === 'number' && Number.isFinite(r.streak) && r.streak > 0 ? Math.floor(r.streak) : 0,
  };
}

export function loadStoreState(): StoreState {
  try {
    return parseStoreState(JSON.parse(localStorage.getItem(KEY) ?? 'null'));
  } catch {
    return newStoreState();
  }
}

export function saveStoreState(s: StoreState): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* The deals are picked again from the date if this is lost. */
  }
}
