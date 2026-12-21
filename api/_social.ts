import { createHash, randomInt } from 'node:crypto';
import { ADJECTIVES, ANIMALS, BADGES, CREWS, validIndex } from '../src/game/names.js';
import {
  CLAN_SIZE,
  cleanSocialCode,
  CODE_CHARS,
  MAX_FRIENDS,
  MAX_PENDING,
  SOCIAL_CODE_LENGTH,
  type Clan,
  type Member,
  type Person,
  type SocialState,
} from '../src/game/social.js';

/**
 * Friends and clans for bonkmate.com, kept in the Neon database. Players have no sign-up: the phone
 * sends the random id and secret it made (src/online/profile.ts), and the first request stores a hash
 * of the secret. Kept apart from api/social.ts so the tests can run it against an in-memory Postgres.
 */

type Row = Record<string, unknown>;
/** A tagged-template query, as `neon()` gives one. */
export type Db = (strings: TemplateStringsArray, ...values: unknown[]) => Promise<Row[]>;

export class SocialError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

let ready: Promise<void> | null = null;
/** Creates the tables the first time this function instance runs. Every statement is safe to repeat. */
export function ensureSchema(db: Db): Promise<void> {
  ready ??= (async () => {
    await db`CREATE TABLE IF NOT EXISTS profiles (
      id text PRIMARY KEY, secret_hash text NOT NULL, adj int NOT NULL, animal int NOT NULL, level int NOT NULL DEFAULT 1,
      friend_code text NOT NULL UNIQUE, clan text, clan_joined_at timestamptz,
      seen_at timestamptz NOT NULL DEFAULT now(), created_at timestamptz NOT NULL DEFAULT now())`;
    await db`CREATE INDEX IF NOT EXISTS profiles_clan ON profiles (clan)`;
    await db`CREATE TABLE IF NOT EXISTS friendships (
      a text NOT NULL, b text NOT NULL, asked_by text NOT NULL, accepted boolean NOT NULL DEFAULT false,
      created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (a, b))`;
    await db`CREATE INDEX IF NOT EXISTS friendships_b ON friendships (b)`;
    await db`CREATE TABLE IF NOT EXISTS clans (
      code text PRIMARY KEY, adj int NOT NULL, crew int NOT NULL, badge int NOT NULL, leader text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now())`;
  })().catch((e: unknown) => {
    ready = null;
    throw e;
  });
  return ready;
}
/** For tests that make a fresh database. */
export const resetSchemaCache = (): void => {
  ready = null;
};

const hash = (secret: string): string => createHash('sha256').update(secret).digest('hex');
const newCode = (): string => Array.from({ length: SOCIAL_CODE_LENGTH }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join('');
const num = (v: unknown): number => Number(v ?? 0);
const str = (v: unknown): string => String(v ?? '');
const clampLevel = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(999, Math.max(1, Math.floor(v))) : 1);

function needCode(raw: unknown, what: string): string {
  const code = typeof raw === 'string' ? cleanSocialCode(raw) : '';
  if (!code) throw new SocialError(400, `A ${what} code is ${SOCIAL_CODE_LENGTH} letters and numbers.`);
  return code;
}

/** Checks the phone's id and secret, makes the profile on first use, and keeps its name and level fresh. Returns the player id. */
async function hello(db: Db, body: Row): Promise<string> {
  const { id, secret } = body;
  if (typeof id !== 'string' || !/^[0-9a-f-]{16,64}$/i.test(id) || typeof secret !== 'string' || secret.length < 16 || secret.length > 128) throw new SocialError(400, 'Bad profile');
  const adj = validIndex(body.adj, ADJECTIVES) ? body.adj : 0;
  const animal = validIndex(body.animal, ANIMALS) ? body.animal : 0;
  const level = clampLevel(body.level);
  const found = await db`SELECT secret_hash FROM profiles WHERE id = ${id}`;
  if (found[0]) {
    if (found[0].secret_hash !== hash(secret)) throw new SocialError(403, 'This profile belongs to another phone');
    await db`UPDATE profiles SET adj = ${adj}, animal = ${animal}, level = ${level}, seen_at = now() WHERE id = ${id}`;
    return id;
  }
  for (let tries = 0; tries < 6; tries++) {
    const made = await db`INSERT INTO profiles (id, secret_hash, adj, animal, level, friend_code)
      VALUES (${id}, ${hash(secret)}, ${adj}, ${animal}, ${level}, ${newCode()}) ON CONFLICT DO NOTHING RETURNING id`;
    if (made[0]) return id;
    // Either the code was taken, or the same phone made the profile a moment ago.
    const again = await db`SELECT secret_hash FROM profiles WHERE id = ${id}`;
    if (again[0]) {
      if (again[0].secret_hash !== hash(secret)) throw new SocialError(403, 'This profile belongs to another phone');
      return id;
    }
  }
  throw new SocialError(503, 'Could not make a friend code. Try again.');
}

const person = (r: Row): Person => ({
  code: str(r.friend_code),
  adj: num(r.adj),
  animal: num(r.animal),
  level: num(r.level),
  seenDays: Math.max(0, num(r.seen_days)),
  clan: r.clan_adj === null || r.clan_adj === undefined ? null : { adj: num(r.clan_adj), crew: num(r.clan_crew) },
});

export async function state(db: Db, me: string): Promise<SocialState> {
  const mine = (await db`SELECT friend_code, clan FROM profiles WHERE id = ${me}`)[0]!;
  const links = await db`SELECT f.accepted, f.asked_by = ${me} AS asked_by_me, p.friend_code, p.adj, p.animal, p.level,
      (current_date - p.seen_at::date) AS seen_days, c.adj AS clan_adj, c.crew AS clan_crew
    FROM friendships f
    JOIN profiles p ON p.id = CASE WHEN f.a = ${me} THEN f.b ELSE f.a END
    LEFT JOIN clans c ON c.code = p.clan
    WHERE f.a = ${me} OR f.b = ${me}
    ORDER BY p.seen_at DESC`;
  const friends = links.filter((r) => r.accepted).map(person);
  const incoming = links.filter((r) => !r.accepted && !r.asked_by_me).map(person);
  const outgoing = links.filter((r) => !r.accepted && r.asked_by_me).map(person);
  let clan: Clan | null = null;
  if (mine.clan) {
    const c = (await db`SELECT code, adj, crew, badge, leader FROM clans WHERE code = ${mine.clan}`)[0];
    if (c) {
      const rows = await db`SELECT id, friend_code, adj, animal, level, (current_date - seen_at::date) AS seen_days
        FROM profiles WHERE clan = ${c.code} ORDER BY level DESC, clan_joined_at ASC`;
      const members: Member[] = rows.map((r) => ({ ...person({ ...r, clan_adj: c.adj, clan_crew: c.crew }), leader: r.id === c.leader }));
      clan = { code: str(c.code), adj: num(c.adj), crew: num(c.crew), badge: num(c.badge), mine: c.leader === me, members };
    }
  }
  return { friendCode: str(mine.friend_code), friends, incoming, outgoing, clan };
}

const pair = (x: string, y: string): [string, string] => (x < y ? [x, y] : [y, x]);

async function idForCode(db: Db, code: string): Promise<string> {
  const row = (await db`SELECT id FROM profiles WHERE friend_code = ${code}`)[0];
  if (!row) throw new SocialError(404, 'No player has that friend code.');
  return str(row.id);
}

async function addFriend(db: Db, me: string, code: string): Promise<void> {
  const them = await idForCode(db, code);
  if (them === me) throw new SocialError(400, 'That is your own friend code.');
  const [a, b] = pair(me, them);
  const link = (await db`SELECT asked_by, accepted FROM friendships WHERE a = ${a} AND b = ${b}`)[0];
  if (link) {
    // They asked first, so asking back says yes.
    if (!link.accepted && link.asked_by === them) await db`UPDATE friendships SET accepted = true WHERE a = ${a} AND b = ${b}`;
    return;
  }
  const counts = (await db`SELECT
      count(*) FILTER (WHERE accepted) AS friends,
      count(*) FILTER (WHERE NOT accepted AND asked_by = ${me}) AS asked
    FROM friendships WHERE a = ${me} OR b = ${me}`)[0]!;
  if (num(counts.friends) >= MAX_FRIENDS) throw new SocialError(409, `You can have ${MAX_FRIENDS} friends at most.`);
  if (num(counts.asked) >= MAX_PENDING) throw new SocialError(409, 'Wait for some friends to say yes before asking more.');
  const theirs = (await db`SELECT count(*) AS n FROM friendships WHERE (a = ${them} OR b = ${them}) AND NOT accepted AND asked_by <> ${them}`)[0]!;
  if (num(theirs.n) >= 50) throw new SocialError(409, 'That player has too many requests waiting.');
  await db`INSERT INTO friendships (a, b, asked_by) VALUES (${a}, ${b}, ${me}) ON CONFLICT DO NOTHING`;
}

async function removeFriend(db: Db, me: string, code: string): Promise<void> {
  const them = await idForCode(db, code);
  const [a, b] = pair(me, them);
  await db`DELETE FROM friendships WHERE a = ${a} AND b = ${b}`;
}

/** Takes the player out of their clan. A leader who leaves hands the clan to the longest-standing member; an empty clan is deleted. */
async function leaveClan(db: Db, me: string): Promise<void> {
  const mine = (await db`SELECT clan FROM profiles WHERE id = ${me}`)[0];
  const code = mine?.clan;
  if (!code) return;
  await db`UPDATE profiles SET clan = NULL, clan_joined_at = NULL WHERE id = ${me}`;
  const c = (await db`SELECT leader FROM clans WHERE code = ${code}`)[0];
  if (!c || c.leader !== me) return;
  const next = (await db`SELECT id FROM profiles WHERE clan = ${code} ORDER BY clan_joined_at ASC LIMIT 1`)[0];
  if (next) await db`UPDATE clans SET leader = ${next.id} WHERE code = ${code}`;
  else await db`DELETE FROM clans WHERE code = ${code}`;
}

async function createClan(db: Db, me: string, body: Row): Promise<void> {
  if (!validIndex(body.adj, ADJECTIVES) || !validIndex(body.crew, CREWS) || !validIndex(body.badge, BADGES)) throw new SocialError(400, 'Pick a name and a badge.');
  await leaveClan(db, me);
  for (let tries = 0; tries < 6; tries++) {
    const code = newCode();
    const made = await db`INSERT INTO clans (code, adj, crew, badge, leader) VALUES (${code}, ${body.adj}, ${body.crew}, ${body.badge}, ${me})
      ON CONFLICT DO NOTHING RETURNING code`;
    if (made[0]) {
      await db`UPDATE profiles SET clan = ${code}, clan_joined_at = now() WHERE id = ${me}`;
      return;
    }
  }
  throw new SocialError(503, 'Could not make a clan code. Try again.');
}

async function joinClan(db: Db, me: string, code: string): Promise<void> {
  const c = (await db`SELECT code FROM clans WHERE code = ${code}`)[0];
  if (!c) throw new SocialError(404, 'No clan has that code.');
  const mine = (await db`SELECT clan FROM profiles WHERE id = ${me}`)[0];
  if (mine?.clan === code) return;
  const size = (await db`SELECT count(*) AS n FROM profiles WHERE clan = ${code}`)[0]!;
  if (num(size.n) >= CLAN_SIZE) throw new SocialError(409, `That clan is full. A clan has ${CLAN_SIZE} players at most.`);
  await leaveClan(db, me);
  await db`UPDATE profiles SET clan = ${code}, clan_joined_at = now() WHERE id = ${me}`;
}

async function removeMember(db: Db, me: string, code: string): Promise<void> {
  const them = await idForCode(db, code);
  if (them === me) throw new SocialError(400, 'Use Leave clan to leave.');
  const c = (await db`SELECT c.code FROM clans c JOIN profiles p ON p.clan = c.code WHERE p.id = ${me} AND c.leader = ${me}`)[0];
  if (!c) throw new SocialError(403, 'Only the clan leader can do that.');
  await db`UPDATE profiles SET clan = NULL, clan_joined_at = NULL WHERE id = ${them} AND clan = ${c.code}`;
}

/** Runs one request and returns the player's friends and clan as they now stand. */
export async function handle(db: Db, body: unknown): Promise<SocialState> {
  if (!body || typeof body !== 'object') throw new SocialError(400, 'Bad request');
  const b = body as Row;
  await ensureSchema(db);
  const me = await hello(db, b);
  switch (b.action) {
    case 'hello':
      break;
    case 'friend-add':
      await addFriend(db, me, needCode(b.code, 'friend'));
      break;
    case 'friend-remove':
      await removeFriend(db, me, needCode(b.code, 'friend'));
      break;
    case 'clan-create':
      await createClan(db, me, b);
      break;
    case 'clan-join':
      await joinClan(db, me, needCode(b.code, 'clan'));
      break;
    case 'clan-leave':
      await leaveClan(db, me);
      break;
    case 'clan-remove':
      await removeMember(db, me, needCode(b.code, 'friend'));
      break;
    default:
      throw new SocialError(400, 'Unknown action');
  }
  return state(db, me);
}
