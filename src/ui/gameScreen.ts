import { drawSquares, SQUARE, squareOrigin } from '../engine/board';
import { ATTACKS, duel } from '../engine/duel';
import { Scene, type Ent } from '../engine/scene';
import { CLASSIC_COLOURS, sprite, type PieceType } from '../engine/sprites';
import { ARMY_OF, Game, type Color, type MoveResult, type Ending, type Target } from '../game/chess';
import { clearGame, clearOnline, loadClockChoice, loadGame, loadSettings, saveGame, saveSettings, type AnimationMode } from '../game/save';
import { EMOTE_GAP_MS, emoteById, emoteOwnedId, EMOTES, type Emote } from '../game/emotes';
import { emoteFace } from './emoteFace';
import { gameXp, levelFor, loadXp, newPowers, saveXp, unlockedPowers, XP } from '../game/progress';
import { buy, earn, gameReward, loadWallet, REWARDS, saveWallet, usableAttacks } from '../game/wallet';
import { inviteLink, joinRoom, type RoomConnection } from '../online/connection';
import { afterMove, canPlay, CARDS, deal, options, playCard, rewind, type Brawl, type CardId } from '../game/brawl';
import { browserEngine, levelById, type Engine } from '../ai/engine';
import { CLAIM_AFTER_MS, type Presence, type Result, type ServerMessage } from '../online/protocol';
import { el, fitCanvas, type Screen } from './dom';
import { PIECE_NAMES, spriteIcon } from './gallery';
import { startLoop } from './loop';
import { pixelIcon } from './icons';
import { drawCoordinates } from './coords';
import { powerDemo } from './powerDemo';
import { controlById, DRAIN_FLOOR, formatClock, startClock, timeSwing, type ClockState } from '../game/clock';
import { boardChange, type BoardChange } from '../game/diff';

/** The chess board, with a battle on every capture. Two players share one device, or each plays on their own online. */

export type GameMode = { kind: 'local'; resume: boolean; computer?: { level: string; side: Color }; brawl?: boolean } | { kind: 'online'; code: string };
type RemoteMove = Extract<ServerMessage, { t: 'move' }>;

const SIDE: Record<Color, string> = { w: 'Heroes', b: 'Skeletons' };
const DRAWS = { stalemate: 'stalemate', repetition: 'repetition', 'fifty-move': 'the fifty-move rule', material: 'too few pieces to win' } as const;
const MODES: AnimationMode[] = ['quick', 'cinematic', 'off'];
const MODE_LABEL: Record<AnimationMode, string> = { quick: 'Battles: quick', cinematic: 'Battles: cinematic', off: 'Battles: off' };
/** How fast scene time runs for each setting. Quick keeps a capture to about a second, on the board with no zoom. */
const PACE: Record<AnimationMode, number> = { quick: 3.2, cinematic: 1, off: 1 };
const BOARD = SQUARE * 8;
const START: Partial<Record<PieceType, number>> = { q: 1, r: 2, b: 2, n: 2, p: 8 };
const VALUE: Record<PieceType, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

const other = (c: Color): Color => (c === 'w' ? 'b' : 'w');

function outcomeText(o: Ending | Result, me: Color | null): string {
  if (!o) return '';
  if (o.kind === 'draw') return `Draw by ${DRAWS[o.reason]}.`;
  const verdict = me ? (o.winner === me ? ' You won.' : ' You lost.') : '';
  if (o.kind === 'checkmate') return `Bonkmate! The ${SIDE[o.winner]} win.${verdict}`;
  if (o.kind === 'timeout') return `Time is up for the ${SIDE[other(o.winner)]}. The ${SIDE[o.winner]} win.${verdict}`;
  if (o.kind === 'resigned') return `The ${SIDE[other(o.winner)]} resigned.${verdict}`;
  return `The ${SIDE[other(o.winner)]} left the game.${verdict}`;
}

function movesText(history: string[]): string {
  const parts: string[] = [];
  for (let i = 0; i < history.length; i += 2) parts.push(`${i / 2 + 1}. ${history[i]}${history[i + 1] ? ' ' + history[i + 1] : ''}`);
  return parts.slice(-3).join('   ');
}

export function gameScreen(mode: GameMode): Screen {
  return (root, go) => {
    const online = mode.kind === 'online' ? mode : null;
    const local = mode.kind === 'local' ? mode : null;
    const saved = local?.resume ? loadGame() : null;
    let game = saved ? Game.fromSave(saved.pgn) : new Game();
    if (local && !local.resume) clearGame();
    // Set when the opponent is the computer. `side` is the player's own.
    const bot = (local?.resume ? saved?.computer : local?.computer) ?? null;
    const level = bot ? levelById(bot.level) : null;
    let engine: Engine | null = null;
    let thinking = 0;
    // Brawl mode: the cards each side holds, and the state at the start of the last two turns for Second wind.
    // The chess clock, for games on this device only. Time runs for the side to move once the first move is made, and stops during animations.
    const control = local ? controlById(local.resume ? saved?.clock?.control : loadClockChoice()) : null;
    let clock: ClockState | null = control ? (local?.resume && saved?.clock ? saved.clock : startClock(control)) : null;
    let timeUp: Ending = null;
    let brawl: Brawl | null = local ? (local.resume ? (saved?.brawl?.state ?? null) : local.brawl ? deal(Math.random, unlockedPowers(loadXp()), !!control) : null) : null;
    let turns: Brawl[] = saved?.brawl?.turns ?? [];
    let card: { id: CardId; picks: string[]; options: string[] } | null = null;
    const playable = new Map<string, boolean>();
    if (brawl) game = Game.fromFen(brawl.fen, brawl.limits);
    const store = (): void =>
      saveGame({ ...(brawl ? { pgn: '', brawl: { state: brawl, turns } } : bot ? { pgn: game.toSave(), computer: bot } : { pgn: game.toSave() }), ...(clock ? { clock } : {}) });
    const played = (): number => (brawl ? brawl.log.length : game.history().length);

    // This device's side: fixed against the computer, known online once the room has answered, unset when sharing a phone.
    let me: Color | null = bot ? bot.side : null;
    let connected = false;
    let present: Presence = { w: false, b: false };
    let awaySince: number | null = null;
    let matched = false;
    let result: Result | null = null;
    let fatal = '';
    let sent = false;
    let copied = false;
    const queue: RemoteMove[] = [];
    let conn: RoomConnection | null = null;

    // The Skeletons' player sees the board from their own side.
    const place = (square: string): { col: number; row: number } => {
      const col = square.charCodeAt(0) - 97;
      const row = 8 - Number(square[1]);
      return me === 'b' ? { col: 7 - col, row: 7 - row } : { col, row };
    };
    const origin = (square: string): { x: number; y: number } => {
      const p = place(square);
      return squareOrigin(p.col, p.row);
    };
    const cell = (square: string): { x: number; y: number } => {
      const p = place(square);
      return { x: p.col * SQUARE, y: p.row * SQUARE };
    };
    const over = (): Ending | Result => (online ? result : (timeUp ?? game.outcome()));
    const myTurn = (): boolean => (online ? me !== null && connected && !sent && game.turn() === me : !bot || game.turn() === bot.side);
    const settings = loadSettings();
    const scene = new Scene(BOARD, BOARD);
    const ents = new Map<string, Ent>();
    let selected: string | null = null;
    let targets: Target[] = [];
    let lastMove: { from: string; to: string } | null = null;
    // The squares the last power touched, lit until the next move so the other player can see what changed.
    let cardMarks: string[] = [];
    let pendingPromotion: { from: string; to: string } | null = null;
    let busy = false;
    let restartArmed = 0;
    // Coins: a move pays once, even if it is undone and played again, and so does the end of a game.
    let wallet = loadWallet();
    let paidPly = played();
    let endPaid = !!game.outcome() || (!!clock && (clock.left.w <= 0 || clock.left.b <= 0));
    let gained = 0;
    let trayOpen = false;
    let xp = loadXp();
    let levelNote = '';
    let rated: { before: number; after: number } | null = null;
    let lastEmote = 0;
    let armedEmote = '';
    const bubbles: Partial<Record<Color, { node: HTMLElement; timer: number }>> = {};

    const canvas = el('canvas', { className: 'arena board' });
    canvas.setAttribute('role', 'img');
    const ctx = canvas.getContext('2d')!;
    const turn = el('p', { className: 'title' });
    const coinCount = el('span');
    const purse = el('button', { className: 'pill', type: 'button' }, [pixelIcon('coin'), coinCount]);
    purse.onclick = () => go('store');
    const gear = el('button', { className: 'btn icon gear', type: 'button', textContent: '⚙' });
    gear.setAttribute('aria-label', 'Game settings');
    gear.setAttribute('aria-haspopup', 'dialog');
    const strips: Record<'top' | 'bottom', HTMLElement> = { top: el('div', { className: 'strip' }), bottom: el('div', { className: 'strip' }) };
    const levelLine = el('p', { className: 'levelup' });
    levelLine.setAttribute('aria-live', 'polite');
    const status = el('p', { className: 'caption' });
    status.setAttribute('aria-live', 'polite');
    const promoRow = el('div', { className: 'picks centre' });
    const codeLine = el('p', { className: 'big', textContent: online?.code ?? '' });
    const shareButton = el('button', { className: 'btn primary', type: 'button' });
    const inviteBox = el('div', { className: 'invite' }, [codeLine, shareButton]);
    const cardRow = el('div', { className: 'row' });
    // Opens when a power is tapped: a picture of what it does, the step to take, and a way out.
    const cardInfo = el('div', { className: 'cardinfo', hidden: true });
    const cardHint = el('p', { className: 'hint centre', textContent: 'Tap a power to see what it does.' });
    // Says over the board which power was just used, so the other player sees what changed.
    const notice = el('div', { className: 'notice', hidden: true });
    notice.setAttribute('role', 'status');
    let noticeTimer = 0;
    // The big "Bonkmate!" shout over the board is shown once, when a game ends in mate.
    let bonkShown = false;
    const claimButton = el('button', { className: 'btn primary', type: 'button', textContent: 'Claim the win' });
    const moves = el('p', { className: 'moves' });
    const undoButton = el('button', { className: 'btn', type: 'button', textContent: 'Undo' });
    const modeButton = el('button', { className: 'btn', type: 'button' });
    const piecesButton = el('button', { className: 'btn', type: 'button' });
    const newButton = el('button', { className: 'btn', type: 'button' });
    const emoteButton = el('button', { className: 'btn', type: 'button', textContent: 'Emotes' });
    const tray = el('div', { className: 'row wrap tray' });
    const boardWrap = el('div', { className: 'boardwrap' }, [canvas, notice]);
    const back = el('button', { className: 'btn icon', type: 'button', textContent: '‹' });
    back.setAttribute('aria-label', 'Back to home');
    back.onclick = () => go('home');

    if (online || brawl) undoButton.hidden = true;
    // Settings that are rarely changed mid-game live in a sheet, so the board and the main actions fit on one phone screen.
    const sheetBody = el('div', { className: 'sheet-body' }, [el('p', { className: 'label', textContent: 'GAME SETTINGS' }), modeButton, piecesButton]);
    const closeButton = el('button', { className: 'btn', type: 'button', textContent: 'Close' });
    const sheet = el('div', { className: 'sheet', hidden: true }, [sheetBody]);
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-label', 'Game settings');
    const closeSheet = (): void => {
      if (sheet.hidden) return;
      sheet.hidden = true;
      gear.focus();
    };
    sheet.onclick = (e) => {
      if (e.target === sheet) closeSheet();
    };
    closeButton.onclick = closeSheet;
    gear.onclick = () => {
      sheet.hidden = false;
      modeButton.focus();
    };
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') closeSheet();
    };
    document.addEventListener('keydown', onKey);
    const actionRow = el('div', { className: 'row' }, [undoButton, emoteButton]);
    root.replaceChildren(el('div', { className: 'bar' }, [back, turn, purse, gear]), strips.top, boardWrap, strips.bottom, status, levelLine, promoRow, inviteBox, claimButton, cardInfo, cardRow, cardHint, moves, actionRow, tray, sheet);

    /** Puts every piece exactly where the rules say it is. Runs after every move, so the board can never drift. */
    function sync(): void {
      scene.ents = [];
      ents.clear();
      for (const p of game.pieces()) {
        const o = origin(p.square);
        const ent = scene.add(ARMY_OF[p.color], p.type, o.x, o.y);
        ent.look = settings.pieces === 'classic' ? 'classic' : 'character';
        ents.set(p.square, ent);
      }
    }

    scene.background = (c) => {
      drawSquares(c, 8, 8);
      const tint = (square: string, colour: string, alpha: number): void => {
        const q = cell(square);
        c.globalAlpha = alpha;
        c.fillStyle = colour;
        c.fillRect(q.x, q.y, SQUARE, SQUARE);
        c.globalAlpha = 1;
      };
      if (settings.pieces === 'characters') {
        // A light tile under every Hero and a dark one under every Skeleton, so the sides never blur together.
        for (const p of game.pieces()) {
          if (busy && lastMove && (p.square === lastMove.to || p.square === lastMove.from)) continue;
          if (p.square === selected) continue;
          const q = cell(p.square);
          c.fillStyle = p.color === 'w' ? '#1b1b2f' : '#f1eee2';
          c.fillRect(q.x + 2, q.y + 1, SQUARE - 4, SQUARE - 2);
          c.fillRect(q.x + 1, q.y + 2, SQUARE - 2, SQUARE - 4);
          c.fillStyle = p.color === 'w' ? '#fbf8ee' : '#26263c';
          c.fillRect(q.x + 2, q.y + 2, SQUARE - 4, SQUARE - 4);
        }
      }
      drawCoordinates(c, me === 'b');
      for (const square of cardMarks) tint(square, '#4aa8ff', 0.35);
      if (lastMove) {
        tint(lastMove.from, '#f6c945', 0.28);
        tint(lastMove.to, '#f6c945', 0.28);
      }
      if (brawl?.limits.frozen) tint(brawl.limits.frozen, '#7fd4ff', 0.6);
      if (brawl?.limits.shielded) {
        const q = cell(brawl.limits.shielded);
        c.fillStyle = '#f6c945';
        for (const [dx, dy, w, h] of [[0, 0, SQUARE, 2], [0, SQUARE - 2, SQUARE, 2], [0, 0, 2, SQUARE], [SQUARE - 2, 0, 2, SQUARE]] as const) c.fillRect(q.x + dx, q.y + dy, w, h);
      }
      if (busy) return;
      if (card) {
        for (const square of card.picks) tint(square, '#ffffff', 0.5);
        for (const square of card.options) tint(square, '#4aa8ff', 0.45);
      }
      if (game.inCheck() && !over()) {
        const k = game.kingSquare(game.turn());
        if (k) tint(k, '#e8362b', 0.5);
      }
      if (selected) {
        tint(selected, '#ffffff', 0.45);
        const q = cell(selected);
        c.fillStyle = '#f6c945';
        for (const [dx, dy, w, h] of [[0, 0, SQUARE, 2], [0, SQUARE - 2, SQUARE, 2], [0, 0, 2, SQUARE], [SQUARE - 2, 0, 2, SQUARE]] as const) c.fillRect(q.x + dx, q.y + dy, w, h);
      }
      for (const t of targets) {
        const q = cell(t.to);
        if (!t.capture) {
          // A round pixel dot with a light rim, easy to see on both square colours.
          const cx = q.x + 7;
          const cy = q.y + 7;
          c.fillStyle = 'rgba(255,255,255,0.75)';
          c.fillRect(cx + 2, cy, 4, 8);
          c.fillRect(cx, cy + 2, 8, 4);
          c.fillRect(cx + 1, cy + 1, 6, 6);
          c.fillStyle = '#14142a';
          c.fillRect(cx + 2, cy + 1, 4, 6);
          c.fillRect(cx + 1, cy + 2, 6, 4);
          continue;
        }
        c.fillStyle = '#e8362b';
        const far = SQUARE - 6;
        for (const [dx, dy] of [[0, 0], [far, 0], [0, SQUARE - 2], [far, SQUARE - 2]] as const) c.fillRect(q.x + dx, q.y + dy, 6, 2);
        for (const [dx, dy] of [[0, 0], [SQUARE - 2, 0], [0, far], [SQUARE - 2, far]] as const) c.fillRect(q.x + dx, q.y + dy, 2, 6);
      }
    };

    /** A small 16 pixel picture of a piece, in the look the board is using. */
    const miniPiece = (color: Color, type: PieceType): HTMLCanvasElement => {
      const icon = el('canvas', { width: 16, height: 16 });
      icon.setAttribute('aria-hidden', 'true');
      icon.getContext('2d')!.drawImage(sprite(ARMY_OF[color], type, settings.pieces === 'classic' ? 'classic' : 'character').img, 0, 0);
      return icon;
    };

    const clockFaces: Record<Color, HTMLElement> = { w: el('span', { className: 'clock' }), b: el('span', { className: 'clock' }) };
    /** Shows each side's time, lit for the side whose clock is running and red when it is nearly out. */
    function drawClocks(): void {
      if (!clock) return;
      const done = !!over();
      for (const color of ['w', 'b'] as Color[]) {
        const face = clockFaces[color];
        const left = clock.left[color];
        face.textContent = formatClock(left);
        face.className = `clock${!done && game.turn() === color ? ' running' : ''}${left < 20_000 ? ' low' : ''}`;
        face.setAttribute('aria-label', `${SIDE[color]} clock, ${formatClock(left)}`);
      }
    }

    /** The bars above and below the board: who each side is, what they have taken, and whose turn it is. */
    function drawStrips(done: Ending | Result): void {
      const top: Color = me === 'b' ? 'w' : 'b';
      const count: Record<Color, Partial<Record<PieceType, number>>> = { w: {}, b: {} };
      for (const p of game.pieces()) count[p.color][p.type] = (count[p.color][p.type] ?? 0) + 1;
      const material = (c: Color): number => Object.entries(count[c]).reduce((sum, [t, n]) => sum + VALUE[t as PieceType] * (n ?? 0), 0);
      for (const [slot, color] of [['top', top], ['bottom', other(top)]] as const) {
        const rival = other(color);
        const taken: HTMLElement[] = [];
        for (const type of ['q', 'r', 'b', 'n', 'p'] as PieceType[]) {
          const n = Math.max(0, (START[type] ?? 0) - (count[rival][type] ?? 0));
          for (let i = 0; i < n; i++) taken.push(miniPiece(rival, type));
        }
        const lead = material(color) - material(rival);
        const who = bot ? (color === bot.side ? 'You' : `Computer${level ? ` · ${level.name}` : ''}`) : online && me ? (color === me ? 'You' : 'Opponent') : '';
        const active = !done && !fatal && game.turn() === color;
        const thinkingNow = active && !!bot && color !== bot.side;
        const strip = strips[slot];
        strip.className = active ? 'strip active' : 'strip';
        strip.replaceChildren(
          el('div', { className: 'badge' }, [miniPiece(color, 'k')]),
          el('div', { className: 'side' }, [el('strong', { textContent: SIDE[color] }), ...(who ? [el('small', { textContent: who })] : [])]),
          el('div', { className: 'taken' }, [...taken, ...(lead > 0 ? [el('span', { className: 'lead', textContent: `+${lead}` })] : [])]),
          ...(active && (!clock || thinkingNow) ? [el('span', { className: 'tomove', textContent: thinkingNow ? 'Thinking' : 'To move' })] : []),
          ...(clock ? [clockFaces[color]] : []),
        );
        strip.setAttribute('aria-label', `${SIDE[color]}${who ? `, ${who}` : ''}. Taken ${taken.length} pieces.${active ? ' To move.' : ''}`);
      }
    }

    function render(): void {
      const done = over();
      if (done && done.kind === 'checkmate' && !bonkShown) {
        bonkShown = true;
        window.clearTimeout(noticeTimer);
        notice.className = 'notice bonk';
        notice.replaceChildren(el('strong', { textContent: 'BONKMATE!' }), el('span', { textContent: `The ${SIDE[done.winner]} win` }));
        notice.hidden = false;
        noticeTimer = window.setTimeout(() => {
          notice.hidden = true;
          notice.className = 'notice';
        }, 3000);
      }
      const rival = me ? other(me) : null;
      const rivalAway = !!rival && !present[rival];
      const waitingToStart = !!online && rivalAway && !matched && game.history().length === 0 && connected;
      if (online) {
        turn.textContent = fatal ? 'Cannot join' : !me ? 'Connecting…' : waitingToStart ? 'Waiting for friend' : done ? 'Game over' : game.turn() === me ? 'Your move' : "Opponent's move";
        status.textContent = fatal
          ? fatal
          : !me
            ? ''
            : pendingPromotion
              ? 'Choose a piece for your pawn.'
              : done
                ? outcomeText(done, me) + (rated ? ` Rating ${rated.before} to ${rated.after}.` : '')
                : !connected
                  ? 'Reconnecting…'
                  : waitingToStart
                    ? 'Send the link or the code to a friend.'
                    : rivalAway
                      ? 'Your opponent is away. The game is kept for a day.'
                      : game.inCheck()
                        ? 'Check!'
                        : `You are the ${SIDE[me]}.${matched ? ' This game is rated.' : ''}`;
        newButton.textContent = done || fatal ? 'Back to home' : restartArmed ? 'Tap again to resign' : 'Resign';
        newButton.disabled = !me && !fatal;
      } else {
        turn.textContent = done ? 'Game over' : bot ? 'Vs computer' : brawl ? 'Brawl' : 'Pass and play';
        status.textContent = pendingPromotion
          ? 'Choose a piece for your pawn.'
          : done
            ? outcomeText(done, me)
            : game.inCheck()
              ? 'Check!'
              : card
                ? ''
                : limitText();
        newButton.textContent = restartArmed ? 'Tap again to start over' : 'New game';
      }
      inviteBox.hidden = !waitingToStart;
      shareButton.textContent = copied ? 'Link copied' : 'Send invite link';
      claimButton.hidden = !(online && matched && !done && rivalAway && awaySince !== null && Date.now() - awaySince >= CLAIM_AFTER_MS);
      moves.textContent = brawl ? brawl.log.slice(-5).join('  ') : movesText(game.history());
      renderCards(done);
      emoteButton.setAttribute('aria-expanded', String(trayOpen));
      emoteButton.disabled = !!online && !me;
      tray.hidden = !trayOpen;
      if (trayOpen) {
        const side = speaker();
        tray.replaceChildren(
          ...EMOTES.map((e) => {
            const owned = e.price === 0 || wallet.owned.includes(emoteOwnedId(e.id));
            const label = owned ? e.phrase : armedEmote === e.id ? (wallet.coins >= e.price ? `Tap again: ${e.price} coins` : `${e.price - wallet.coins} more coins needed`) : `${e.phrase} (${e.price})`;
            const b = el('button', { className: owned ? 'btn emote' : 'btn emote locked', type: 'button' }, [emoteFace(ARMY_OF[side], e.mood), label]);
            b.onclick = () => pickEmote(e, owned);
            return b;
          }),
        );
      }
      coinCount.textContent = gained ? `${wallet.coins} +${gained}` : String(wallet.coins);
      purse.setAttribute('aria-label', `${wallet.coins} coins, level ${levelFor(xp)}. Open the shop`);
      drawStrips(done);
      drawClocks();
      levelLine.textContent = levelNote;
      levelLine.hidden = !levelNote;
      moves.hidden = !!pendingPromotion || waitingToStart || !moves.textContent;
      // Empty lines take no room, so the main actions stay on screen.
      status.hidden = !status.textContent;
      undoButton.disabled = busy || played() === 0;
      modeButton.textContent = MODE_LABEL[settings.animations];
      piecesButton.textContent = settings.pieces === 'classic' ? 'Pieces: classic' : 'Pieces: characters';
      newButton.className = done || fatal ? 'btn primary' : 'btn';
      // Once the game is over, the way on is the main action; until then it waits in the settings sheet.
      if (done || fatal) {
        if (newButton.parentElement !== actionRow) actionRow.prepend(newButton);
      } else if (newButton.parentElement !== sheetBody) {
        sheetBody.append(newButton, closeButton);
      }
      canvas.setAttribute('aria-label', `Chess board seen from above. ${done ? 'Game over' : `${SIDE[game.turn()]} to move`}. ${status.textContent}`);
      promoRow.hidden = !pendingPromotion;
      promoRow.replaceChildren(
        ...(pendingPromotion
          ? (['q', 'r', 'b', 'n'] as PieceType[]).map((type) => {
              const b = el('button', { className: 'pick', type: 'button' }, [spriteIcon(ARMY_OF[game.turn()], type)]);
              b.setAttribute('aria-label', `Promote to ${PIECE_NAMES[type]}`);
              b.onclick = () => {
                const p = pendingPromotion;
                if (p) commit(p.from, p.to, type);
              };
              return b;
            })
          : []),
      );
    }

    /** Explains the Freeze or Shield the other side just played, naming the piece it holds. */
    function limitText(): string {
      const limits = brawl?.limits;
      const named = (square: string): string => {
        const p = game.pieces().find((q) => q.square === square);
        return p ? `${PIECE_NAMES[p.type]} on ${square}` : square;
      };
      if (limits?.frozen) return `Frozen: your ${named(limits.frozen)} cannot move this turn.`;
      if (limits?.shielded) return `Shielded: the ${named(limits.shielded)} cannot be captured this turn.`;
      return '';
    }

    const isPlayable = (state: Brawl, id: CardId): boolean => {
      if (id === 'drain' && (!clock || clock.left[other(game.turn())] <= DRAIN_FLOOR)) return false;
      const key = `${state.fen}|${id}|${turns.length}`;
      if (!playable.has(key)) playable.set(key, canPlay(state, id, turns));
      return playable.get(key)!;
    };

    /** The power buttons, or, once one is tapped, the panel that explains it. */
    function renderCards(done: Ending | Result): void {
      const state = brawl;
      cardRow.hidden = cardHint.hidden = cardInfo.hidden = true;
      if (!state) return;
      const hand = state.hands[game.turn()];
      const look = settings.pieces === 'classic' ? 'classic' : 'character';
      if (card && !done) {
        const info = CARDS[card.id];
        const usable = isPlayable(state, card.id);
        const steps = info.prompts.length;
        const step = !usable
          ? 'This power cannot be used in this position.'
          : steps === 0
            ? 'Using it takes your turn.'
            : `${steps > 1 ? `Step ${card.picks.length + 1} of ${steps}: ` : ''}${info.prompts[card.picks.length] ?? ''} Glowing squares can be picked.`;
        const cancel = el('button', { className: 'btn', type: 'button', textContent: usable ? 'Cancel' : 'Close' });
        cancel.onclick = () => {
          card = null;
          render();
        };
        const buttons: HTMLElement[] = [cancel];
        if (usable && steps === 0) {
          const use = el('button', { className: 'btn primary', type: 'button', textContent: `Use ${info.name}` });
          use.onclick = () => useNow();
          buttons.unshift(use);
        }
        cardInfo.replaceChildren(
          el('div', { className: 'cardhead' }, [powerDemo(card.id, look), el('div', {}, [el('strong', { textContent: info.name }), el('p', { textContent: info.about })])]),
          el('p', { className: usable ? 'step' : 'step muted', textContent: step }),
          el('div', { className: 'row' }, buttons),
        );
        cardInfo.hidden = false;
        return;
      }
      cardRow.hidden = false;
      if (hand.length === 0) {
        cardRow.replaceChildren(el('p', { className: 'hint', textContent: 'No powers left.' }));
        return;
      }
      cardRow.replaceChildren(
        ...hand.map((id) => {
          const b = el('button', { className: 'btn card', type: 'button', textContent: CARDS[id].name });
          // A power that cannot be used now still opens, so the player can read what it does.
          const usable = isPlayable(state, id);
          if (!usable) b.classList.add('unusable');
          b.disabled = busy || !!done || !!pendingPromotion || (!!online && !myTurn());
          b.setAttribute('aria-label', `${CARDS[id].name}${usable ? '' : ', cannot be used now'}. ${CARDS[id].about}`);
          b.onclick = () => pickCard(id);
          return b;
        }),
      );
      cardHint.hidden = !!done || played() > 3;
    }

    /** Shows over the board which power a side has just used, for a couple of seconds. */
    function announce(side: Color, id: CardId): void {
      window.clearTimeout(noticeTimer);
      notice.className = 'notice';
      notice.replaceChildren(el('strong', { textContent: `${SIDE[side]} used ${CARDS[id].name}` }));
      notice.hidden = false;
      noticeTimer = window.setTimeout(() => (notice.hidden = true), 1800);
    }

    /** Moves the pieces from where they stood to where a power or a take-back put them. */
    async function showChange(change: BoardChange, touched: string[]): Promise<void> {
      const steps: Promise<void>[] = [];
      for (const square of change.removed) {
        const e = ents.get(square);
        if (e) steps.push(scene.tween(220, (p) => (e.alpha = 1 - p)));
      }
      for (const { from, to } of change.moves) {
        const e = ents.get(from);
        if (!e) continue;
        const x0 = e.x;
        const y0 = e.y;
        const dest = origin(to);
        e.idle = false;
        steps.push(
          scene.tween(380, (p) => {
            const q = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
            e.x = x0 + (dest.x - x0) * q;
            e.y = y0 + (dest.y - y0) * q;
            e.z = Math.sin(p * Math.PI) * 8;
          }),
        );
      }
      for (const { square, type } of change.turned) {
        const e = ents.get(square);
        if (!e) continue;
        scene.burst(e.x + 8, e.y + 8, 22, ['#f6c945', '#ffffff'], 60, 0.5);
        e.type = type;
        steps.push(scene.tween(300, (p) => (e.sy = 0.6 + 0.4 * p + Math.sin(p * Math.PI) * 0.2)));
      }
      for (const { square, color, type } of change.added) {
        const o = origin(square);
        const e = scene.add(ARMY_OF[color], type, o.x, o.y);
        e.look = settings.pieces === 'classic' ? 'classic' : 'character';
        scene.burst(o.x + 8, o.y + 8, 18, ['#4aa8ff', '#ffffff'], 55, 0.5);
        steps.push(scene.tween(300, (p) => (e.sx = e.sy = p)));
      }
      for (const square of touched) {
        const o = origin(square);
        scene.burst(o.x + 8, o.y + 8, 18, ['#4aa8ff', '#ffffff', '#f6c945'], 55, 0.5);
      }
      await Promise.all(steps);
      await scene.wait(touched.length && !change.moves.length && !change.added.length && !change.turned.length ? 450 : 150);
    }

    async function walk(e: Ent, to: { x: number; y: number }): Promise<void> {
      const x0 = e.x;
      const y0 = e.y;
      const hops = Math.max(1, Math.round(Math.hypot(to.x - x0, to.y - y0) / SQUARE));
      e.idle = false;
      await scene.tween(120 * hops, (p) => {
        e.x = x0 + (to.x - x0) * p;
        e.y = y0 + (to.y - y0) * p;
        e.z = Math.abs(Math.sin(p * Math.PI * hops)) * 3;
      });
      e.x = to.x;
      e.y = to.y;
      e.z = 0;
      e.idle = true;
    }

    /** A chess piece rattles, cracks and its character bursts out, ready to fight. */
    async function breakOut(e: Ent): Promise<void> {
      if (e.look !== 'classic') return;
      const x0 = e.x;
      const shell = CLASSIC_COLOURS[e.army];
      e.idle = false;
      // The rattle before the crack is only in the cinematic cut.
      if (settings.animations === 'cinematic') await scene.tween(420, (p) => {
        const swing = Math.sin(p * Math.PI * 8) * p;
        e.x = x0 + Math.round(swing * 1.5);
        e.rot = swing * 0.14;
      });
      e.x = x0;
      e.rot = 0;
      scene.burst(e.x + 8, e.y + 9, 22, [shell.f!, shell.s!, shell.k!], 75, 0.6);
      scene.shake = Math.max(scene.shake, 1.5);
      e.look = 'character';
      await scene.tween(240, (p) => {
        e.sx = e.sy = 0.5 + 0.5 * p + Math.sin(p * Math.PI) * 0.25;
      });
      e.sx = e.sy = 1;
      e.idle = true;
    }

    /** The winner settles back into its chess piece. */
    async function shellUp(e: Ent): Promise<void> {
      if (settings.pieces !== 'classic' || e.look === 'classic') return;
      const shell = CLASSIC_COLOURS[e.army];
      scene.burst(e.x + 8, e.y + 9, 12, [shell.f!, '#ffffff'], 45, 0.4);
      e.look = 'classic';
      await scene.tween(200, (p) => {
        e.sy = 0.7 + 0.3 * p + Math.sin(p * Math.PI) * 0.12;
      });
      e.sy = 1;
    }

    async function zoom(x: number, y: number, z: number): Promise<void> {
      const cam = scene.camera;
      const from = { ...cam };
      await scene.tween(350, (t) => {
        const p = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        cam.x = from.x + (x - from.x) * p;
        cam.y = from.y + (y - from.y) * p;
        cam.zoom = from.zoom + (z - from.zoom) * p;
      });
    }

    /** Shows a move that the rules have already accepted. Skipping it changes nothing. */
    async function animate(m: MoveResult): Promise<void> {
      const mover = ents.get(m.from);
      if (settings.animations === 'off' || !mover) return;
      const dest = origin(m.to);
      const rook = m.rookFrom ? ents.get(m.rookFrom) : undefined;
      const victim = m.capturedSquare ? ents.get(m.capturedSquare) : undefined;
      if (rook && m.rookTo) {
        await Promise.all([walk(mover, dest), walk(rook, origin(m.rookTo))]);
      } else if (victim) {
        // Only the cinematic cut zooms in; quick battles play out on the board as it is.
        const close = settings.animations === 'cinematic';
        await Promise.all([close ? zoom((mover.x + victim.x) / 2 + 8, (mover.y + victim.y) / 2 + 8, 2) : Promise.resolve(), breakOut(mover), breakOut(victim)]);
        const mine = usableAttacks(wallet, mover.army, mover.type, ATTACKS[mover.army][mover.type].length);
        await duel(scene, mover, victim, dest, mine[Math.floor(Math.random() * mine.length)]);
        await Promise.all([shellUp(mover), close ? zoom(BOARD / 2, BOARD / 2, 1) : Promise.resolve()]);
      } else {
        await walk(mover, dest);
      }
      if (m.promotion) {
        scene.burst(dest.x + 8, dest.y + 8, 22, ['#f6c945', '#ffffff'], 60, 0.5);
        mover.type = m.promotion;
        await scene.wait(250);
      }
    }

    /** Who an emote from this device speaks for: this player, or whoever is on turn when two share the device. */
    const speaker = (): Color => me ?? game.turn();

    /** Shows a speech bubble over a side's king for a moment. */
    function say(color: Color, emote: Emote): void {
      const old = bubbles[color];
      if (old) {
        window.clearTimeout(old.timer);
        old.node.remove();
      }
      const king = game.kingSquare(color);
      const at = king ? place(king) : { col: 4, row: color === 'w' ? 7 : 0 };
      const below = at.row < 2;
      const node = el('div', { className: below ? 'bubble below' : 'bubble' }, [emoteFace(ARMY_OF[color], emote.mood), emote.phrase]);
      node.setAttribute('role', 'status');
      node.style.left = `${Math.min(80, Math.max(20, ((at.col + 0.5) / 8) * 100))}%`;
      node.style.top = `${((at.row + (below ? 1 : 0)) / 8) * 100}%`;
      boardWrap.append(node);
      bubbles[color] = { node, timer: window.setTimeout(() => node.remove(), 2600) };
    }

    function pickEmote(e: Emote, owned: boolean): void {
      if (!owned) {
        // The first tap shows the price, the second buys.
        if (armedEmote === e.id) {
          const paid = buy(loadWallet(), emoteOwnedId(e.id), e.price);
          if (paid) {
            wallet = paid;
            saveWallet(wallet);
            armedEmote = '';
          }
        } else {
          armedEmote = e.id;
        }
        render();
        return;
      }
      const now = Date.now();
      if (now - lastEmote < EMOTE_GAP_MS) return;
      lastEmote = now;
      trayOpen = false;
      armedEmote = '';
      say(speaker(), e);
      conn?.send({ t: 'emote', id: e.id });
      render();
    }

    /** The computer reacts now and then, so a solo game feels less silent. */
    function botSays(id: string): void {
      const e = emoteById(id);
      if (bot && e) window.setTimeout(() => say(other(bot.side), e), 500);
    }

    /** Adds experience. Reaching a level may add powers to the library, which is worth telling the player. */
    function learn(points: number): void {
      const before = loadXp();
      xp = before + points;
      saveXp(xp);
      if (levelFor(xp) > levelFor(before)) {
        const got = newPowers(before, xp).map((id) => CARDS[id].name);
        levelNote = `Level ${levelFor(xp)}!` + (got.length ? ` New power in your library: ${got.join(', ')}.` : '');
      }
    }

    function pay(coins: number): void {
      // Another screen may have spent coins since this one opened, so read before adding.
      wallet = earn(loadWallet(), coins);
      saveWallet(wallet);
      gained = coins;
    }

    /** Animates a move the rules have accepted, then settles the board. */
    function show(done: MoveResult, after?: () => void): void {
      selected = null;
      targets = [];
      pendingPromotion = null;
      lastMove = { from: done.from, to: done.to };
      cardMarks = [];
      busy = true;
      scene.speed = PACE[settings.animations];
      // The side that just moved is the one not on turn now. A player is paid for their own captures.
      const fresh = played() > paidPly;
      paidPly = Math.max(paidPly, played());
      levelNote = '';
      if (fresh && clock && control) clock.left[done.color] += control.increment;
      if (fresh && done.capturedSquare && (!me || game.turn() !== me)) {
        pay(REWARDS.capture);
        learn(XP.capture);
      } else gained = 0;
      render();
      void scene.run(async () => {
        await animate(done);
        settle();
        after?.();
        const ended = over();
        if (bot && fresh && done.captured && 'qr'.includes(done.captured)) botSays(game.turn() === bot.side ? (done.captured === 'q' ? 'wow' : 'nice') : 'thanks');
        if (ended) rewardEnd();
        render();
        playQueued();
        think();
      });
    }

    /** A flag falls: the other side wins, unless it has only its king left, which is a draw. */
    function outOfTime(side: Color): void {
      const winner = other(side);
      timeUp = game.pieces().some((p) => p.color === winner && p.type !== 'k') ? { kind: 'timeout', winner } : { kind: 'draw', reason: 'material' };
      thinking++;
      selected = null;
      targets = [];
      card = null;
      pendingPromotion = null;
      store();
      rewardEnd();
      render();
    }

    /** Pays coins and experience once a game has ended, once only. */
    function rewardEnd(): void {
      const ended = over();
      if (!ended || endPaid) return;
      endPaid = true;
      botSays('gg');
      const summary = { ...(level ? { computerLevel: level.id } : {}), online: !!online, won: me && 'winner' in ended ? ended.winner === me : null };
      pay(gameReward(summary));
      learn(gameXp(summary));
    }

    /** Asks the computer for its move when it is its turn. A newer request, undo or restart cancels an older one. */
    function think(): void {
      if (!bot || !level || busy || over() || game.turn() === bot.side) return;
      const ticket = ++thinking;
      engine ??= browserEngine();
      // A short pause so the reply does not land the instant the player lets go.
      const pause = new Promise((resolve) => window.setTimeout(resolve, 200));
      void Promise.all([engine.bestMove(game.engineHistory(), game.engineMoves(), level), pause]).then(([move]) => {
        if (ticket !== thinking || !move) return;
        const done = game.move(move.from, move.to, move.promotion);
        if (!done) return;
        store();
        show(done);
      });
    }

    function settle(): void {
      scene.camera = { x: BOARD / 2, y: BOARD / 2, zoom: 1 };
      scene.speed = 1;
      busy = false;
      sync();
    }

    function commit(from: string, to: string, promotion?: PieceType): void {
      if (online) {
        // The room decides. The move is shown when it comes back accepted.
        const message = { t: 'move', from, to } as const;
        conn?.send(promotion ? { ...message, promotion } : message);
        sent = true;
        selected = null;
        targets = [];
        pendingPromotion = null;
        render();
        return;
      }
      const before = brawl;
      const done = game.move(from, to, promotion);
      if (!done) return;
      if (before) {
        turns = [...turns, before].slice(-2);
        brawl = afterMove(before, done, game.fen());
      }
      store();
      show(done);
    }

    /** Puts the board where a card left it, moving the pieces there so both players can follow what the power did. */
    function afterCard(next: Brawl, used: CardId, touched: string[]): void {
      const side = game.turn();
      const change = boardChange(brawl?.fen ?? next.fen, next.fen);
      if (clock && control) {
        clock.left[side] += control.increment;
        if (used === 'boost') clock.left[side] += timeSwing(control);
        if (used === 'drain') {
          const theirs = clock.left[other(side)];
          clock.left[other(side)] = Math.max(Math.min(theirs, DRAIN_FLOOR), theirs - timeSwing(control));
        }
      }
      brawl = next;
      game = Game.fromFen(next.fen, next.limits);
      card = null;
      selected = null;
      targets = [];
      lastMove = null;
      cardMarks = [...new Set([...touched, ...change.moves.flatMap((m) => [m.from, m.to]), ...change.turned.map((t) => t.square), ...change.added.map((a) => a.square)])];
      store();
      busy = true;
      announce(side, used);
      render();
      scene.speed = PACE[settings.animations];
      void scene.run(async () => {
        if (settings.animations !== 'off') await showChange(change, touched);
        settle();
        render();
      });
    }

    /** Plays a power that needs no squares: Second wind or a clock power. */
    function useNow(): void {
      if (!brawl || !card || busy || over()) return;
      if (card.id !== 'wind') {
        const used = card.id;
        const next = playCard(brawl, used, []);
        if (!next) return;
        turns = [...turns, brawl].slice(-2);
        levelNote = '';
        learn(XP.powerPlayed);
        afterCard(next, used, []);
        return;
      }
      const back = rewind(brawl, turns);
      if (!back) return;
      turns = back.turns;
      afterCard(back.state, 'wind', []);
    }

    function pickCard(id: CardId): void {
      if (!brawl || busy || over()) return;
      selected = null;
      targets = [];
      card = card?.id === id ? null : { id, picks: [], options: CARDS[id].prompts.length && isPlayable(brawl, id) ? options(brawl, id, []) : [] };
      render();
    }

    function tapForCard(square: string): void {
      if (!brawl || !card) return;
      if (!card.options.includes(square)) {
        card = null;
        render();
        return;
      }
      const picks = [...card.picks, square];
      if (picks.length < CARDS[card.id].prompts.length) {
        card = { id: card.id, picks, options: options(brawl, card.id, picks) };
        render();
        return;
      }
      const used = card.id;
      const next = playCard(brawl, used, picks);
      if (!next) {
        card = null;
        render();
        return;
      }
      turns = [...turns, brawl].slice(-2);
      levelNote = '';
      learn(XP.powerPlayed);
      afterCard(next, used, picks);
    }

    /** Shows the next move the room sent, one at a time so battles never overlap. */
    function playQueued(): void {
      if (busy) return;
      const next = queue.shift();
      if (!next) return;
      const done = next.ply === game.history().length + 1 ? game.move(next.from, next.to, next.promotion) : null;
      if (!done) {
        queue.length = 0;
        conn?.send({ t: 'sync' });
        return;
      }
      show(done, () => {
        if (next.result) finish(next.result);
      });
    }

    function finish(r: Result): void {
      result = r;
      if (online) clearOnline(online.code);
    }

    function receive(message: ServerMessage): void {
      if (message.t === 'state') {
        me = message.color;
        present = message.present;
        matched = message.matched;
        sent = false;
        const truth = Game.fromSave(message.pgn);
        if (truth.history().join(' ') !== game.history().join(' ') || ents.size === 0 || queue.length > 0) {
          // Take the room's position as it stands, dropping any animation in flight.
          queue.length = 0;
          game = truth;
          lastMove = null;
          selected = null;
          targets = [];
          pendingPromotion = null;
          void scene.run(async () => {});
          settle();
        }
        result = null;
        if (message.result) finish(message.result);
      } else if (message.t === 'move') {
        sent = false;
        queue.push(message);
        playQueued();
      } else if (message.t === 'presence') {
        present = message.present;
        awaySince = message.awaySince;
      } else if (message.t === 'over') {
        finish(message.result);
      } else if (message.t === 'emote') {
        const e = emoteById(message.id);
        if (e && message.from !== me) say(message.from, e);
        return;
      } else if (message.t === 'rated') {
        rated = me ? message.change[me] : null;
      } else if (message.code !== 'bad-message') {
        fatal = message.code === 'full' ? 'This game already has two players.' : 'This game has ended, or the code is not right.';
        if (online) clearOnline(online.code);
      }
      render();
    }

    function tap(square: string): void {
      if (busy) {
        // A tap during a battle skips to its end.
        scene.speed = 12;
        return;
      }
      if (pendingPromotion || over() || !myTurn()) return;
      if (card) {
        tapForCard(square);
        return;
      }
      const target = targets.find((t) => t.to === square);
      if (selected && target) {
        if (target.promotion) {
          pendingPromotion = { from: selected, to: square };
          render();
        } else {
          commit(selected, square);
        }
        return;
      }
      const piece = game.pieces().find((p) => p.square === square);
      if (piece && piece.color === game.turn() && square !== selected) {
        selected = square;
        targets = game.targets(square);
      } else {
        selected = null;
        targets = [];
      }
      render();
    }

    /** Where a pointer is, in world pixels and as a board square. The camera is at rest whenever a piece can be dragged. */
    const pointAt = (ev: PointerEvent): { x: number; y: number; square: string | null } => {
      const b = canvas.getBoundingClientRect();
      const x = ((ev.clientX - b.left) / b.width) * BOARD;
      const y = ((ev.clientY - b.top) / b.height) * BOARD;
      const col = Math.floor(x / SQUARE);
      const row = Math.floor(y / SQUARE);
      if (col < 0 || col > 7 || row < 0 || row > 7) return { x, y, square: null };
      const file = me === 'b' ? 7 - col : col;
      const rank = me === 'b' ? row + 1 : 8 - row;
      return { x, y, square: String.fromCharCode(97 + file) + rank };
    };
    // A piece can be tapped then its square tapped, or dragged straight there.
    let drag: { from: string; ent: Ent; x: number; y: number; moved: boolean; wasSelected: boolean } | null = null;
    canvas.addEventListener('pointerdown', (ev) => {
      const at = pointAt(ev);
      if (!at.square) return;
      const ent = ents.get(at.square);
      const own = !busy && !card && !pendingPromotion && !over() && myTurn() && game.pieces().some((p) => p.square === at.square && p.color === game.turn());
      if (own && ent) {
        const wasSelected = selected === at.square;
        drag = { from: at.square, ent, x: at.x, y: at.y, moved: false, wasSelected };
        canvas.setPointerCapture(ev.pointerId);
        if (!wasSelected) tap(at.square);
        return;
      }
      tap(at.square);
    });
    canvas.addEventListener('pointermove', (ev) => {
      if (!drag || busy) return;
      const at = pointAt(ev);
      if (!drag.moved && Math.hypot(at.x - drag.x, at.y - drag.y) < 4) return;
      drag.moved = true;
      drag.ent.x = Math.round(at.x - 8);
      drag.ent.y = Math.round(at.y - 12);
      drag.ent.z = 2;
    });
    const endDrag = (ev: PointerEvent): void => {
      const d = drag;
      drag = null;
      if (!d || busy) return;
      const at = pointAt(ev);
      d.ent.z = 0;
      if (!d.moved) {
        // A plain tap on the piece that was already picked puts it down.
        if (d.wasSelected) tap(d.from);
        return;
      }
      const target = at.square && at.square !== d.from ? targets.find((t) => t.to === at.square) : undefined;
      if (at.square && target) {
        // A battle starts from the attacker's own square, so it can walk up to its foe.
        if (target.capture) {
          const o = origin(d.from);
          d.ent.x = o.x;
          d.ent.y = o.y;
        }
        tap(at.square);
        return;
      }
      // Dropped somewhere it cannot go: back to its square, still picked.
      const o = origin(d.from);
      d.ent.x = o.x;
      d.ent.y = o.y;
    };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
    undoButton.onclick = () => {
      if (busy || !game.undo()) return;
      // Against the computer, take back its reply as well so it is the player's turn again.
      thinking++;
      if (bot && game.turn() !== bot.side && game.history().length > 0) game.undo();
      store();
      selected = null;
      targets = [];
      lastMove = pendingPromotion = null;
      cardMarks = [];
      sync();
      render();
      think();
    };
    emoteButton.onclick = () => {
      trayOpen = !trayOpen;
      armedEmote = '';
      render();
    };
    piecesButton.onclick = () => {
      settings.pieces = settings.pieces === 'classic' ? 'characters' : 'classic';
      saveSettings(settings);
      if (!busy) sync();
      render();
    };
    modeButton.onclick = () => {
      settings.animations = MODES[(MODES.indexOf(settings.animations) + 1) % MODES.length]!;
      saveSettings(settings);
      render();
    };
    shareButton.onclick = async () => {
      if (!online) return;
      const url = inviteLink(online.code);
      try {
        if (navigator.share) {
          await navigator.share({ title: 'Bonkmate', text: 'Play me at chess. Every capture is a fight.', url });
          return;
        }
        await navigator.clipboard.writeText(url);
        copied = true;
      } catch {
        /* The player closed the share sheet, or copying is blocked. The code is still on screen. */
      }
      render();
    };
    claimButton.onclick = () => conn?.send({ t: 'claim' });
    newButton.onclick = () => {
      if (online) {
        if (over() || fatal) {
          go('home');
        } else if (!restartArmed) {
          restartArmed = window.setTimeout(() => {
            restartArmed = 0;
            render();
          }, 3000);
          render();
        } else {
          window.clearTimeout(restartArmed);
          restartArmed = 0;
          conn?.send({ t: 'resign' });
        }
        return;
      }
      if (busy) return;
      // Mid-game, a second tap is needed so a stray touch cannot wipe the game.
      if (!over() && played() > 0 && !restartArmed) {
        restartArmed = window.setTimeout(() => {
          restartArmed = 0;
          render();
        }, 3000);
        render();
        return;
      }
      window.clearTimeout(restartArmed);
      restartArmed = 0;
      thinking++;
      brawl = brawl ? deal(Math.random, unlockedPowers(loadXp()), !!control) : null;
      clock = control ? startClock(control) : null;
      timeUp = null;
      endPaid = false;
      paidPly = 0;
      turns = [];
      card = null;
      game = brawl ? Game.fromFen(brawl.fen) : new Game();
      clearGame();
      selected = null;
      targets = [];
      lastMove = pendingPromotion = null;
      cardMarks = [];
      sheet.hidden = true;
      sync();
      render();
      think();
    };

    let scale = 4;
    const fit = (): void => {
      scale = fitCanvas(canvas, BOARD, BOARD, Math.min(root.clientWidth - 38, 430));
    };
    window.addEventListener('resize', fit);
    fit();
    sync();
    render();
    think();
    const stop = startLoop(scene, ctx, () => scale);
    // The claim button appears once the opponent has been away long enough, so look again now and then.
    const tick = online ? window.setInterval(render, 5000) : 0;
    let lastTick = performance.now();
    const clockTimer = clock
      ? window.setInterval(() => {
          const now = performance.now();
          const spent = now - lastTick;
          lastTick = now;
          // The clock waits for the first move, and stands still while a battle or a power plays out.
          if (!clock || busy || over() || played() === 0) return;
          const side = game.turn();
          clock.left[side] = Math.max(0, clock.left[side] - spent);
          if (clock.left[side] === 0) outOfTime(side);
          drawClocks();
        }, 100)
      : 0;
    const saveOnLeave = (): void => {
      if (clock) store();
    };
    window.addEventListener('pagehide', saveOnLeave);
    if (online) {
      conn = joinRoom(online.code, receive, (up) => {
        connected = up;
        render();
      });
    }
    return () => {
      stop();
      conn?.close();
      window.clearInterval(tick);
      window.clearInterval(clockTimer);
      window.removeEventListener('pagehide', saveOnLeave);
      saveOnLeave();
      thinking++;
      engine?.dispose();
      window.clearTimeout(restartArmed);
      for (const b of Object.values(bubbles)) window.clearTimeout(b.timer);
      window.removeEventListener('resize', fit);
      document.removeEventListener('keydown', onKey);
    };
  };
}
