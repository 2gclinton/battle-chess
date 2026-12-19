import { Game, type Color } from '../../src/game/chess';
import type { PieceType } from '../../src/game/types';
import { CLAIM_AFTER_MS, type Result, type ServerMessage } from '../../src/online/protocol';

/** The referee for one game. No network or storage here, so every rule can be tested directly. */

export interface RoomData {
  pgn: string;
  seats: { w?: string; b?: string };
  /** When each seat's player was last seen leaving. Absent while they are connected. */
  away: { w?: number; b?: number };
  result: Result | null;
  /** True when the room came from open matching, not an invite. */
  matched: boolean;
  created: number;
  /** Matched games only: the player profile in each seat, once the service has checked it. */
  players?: { w?: string; b?: string };
  /** Set once the result has been counted towards ratings, so it is never counted twice. */
  rated?: boolean;
}

export function newRoom(matched: boolean, now: number): RoomData {
  return { pgn: '', seats: {}, away: {}, result: null, matched, created: now };
}

const other = (c: Color): Color => (c === 'w' ? 'b' : 'w');

/** Gives a returning player their seat back, or a new player a free seat. Null means the room is full. */
export function takeSeat(room: RoomData, key: string | undefined, newKey: () => string, firstColor: Color): { color: Color; key: string } | null {
  for (const color of ['w', 'b'] as const) {
    if (key && room.seats[color] === key) return { color, key };
  }
  const color = !room.seats.w && !room.seats.b ? firstColor : !room.seats.w ? 'w' : !room.seats.b ? 'b' : null;
  if (!color) return null;
  const fresh = newKey();
  room.seats[color] = fresh;
  return { color, key: fresh };
}

/** Plays a move if the rules allow it. Returns the message for both players, or null if it was refused. */
export function playMove(room: RoomData, color: Color, from: string, to: string, promotion?: PieceType): Extract<ServerMessage, { t: 'move' }> | null {
  if (room.result) return null;
  const game = Game.fromSave(room.pgn);
  if (game.turn() !== color) return null;
  const done = game.move(from, to, promotion);
  if (!done) return null;
  room.pgn = game.toSave();
  room.result = game.outcome();
  const message: Extract<ServerMessage, { t: 'move' }> = { t: 'move', from: done.from, to: done.to, ply: game.history().length, result: room.result };
  if (done.promotion) message.promotion = done.promotion;
  return message;
}

export function resign(room: RoomData, color: Color): Result | null {
  if (room.result) return null;
  room.result = { kind: 'resigned', winner: other(color) };
  return room.result;
}

/** In a matched game, the opponent leaving for long enough hands over the win. Invited friends can wait as long as they like. */
export function awaySince(room: RoomData, color: Color): number | null {
  if (!room.seats[color]) return room.created;
  return room.away[color] ?? null;
}

export function claimWin(room: RoomData, color: Color, now: number): Result | null {
  if (room.result || !room.matched) return null;
  const gone = awaySince(room, other(color));
  if (gone === null || now - gone < CLAIM_AFTER_MS) return null;
  room.result = { kind: 'left', winner: color };
  return room.result;
}

/** Fewer moves than this and a game does not count, so nobody gains from an opponent who never showed up. */
export const RATED_MIN_PLIES = 2;

/**
 * White's score if this finished game should count towards ratings, otherwise null.
 * Only games from open matching count, and only once, between two different known players.
 */
export function ratedScore(room: RoomData): 0 | 0.5 | 1 | null {
  if (!room.matched || room.rated || !room.result) return null;
  const { w, b } = room.players ?? {};
  if (!w || !b || w === b) return null;
  if (Game.fromSave(room.pgn).history().length < RATED_MIN_PLIES) return null;
  return 'winner' in room.result ? (room.result.winner === 'w' ? 1 : 0) : 0.5;
}
