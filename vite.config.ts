import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';
import { resolve } from 'node:path';

// The website pages that sit beside the game. Each is its own HTML page, built from <name>/index.html.
const SITE_PAGES = ['about', 'support', 'privacy', 'terms'];

// GitHub Pages serves the site from /battle-chess/. Vercel (bonkmate.com) serves it from the root and sets VERCEL=1 in its builds.
export default defineConfig({
  base: process.env.VERCEL ? '/' : '/battle-chess/',
  // Friends and clans live in bonkmate.com/api, so only the Vercel build turns them on.
  define: process.env.VERCEL || process.env.VITE_SOCIAL_API ? { 'import.meta.env.VITE_SOCIAL_API': JSON.stringify('1') } : {},
  build: {
    rollupOptions: {
      input: Object.fromEntries([['main', resolve(import.meta.dirname, 'index.html')], ...SITE_PAGES.map((p) => [p, resolve(import.meta.dirname, p, 'index.html')])]),
    },
  },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/*.png'],
      // The chess engine is about 1.9 MB, close to the default 2 MB limit for offline storage, so the limit is raised.
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,woff,woff2,wasm}'],
        // Clerk's sign-in library is only used online, so it is not stored for offline play.
        globIgnores: ['**/clerk-*.js'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        // The website pages open as themselves, not as the game.
        navigateFallbackDenylist: [new RegExp(`/(${SITE_PAGES.join('|')})(/|$)`)],
      },
      manifest: {
        name: 'Bonkmate!',
        short_name: 'Bonkmate!',
        description: 'Superpowered checkmate. Chess where every capture is a pixel art fight. Plays with no network.',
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
