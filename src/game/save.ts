/** Everything kept on the device. Storage can be missing or full, so every call is guarded. */

export type AnimationMode = 'full' | 'quick' | 'off';
export interface Settings {
  animations: AnimationMode;
}

const GAME_KEY = 'battle-chess.game.v1';
const SETTINGS_KEY = 'battle-chess.settings.v1';
const ONLINE_KEY = 'battle-chess.online.v1';

export function saveGame(pgn: string): void {
  try {
    localStorage.setItem(GAME_KEY, pgn);
  } catch {
    /* The game still plays without saving. */
  }
}

export function loadGame(): string | null {
  try {
    return localStorage.getItem(GAME_KEY);
  } catch {
    return null;
  }
}

export function clearGame(): void {
  try {
    localStorage.removeItem(GAME_KEY);
  } catch {
    /* Nothing to clear. */
  }
}

export function loadSettings(): Settings {
  try {
    const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') as Partial<Settings>;
    const animations = raw.animations === 'quick' || raw.animations === 'off' ? raw.animations : 'full';
    return { animations };
  } catch {
    return { animations: 'full' };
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
