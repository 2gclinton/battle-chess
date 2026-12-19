import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/pixelify-sans/latin-400.css';
import '@fontsource/pixelify-sans/latin-600.css';
import './style.css';
import { registerSW } from 'virtual:pwa-register';
import { drawSquares, squareOrigin } from './engine/board';
import { duel } from './engine/duel';
import { Scene } from './engine/scene';
import { PIECE_TYPES, sprite, type Army, type PieceType } from './engine/sprites';

/** Milestone 0: one screen that proves the art, the duel engine and the offline install. */

const NAMES: Record<PieceType, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const ARMY_NAMES: Record<Army, string> = { hero: 'Hero', skel: 'Skeleton' };
const COLS = 4;
const ROWS = 3;
const WORLD_W = COLS * 22;
const WORLD_H = ROWS * 22;
const FROM = squareOrigin(0, 1);
const TO = squareOrigin(2, 1);

const state = { army: 'hero' as Army, attacker: 'n' as PieceType, victim: 'p' as PieceType, quick: false, playing: false };
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, children: Array<Node | string> = []): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

const app = document.querySelector<HTMLElement>('#app')!;
const canvas = el('canvas', { className: 'arena' });
canvas.setAttribute('role', 'img');
const ctx = canvas.getContext('2d')!;
const caption = el('p', { className: 'caption' });
caption.setAttribute('aria-live', 'polite');
const sideRow = el('div', { className: 'row' });
const attackerRow = el('div', { className: 'picks' });
const victimRow = el('div', { className: 'picks' });
const playButton = el('button', { className: 'btn primary', type: 'button', textContent: 'Play the battle' });
const speedButton = el('button', { className: 'btn', type: 'button' });
const status = el('p', { className: 'status', textContent: 'Checking offline storage…' });

app.append(
  el('p', { className: 'kicker', textContent: 'WORKING TITLE' }),
  el('h1', { textContent: 'CHECKMATE BRAWL' }),
  canvas,
  caption,
  el('div', { className: 'row' }, [playButton, speedButton]),
  sideRow,
  el('div', {}, [el('p', { className: 'label', textContent: 'ATTACKER' }), attackerRow]),
  el('div', {}, [el('p', { className: 'label', textContent: 'VICTIM' }), victimRow]),
  status,
);

const scene = new Scene(WORLD_W, WORLD_H);
scene.background = (c) => drawSquares(c, COLS, ROWS);
let scale = 4;

function fitCanvas(): void {
  const dpr = window.devicePixelRatio || 1;
  const room = Math.min(app.clientWidth - 38, 430);
  scale = Math.max(1, Math.floor((room * dpr) / WORLD_W));
  canvas.width = WORLD_W * scale;
  canvas.height = WORLD_H * scale;
  canvas.style.width = `${(WORLD_W * scale) / dpr}px`;
  canvas.style.height = `${(WORLD_H * scale) / dpr}px`;
}

function foe(): Army {
  return state.army === 'hero' ? 'skel' : 'hero';
}

function describe(): string {
  return `${ARMY_NAMES[state.army]} ${NAMES[state.attacker]} takes ${NAMES[state.victim]}`;
}

function standPieces(): [ReturnType<Scene['add']>, ReturnType<Scene['add']>] {
  scene.clear();
  return [scene.add(state.army, state.attacker, FROM.x, FROM.y), scene.add(foe(), state.victim, TO.x, TO.y)];
}

function play(): void {
  scene.speed = state.quick ? 1.8 : 1;
  state.playing = true;
  caption.textContent = describe();
  canvas.setAttribute('aria-label', `${describe()}, seen from above. Tap to skip.`);
  void scene.run(async () => {
    const [attacker, victim] = standPieces();
    await scene.wait(350);
    await duel(scene, attacker, victim);
    state.playing = false;
    scene.speed = state.quick ? 1.8 : 1;
  });
}

function spriteIcon(army: Army, type: PieceType): HTMLCanvasElement {
  const icon = el('canvas', { width: 16, height: 16 });
  icon.setAttribute('aria-hidden', 'true');
  icon.getContext('2d')!.drawImage(sprite(army, type).img, 0, 0);
  return icon;
}

function renderControls(): void {
  sideRow.replaceChildren(
    ...(['hero', 'skel'] as Army[]).map((army) => {
      const b = el('button', { className: 'btn', type: 'button', textContent: army === 'hero' ? 'Heroes attack' : 'Skeletons attack' });
      b.setAttribute('aria-pressed', String(state.army === army));
      b.onclick = () => choose({ army });
      return b;
    }),
  );
  const picker = (types: PieceType[], army: Army, selected: PieceType, key: 'attacker' | 'victim'): HTMLButtonElement[] =>
    types.map((type) => {
      const b = el('button', { className: 'pick', type: 'button' }, [spriteIcon(army, type)]);
      b.setAttribute('aria-label', `${ARMY_NAMES[army]} ${NAMES[type]}`);
      b.setAttribute('aria-pressed', String(type === selected));
      b.onclick = () => choose({ [key]: type });
      return b;
    });
  attackerRow.replaceChildren(...picker(PIECE_TYPES, state.army, state.attacker, 'attacker'));
  // A king is never captured in chess, so it is never a victim.
  victimRow.replaceChildren(...picker(PIECE_TYPES.filter((t) => t !== 'k'), foe(), state.victim, 'victim'));
  speedButton.textContent = state.quick ? 'Quick' : 'Full speed';
  speedButton.setAttribute('aria-pressed', String(state.quick));
  speedButton.setAttribute('aria-label', 'Quick battles');
}

function choose(change: Partial<typeof state>): void {
  Object.assign(state, change);
  renderControls();
  play();
}

playButton.onclick = () => play();
speedButton.onclick = () => {
  state.quick = !state.quick;
  if (!state.playing || scene.speed < 5) scene.speed = state.quick ? 1.8 : 1;
  renderControls();
};
// Tapping the arena skips to the end of the battle. The result is the same either way.
canvas.addEventListener('pointerdown', () => {
  if (state.playing) scene.speed = 12;
});

let last = performance.now();
function frame(now: number): void {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  scene.reducedMotion = reducedMotion.matches;
  scene.update(dt);
  scene.draw(ctx, scale);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', fitCanvas);
fitCanvas();
renderControls();
standPieces();
caption.textContent = describe();
canvas.setAttribute('aria-label', `${describe()}, seen from above.`);
// With reduced motion on, nothing moves until the player asks for it.
if (!reducedMotion.matches) play();
requestAnimationFrame(frame);

if ('serviceWorker' in navigator) {
  registerSW({
    immediate: true,
    onOfflineReady() {
      status.textContent = 'Saved on this device. Plays with no network.';
    },
    onRegisteredSW(_url, registration) {
      if (registration?.active) status.textContent = 'Saved on this device. Plays with no network.';
    },
    onRegisterError() {
      status.textContent = 'Offline storage is unavailable in this browser.';
    },
  });
} else {
  status.textContent = 'Offline storage is unavailable in this browser.';
}
