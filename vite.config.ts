import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';

// The site is served from https://<user>.github.io/battle-chess/.
export default defineConfig({
  base: '/battle-chess/',
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/*.png'],
      // The chess engine is about 1.9 MB, close to the default 2 MB limit for offline storage, so the limit is raised.
      workbox: { globPatterns: ['**/*.{js,css,html,png,woff,woff2,wasm}'], maximumFileSizeToCacheInBytes: 4 * 1024 * 1024 },
      manifest: {
        name: 'Checkmate Brawl',
        short_name: 'Brawl',
        description: 'Chess where every capture is a pixel art fight. Plays with no network.',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#151729',
        theme_color: '#151729',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: { environment: 'node' },
});
