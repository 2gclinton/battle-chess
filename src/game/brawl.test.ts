import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { afterMove, allowed, canPlay, CARD_IDS, CARDS, deal, NO_LIMITS, options, playCard, rewind, type Brawl, type CardId } from './brawl';
import { Game } from './chess';

const START = new Chess().fen();
const state = (fen: string, cards: CardId[] = CARD_IDS, extra: Partial<Brawl> = {}): Brawl => ({ fen, hands: { w: cards, b: cards }, lostPawns: { w: 0, b: 0 }, limits: NO_LIMITS, log: [], ...extra });

describe('brawl cards', () => {
  it('deals three different cards to each side', () => {
    const d = deal(() => 0.3);
    expect(new Set(d.hands.w).size).toBe(3);
    expect(new Set(d.hands.b).size).toBe(3);
  });

  it('every card that can be played leaves a legal position with the turn passed', () => {
    // After 1. e4 e5 2. Nf3 Nc6 3. Bc4 with a pawn lost on each side.
    const fen = 'r1bqkbnr/pppp1pp1/2n5/4p3/2B1P3/5N2/PPPP1PP1/RNBQK2R b KQkq - 3 3';
    const s = state(fen, CARD_IDS, { lostPawns: { w: 1, b: 1 } });
    let played = 0;
    for (const card of CARD_IDS.filter((c) => c !== 'wind')) {
      for (const first of options(s, card, [])) {
        const seconds = CARDS[card].prompts.length === 2 ? options(s, card, [first]) : [null];
        for (const second of seconds) {
          const next = playCard(s, card, second ? [first, second] : [first])!;
          expect(next, `${card} ${first} ${second}`).not.toBeNull();
          const board = new Chess(next.fen);
          expect(board.turn()).toBe('w');
          expect(board.moves({ verbose: true }).some((m) => allowed(m, next.limits))).toBe(true);
          expect(next.hands.b).not.toContain(card);
          played++;
        }
      }
    }
    expect(played).toBeGreaterThan(60);
  });

  it('freeze stops that piece for one turn only', () => {
    const s = playCard(state(START), 'freeze', ['g8'])!;
    const game = Game.fromFen(s.fen, s.limits);
    expect(game.targets('g8')).toEqual([]);
    expect(game.move('g8', 'f6')).toBeNull();
    const done = game.move('e7', 'e5')!;
    const after = afterMove(s, done, game.fen());
    expect(after.limits).toEqual(NO_LIMITS);
    game.move('a2', 'a3');
    expect(game.move('g8', 'f6')).not.toBeNull();
  });

  it('shield stops a capture of that piece', () => {
    // White pawn on e4 attacked by the d5 pawn. White shields it.
    const s = playCard(state('rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2'), 'shield', ['e4'])!;
    const game = Game.fromFen(s.fen, s.limits);
    expect(game.targets('d5').map((t) => t.to)).toEqual(['d4']);
    expect(game.move('d5', 'e4')).toBeNull();
  });

  it('never targets a king and cannot be used to pass while in check', () => {
    expect(playCard(state(START), 'shield', ['e1'])).toBeNull();
    expect(playCard(state(START), 'freeze', ['e8'])).toBeNull();
    const inCheck = 'rnb1kbnr/pppp1ppp/8/4p3/5P1q/5N2/PPPPP1PP/RNBQKB1R w KQkq - 0 1';
    expect(new Chess('rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3').isCheck()).toBe(true);
    expect(playCard(state('rnb1kbnr/pppp1ppp/8/4p3/7q/5P2/PPPPP1PP/RNBQKBNR w KQkq - 1 2'), 'shield', ['a2'])).toBeNull();
    expect(inCheck).toBeTruthy();
  });

  it('swap trades two pieces, keeps pawns off the end rows and cannot expose the king', () => {
    const s = playCard(state(START), 'swap', ['b1', 'c1'])!;
    expect(s.fen.startsWith('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RBNQKBNR b')).toBe(true);
    expect(playCard(state(START), 'swap', ['a2', 'a1'])).toBeNull();
    expect(playCard(state(START), 'swap', ['b1', 'g1'])).toBeNull();
    // The e2 bishop blocks a rook on e8. Swapping it away for the a2 pawn's neighbour is fine, but leaving the file open is not.
    const pinned = '4r1k1/8/8/8/8/8/N3B3/4K3 w - - 0 1';
    expect(playCard(state(pinned), 'swap', ['e2', 'a2'])).not.toBeNull();
    const open = '4r1k1/8/8/8/8/8/4B3/N3K3 w - - 0 1';
    expect(playCard(state(open), 'swap', ['e2', 'a1'])).not.toBeNull();
  });

  it('swap loses castling when the rook leaves its corner', () => {
    const s = playCard(state(START), 'swap', ['h1', 'g1'])!;
    expect(s.fen.split(' ')[2]).toBe('Qkq');
  });

  it('rally needs a lost pawn and an empty second-row square', () => {
    const fen = 'rnbqkbnr/pppp1ppp/8/8/8/8/PPPP1PPP/RNBQKBNR w KQkq - 0 3';
    expect(canPlay(state(fen), 'rally', [])).toBe(false);
    const s = state(fen, CARD_IDS, { lostPawns: { w: 1, b: 1 } });
    expect(options(s, 'rally', [])).toEqual(['e2']);
    const next = playCard(s, 'rally', ['e2'])!;
    expect(next.lostPawns.w).toBe(0);
    expect(next.fen.startsWith('rnbqkbnr/pppp1ppp/8/8/8/8/PPPPPPPP/RNBQKBNR b')).toBe(true);
  });

  it('sprint moves only a pawn that has left its start, over two empty squares, short of the last row', () => {
    const fen = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/P7/1PPP1PPP/RNBQKBNR w KQkq - 0 3';
    expect(options(state(fen), 'sprint', [])).toEqual(['a3']);
    expect(playCard(state(fen), 'sprint', ['a3'])!.fen.startsWith('rnbqkbnr/pppp1ppp/8/P3p3/4P3/8/1PPP1PPP/RNBQKBNR b')).toBe(true);
    expect(playCard(state('4k3/8/P7/8/8/8/8/4K3 w - - 0 1'), 'sprint', ['a6'])).toBeNull();
  });

  it('second wind goes back to the start of your previous turn and costs the card', () => {
    const t0 = state(START);
    const g = new Game();
    const t1 = afterMove(t0, g.move('e2', 'e4')!, g.fen());
    const t2 = afterMove(t1, g.move('e7', 'e5')!, g.fen());
    expect(rewind(t1, [t0])).toBeNull();
    const back = rewind(t2, [t0, t1])!;
    expect(back.state.fen).toBe(START);
    expect(back.state.hands.w).not.toContain('wind');
    expect(back.state.hands.b).toContain('wind');
    expect(back.turns).toEqual([]);
  });

  it('counts a captured pawn for the side that lost it', () => {
    const g = new Game();
    let s = state(START);
    for (const [a, b] of [['e2', 'e4'], ['d7', 'd5'], ['e4', 'd5']] as const) s = afterMove(s, g.move(a, b)!, g.fen());
    expect(s.lostPawns).toEqual({ w: 0, b: 1 });
    expect(s.log).toEqual(['e4', 'd5', 'exd5']);
  });

  describe('library powers', () => {
    const one = (fen: string, card: CardId, picks: string[]): string | null => playCard(state(fen), card, picks)?.fen.split(' ')[0] ?? null;

    it('deals only from the powers that are unlocked', () => {
      const d = deal(Math.random, ['shield', 'sprint', 'rally']);
      expect([...d.hands.w].sort()).toEqual(['rally', 'shield', 'sprint']);
      expect([...d.hands.b].sort()).toEqual(['rally', 'shield', 'sprint']);
      expect(deal(Math.random, ['shield']).hands.w).toHaveLength(3);
    });

    it('fortify pulls a pawn back one square, but never onto the first row or an occupied square', () => {
      expect(one('4k3/8/8/8/4P3/8/8/4K3 w - - 0 1', 'fortify', ['e4'])).toBe('4k3/8/8/8/8/4P3/8/4K3');
      expect(one('4k3/8/8/8/8/8/4P3/4K3 w - - 0 1', 'fortify', ['e2'])).toBeNull();
      expect(one('4k3/8/8/8/4P3/4N3/8/4K3 w - - 0 1', 'fortify', ['e4'])).toBeNull();
    });

    it('leap moves a rook, bishop or queen a knight jump to an empty square, never a capture', () => {
      expect(one('4k3/8/8/8/8/8/8/R3K3 w - - 0 1', 'leap', ['a1', 'b3'])).toBe('4k3/8/8/8/8/1R6/8/4K3');
      expect(one('4k3/8/8/8/8/8/8/R3K3 w - - 0 1', 'leap', ['a1', 'a3'])).toBeNull();
      expect(one('4k3/8/8/8/8/1p6/8/R3K3 w - - 0 1', 'leap', ['a1', 'b3'])).toBeNull();
      expect(one('4k3/8/8/8/8/8/8/N3K3 w - - 0 1', 'leap', ['a1', 'b3'])).toBeNull();
    });

    it('shove pushes an enemy piece back one square, never a king, never a pawn onto its first row', () => {
      expect(one('4k3/8/8/3n4/8/8/8/4K3 w - - 0 1', 'shove', ['d5'])).toBe('4k3/8/3n4/8/8/8/8/4K3');
      expect(one('4k3/3p4/8/8/8/8/8/4K3 w - - 0 1', 'shove', ['d7'])).toBeNull();
      expect(one('4k3/8/8/8/8/8/8/4K3 w - - 0 1', 'shove', ['e8'])).toBeNull();
      expect(one('3rk3/3n4/8/8/8/8/8/4K3 w - - 0 1', 'shove', ['d7'])).toBeNull();
    });

    it('mirror sends a piece to the same row on the other wing if that square is empty', () => {
      expect(one('4k3/8/8/8/8/8/8/RN2K3 w - - 0 1', 'mirror', ['b1'])).toBe('4k3/8/8/8/8/8/8/R3K1N1');
      expect(one('4k3/8/8/8/8/8/8/RN2K1N1 w - - 0 1', 'mirror', ['b1'])).toBeNull();
    });

    it('recall brings a piece, not a pawn, home to an empty first-row square', () => {
      expect(one('4k3/8/8/3Q4/8/8/8/4K3 w - - 0 1', 'recall', ['d5', 'd1'])).toBe('4k3/8/8/8/8/8/8/3QK3');
      expect(one('4k3/8/8/3P4/8/8/8/4K3 w - - 0 1', 'recall', ['d5', 'd1'])).toBeNull();
      expect(one('4k3/8/8/3Q4/8/8/8/4K3 w - - 0 1', 'recall', ['d5', 'd2'])).toBeNull();
    });

    it('knighting turns a pawn into a knight where it stands', () => {
      expect(one('4k3/8/8/8/4P3/8/8/4K3 w - - 0 1', 'knighting', ['e4'])).toBe('4k3/8/8/8/4N3/8/8/4K3');
      expect(one('4k3/8/8/8/4B3/8/8/4K3 w - - 0 1', 'knighting', ['e4'])).toBeNull();
    });

    it('refuses any power that would leave your own king in check', () => {
      // The pawn on e2 blocks the rook. Pulling the knight-to-be away is fine, but moving the blocker is not.
      expect(one('4r1k1/8/8/8/8/8/4B3/4K3 w - - 0 1', 'mirror', ['e2'])).toBeNull();
      expect(one('4r1k1/8/8/8/8/8/4B3/4K3 w - - 0 1', 'leap', ['e2', 'f4'])).toBeNull();
    });
  });

  it('deals and plays the clock powers only in games with a clock', () => {
    for (let i = 0; i < 20; i++) expect(Object.values(deal(Math.random).hands).flat().some((id) => id === 'boost' || id === 'drain')).toBe(false);
    const untimed = state(START, ['boost', 'drain', 'shield']);
    expect(playCard(untimed, 'boost', [])).toBeNull();
    const timed = playCard({ ...untimed, timed: true }, 'boost', [])!;
    expect(timed.fen.split(' ')[1]).toBe('b');
    expect(timed.timed).toBe(true);
    expect(timed.hands.w).not.toContain('boost');
  });
});
