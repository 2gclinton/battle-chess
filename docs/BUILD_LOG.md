# Build log

A running record of what was built, in order, with the reasoning behind each step and what was and was not checked. Newest session first.

## 19 December 2026, evening: powers earned through experience

Greg: coins buy attacks, skins and emotes; the special powers are not for sale and are earned through experience points, with a library of powers to attain. Read as: the Brawl power cards are the special powers.

- **Experience.** 5 for a capture, 5 for playing a power, 30 for a finished game, 20 to 80 more for beating the computer, 50 for an online win. It uses the same once-per-move guard as coins, so undo cannot farm it. It cannot be bought.
- **Levels.** Each level takes 100 more experience than the last: level 2 at 100, level 5 at 1,000, level 10 at 4,500. A game is worth roughly 100, so level 10 is about 45 games.
- **Library.** Twelve powers. Shield, Sprint and Rally are open from the start so Brawl can always deal a hand. The rest open one per level: Freeze, Fortify, Swap, Leap, Shove, Mirror, Recall, Knighting, Second wind.
- **Six new powers** (Fortify, Leap, Shove, Mirror, Recall, Knighting). Each follows the Brawl rule: it costs the turn, never captures, never targets a king, and leaves a legal chess position. They reuse the existing check that refuses any power leaving your own king in check.
- **Brawl** now deals three powers to each side from the ones unlocked on the device.
- **Checked:** 144 tests, including each new power's rules and the sweep that plays every power on every possible square. In a phone-sized browser: the library, a level-up message on reaching level 2, a new player's hand, and Knighting and Shove played in a game.
- **Not built:** Brawl against the computer or online, so powers are still for two players on one phone.

## 19 December 2026, later: ratings, leaderboards and groups

Greg answered "yes to all" on the five waiting decisions, so ratings were built to those answers.

- **Identity (decision 1).** No sign-up. The phone makes a random id and a secret and keeps them. The nickname is two words from fixed lists (`src/game/names.ts`), changed by stepping through the lists, so nothing can be typed. The service stores the secret only as a hash.
- **Rated games (decision 3).** Only games from "Find a match" count. The room, not the phone, reports the result, once, and only if both seats hold checked profiles and at least two moves were played. Invite-link games are never rated.
- **Leaderboards (decision 2).** Everyone, the player's country (read from the connection by the service, never sent by the phone), and groups. A group is made with one tap, gets a word-list name and a six-letter code, and shows every member. A player can be in five groups; a group holds 500.
- **Storage.** One small database object (`server/src/ranks.ts`) beside the game rooms. It holds an id, two name positions, a country code, a rating and a game count per player. No names, emails or free text.
- **Checked against a local copy of the service:** registering, a wrong secret, renaming, groups, a rated checkmate (1200 to 1180 and 1220), a resignation before any move (not rated), a forged secret (not rated), all three boards, and the same flow in two phone-sized browsers.
- **Not checked:** the real Cloudflare service, which is still not deployed. The country shown in local testing is the simulator's.
- **Known limits:** clearing the browser's data loses the profile; anyone can create profiles, so a determined person could still trade wins between two phones; ratings have no season reset.

### Still waiting

- The Cloudflare setup (two repository secrets and the `ONLINE_URL` variable). Nothing online works for players until then.
- Buying coins: deferred by decision 4 until the game has players.
- The title: "Checkmate Brawl" stays as a placeholder.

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

## Decisions asked on 19 December (all since answered: see the top of this log)

These needed Greg, because each changes what the game is or costs money.

1. **Online service.** Online play, emotes between phones, ratings and leaderboards all need the Cloudflare service deployed. It needs two repository secrets (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`) and then the repository variable `ONLINE_URL`.
2. **Player identity for ratings.** A rating has to belong to someone. Proposed: no sign-up; the game creates a player id on the device and the player picks a nickname from two word lists (for example "Brave Otter"), so no name can be rude. Signing in would only be needed to move a profile to a new phone or to buy coins.
3. **What "local" means on the leaderboard.** Proposed: country, taken from the connection, plus optional groups joined by a code, such as a class or a school. A group board is the more useful one for a school.
4. **Which games are rated.** Proposed: open matching only. Invite-link games between friends stay unrated so nobody can trade wins.
5. **Buying coins.** Needs a payment provider (Stripe is the likely choice), accounts so a purchase survives a new phone, a purchase gate for children, and a check of app-store and school rules. Proposed: leave this until the game has players, and keep everything earnable by play.
6. **The game's real title.** Decided 2026-12-19: Bonkmate. The game is served at https://bonkmate.com (Vercel, built from main) and still at the GitHub Pages address.

## Earlier work

Milestone 0 (proof of concept), playable chess, online play by invite link and open matching, the computer opponent, Brawl mode and the classic piece style are described in the pull requests numbered 1 to 6.

## Shop with upgrades, deals and coin packs (2026-12-21)

Greg asked for "a store for upgrades like clash royale has and a way to buy extra coins".

- New Shop screen (`src/ui/store.ts`, rules in `src/game/store.ts`), opened from the Shop tab and the coin pill. Sections: free daily gift (20 coins, +5 per day in a row, up to 50), three daily deals (50%, 30%, 30% off, picked from locked items, change at local midnight), piece upgrades (each piece's level = attacks unlocked, 1 to 4; Upgrade buys the next attack), three rotating bundles (25% off whatever is still locked in a group), and coin packs.
- Every coin purchase asks to confirm first. No random or mystery boxes, on purpose: prices are always shown up front, which matters for children.
- The old attack viewer stays as "Watch every attack and skin" from the shop.
- Coin packs (`src/game/coinPacks.ts`) show "Soon" until a payment service exists (`VITE_PAYMENTS_URL` at build time). With it set, a grown-up check (a subtraction written in words) comes before going to `<url>/checkout?pack=<id>`. The payment server itself is not built yet: it waits on Greg's choice of approach.

## Grown-up accounts and Stripe coin packs (2026-12-21)

Greg chose "Stripe plus player accounts" for buying coins.

- Accounts: Neon project `bonkmate` (rough-sun-75556472) with Neon Auth. A grown-up signs in with a code sent to their email. Tables `players` (saved wallet, `bought` = paid coins) and `purchases` (one row per Stripe checkout).
- Server: Vercel functions in `api/` on bonkmate.com: `wallet` (GET/PUT), `checkout` (starts Stripe Checkout, limit 3 packs a day per account), `stripe-webhook` (adds coins once per checkout, after Stripe confirms payment).
- Phone: `src/online/account.ts`, merge rules in `src/game/accountSync.ts` (unlocks joined, larger balance wins, paid coins arrive exactly once). Buying: grown-up question, then sign-in if needed, then Stripe's own page. Returning from Stripe opens the shop and collects the coins.
- Only the Vercel build has accounts (it sets `VITE_NEON_AUTH_URL`). The GitHub Pages copy keeps "Soon".
- Vercel settings needed: `VITE_NEON_AUTH_URL`, `NEON_AUTH_URL`, `DATABASE_URL`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`.
- Before real launch: own email sender for sign-in codes (Neon's shared one is rate-limited), switch Stripe to live, check prices and tax.

## Sign-in moved to Clerk (2026-12-21)

Greg: "Yes switch to clerk." Clerk replaces the Neon emailed-code sign-in (Clerk sends its own emails and offers Google/Apple).

- Phone: `src/online/account.ts` loads `@clerk/clerk-js` only when the shop needs it and opens Clerk's sign-in window (its UI loads from Clerk's servers). The library is left out of the offline store.
- Server: `api/_lib.ts` checks Clerk session tokens with `@clerk/backend` (`CLERK_SECRET_KEY`).
- The Neon database (players, purchases) is unchanged. Neon Auth is no longer used.
- Vercel settings needed: `VITE_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` (plus `STRIPE_SECRET_KEY`).

## Profile, friends and clans (2026-12-21)

Greg: "I can't see my profile. I'll want friends and clans as well." The profile was the Ranks tab, which stays hidden until the Cloudflare online service is deployed.

- Profile: tap the player bar on the home screen. Shows name, level, XP, coins and powers; the name is changed with two word pickers. Works offline on every build.
- Friends and clans run on bonkmate.com's own API (Vercel + Neon), so they do not wait for Cloudflare. One route, `api/social.ts`; logic in `api/_social.ts`, tested against an in-memory Postgres (`api/social.test.ts`). Tables `profiles`, `friendships`, `clans` are created by the function on first use.
- No sign-up: the phone's existing random id and secret (`src/online/profile.ts`); the server stores a hash of the secret. Other players are known only by a 6-character friend code.
- Child safety: nothing is typed except codes. Names and clan names come from word lists (`CREWS` added to `src/game/names.ts`). A friend request needs a yes. Clans are joined only by code (no public clan search), max 30 players; the leader can remove players; a leaving leader hands over to the longest-standing member. Limits: 100 friends, 20 unanswered requests sent, 50 waiting to be answered.
- Share buttons send a link (`?friend=CODE` or `?clan=CODE`) that opens the right tab with the code filled in.
- Only the Vercel build switches these on (`VITE_SOCIAL_API`, set in `vite.config.ts` when `VERCEL` is set). The GitHub Pages copy shows the profile and points to bonkmate.com for friends and clans.
- Not yet: challenging a friend to a game (needs online play live), clan chat (deliberately none), clan leaderboards.
