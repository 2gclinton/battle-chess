import { describe, expect, it } from 'vitest';
import { boardChange } from './diff';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

describe('board changes', () => {
  it('sees two pieces trade squares', () => {
    const c = boardChange(START, 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RBNQKBNR b KQkq - 1 1');
    expect(c.moves.sort((a, b) => a.from.localeCompare(b.from))).toEqual([{ from: 'b1', to: 'c1' }, { from: 'c1', to: 'b1' }]);
    expect(c.added).toEqual([]);
    expect(c.removed).toEqual([]);
  });

  it('sees a pawn turn into a knight', () => {
    const c = boardChange(START, 'rnbqkbnr/pppppppp/8/8/8/8/PPPNPPPP/RNBQKBNR b KQkq - 0 1');
    expect(c.turned).toEqual([{ square: 'd2', type: 'n' }]);
    expect(c.moves).toEqual([]);
  });

  it('sees a pawn come back and a piece go', () => {
    const c = boardChange('4k3/8/8/8/8/8/P7/4K2R w - - 0 1', '4k3/8/8/8/8/8/PP6/4K3 b - - 0 1');
    expect(c.added).toEqual([{ square: 'b2', color: 'w', type: 'p' }]);
    expect(c.removed).toEqual(['h1']);
  });
});
