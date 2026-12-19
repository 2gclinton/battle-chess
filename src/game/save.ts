/** Everything kept on the device. Storage can be missing or full, so every call is guarded. */

export type AnimationMode = 'full' | 'quick' | 'off';
export interface Settings {
  animations: AnimationMode;
}

const GAME_KEY = 'battle-chess.game.v1';
const SETTINGS_KEY = 'battle-chess.settings.v1';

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
