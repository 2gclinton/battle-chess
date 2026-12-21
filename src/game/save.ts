/** Everything kept on the device. Storage can be missing or full, so every call is guarded. */

import type { Brawl } from './brawl';
import type { ClockState } from './clock';

/** How battles play: quick by default, the slower cinematic cut, or not at all. */
export type AnimationMode = 'quick' | 'cinematic' | 'off';
export interface Settings {
  animations: AnimationMode;
  /** Classic chess shapes on the board, or the characters standing on team tiles. */
  pieces: 'classic' | 'characters';
  /** The skin each army wears, by skin id. */
  skins: { hero: string; skel: string };
}

const OLD_GAME_KEY = 'battle-chess.game.v1';
const GAME_KEY = 'battle-chess.game.v2';
const SETTINGS_KEY = 'battle-chess.settings.v1';
const ONLINE_KEY = 'battle-chess.online.v1';

/** One local game is kept: either two players on this device, or a game against the computer. */
export interface SavedGame {
  pgn: string;
  computer?: { level: string; side: 'w' | 'b' };
  /** Brawl mode: the cards, the position, and the last two turn starts for Second wind. */
  brawl?: { state: Brawl; turns: Brawl[] };
  /** The chess clock, if the game has one: time left for each side when last saved. */
  clock?: ClockState;
}

export function saveGame(game: SavedGame): void {
  try {
    localStorage.setItem(GAME_KEY, JSON.stringify(game));
  } catch {
    /* The game still plays without saving. */
  }
}

export function loadGame(): SavedGame | null {
  try {
    const raw = localStorage.getItem(GAME_KEY);
    if (raw) {
      const saved = JSON.parse(raw) as Partial<SavedGame>;
      if (typeof saved.pgn !== 'string') return null;
      const k = saved.clock;
      const clock = k && typeof k.control === 'string' && typeof k.left?.w === 'number' && typeof k.left?.b === 'number' ? { clock: { control: k.control, left: { w: Math.max(0, k.left.w), b: Math.max(0, k.left.b) } } } : {};
      const b = saved.brawl;
      if (b && typeof b.state?.fen === 'string' && Array.isArray(b.turns)) return { pgn: saved.pgn, brawl: b, ...clock };
      const c = saved.computer;
      return c && typeof c.level === 'string' && (c.side === 'w' || c.side === 'b') ? { pgn: saved.pgn, computer: { level: c.level, side: c.side }, ...clock } : { pgn: saved.pgn, ...clock };
    }
    // Games saved before the computer opponent existed were plain text.
    const old = localStorage.getItem(OLD_GAME_KEY);
    return old ? { pgn: old } : null;
  } catch {
    return null;
  }
}

export function clearGame(): void {
  try {
    localStorage.removeItem(GAME_KEY);
    localStorage.removeItem(OLD_GAME_KEY);
  } catch {
    /* Nothing to clear. */
  }
}

export function loadSettings(): Settings {
  try {
    const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') as Partial<Settings>;
    // Older saves used 'full' for the slow cut. Everyone moves to quick, the new default; cinematic is a fresh choice.
    const animations: AnimationMode = raw.animations === 'off' || raw.animations === 'cinematic' ? raw.animations : 'quick';
    const skin = (id: unknown, fallback: string): string => (typeof id === 'string' ? id : fallback);
    return { animations, pieces: raw.pieces === 'characters' ? 'characters' : 'classic', skins: { hero: skin(raw.skins?.hero, 'hero-classic'), skel: skin(raw.skins?.skel, 'skel-classic') } };
  } catch {
    return { animations: 'quick', pieces: 'classic', skins: { hero: 'hero-classic', skel: 'skel-classic' } };
  }
}

export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    /* Settings fall back to defaults next time. */
  }
}

/** The seat key proves which side of an online game this device plays, so the game can be rejoined. */
export function saveSeat(code: string, key: string): void {
  try {
    localStorage.setItem(`battle-chess.seat.${code}`, key);
    localStorage.setItem(ONLINE_KEY, code);
  } catch {
    /* Without storage the game plays on, but cannot be rejoined after closing. */
  }
}

export function loadSeat(code: string): string | undefined {
  try {
    return localStorage.getItem(`battle-chess.seat.${code}`) ?? undefined;
  } catch {
    return undefined;
  }
}

/** The code of the online game in progress on this device, if any. */
export function loadOnlineCode(): string | null {
  try {
    return localStorage.getItem(ONLINE_KEY);
  } catch {
    return null;
  }
}

export function clearOnline(code: string): void {
  try {
    localStorage.removeItem(`battle-chess.seat.${code}`);
    if (localStorage.getItem(ONLINE_KEY) === code) localStorage.removeItem(ONLINE_KEY);
  } catch {
    /* Nothing to clear. */
  }
}

const CLOCK_KEY = 'battle-chess.clock.v1';

/** The time control chosen for new games on this device, by id. 'off' means no clock. */
export function loadClockChoice(): string {
  try {
    return localStorage.getItem(CLOCK_KEY) ?? 'off';
  } catch {
    return 'off';
  }
}

export function saveClockChoice(id: string): void {
  try {
    localStorage.setItem(CLOCK_KEY, id);
  } catch {
    /* The choice just will not be remembered. */
  }
}
