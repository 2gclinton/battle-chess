import type { Color } from './chess';
import type { PieceType } from '../engine/sprites';

/** How the pieces changed between two positions, so a power or a take-back can be shown moving rather than jumping. */
export interface BoardChange {
  /** A piece that left one square and now stands on another. */
  moves: Array<{ from: string; to: string }>;
  /** A piece that changed type where it stands, such as a pawn knighted. */
  turned: Array<{ square: string; type: PieceType }>;
  /** A piece that was not on the board before, such as a rallied pawn. */
  added: Array<{ square: string; color: Color; type: PieceType }>;
  /** A piece that is gone. */
  removed: string[];
}

type Placed = { color: Color; type: PieceType };

/** Reads the piece placement field of a FEN into a square-to-piece map. */
export function placement(fen: string): Map<string, Placed> {
  const out = new Map<string, Placed>();
  const rows = fen.split(' ')[0]!.split('/');
  rows.forEach((row, i) => {
    let file = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) {
        file += Number(ch);
        continue;
      }
      const lower = ch.toLowerCase();
      out.set(String.fromCharCode(97 + file) + (8 - i), { color: ch === lower ? 'b' : 'w', type: lower as PieceType });
      file++;
    }
  });
  return out;
}

const distance = (a: string, b: string): number => Math.hypot(a.charCodeAt(0) - b.charCodeAt(0), Number(a[1]) - Number(b[1]));

export function boardChange(beforeFen: string, afterFen: string): BoardChange {
  const before = placement(beforeFen);
  const after = placement(afterFen);
  const same = (a?: Placed, b?: Placed): boolean => !!a && !!b && a.color === b.color && a.type === b.type;
  const left = [...before].filter(([sq, p]) => !same(p, after.get(sq)));
  const arrived = [...after].filter(([sq, p]) => !same(p, before.get(sq)));
  const change: BoardChange = { moves: [], turned: [], added: [], removed: [] };
  const unmatched = new Set(left.map(([sq]) => sq));
  for (const [to, p] of arrived) {
    // The nearest piece of the same kind that left its square is the one that moved here.
    const from = [...unmatched].filter((sq) => same(before.get(sq), p)).sort((a, b) => distance(a, to) - distance(b, to))[0];
    if (from) {
      unmatched.delete(from);
      change.moves.push({ from, to });
    } else if (unmatched.has(to) && before.get(to)!.color === p.color) {
      unmatched.delete(to);
      change.turned.push({ square: to, type: p.type });
    } else {
      change.added.push({ square: to, color: p.color, type: p.type });
    }
  }
  // A square that lost its piece and gained a different one has both: drop the old piece first.
  change.removed = [...unmatched];
  return change;
}
