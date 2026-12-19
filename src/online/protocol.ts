import type { PieceType } from '../game/types';
import type { Color } from '../game/chess';

/** Messages between a phone and the game room. Both sides import this file, so they cannot drift apart. */

export type Result =
  | { kind: 'checkmate'; winner: Color }
  | { kind: 'draw'; reason: 'stalemate' | 'repetition' | 'fifty-move' | 'material' }
  | { kind: 'resigned'; winner: Color }
  | { kind: 'left'; winner: Color };

export type ClientMessage =
  /** First message on every connection. The key proves which seat a returning player holds. */
  | { t: 'join'; key?: string }
  | { t: 'move'; from: string; to: string; promotion?: PieceType }
  | { t: 'resign' }
  /** Claims the win when the opponent has been away too long. Only honoured in matched games. */
  | { t: 'claim' }
  /** A preset emote by id. Anything not on the list is ignored. */
  | { t: 'emote'; id: string }
  | { t: 'sync' };

export interface Presence {
  w: boolean;
  b: boolean;
}

export type ServerMessage =
  | { t: 'state'; color: Color; key: string; pgn: string; present: Presence; result: Result | null; matched: boolean }
  /** A move the room accepted. `ply` is the number of moves played once it is applied. */
  | { t: 'move'; from: string; to: string; promotion?: PieceType; ply: number; result: Result | null }
  | { t: 'presence'; present: Presence; awaySince: number | null }
  | { t: 'over'; result: Result }
  | { t: 'emote'; from: Color; id: string }
  | { t: 'error'; code: 'full' | 'no-room' | 'bad-message' };

export type LobbyMessage = { t: 'waiting' } | { t: 'matched'; code: string };

/** Letters that are hard to confuse when read aloud or typed on a phone. */
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ';
export const CODE_LENGTH = 6;
/** How long an opponent may be away in a matched game before the win can be claimed. */
export const CLAIM_AFTER_MS = 120_000;

export function cleanCode(text: string): string | null {
  const code = text.toUpperCase().replace(/[^A-Z]/g, '');
  return code.length === CODE_LENGTH && [...code].every((ch) => CODE_ALPHABET.includes(ch)) ? code : null;
}
