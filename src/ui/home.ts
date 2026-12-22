import { controlById, TIME_CONTROLS } from '../game/clock';
import { drawSquares, squareOrigin } from '../engine/board';
import { Scene } from '../engine/scene';
import type { PieceType } from '../engine/sprites';
import { loadClockChoice, loadGame, loadOnlineCode, saveClockChoice } from '../game/save';
import { loadWallet } from '../game/wallet';
import { levelProgress, loadXp } from '../game/progress';
import { nickname } from '../game/names';
import { ONLINE_URL } from '../online/connection';
import { identity } from '../online/profile';
import { el, fitCanvas, type Route, type Screen } from './dom';
import { spriteIcon } from './gallery';
import { pixelIcon } from './icons';
import { startLoop } from './loop';
import { navBar } from './nav';

type Mode = 'computer' | 'local' | 'brawl' | 'online';
interface ModeInfo {
  id: Mode;
  name: string;
  about: string;
  route: Route;
  icon: () => Node;
}

const MODES: ModeInfo[] = [
  { id: 'computer', name: 'Vs computer', about: 'Beat the computer for XP and coins', route: 'computer', icon: () => spriteIcon('skel', 'k') },
  { id: 'local', name: 'Pass and play', about: 'Two players share one phone', route: 'new-game', icon: () => spriteIcon('hero', 'p') },
  { id: 'brawl', name: 'Brawl', about: 'Pass and play with power cards', route: 'brawl', icon: () => spriteIcon('hero', 'b') },
  { id: 'online', name: 'Online', about: 'Invite a friend or find a match', route: 'online', icon: () => spriteIcon('hero', 'n') },
];
const MODE_KEY = 'battle-chess.mode.v1';
const available = (): ModeInfo[] => MODES.filter((m) => m.id !== 'online' || !!ONLINE_URL);

function loadMode(): ModeInfo {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(MODE_KEY);
  } catch {
    /* No storage: use the default. */
  }
  return available().find((m) => m.id === saved) ?? available()[0]!;
}
function saveMode(id: Mode): void {
  try {
    localStorage.setItem(MODE_KEY, id);
  } catch {
    /* The choice lasts for this visit only. */
  }
}

export const home: Screen = (root, go) => {
  const canvas = el('canvas', { className: 'arena' });
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'The Heroes and the Skeletons lined up facing each other');
  const ctx = canvas.getContext('2d')!;
  const scene = new Scene(8 * 22, 3 * 22);
  scene.background = (c) => drawSquares(c, 8, 3);
  const backRank: PieceType[] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
  backRank.forEach((type, col) => {
    const top = squareOrigin(col, 0);
    const bottom = squareOrigin(col, 2);
    scene.add('skel', type, top.x, top.y);
    scene.add('hero', type, bottom.x, bottom.y);
  });

  // Player bar: who you are, your level and your coins.
  const me = identity();
  const xp = levelProgress(loadXp());
  const coins = loadWallet().coins;
  const fill = el('div');
  fill.style.width = `${Math.round((100 * xp.into) / xp.span)}%`;
  const avatar = el('div', { className: 'avatar' }, [spriteIcon('hero', 'k'), el('span', { className: 'lvl', textContent: String(xp.level) })]);
  const player = el('button', { className: 'player', type: 'button' }, [
    avatar,
    el('div', { className: 'who' }, [
      el('p', { className: 'name', textContent: nickname(me.adj, me.animal) }),
      el('div', { className: 'xpbar thin', title: `${xp.into} of ${xp.span} XP to level ${xp.level + 1}` }, [fill]),
    ]),
  ]);
  player.setAttribute('aria-label', `${nickname(me.adj, me.animal)}, level ${xp.level}, ${xp.into} of ${xp.span} XP to the next level. Open your profile`);
  player.onclick = () => go('social:me');
  const purse = el('button', { className: 'pill', type: 'button' }, [pixelIcon('coin'), String(coins)]);
  purse.setAttribute('aria-label', `${coins} coins. Open the shop`);
  purse.onclick = () => go('store');

  // One big Battle button, with the mode shown on it and a picker beside it.
  let mode = loadMode();
  const battleSub = el('span', { className: 'sub' });
  const battle = el('button', { className: 'battle', type: 'button' }, [el('span', { className: 'big', textContent: 'Battle!' }), battleSub]);
  const modeBtn = el('button', { className: 'modebtn', type: 'button' });
  const showMode = (): void => {
    const timed = mode.id !== 'online' ? controlById(loadClockChoice()) : null;
    battleSub.textContent = timed ? `${mode.name} · ${timed.short}` : mode.name;
    modeBtn.replaceChildren(mode.icon(), el('span', { textContent: 'Mode' }));
    modeBtn.setAttribute('aria-label', `Game mode: ${mode.name}. Change mode`);
  };
  battle.onclick = () => go(mode.route);

  const sheet = el('div', { className: 'sheet', hidden: true });
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-label', 'Choose a game mode');
  const closeSheet = (): void => {
    sheet.hidden = true;
    modeBtn.focus();
  };
  sheet.onclick = (e) => {
    if (e.target === sheet) closeSheet();
  };
  /** Bullet, blitz or rapid, or no clock. Applies to new games against the computer, pass and play and Brawl. */
  const clockRow = (): HTMLElement => {
    const row = el('div', { className: 'clockrow' });
    const draw = (): void => {
      const chosen = loadClockChoice();
      row.replaceChildren(
        ...TIME_CONTROLS.map((t) => {
          const b = el('button', { className: 'btn', type: 'button', textContent: t.short });
          b.setAttribute('aria-pressed', String(t.id === chosen));
          b.setAttribute('aria-label', t.name);
          b.onclick = () => {
            saveClockChoice(t.id);
            showMode();
            draw();
          };
          return b;
        }),
      );
    };
    draw();
    return row;
  };
  const openSheet = (): void => {
    const list = el('div', { className: 'sheet-body' }, [
      el('p', { className: 'label', textContent: 'CHOOSE A MODE' }),
      ...available().map((m) => {
        const b = el('button', { className: 'mode', type: 'button' }, [m.icon(), el('span', {}, [el('strong', { textContent: m.name }), el('small', { textContent: m.about })])]);
        b.setAttribute('aria-pressed', String(m.id === mode.id));
        b.onclick = () => {
          mode = m;
          saveMode(m.id);
          showMode();
          closeSheet();
        };
        return b;
      }),
      el('p', { className: 'label', textContent: 'CLOCK (GAMES ON THIS PHONE)' }),
      clockRow(),
    ]);
    sheet.replaceChildren(list);
    sheet.hidden = false;
    (list.querySelector('[aria-pressed="true"]') as HTMLButtonElement | null)?.focus();
  };
  modeBtn.onclick = openSheet;
  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' && !sheet.hidden) closeSheet();
  };
  document.addEventListener('keydown', onKey);
  showMode();

  const hasSave = !!loadGame();
  const onlineCode = ONLINE_URL ? loadOnlineCode() : null;
  const resume: HTMLElement[] = [];
  if (hasSave) {
    const b = el('button', { className: 'btn resume', type: 'button', textContent: 'Continue your game' });
    b.onclick = () => go('continue');
    resume.push(b);
  }
  if (onlineCode) {
    const b = el('button', { className: 'btn resume', type: 'button', textContent: 'Rejoin online game' });
    b.onclick = () => go(`room:${onlineCode}`);
    resume.push(b);
  }
  const status = el('p', { className: 'status', id: 'offline-status', textContent: document.documentElement.dataset.offline ?? '' });
  // The website pages sit beside the game, so these links work on bonkmate.com and on the GitHub Pages copy.
  const siteLinks = el(
    'nav',
    { className: 'sitelinks' },
    [['About', 'about/'], ['Help', 'support/'], ['Privacy', 'privacy/'], ['Terms', 'terms/']].map(([text, path]) => el('a', { href: `${import.meta.env.BASE_URL}${path}`, textContent: text })),
  );
  siteLinks.setAttribute('aria-label', 'About Bonkmate');

  root.replaceChildren(
    el('header', { className: 'topbar' }, [player, purse]),
    el('h1', { textContent: 'BONKMATE!' }),
    el('p', { className: 'caption', textContent: 'Superpowered checkmate' }),
    canvas,
    ...resume,
    el('div', { className: 'battlerow' }, [battle, modeBtn]),
    status,
    siteLinks,
    navBar('home', go),
    sheet,
  );

  let scale = 4;
  const fit = (): void => {
    scale = fitCanvas(canvas, scene.width, scene.height, Math.min(root.clientWidth - 38, 430));
  };
  window.addEventListener('resize', fit);
  fit();
  const stop = startLoop(scene, ctx, () => scale);
  return () => {
    stop();
    window.removeEventListener('resize', fit);
    document.removeEventListener('keydown', onKey);
  };
};
