import { drawSquares, squareOrigin } from '../engine/board';
import { Scene } from '../engine/scene';
import type { PieceType } from '../engine/sprites';
import { loadGame, loadOnlineCode } from '../game/save';
import { loadWallet } from '../game/wallet';
import { levelFor, loadXp } from '../game/progress';
import { ONLINE_URL } from '../online/connection';
import { el, fitCanvas, type Screen } from './dom';
import { startLoop } from './loop';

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

  const button = (text: string, primary: boolean, onClick: () => void): HTMLButtonElement => {
    const b = el('button', { className: primary ? 'btn primary tall' : 'btn tall', type: 'button', textContent: text });
    b.onclick = onClick;
    return b;
  };
  const hasSave = !!loadGame();
  const onlineCode = ONLINE_URL ? loadOnlineCode() : null;
  const status = el('p', { className: 'status', id: 'offline-status', textContent: document.documentElement.dataset.offline ?? '' });

  root.replaceChildren(
    el('p', { className: 'kicker', textContent: 'WORKING TITLE' }),
    el('h1', { textContent: 'CHECKMATE BRAWL' }),
    el('p', { className: 'caption', textContent: 'Chess where every capture is a fight.' }),
    canvas,
    el('div', { className: 'stack' }, [
      ...(hasSave ? [button('Continue game', true, () => go('continue'))] : []),
      ...(onlineCode ? [button('Rejoin online game', !hasSave, () => go(`room:${onlineCode}`))] : []),
      button('Play the computer', !hasSave && !onlineCode, () => go('computer')),
      button('Two players, one phone', false, () => go('new-game')),
      button('Brawl: two players with power cards', false, () => go('brawl')),
      ...(ONLINE_URL ? [button('Play online', false, () => go('online')), button('Ratings and leaderboards', false, () => go('ranks'))] : []),
      button(`Powers library (level ${levelFor(loadXp())})`, false, () => go('powers')),
      button(`Attacks and shop (${loadWallet().coins} coins)`, false, () => go('gallery')),
    ]),
    status,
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
  };
};
