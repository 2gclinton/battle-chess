import { describe, expect, it } from 'vitest';
import { Game } from './chess';
import type { PieceType } from '../engine/sprites';

function play(g: Game, moves: Array<[string, string, PieceType?]>) {
  let last = null;
  for (const [from, to, promo] of moves) {
    last = g.move(from, to, promo);
    expect(last, `${from}-${to} should be legal`).not.toBeNull();
  }
  return last!;
}

/** Counts positions reachable in `depth` moves. The totals for the starting position are published reference values. */
function perft(g: Game, depth: number): number {
  if (depth === 0) return 1;
  let nodes = 0;
  for (const p of g.pieces()) {
    if (p.color !== g.turn()) continue;
    for (const t of g.targets(p.square)) {
      const promos: Array<PieceType | undefined> = t.promotion ? ['q', 'r', 'b', 'n'] : [undefined];
      for (const promo of promos) {
        expect(g.move(p.square, t.to, promo)).not.toBeNull();
        nodes += perft(g, depth - 1);
        g.undo();
      }
    }
  }
  return nodes;
}

describe('chess rules', () => {
  it('matches the reference move counts from the starting position', () => {
    const g = new Game();
    expect(g.legalMoveCount()).toBe(20);
    expect(perft(g, 1)).toBe(20);
    expect(perft(g, 2)).toBe(400);
    expect(perft(g, 3)).toBe(8902);
  });

  it('rejects an illegal move and leaves the game unchanged', () => {
    const g = new Game();
    expect(g.move('e2', 'e5')).toBeNull();
    expect(g.history()).toEqual([]);
    expect(g.targets('e7')).toEqual([]);
  });

  it('reports a plain capture on the destination square', () => {
    const g = new Game();
    const m = play(g, [['e2', 'e4'], ['d7', 'd5'], ['e4', 'd5']]);
    expect(m).toMatchObject({ piece: 'p', captured: 'p', capturedSquare: 'd5', to: 'd5' });
  });

  it('reports en passant with the captured pawn beside the attacker, not on the destination', () => {
    const g = new Game();
    const m = play(g, [['e2', 'e4'], ['a7', 'a6'], ['e4', 'e5'], ['d7', 'd5'], ['e5', 'd6']]);
    expect(m).toMatchObject({ to: 'd6', captured: 'p', capturedSquare: 'd5' });
    expect(g.pieces().some((p) => p.square === 'd5')).toBe(false);
  });

  it('reports the rook move for castling on both sides', () => {
    const k = new Game();
    const short = play(k, [['e2', 'e4'], ['e7', 'e5'], ['g1', 'f3'], ['b8', 'c6'], ['f1', 'c4'], ['f8', 'c5'], ['e1', 'g1']]);
    expect(short).toMatchObject({ piece: 'k', rookFrom: 'h1', rookTo: 'f1' });
    const q = new Game();
    const long = play(q, [['d2', 'd4'], ['d7', 'd5'], ['b1', 'c3'], ['b8', 'c6'], ['c1', 'f4'], ['c8', 'f5'], ['d1', 'd2'], ['d8', 'd7'], ['e1', 'c1']]);
    expect(long).toMatchObject({ piece: 'k', rookFrom: 'a1', rookTo: 'd1' });
  });

  it('promotes a pawn to the chosen piece', () => {
    const g = new Game();
    const m = play(g, [['a2', 'a4'], ['b7', 'b5'], ['a4', 'b5'], ['a7', 'a6'], ['b5', 'a6'], ['c8', 'b7'], ['a6', 'b7'], ['b8', 'c6'], ['b7', 'a8', 'n']]);
    expect(m).toMatchObject({ promotion: 'n', captured: 'r', capturedSquare: 'a8' });
    expect(g.pieces().find((p) => p.square === 'a8')).toMatchObject({ type: 'n', color: 'w' });
  });

  it('detects check, checkmate and the winner', () => {
    const g = new Game();
    play(g, [['f2', 'f3'], ['e7', 'e5'], ['g2', 'g4'], ['d8', 'h4']]);
    expect(g.inCheck()).toBe(true);
    expect(g.outcome()).toEqual({ kind: 'checkmate', winner: 'b' });
    expect(g.kingSquare('w')).toBe('e1');
  });

  it('detects stalemate', () => {
    const g = new Game();
    play(g, [['e2', 'e3'], ['a7', 'a5'], ['d1', 'h5'], ['a8', 'a6'], ['h5', 'a5'], ['h7', 'h5'], ['h2', 'h4'], ['a6', 'h6'], ['a5', 'c7'], ['f7', 'f6'], ['c7', 'd7'], ['e8', 'f7'], ['d7', 'b7'], ['d8', 'd3'], ['b7', 'b8'], ['d3', 'h7'], ['b8', 'c8'], ['f7', 'g6'], ['c8', 'e6']]);
    expect(g.outcome()).toEqual({ kind: 'draw', reason: 'stalemate' });
  });

  it('detects a draw by repetition', () => {
    const g = new Game();
    const shuffle: Array<[string, string]> = [['g1', 'f3'], ['g8', 'f6'], ['f3', 'g1'], ['f6', 'g8']];
    play(g, [...shuffle, ...shuffle]);
    expect(g.outcome()).toEqual({ kind: 'draw', reason: 'repetition' });
  });

  it('undoes a move and survives a save and reload', () => {
    const g = new Game();
    play(g, [['e2', 'e4'], ['e7', 'e5'], ['g1', 'f3']]);
    const again = Game.fromSave(g.toSave());
    expect(again.history()).toEqual(['e4', 'e5', 'Nf3']);
    expect(again.turn()).toBe('b');
    expect(again.undo()).toBe(true);
    expect(again.history()).toEqual(['e4', 'e5']);
    expect(Game.fromSave('not a game').history()).toEqual([]);
  });
});
