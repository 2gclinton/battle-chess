import { drawSquares, SQUARE, squareOrigin } from '../engine/board';
import { duel } from '../engine/duel';
import { Scene, type Ent } from '../engine/scene';
import type { PieceType } from '../engine/sprites';
import { ARMY_OF, Game, type Color, type MoveResult, type Outcome, type Target } from '../game/chess';
import { clearGame, loadGame, loadSettings, saveGame, saveSettings, type AnimationMode } from '../game/save';
import { el, fitCanvas, type Screen } from './dom';
import { PIECE_NAMES, spriteIcon } from './gallery';
import { startLoop } from './loop';

/** The chess board: two players on one device, with a battle on every capture. */

const SIDE: Record<Color, string> = { w: 'Heroes', b: 'Skeletons' };
const DRAWS = { stalemate: 'stalemate', repetition: 'repetition', 'fifty-move': 'the fifty-move rule', material: 'too few pieces to win' } as const;
const MODES: AnimationMode[] = ['full', 'quick', 'off'];
const MODE_LABEL: Record<AnimationMode, string> = { full: 'Battles: full', quick: 'Battles: quick', off: 'Battles: off' };
const BOARD = SQUARE * 8;

function origin(square: string): { x: number; y: number } {
  return squareOrigin(square.charCodeAt(0) - 97, 8 - Number(square[1]));
}

function cell(square: string): { x: number; y: number } {
  return { x: (square.charCodeAt(0) - 97) * SQUARE, y: (8 - Number(square[1])) * SQUARE };
}

function outcomeText(o: Outcome): string {
  if (!o) return '';
  return o.kind === 'checkmate' ? `Checkmate. The ${SIDE[o.winner]} win.` : `Draw by ${DRAWS[o.reason]}.`;
}

function movesText(history: string[]): string {
  const parts: string[] = [];
  for (let i = 0; i < history.length; i += 2) parts.push(`${i / 2 + 1}. ${history[i]}${history[i + 1] ? ' ' + history[i + 1] : ''}`);
  return parts.slice(-3).join('   ');
}

export function gameScreen(resume: boolean): Screen {
  return (root, go) => {
    const saved = resume ? loadGame() : null;
    let game = saved ? Game.fromSave(saved) : new Game();
    if (!resume) clearGame();
    const settings = loadSettings();
    const scene = new Scene(BOARD, BOARD);
    const ents = new Map<string, Ent>();
    let selected: string | null = null;
    let targets: Target[] = [];
    let lastMove: { from: string; to: string } | null = null;
    let pendingPromotion: { from: string; to: string } | null = null;
    let busy = false;
    let restartArmed = 0;

    const canvas = el('canvas', { className: 'arena board' });
    canvas.setAttribute('role', 'img');
    const ctx = canvas.getContext('2d')!;
    const turn = el('p', { className: 'turn' });
    const status = el('p', { className: 'caption' });
    status.setAttribute('aria-live', 'polite');
    const promoRow = el('div', { className: 'picks centre' });
    const moves = el('p', { className: 'moves' });
    const undoButton = el('button', { className: 'btn', type: 'button', textContent: 'Undo' });
    const modeButton = el('button', { className: 'btn', type: 'button' });
    const newButton = el('button', { className: 'btn', type: 'button' });
    const back = el('button', { className: 'btn icon', type: 'button', textContent: '‹' });
    back.setAttribute('aria-label', 'Back to home');
    back.onclick = () => go('home');

    root.replaceChildren(el('div', { className: 'bar' }, [back, turn]), canvas, status, promoRow, moves, el('div', { className: 'row' }, [undoButton, modeButton]), el('div', { className: 'row' }, [newButton]));

    /** Puts every piece exactly where the rules say it is. Runs after every move, so the board can never drift. */
    function sync(): void {
      scene.ents = [];
      ents.clear();
      for (const p of game.pieces()) {
        const o = origin(p.square);
        ents.set(p.square, scene.add(ARMY_OF[p.color], p.type, o.x, o.y));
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
      if (lastMove) {
        tint(lastMove.from, '#f6c945', 0.28);
        tint(lastMove.to, '#f6c945', 0.28);
      }
      if (busy) return;
      if (game.inCheck()) {
        const k = game.kingSquare(game.turn());
        if (k) tint(k, '#e8362b', 0.5);
      }
      if (selected) tint(selected, '#ffffff', 0.45);
      for (const t of targets) {
        const q = cell(t.to);
        if (!t.capture) {
          c.fillStyle = 'rgba(20,20,42,0.45)';
          c.fillRect(q.x + 9, q.y + 9, 4, 4);
          continue;
        }
        c.fillStyle = '#e8362b';
        const far = SQUARE - 6;
        for (const [dx, dy] of [[0, 0], [far, 0], [0, SQUARE - 2], [far, SQUARE - 2]] as const) c.fillRect(q.x + dx, q.y + dy, 6, 2);
        for (const [dx, dy] of [[0, 0], [SQUARE - 2, 0], [0, far], [SQUARE - 2, far]] as const) c.fillRect(q.x + dx, q.y + dy, 2, 6);
      }
    };

    function render(): void {
      const over = game.outcome();
      turn.textContent = over ? 'Game over' : `${SIDE[game.turn()]} to move`;
      status.textContent = pendingPromotion ? 'Choose a piece for your pawn.' : over ? outcomeText(over) : game.inCheck() ? 'Check!' : '';
      moves.textContent = movesText(game.history());
      moves.hidden = !!pendingPromotion;
      undoButton.disabled = busy || game.history().length === 0;
      modeButton.textContent = MODE_LABEL[settings.animations];
      newButton.textContent = restartArmed ? 'Tap again to start over' : 'New game';
      newButton.className = over ? 'btn primary' : 'btn';
      canvas.setAttribute('aria-label', `Chess board seen from above. ${turn.textContent}. ${status.textContent}`);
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
        await zoom((mover.x + victim.x) / 2 + 8, (mover.y + victim.y) / 2 + 8, 2);
        await duel(scene, mover, victim, dest);
        await zoom(BOARD / 2, BOARD / 2, 1);
      } else {
        await walk(mover, dest);
      }
      if (m.promotion) {
        scene.burst(dest.x + 8, dest.y + 8, 22, ['#f6c945', '#ffffff'], 60, 0.5);
        mover.type = m.promotion;
        await scene.wait(350);
      }
    }

    function commit(from: string, to: string, promotion?: PieceType): void {
      const result = game.move(from, to, promotion);
      if (!result) return;
      saveGame(game.toSave());
      selected = null;
      targets = [];
      pendingPromotion = null;
      lastMove = { from: result.from, to: result.to };
      busy = true;
      scene.speed = settings.animations === 'quick' ? 1.8 : 1;
      render();
      void scene.run(async () => {
        await animate(result);
        scene.camera = { x: BOARD / 2, y: BOARD / 2, zoom: 1 };
        scene.speed = 1;
        busy = false;
        sync();
        render();
      });
    }

    function tap(square: string): void {
      if (busy) {
        // A tap during a battle skips to its end.
        scene.speed = 12;
        return;
      }
      if (pendingPromotion || game.outcome()) return;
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

    canvas.addEventListener('pointerdown', (ev) => {
      const b = canvas.getBoundingClientRect();
      const file = Math.floor(((ev.clientX - b.left) / b.width) * 8);
      const rank = 8 - Math.floor(((ev.clientY - b.top) / b.height) * 8);
      if (file < 0 || file > 7 || rank < 1 || rank > 8) return;
      tap(String.fromCharCode(97 + file) + rank);
    });
    undoButton.onclick = () => {
      if (busy || !game.undo()) return;
      saveGame(game.toSave());
      selected = null;
      targets = [];
      lastMove = pendingPromotion = null;
      sync();
      render();
    };
    modeButton.onclick = () => {
      settings.animations = MODES[(MODES.indexOf(settings.animations) + 1) % MODES.length]!;
      saveSettings(settings);
      render();
    };
    newButton.onclick = () => {
      if (busy) return;
      // Mid-game, a second tap is needed so a stray touch cannot wipe the game.
      if (!game.outcome() && game.history().length > 0 && !restartArmed) {
        restartArmed = window.setTimeout(() => {
          restartArmed = 0;
          render();
        }, 3000);
        render();
        return;
      }
      window.clearTimeout(restartArmed);
      restartArmed = 0;
      game = new Game();
      clearGame();
      selected = null;
      targets = [];
      lastMove = pendingPromotion = null;
      sync();
      render();
    };

    let scale = 4;
    const fit = (): void => {
      scale = fitCanvas(canvas, BOARD, BOARD, Math.min(root.clientWidth - 38, 430));
    };
    window.addEventListener('resize', fit);
    fit();
    sync();
    render();
    const stop = startLoop(scene, ctx, () => scale);
    return () => {
      stop();
      window.clearTimeout(restartArmed);
      window.removeEventListener('resize', fit);
    };
  };
}
