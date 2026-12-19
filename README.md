# battle-chess

A chess game for the browser in which every capture plays out as a short top-down pixel art duel. It installs to a phone, tablet or laptop and plays with no network. "Checkmate Brawl" is a working title.

This is an original game in the battle chess genre, with its own characters and scenes.

## Status

Milestone 1, playable chess: full rules on the pixel board for two players on one device, with a battle on every capture, undo, and a game that is saved on the device and can be continued. The computer opponent and Brawl mode come in later milestones.

## Run it

```
npm install
npm run dev      # local development
npm test         # sprite and duel checks
npm run build    # type check and production build in dist/
npm run preview  # serve the production build, including offline support
```

Merges to `main` deploy to GitHub Pages. One-time setup: in the repository settings, under Pages, set the source to GitHub Actions.

## How it fits together

- `src/engine/sprites.ts` holds every character as a 16 by 16 text grid, one palette key per pixel. Edit the grid to edit the art.
- `src/engine/scene.ts` advances everything that moves. It needs no browser, so tests can step its clock.
- `src/engine/duel.ts` holds one attack per piece type and one defeat per army. A duel always ends with the attacker standing exactly on the captured square, and a test checks that for every pairing.
- `src/engine/board.ts` draws the squares.
- `src/game` holds the chess rules (a thin layer over chess.js) and saving.
- `src/ui` holds the screens: home, game and battle gallery. `src/main.ts` switches between them.

The chess move is decided before a duel plays, so a duel can be sped up or skipped without changing the game.

## License

GPL-3.0-or-later. See `LICENSE`. The game will bundle the Stockfish chess engine, which carries the same license. Fonts are Press Start 2P and Pixelify Sans, both under the SIL Open Font License.
