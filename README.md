# battle-chess

A chess game for the browser in which every capture plays out as a short top-down pixel art duel. It installs to a phone, tablet or laptop and plays with no network. "Checkmate Brawl" is a working title.

This is an original game in the battle chess genre, with its own characters and scenes.

## Status

Milestone 1, playable chess: full rules on the pixel board for two players on one device, with a battle on every capture, undo, and a game that is saved on the device and can be continued. Two players can also play online, by invite link or by open matching, once the online service is deployed. A computer opponent with four levels plays offline. Brawl mode adds power cards for two players on one device: each side is dealt three one-use powers from a library of twelve. Powers are unlocked by experience earned in play (`src/game/progress.ts`) and cannot be bought. Playing a card takes the turn and always leaves a legal chess position. The rules are in `src/game/brawl.ts`.

Every piece has four attacks, and the Heroes and Skeletons share none: 48 in all. Playing earns coins, which unlock attacks, skins (colour schemes for an army) and emotes. There is no chat; players can only send preset emotes. Everything is saved on the device. Games from open matching are rated with Elo, with leaderboards for everyone, a country, or a group joined by a code; players need no account, only a nickname built from word lists. `docs/BUILD_LOG.md` records how each part was built and what is waiting on a decision.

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
- `src/engine/duel.ts` runs a capture and holds one defeat per army. The attacks are in `attacks.ts` (Heroes) and `skeletonAttacks.ts` (Skeletons), built from helpers in `fx.ts`. A duel always ends with the attacker standing exactly on the captured square, and a test checks that for every pairing.
- `src/engine/board.ts` draws the squares.
- `src/game` holds the chess rules (a thin layer over chess.js) and saving. `wallet.ts` holds coins and unlocks, `emotes.ts` the emote list, and `rating.ts` the Elo maths for rated games.
- `src/ai` holds the computer opponent. It talks to Stockfish 19 (lite, single-threaded build from [stockfish.js](https://github.com/nmrugg/stockfish.js), GPL-3.0), whose files are in `public/engine` with their licence.
- `src/online` holds the phone's side of online play and the message format it shares with the service.
- `server` holds the online service, a Cloudflare Worker: one room per game that referees moves, and a lobby that pairs players. It stores no accounts, names or chat, and deletes a game a day after its last move. `server/src/ranks.ts` keeps ratings and groups: a random id, a word-list nickname, a country code and a rating per player.
- `src/ui` holds the screens: home, game, and Attacks (the gallery and shop). `src/main.ts` switches between them.

The chess move is decided before a duel plays, so a duel can be sped up or skipped without changing the game.

## License

GPL-3.0-or-later. See `LICENSE`. The game will bundle the Stockfish chess engine, which carries the same license. Fonts are Press Start 2P and Pixelify Sans, both under the SIL Open Font License.

## Piece styles

The board shows classic chess shapes by default, light for the Heroes and dark for the Skeletons, so positions read the way chess players expect. When a capture starts, the two pieces turn into their characters for the battle. A button on the game screen switches to characters standing on team-coloured tiles. Both sets are text grids in `src/engine/sprites.ts`.

## Online play

The game itself is static files, so a small service passes moves between two phones.

- Run it locally with `npm run server:dev`, then start the game with `VITE_ONLINE_URL=http://localhost:8787 npm run dev`.
- Deploy it with `npm run server:deploy`, or let the "Deploy online service" workflow do it once the `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` repository secrets are set.
- Set the repository variable `ONLINE_URL` to the service's address. Until it is set, the site hides the online buttons and everything else works as before.
- The service only answers the sites listed in `ALLOWED_ORIGINS` in `server/wrangler.jsonc`.
