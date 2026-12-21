import { Chess, type Move, type Square } from 'chess.js';
import type { Color, MoveResult } from './chess';

/**
 * Brawl mode: chess with power cards. Each side is dealt three one-use cards.
 * Playing a card takes your turn, and every card leaves a legal chess position,
 * so the ordinary rules carry on from wherever a card leaves the board.
 * No card captures, targets a king, or leaves your own king in check.
 */

export type CardId = 'shield' | 'freeze' | 'swap' | 'rally' | 'sprint' | 'wind' | 'fortify' | 'leap' | 'shove' | 'mirror' | 'recall' | 'knighting' | 'boost' | 'drain';

export interface CardInfo {
  name: string;
  about: string;
  /** What to tap, one prompt per square the card needs. Empty for cards that act at once. */
  prompts: string[];
}

export const CARDS: Record<CardId, CardInfo> = {
  shield: { name: 'Shield', about: 'One of your pieces cannot be captured on the next turn.', prompts: ['Tap the piece to shield.'] },
  freeze: { name: 'Freeze', about: 'One enemy piece cannot move on the next turn.', prompts: ['Tap the enemy piece to freeze.'] },
  swap: { name: 'Swap', about: 'Two of your pieces trade squares.', prompts: ['Tap the first piece to swap.', 'Tap the piece to swap it with.'] },
  rally: { name: 'Rally', about: 'A captured pawn returns to your second row.', prompts: ['Tap an empty square on your second row.'] },
  sprint: { name: 'Sprint', about: 'A pawn that has already moved runs two squares.', prompts: ['Tap the pawn to sprint.'] },
  wind: { name: 'Second wind', about: 'Take back your last move and try again.', prompts: [] },
  fortify: { name: 'Fortify', about: 'One of your pawns steps one square backwards.', prompts: ['Tap the pawn to pull back.'] },
  leap: { name: 'Leap', about: 'A rook, bishop or queen jumps like a knight to an empty square.', prompts: ['Tap the piece to leap.', 'Tap the empty square to land on.'] },
  shove: { name: 'Shove', about: 'Push one enemy piece one square back towards its own side.', prompts: ['Tap the enemy piece to shove.'] },
  mirror: { name: 'Mirror', about: 'One of your pieces jumps to the same square on the other side of the board.', prompts: ['Tap the piece to mirror.'] },
  recall: { name: 'Recall', about: 'One of your pieces returns to an empty square on your first row.', prompts: ['Tap the piece to call back.', 'Tap an empty square on your first row.'] },
  knighting: { name: 'Knighting', about: 'One of your pawns becomes a knight.', prompts: ['Tap the pawn to knight.'] },
  boost: { name: 'Time boost', about: 'Add a fifth of the starting time to your clock.', prompts: [] },
  drain: { name: 'Time drain', about: 'Take a fifth of the starting time off the other clock.', prompts: [] },
};
/** Powers that work on the clock. They are only dealt in games with a clock. */
export const TIME_CARDS: CardId[] = ['boost', 'drain'];
export const CARD_IDS = Object.keys(CARDS) as CardId[];

/** Rules that bind only the side about to move, set by the card the other side just played. */
export interface Limits {
  frozen: string | null;
  shielded: string | null;
}
export const NO_LIMITS: Limits = { frozen: null, shielded: null };

export interface Brawl {
  fen: string;
  hands: Record<Color, CardId[]>;
  lostPawns: Record<Color, number>;
  limits: Limits;
  /** Moves and cards so far, for the line under the board. */
  log: string[];
  /** Whether the game has a clock, which the time powers need. */
  timed?: boolean;
}

const other = (c: Color): Color => (c === 'w' ? 'b' : 'w');
const SQUARES: string[] = [...'87654321'].flatMap((rank) => [...'abcdefgh'].map((file) => file + rank));

/** Whether the limits in force let this move be played. */
export function allowed(move: Pick<Move, 'from' | 'to' | 'flags'>, limits: Limits): boolean {
  if (move.from === limits.frozen) return false;
  if (!limits.shielded) return true;
  // En passant takes a pawn that is not on the square the capturer lands on.
  const taken = move.flags.includes('e') ? move.to[0]! + move.from[1]! : move.to;
  return taken !== limits.shielded;
}

/** Deals three different powers to each side from the ones available. Fewer than three available means the whole library is used. */
export function deal(random: () => number = Math.random, pool: readonly CardId[] = CARD_IDS, timed = false): Brawl {
  const fits = (id: CardId): boolean => CARD_IDS.includes(id) && (timed || !TIME_CARDS.includes(id));
  const usable = [...new Set(pool)].filter(fits);
  const hand = (): CardId[] => {
    const deck = usable.length >= 3 ? [...usable] : CARD_IDS.filter(fits);
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [deck[i], deck[j]] = [deck[j]!, deck[i]!];
    }
    return deck.slice(0, 3);
  };
  return { fen: new Chess().fen(), hands: { w: hand(), b: hand() }, lostPawns: { w: 0, b: 0 }, limits: NO_LIMITS, log: [], ...(timed ? { timed } : {}) };
}

/** Records an ordinary move: limits end, and a lost pawn becomes available to Rally. */
export function afterMove(state: Brawl, done: MoveResult, fen: string): Brawl {
  const lostPawns = { ...state.lostPawns };
  if (done.captured === 'p') lostPawns[other(done.color)]++;
  return { ...state, fen, lostPawns, limits: NO_LIMITS, log: [...state.log, done.san] };
}

/**
 * Plays a card on the chosen squares. Returns the new state with the turn passed, or null if the card cannot be played that way.
 * Second wind is not handled here because it rewinds the whole game. See `rewind`.
 */
export function playCard(state: Brawl, card: CardId, picks: string[]): Brawl | null {
  const board = new Chess(state.fen);
  const me = board.turn();
  const foe = other(me);
  if (card === 'wind' || !state.hands[me].includes(card) || picks.length !== CARDS[card].prompts.length) return null;
  const at = (square: string) => board.get(square as Square) ?? null;
  const mine = (square: string) => {
    const piece = at(square);
    return piece && piece.color === me && piece.type !== 'k' && square !== state.limits.frozen ? piece : null;
  };
  const [first, second] = picks as [string, string | undefined];
  let limits = NO_LIMITS;
  let lostPawns = state.lostPawns;
  let resetClock = false;

  if (card === 'shield' || card === 'freeze' || card === 'boost' || card === 'drain') {
    // These leave the board alone, so they amount to passing the turn, which is not possible while in check.
    if (board.isCheck()) return null;
    // The clock itself is kept by the game screen, which applies the time once the card is accepted.
    if (card === 'boost' || card === 'drain') {
      if (!state.timed) return null;
    } else if (card === 'shield') {
      if (!mine(first)) return null;
      limits = { frozen: null, shielded: first };
    } else {
      const piece = at(first);
      if (!piece || piece.color !== foe || piece.type === 'k') return null;
      limits = { frozen: first, shielded: null };
    }
  } else if (card === 'swap') {
    const a = mine(first);
    const b = second ? mine(second) : null;
    if (!a || !b || !second || a.type === b.type) return null;
    const edge = (square: string): boolean => square[1] === '1' || square[1] === '8';
    if ((a.type === 'p' && edge(second)) || (b.type === 'p' && edge(first))) return null;
    board.remove(first as Square);
    board.remove(second as Square);
    board.put(b, first as Square);
    board.put(a, second as Square);
  } else if (card === 'rally') {
    if (state.lostPawns[me] < 1 || first[1] !== (me === 'w' ? '2' : '7') || at(first)) return null;
    board.put({ type: 'p', color: me }, first as Square);
    lostPawns = { ...lostPawns, [me]: lostPawns[me] - 1 };
    resetClock = true;
  } else if (card === 'sprint') {
    const pawn = mine(first);
    const rank = Number(first[1]);
    const step = me === 'w' ? 1 : -1;
    const landing = rank + 2 * step;
    if (!pawn || pawn.type !== 'p' || rank === (me === 'w' ? 2 : 7) || landing < 2 || landing > 7) return null;
    const mid = first[0]! + (rank + step);
    const end = first[0]! + landing;
    if (at(mid) || at(end)) return null;
    board.remove(first as Square);
    board.put(pawn, end as Square);
    resetClock = true;
  } else if (card === 'fortify') {
    const pawn = mine(first);
    const back = Number(first[1]) - (me === 'w' ? 1 : -1);
    const to = first[0]! + back;
    // A pawn never stands on its own first row.
    if (!pawn || pawn.type !== 'p' || back < 2 || back > 7 || at(to)) return null;
    board.remove(first as Square);
    board.put(pawn, to as Square);
    resetClock = true;
  } else if (card === 'leap') {
    const piece = mine(first);
    const df = second ? Math.abs(second.charCodeAt(0) - first.charCodeAt(0)) : 0;
    const dr = second ? Math.abs(Number(second[1]) - Number(first[1])) : 0;
    if (!piece || !second || !'rbq'.includes(piece.type) || !((df === 1 && dr === 2) || (df === 2 && dr === 1)) || at(second)) return null;
    board.remove(first as Square);
    board.put(piece, second as Square);
  } else if (card === 'shove') {
    const piece = at(first);
    // Back means towards the row that side started on.
    const to = first[0]! + (Number(first[1]) + (foe === 'w' ? -1 : 1));
    const row = Number(to.slice(1));
    if (!piece || piece.color !== foe || piece.type === 'k' || row < 1 || row > 8 || at(to)) return null;
    if (piece.type === 'p' && (row === 1 || row === 8)) return null;
    board.remove(first as Square);
    board.put(piece, to as Square);
    resetClock = piece.type === 'p';
  } else if (card === 'mirror') {
    const piece = mine(first);
    const to = 'hgfedcba'['abcdefgh'.indexOf(first[0]!)]! + first[1]!;
    if (!piece || at(to)) return null;
    board.remove(first as Square);
    board.put(piece, to as Square);
    resetClock = piece.type === 'p';
  } else if (card === 'recall') {
    const piece = mine(first);
    const homeRow = me === 'w' ? '1' : '8';
    if (!piece || !second || piece.type === 'p' || second[1] !== homeRow || first[1] === homeRow || at(second)) return null;
    board.remove(first as Square);
    board.put(piece, second as Square);
  } else {
    const pawn = mine(first);
    if (!pawn || pawn.type !== 'p') return null;
    board.remove(first as Square);
    board.put({ type: 'n', color: me }, first as Square);
    resetClock = true;
  }

  // Hand the turn over: flip the side to move, drop any en passant chance and keep only castling rights that still make sense.
  const before = state.fen.split(' ');
  const parts = board.fen().split(' ');
  const home = (right: string): boolean => {
    const rank = right === right.toUpperCase() ? '1' : '8';
    const colour: Color = rank === '1' ? 'w' : 'b';
    const king = at('e' + rank);
    const rook = at((right.toLowerCase() === 'k' ? 'h' : 'a') + rank);
    return king?.type === 'k' && king.color === colour && rook?.type === 'r' && rook.color === colour;
  };
  const castling = [...'KQkq'].filter((right) => before[2]!.includes(right) && home(right)).join('') || '-';
  const fen = [parts[0], foe, castling, '-', resetClock ? 0 : Number(before[4]) + 1, Number(before[5]) + (me === 'b' ? 1 : 0)].join(' ');
  let next: Chess;
  try {
    next = new Chess(fen);
  } catch {
    return null;
  }
  const king = SQUARES.find((square) => {
    const piece = next.get(square as Square);
    return piece?.type === 'k' && piece.color === me;
  });
  if (!king || next.isAttacked(king as Square, foe)) return null;
  // Shield and Freeze must leave the other side something to play, so a card can never end the game by itself being unanswerable.
  if (limits !== NO_LIMITS && !next.moves({ verbose: true }).some((move) => allowed(move, limits))) return null;

  return {
    fen,
    hands: { ...state.hands, [me]: state.hands[me].filter((id) => id !== card) },
    lostPawns,
    limits,
    log: [...state.log, `[${CARDS[card].name}]`],
    ...(state.timed ? { timed: true } : {}),
  };
}

/** The squares that can be tapped next for this card, given the squares already chosen. */
export function options(state: Brawl, card: CardId, picks: string[]): string[] {
  const need = CARDS[card].prompts.length;
  if (picks.length >= need) return [];
  const completes = (chosen: string[]): boolean =>
    chosen.length === need ? playCard(state, card, chosen) !== null : SQUARES.some((square) => !chosen.includes(square) && completes([...chosen, square]));
  const board = new Chess(state.fen);
  const me = board.turn();
  // Two-pick powers all start from one of your own pieces, which keeps the search small.
  const worthTrying = (square: string): boolean => need < 2 || board.get(square as Square)?.color === me;
  return SQUARES.filter((square) => !picks.includes(square) && worthTrying(square) && completes([...picks, square]));
}

/**
 * Second wind: goes back to the start of the player's previous turn, minus the card.
 * `turns` holds the state at the start of every turn so far, oldest first, not including the current one.
 */
export function rewind(current: Brawl, turns: Brawl[]): { state: Brawl; turns: Brawl[] } | null {
  const me = current.fen.split(' ')[1] as Color;
  if (!current.hands[me].includes('wind') || turns.length < 2) return null;
  const back = turns[turns.length - 2]!;
  const state: Brawl = { ...back, hands: { ...back.hands, [me]: back.hands[me].filter((id) => id !== 'wind') }, log: [...back.log, `[${CARDS.wind.name}]`] };
  return { state, turns: turns.slice(0, -2) };
}

export function canPlay(state: Brawl, card: CardId, turns: Brawl[]): boolean {
  if (card === 'wind') return rewind(state, turns) !== null;
  return CARDS[card].prompts.length === 0 ? playCard(state, card, []) !== null : options(state, card, []).length > 0;
}
