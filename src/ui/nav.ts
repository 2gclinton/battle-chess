import { levelFor, loadXp } from '../game/progress';
import { ONLINE_URL } from '../online/connection';
import { el, type Route } from './dom';
import { pixelIcon, type IconName } from './icons';

type Tab = 'gallery' | 'powers' | 'home' | 'ranks';

/** The tab bar along the bottom of the menu screens. */
export function navBar(current: Tab, go: (to: Route) => void): HTMLElement {
  const tabs: Array<[Tab, string, IconName]> = [
    ['gallery', 'Shop', 'chest'],
    ['home', 'Battle', 'sword'],
    ['powers', `Powers · Lv ${levelFor(loadXp())}`, 'book'],
    ...(ONLINE_URL ? ([['ranks', 'Ranks', 'trophy']] as Array<[Tab, string, IconName]>) : []),
  ];
  const nav = el(
    'nav',
    { className: 'tabs' },
    tabs.map(([id, label, icon]) => {
      const b = el('button', { className: 'tab', type: 'button' }, [pixelIcon(icon), el('span', { textContent: label })]);
      if (id === current) b.setAttribute('aria-current', 'page');
      b.onclick = () => {
        if (id !== current) go(id);
      };
      return b;
    }),
  );
  nav.setAttribute('aria-label', 'Main');
  return nav;
}
