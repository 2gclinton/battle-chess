import { Chess, type Square } from 'chess.js';
import { allowed, NO_LIMITS, type Limits } from './brawl';
import type { Army, PieceType } from './types';

/** The rules of chess. Everything else asks this module what is legal and what just happened. */

export type Color = 'w' | 'b';
export const ARMY_OF: Record<Color, Army> = { w: 'hero', b: 'skel' };

export interface PlacedPiece {
  square: string;
  color: Color;
  type: PieceType;
}

export interface Target {
  to: string;
  capture: boolean;
  promotion: boolean;
}

/** What a move did, in the terms the board needs to animate it. */
export interface MoveResult {
  from: string;
  to: string;
  color: Color;
  piece: PieceType;
  san: string;
  captured?: PieceType;
  /** Where the captured piece stood. Differs from `to` only for en passant. */
  capturedSquare?: string;
  /** Set for castling: the rook's own move. */
  rookFrom?: string;
  rookTo?: string;
  promotion?: PieceType;
}

export type DrawReason = 'stalemate' | 'repetition' | 'fifty-move' | 'material';
export type Outcome = { kind: 'checkmate'; winner: Color } | { kind: 'draw'; reason: DrawReason } | null;
/** How a game on this device ended. Running out of time is decided by the game screen's clock, never by the rules. */
export type Ending = Outcome | { kind: 'timeout'; winner: Color };

export class Game {
  private chess = new Chess();
  /** Brawl mode only: what a power card stops the side to move from doing. */
  private limits: Limits = NO_LIMITS;

  /** Starts from a position instead of the opening. The moves before it are not known. */
  static fromFen(fen: string, limits: Limits = NO_LIMITS): Game {
    const g = new Game();
    try {
      g.chess = new Chess(fen);
      g.limits = limits;
    } catch {
      g.chess = new Chess();
    }
    return g;
  }

  fen(): string {
    return this.chess.fen();
  }

  /** Rebuilds a game from saved text. Returns a fresh game if the text cannot be read. */
  static fromSave(pgn: string): Game {
    const g = new Game();
    try {
      g.chess.loadPgn(pgn);
    } catch {
      g.chess = new Chess();
    }
    return g;
  }

  toSave(): string {
    return this.chess.pgn();
  }

  turn(): Color {
    return this.chess.turn();
  }

  pieces(): PlacedPiece[] {
    const out: PlacedPiece[] = [];
    for (const row of this.chess.board()) {
      for (const cell of row) if (cell) out.push({ square: cell.square, color: cell.color, type: cell.type });
    }
    return out;
  }

  /** Legal destinations for the piece on this square. Empty if it is not that side's turn. */
  targets(from: string): Target[] {
    const seen = new Map<string, Target>();
    for (const m of this.chess.moves({ square: from as Square, verbose: true })) {
      if (!allowed(m, this.limits)) continue;
      seen.set(m.to, { to: m.to, capture: m.flags.includes('c') || m.flags.includes('e'), promotion: m.flags.includes('p') });
    }
    return [...seen.values()];
  }

  /** Counts every legal move, for the rules tests. */
  legalMoveCount(): number {
    return this.chess.moves().length;
  }

  move(from: string, to: string, promotion?: PieceType): MoveResult | null {
    if (!this.targets(from).some((t) => t.to === to)) return null;
    let m;
    try {
      m = this.chess.move({ from, to, promotion });
    } catch {
      return null;
    }
    this.limits = NO_LIMITS;
    const result: MoveResult = { from: m.from, to: m.to, color: m.color, piece: m.piece, san: m.san };
    if (m.captured) {
      result.captured = m.captured;
      result.capturedSquare = m.flags.includes('e') ? m.to[0]! + m.from[1]! : m.to;
    }
    if (m.flags.includes('k') || m.flags.includes('q')) {
      const rank = m.from[1]!;
      const kingside = m.flags.includes('k');
      result.rookFrom = (kingside ? 'h' : 'a') + rank;
      result.rookTo = (kingside ? 'f' : 'd') + rank;
    }
    if (m.promotion) result.promotion = m.promotion;
    return result;
  }

  undo(): boolean {
    return this.chess.undo() !== null;
  }

  inCheck(): boolean {
    return this.chess.isCheck();
  }

  kingSquare(color: Color): string | null {
    return this.pieces().find((p) => p.type === 'k' && p.color === color)?.square ?? null;
  }

  outcome(): Outcome {
    const c = this.chess;
    if (c.isCheckmate()) return { kind: 'checkmate', winner: c.turn() === 'w' ? 'b' : 'w' };
    if (c.isStalemate()) return { kind: 'draw', reason: 'stalemate' };
    if (c.isThreefoldRepetition()) return { kind: 'draw', reason: 'repetition' };
    if (c.isInsufficientMaterial()) return { kind: 'draw', reason: 'material' };
    if (c.isDrawByFiftyMoves()) return { kind: 'draw', reason: 'fifty-move' };
    return null;
  }

  /** Moves so far in engine notation, such as "g1f3", for the computer opponent. */
  engineHistory(): string[] {
    return this.chess.history({ verbose: true }).map((m) => m.lan);
  }

  /** Every legal move now, in engine notation. */
  engineMoves(): string[] {
    return this.chess.moves({ verbose: true }).map((m) => m.lan);
  }

  /** Moves so far in standard notation, such as "Nf3". */
  history(): string[] {
    return this.chess.history();
  }
}
