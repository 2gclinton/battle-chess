import { CARDS } from '../game/brawl';
import { levelProgress, loadXp, POWER_LEVEL, POWERS_IN_ORDER, XP, xpForLevel } from '../game/progress';
import { navBar } from './nav';
import { el, type Screen } from './dom';
import { powerDemo } from './powerDemo';
import { loadSettings } from '../game/save';

/** The powers library: every Brawl power, which ones experience has unlocked, and what comes next. */
export const powers: Screen = (root, go) => {
  const xp = loadXp();
  const look = loadSettings().pieces === 'classic' ? 'classic' : 'character';
  const { level, into, span } = levelProgress(xp);
  const back = el('button', { className: 'btn icon', type: 'button', textContent: '‹' });
  back.setAttribute('aria-label', 'Back to home');
  back.onclick = () => go('home');
  const bar = el('div', { className: 'xpbar' }, [el('div')]);
  (bar.firstElementChild as HTMLElement).style.width = `${Math.round((into / span) * 100)}%`;
  bar.setAttribute('role', 'progressbar');
  bar.setAttribute('aria-valuemin', '0');
  bar.setAttribute('aria-valuemax', String(span));
  bar.setAttribute('aria-valuenow', String(into));
  const unlocked = POWERS_IN_ORDER.filter((id) => POWER_LEVEL[id] <= level).length;
  const play = el('button', { className: 'btn primary tall', type: 'button', textContent: 'Play Brawl with your powers' });
  play.onclick = () => go('brawl');

  root.replaceChildren(
    el('div', { className: 'bar' }, [back, el('p', { className: 'turn', textContent: 'Powers library' })]),
    el('p', { className: 'caption', textContent: `Level ${level}. ${unlocked} of ${POWERS_IN_ORDER.length} powers unlocked.` }),
    bar,
    el('p', { className: 'hint', textContent: `${span - into} experience to level ${level + 1}. You have ${xp} in all.` }),
    el('p', { className: 'hint', textContent: `Powers are earned by playing and cannot be bought. A capture gives ${XP.capture} experience, a finished game ${XP.gameFinished}, and a win against the computer up to ${XP.beatComputer.hard} more. Brawl deals three of your unlocked powers to each side. Using a power takes your turn. Each picture shows a board before and after.` }),
    el(
      'ol',
      { className: 'power-list' },
      POWERS_IN_ORDER.map((id) => {
        const need = POWER_LEVEL[id];
        const open = need <= level;
        return el('li', { className: open ? '' : 'locked' }, [
          el('div', { className: 'top' }, [el('span', { textContent: CARDS[id].name }), el('span', { className: 'tag', textContent: open ? 'Unlocked' : `Level ${need} (${xpForLevel(need) - xp} to go)` })]),
          el('p', { textContent: CARDS[id].about }),
          powerDemo(id, look),
        ]);
      }),
    ),
    play,
    navBar('powers', go),
  );
  return () => {};
};
