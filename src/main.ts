import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/pixelify-sans/latin-400.css';
import '@fontsource/pixelify-sans/latin-600.css';
import './style.css';
import { registerSW } from 'virtual:pwa-register';
import type { Route } from './ui/dom';
import { computerMenu } from './ui/computerMenu';
import { gallery } from './ui/gallery';
import { store } from './ui/store';
import { gameScreen } from './ui/gameScreen';
import { home } from './ui/home';
import { onlineMenu } from './ui/onlineMenu';
import { ranks } from './ui/ranks';
import { powers } from './ui/powers';
import { socialScreen, takePrefill, type SocialTab } from './ui/social';
import { cleanCode } from './online/protocol';

import { wear } from './engine/sprites';
import { loadSettings } from './game/save';

const app = document.querySelector<HTMLElement>('#app')!;
// Each army wears the skin last chosen on this device.
const chosen = loadSettings().skins;
wear('hero', chosen.hero);
wear('skel', chosen.skel);
let stop: () => void = () => {};

function go(route: Route): void {
  stop();
  const screen =
    route === 'home'
      ? home
      : route === 'gallery'
        ? gallery
        : route === 'store'
          ? store
        : route === 'ranks'
          ? ranks
        : route === 'powers'
          ? powers
        : route.startsWith('social:')
          ? socialScreen(route.slice(7) as SocialTab)
        : route === 'online'
          ? onlineMenu
          : route === 'computer'
            ? computerMenu
            : route === 'brawl'
              ? gameScreen({ kind: 'local', resume: false, brawl: true })
            : route.startsWith('bot:')
              ? gameScreen({ kind: 'local', resume: false, computer: { level: route.split(':')[1]!, side: route.endsWith(':b') ? 'b' : 'w' } })
          : route.startsWith('room:')
            ? gameScreen({ kind: 'online', code: route.slice(5) })
            : gameScreen({ kind: 'local', resume: route === 'continue' });
  stop = screen(app, go);
  window.scrollTo(0, 0);
}

/** The home screen shows whether the game is stored for offline play. */
function setOfflineStatus(text: string): void {
  document.documentElement.dataset.offline = text;
  const line = document.querySelector('#offline-status');
  if (line) line.textContent = text;
}

// An invite link carries the game code. Open that game, and tidy the address so a reload does not rejoin by accident.
const params = new URLSearchParams(location.search);
const invited = cleanCode(params.get('g') ?? '');
// Coming back from the Stripe checkout page opens the shop, which collects the coins.
const fromCheckout = params.get('bought');
// A friend or clan link opens Friends or Clan with the code typed in.
const socialLink = takePrefill(params);
if (fromCheckout !== null) sessionStorage.setItem('bonkmate.checkout', fromCheckout === '1' ? 'paid' : 'cancelled');
if (invited || fromCheckout !== null || socialLink) history.replaceState(null, '', location.pathname);
go(invited ? `room:${invited}` : fromCheckout !== null ? 'store' : socialLink ? `social:${socialLink}` : 'home');

if ('serviceWorker' in navigator) {
  const ready = 'Saved on this device. Plays with no network.';
  registerSW({
    immediate: true,
    onOfflineReady: () => setOfflineStatus(ready),
    onRegisteredSW: (_url, registration) => {
      if (registration?.active) setOfflineStatus(ready);
      // Look for a newer version every time the game is opened or returned to, so a phone never stays on an old copy.
      const refresh = (): void => {
        if (document.visibilityState === 'visible' && navigator.onLine) void registration?.update().catch(() => {});
      };
      refresh();
      document.addEventListener('visibilitychange', refresh);
    },
    onRegisterError: () => setOfflineStatus('Offline storage is unavailable in this browser.'),
  });
} else {
  setOfflineStatus('Offline storage is unavailable in this browser.');
}
