import { LEVELS } from '../ai/engine';
import type { Color } from '../game/chess';
import { el, type Screen } from './dom';
import { spriteIcon } from './gallery';

/** Setting up a game against the computer: how strong it is and which army the player leads. */
export const computerMenu: Screen = (root, go) => {
  let level = 'easy';
  let side: Color | 'random' = 'w';
  const back = el('button', { className: 'btn icon', type: 'button', textContent: '‹' });
  back.setAttribute('aria-label', 'Back to home');
  back.onclick = () => go('home');
  const about = el('p', { className: 'hint' });
  const levelRow = el('div', { className: 'row wrap' });
  const sideRow = el('div', { className: 'row' });
  const start = el('button', { className: 'btn primary tall', type: 'button', textContent: 'Start game' });
  start.onclick = () => go(`bot:${level}:${side === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : side}`);

  const draw = (): void => {
    levelRow.replaceChildren(
      ...LEVELS.map((l) => {
        const b = el('button', { className: 'btn', type: 'button', textContent: l.name });
        b.setAttribute('aria-pressed', String(l.id === level));
        b.onclick = () => {
          level = l.id;
          draw();
        };
        return b;
      }),
    );
    about.textContent = LEVELS.find((l) => l.id === level)?.about ?? '';
    const sides: Array<[Color | 'random', string, Node | null]> = [
      ['w', 'Heroes', spriteIcon('hero', 'k')],
      ['b', 'Skeletons', spriteIcon('skel', 'k')],
      ['random', 'Surprise me', null],
    ];
    sideRow.replaceChildren(
      ...sides.map(([value, label, icon]) => {
        const b = el('button', { className: 'btn side', type: 'button' }, icon ? [icon, label] : [label]);
        b.setAttribute('aria-pressed', String(value === side));
        b.onclick = () => {
          side = value;
          draw();
        };
        return b;
      }),
    );
  };
  draw();

  root.replaceChildren(
    el('div', { className: 'bar' }, [back, el('p', { className: 'turn', textContent: 'Play the computer' })]),
    el('p', { className: 'label', textContent: 'HOW STRONG' }),
    levelRow,
    about,
    el('p', { className: 'label', textContent: 'YOUR ARMY' }),
    sideRow,
    el('p', { className: 'hint', textContent: 'The Heroes move first.' }),
    start,
  );
  return () => {};
};
