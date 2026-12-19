import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/pixelify-sans/latin-400.css';
import '@fontsource/pixelify-sans/latin-600.css';
import './style.css';
import { registerSW } from 'virtual:pwa-register';
import type { Route } from './ui/dom';
import { gallery } from './ui/gallery';
import { gameScreen } from './ui/gameScreen';
import { home } from './ui/home';

const app = document.querySelector<HTMLElement>('#app')!;
let stop: () => void = () => {};

function go(route: Route): void {
  stop();
  const screen = route === 'home' ? home : route === 'gallery' ? gallery : gameScreen(route === 'continue');
  stop = screen(app, go);
  window.scrollTo(0, 0);
}

/** The home screen shows whether the game is stored for offline play. */
function setOfflineStatus(text: string): void {
  document.documentElement.dataset.offline = text;
  const line = document.querySelector('#offline-status');
  if (line) line.textContent = text;
}

go('home');

if ('serviceWorker' in navigator) {
  const ready = 'Saved on this device. Plays with no network.';
  registerSW({
    immediate: true,
    onOfflineReady: () => setOfflineStatus(ready),
    onRegisteredSW: (_url, registration) => {
      if (registration?.active) setOfflineStatus(ready);
    },
    onRegisterError: () => setOfflineStatus('Offline storage is unavailable in this browser.'),
  });
} else {
  setOfflineStatus('Offline storage is unavailable in this browser.');
}
