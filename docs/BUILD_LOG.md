# Build log

A running record of what was built, in order, with the reasoning behind each step and what was and was not checked. Newest session first.

## 19 December 2026: attacks, coins, emotes, skins, ratings

Greg asked for at least four outrageous attacks per character, different for each side, a way to earn or buy them, skins and emotes with no chat, and ratings with a leaderboard. He then went offline and asked for as much progress as possible. The work was split into small pull requests that stack, so each can be read on its own.

### Step 1. Four attacks per piece, per army (pull request 7)

- **Design rule:** an attack is a short scene that starts with the attacker beside the victim and ends with the attacker upright and visible. The duel code then walks the attacker onto its square. Because every attack obeys that rule, none of them can break "battles end on the correct square".
- **Why two files:** the Heroes and Skeletons share no attacks, so each army has its own file (`attacks.ts`, `skeletonAttacks.ts`). Shared moves such as "fly this thing from here to there" live in `fx.ts`.
- **Themes:** the Heroes are slapstick and storybook (cream pie, giant boot, pocket sun). The Skeletons are spooky and silly (skull bowling, frog curse, a bell dropped over the victim).
- **Checked:** a test runs all 48 attacks for every army, attacker, victim and three directions, and checks the final square. Film strips of all 48 were rendered and looked at; the storm cloud and the bone avalanche were redrawn after that.

### Step 2. Coins and unlocking (pull request 8)

- **Decision from Greg:** "Earn coins or buy them." Earning is built; buying is designed below and waits on accounts.
- **Rules:** 2 coins per capture, 10 per finished game, more for beating the computer at harder levels. First attack of each piece is free; the others cost 40, 80 and 120.
- **Why prices rise:** the first unlock should come within one game, and the last should take a few evenings. At about 60 coins a game, unlocking all 36 paid attacks takes roughly 48 games.
- **Guard:** a move pays once, so undo and replay cannot farm coins.
- **Where:** the battle gallery became the Attacks screen, so a player can watch an attack before spending on it.

### Step 3. Emotes (pull request 9)

- **Decision from Greg:** no chat, only emotes and simple phrases.
- **Built:** eight emotes, each a pixel face plus a fixed phrase. Four free, four for 50 coins. Hero faces are people, Skeleton faces are skulls.
- **Safety:** nothing can be typed. Online, the room forwards only ids from the shared list and limits each player to one every 1.5 seconds.
- **Not checked:** the online relay is type-checked only. The online service is not deployed yet.

### Step 4. Skins (pull request 10)

- **Built:** four colour schemes per army. A skin swaps palette colours and nothing else.
- **Why colours only:** Greg's rule is that the board must stay readable. Skins never touch the classic chess pieces or any shape, and a test enforces that.

### Step 5. Rating maths (this pull request)

- **Built:** standard Elo in `src/game/rating.ts`: start at 1200, K of 40 for a player's first 20 games and 20 after, floor of 100. Tested.
- **Not built:** storing ratings and showing a leaderboard. Both need the online service and player identity. See "Waiting on decisions".

## Waiting on decisions

These need Greg, because each changes what the game is or costs money.

1. **Online service.** Online play, emotes between phones, ratings and leaderboards all need the Cloudflare service deployed. It needs two repository secrets (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`) and then the repository variable `ONLINE_URL`.
2. **Player identity for ratings.** A rating has to belong to someone. Proposed: no sign-up; the game creates a player id on the device and the player picks a nickname from two word lists (for example "Brave Otter"), so no name can be rude. Signing in would only be needed to move a profile to a new phone or to buy coins.
3. **What "local" means on the leaderboard.** Proposed: country, taken from the connection, plus optional groups joined by a code, such as a class or a school. A group board is the more useful one for a school.
4. **Which games are rated.** Proposed: open matching only. Invite-link games between friends stay unrated so nobody can trade wins.
5. **Buying coins.** Needs a payment provider (Stripe is the likely choice), accounts so a purchase survives a new phone, a purchase gate for children, and a check of app-store and school rules. Proposed: leave this until the game has players, and keep everything earnable by play.
6. **The game's real title.** Decided 2026-12-19: Bonkmate. The repository is still named battle-chess, so the site address is unchanged.

## Earlier work

Milestone 0 (proof of concept), playable chess, online play by invite link and open matching, the computer opponent, Brawl mode and the classic piece style are described in the pull requests numbered 1 to 6.
