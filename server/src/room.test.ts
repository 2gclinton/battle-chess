import { describe, expect, it } from 'vitest';
import { CLAIM_AFTER_MS } from '../../src/online/protocol';
import { claimWin, newRoom, playMove, ratedScore, resign, takeSeat } from './room';

let n = 0;
const key = (): string => `k${++n}`;

describe('game room', () => {
  it('seats two players and refuses a third', () => {
    const room = newRoom(false, 0);
    const a = takeSeat(room, undefined, key, 'b')!;
    const b = takeSeat(room, undefined, key, 'b')!;
    expect(a.color).toBe('b');
    expect(b.color).toBe('w');
    expect(takeSeat(room, undefined, key, 'w')).toBeNull();
    expect(takeSeat(room, 'wrong', key, 'w')).toBeNull();
  });

  it('gives a returning player the same seat', () => {
    const room = newRoom(false, 0);
    const a = takeSeat(room, undefined, key, 'w')!;
    takeSeat(room, undefined, key, 'w');
    expect(takeSeat(room, a.key, key, 'b')).toEqual(a);
  });

  it('refuses moves out of turn and illegal moves', () => {
    const room = newRoom(false, 0);
    expect(playMove(room, 'b', 'e7', 'e5')).toBeNull();
    expect(playMove(room, 'w', 'e2', 'e5')).toBeNull();
    expect(playMove(room, 'w', 'e2', 'e4')).toMatchObject({ from: 'e2', to: 'e4', ply: 1, result: null });
    expect(playMove(room, 'w', 'd2', 'd4')).toBeNull();
  });

  it('ends the game on checkmate and takes no more moves', () => {
    const room = newRoom(false, 0);
    playMove(room, 'w', 'f2', 'f3');
    playMove(room, 'b', 'e7', 'e5');
    playMove(room, 'w', 'g2', 'g4');
    expect(playMove(room, 'b', 'd8', 'h4')?.result).toEqual({ kind: 'checkmate', winner: 'b' });
    expect(playMove(room, 'w', 'a2', 'a3')).toBeNull();
    expect(resign(room, 'w')).toBeNull();
  });

  it('resigning hands the win to the other side', () => {
    const room = newRoom(false, 0);
    expect(resign(room, 'w')).toEqual({ kind: 'resigned', winner: 'b' });
  });

  it('lets a matched player claim the win only after the opponent is away long enough', () => {
    const room = newRoom(true, 0);
    takeSeat(room, undefined, key, 'w');
    takeSeat(room, undefined, key, 'w');
    expect(claimWin(room, 'w', 10_000_000)).toBeNull();
    room.away.b = 1000;
    expect(claimWin(room, 'w', 1000 + CLAIM_AFTER_MS - 1)).toBeNull();
    expect(claimWin(room, 'w', 1000 + CLAIM_AFTER_MS)).toEqual({ kind: 'left', winner: 'w' });
  });

  it('never lets an invited friend be timed out', () => {
    const room = newRoom(false, 0);
    takeSeat(room, undefined, key, 'w');
    expect(claimWin(room, 'w', 10_000_000)).toBeNull();
  });

  describe('rated games', () => {
    const played = (matched: boolean): ReturnType<typeof newRoom> => {
      const room = newRoom(matched, 0);
      room.players = { w: 'white-player', b: 'black-player' };
      playMove(room, 'w', 'f2', 'f3');
      playMove(room, 'b', 'e7', 'e5');
      playMove(room, 'w', 'g2', 'g4');
      playMove(room, 'b', 'd8', 'h4');
      return room;
    };

    it('counts a finished matched game between two known players, from White\'s side', () => {
      expect(ratedScore(played(true))).toBe(0);
      const resigned = newRoom(true, 0);
      resigned.players = { w: 'a', b: 'b' };
      playMove(resigned, 'w', 'e2', 'e4');
      playMove(resigned, 'b', 'e7', 'e5');
      resign(resigned, 'b');
      expect(ratedScore(resigned)).toBe(1);
    });

    it('never counts an invite game, an unfinished game, or the same game twice', () => {
      expect(ratedScore(played(false))).toBeNull();
      const unfinished = newRoom(true, 0);
      unfinished.players = { w: 'a', b: 'b' };
      expect(ratedScore(unfinished)).toBeNull();
      const twice = played(true);
      twice.rated = true;
      expect(ratedScore(twice)).toBeNull();
    });

    it('does not count a game with a missing player, one player in both seats, or no real play', () => {
      const lone = played(true);
      lone.players = { w: 'a' };
      expect(ratedScore(lone)).toBeNull();
      const self = played(true);
      self.players = { w: 'a', b: 'a' };
      expect(ratedScore(self)).toBeNull();
      const empty = newRoom(true, 0);
      empty.players = { w: 'a', b: 'b' };
      resign(empty, 'w');
      expect(ratedScore(empty)).toBeNull();
    });
  });
});
