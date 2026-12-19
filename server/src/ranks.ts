import { DurableObject } from 'cloudflare:workers';
import { ADJECTIVES, ANIMALS, PLACES, validIndex } from '../../src/game/names';
import { rateGame, START_RATING } from '../../src/game/rating';
import { CODE_ALPHABET, CODE_LENGTH, type Board, type BoardScope, type GroupInfo, type Profile, type RatingChange } from '../../src/online/protocol';

/**
 * Every player's rating, and the groups they have joined, in one small database.
 * It stores no names, emails or free text: a player is a random id, two positions in the
 * word lists, a rating and a country code. Phones never report their own rating; only a
 * game room can report a result.
 */

const BOARD_SIZE = 50;
const MAX_GROUPS_PER_PLAYER = 5;
const MAX_GROUP_MEMBERS = 500;
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

interface PlayerRow extends Record<string, SqlStorageValue> {
  id: string;
  secret_hash: string;
  adj: number;
  animal: number;
  country: string;
  rating: number;
  games: number;
}

export class Ranks extends DurableObject<object> {
  private sql: SqlStorage;

  constructor(ctx: DurableObjectState, env: object) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS players (id TEXT PRIMARY KEY, secret_hash TEXT NOT NULL, adj INTEGER NOT NULL, animal INTEGER NOT NULL, country TEXT NOT NULL DEFAULT '', rating INTEGER NOT NULL, games INTEGER NOT NULL DEFAULT 0)`);
    this.sql.exec(`CREATE INDEX IF NOT EXISTS players_by_rating ON players (rating DESC)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS groups (code TEXT PRIMARY KEY, adj INTEGER NOT NULL, place INTEGER NOT NULL, owner TEXT NOT NULL)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS members (group_code TEXT NOT NULL, player_id TEXT NOT NULL, PRIMARY KEY (group_code, player_id))`);
    this.sql.exec(`CREATE INDEX IF NOT EXISTS members_by_player ON members (player_id)`);
  }

  private player(id: string): PlayerRow | null {
    return this.sql.exec<PlayerRow>('SELECT * FROM players WHERE id = ?', id).toArray()[0] ?? null;
  }

  private owner(id: string, secretHash: string): PlayerRow | null {
    const row = ID.test(id) ? this.player(id) : null;
    return row && row.secret_hash === secretHash ? row : null;
  }

  private profile(row: PlayerRow): Profile {
    const groups = this.sql.exec<GroupInfo & Record<string, SqlStorageValue>>('SELECT g.code, g.adj, g.place FROM groups g JOIN members m ON m.group_code = g.code WHERE m.player_id = ? ORDER BY g.code', row.id).toArray();
    return { id: row.id, adj: row.adj, animal: row.animal, country: row.country, rating: row.rating, games: row.games, groups: groups.map((g) => ({ code: g.code, adj: g.adj, place: g.place })) };
  }

  /** Creates a player, or updates the nickname and country of one whose secret matches. Null if refused. */
  register(id: string, secretHash: string, adj: unknown, animal: unknown, country: string): Profile | null {
    if (!ID.test(id) || !validIndex(adj, ADJECTIVES) || !validIndex(animal, ANIMALS)) return null;
    const existing = this.player(id);
    if (existing && existing.secret_hash !== secretHash) return null;
    if (existing) this.sql.exec("UPDATE players SET adj = ?, animal = ?, country = CASE WHEN ? = '' THEN country ELSE ? END WHERE id = ?", adj, animal, country, country, id);
    else this.sql.exec('INSERT INTO players (id, secret_hash, adj, animal, country, rating, games) VALUES (?, ?, ?, ?, ?, ?, 0)', id, secretHash, adj, animal, country, START_RATING);
    return this.profile(this.player(id)!);
  }

  verify(id: string, secretHash: string): boolean {
    return !!this.owner(id, secretHash);
  }

  /** Counts a finished game. `score` is White's: 1 win, 0.5 draw, 0 loss. Only game rooms call this. */
  report(whiteId: string, blackId: string, score: 0 | 0.5 | 1): RatingChange | null {
    const w = this.player(whiteId);
    const b = this.player(blackId);
    if (!w || !b || w.id === b.id) return null;
    const [nw, nb] = rateGame({ rating: w.rating, games: w.games }, { rating: b.rating, games: b.games }, score);
    this.sql.exec('UPDATE players SET rating = ?, games = ? WHERE id = ?', nw.rating, nw.games, w.id);
    this.sql.exec('UPDATE players SET rating = ?, games = ? WHERE id = ?', nb.rating, nb.games, b.id);
    return { w: { before: w.rating, after: nw.rating }, b: { before: b.rating, after: nb.rating } };
  }

  /** The top of a leaderboard. Global and country lists show only players with a rated game; a group shows every member. */
  board(scope: BoardScope, key: string, viewerId: string): Board {
    const viewer = ID.test(viewerId) ? this.player(viewerId) : null;
    const from = scope === 'group' ? 'players p JOIN members m ON m.player_id = p.id WHERE m.group_code = ?' : scope === 'country' ? 'players p WHERE p.games > 0 AND p.country = ?' : "players p WHERE p.games > 0 AND ? = ''";
    const arg = scope === 'global' ? '' : key;
    const top = this.sql.exec<PlayerRow>(`SELECT p.* FROM ${from} ORDER BY p.rating DESC, p.games DESC, p.id LIMIT ${BOARD_SIZE}`, arg).toArray();
    const total = Number(this.sql.exec(`SELECT COUNT(*) AS n FROM ${from}`, arg).one().n);
    const rows = top.map((p, i) => ({ rank: i + 1, adj: p.adj, animal: p.animal, country: p.country, rating: p.rating, games: p.games, me: p.id === viewer?.id }));
    let mine: Board['mine'] = null;
    if (viewer) {
      const listed = Number(this.sql.exec(`SELECT COUNT(*) AS n FROM ${from} AND p.id = ?`, arg, viewer.id).one().n) > 0;
      if (listed) mine = { rank: Number(this.sql.exec(`SELECT COUNT(*) AS n FROM ${from} AND p.rating > ?`, arg, viewer.rating).one().n) + 1, rating: viewer.rating };
    }
    return { rows, mine, total };
  }

  private memberships(id: string): number {
    return Number(this.sql.exec('SELECT COUNT(*) AS n FROM members WHERE player_id = ?', id).one().n);
  }

  /** Starts a group and puts its maker in it. The name comes from the word lists. */
  createGroup(id: string, secretHash: string): Profile | null {
    const row = this.owner(id, secretHash);
    if (!row || this.memberships(id) >= MAX_GROUPS_PER_PLAYER) return null;
    for (let attempt = 0; attempt < 5; attempt++) {
      const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH + 2));
      const code = [...bytes.slice(0, CODE_LENGTH)].map((x) => CODE_ALPHABET[x % CODE_ALPHABET.length]).join('');
      if (this.sql.exec('SELECT code FROM groups WHERE code = ?', code).toArray().length) continue;
      this.sql.exec('INSERT INTO groups (code, adj, place, owner) VALUES (?, ?, ?, ?)', code, bytes[CODE_LENGTH]! % ADJECTIVES.length, bytes[CODE_LENGTH + 1]! % PLACES.length, id);
      this.sql.exec('INSERT INTO members (group_code, player_id) VALUES (?, ?)', code, id);
      return this.profile(row);
    }
    return null;
  }

  joinGroup(id: string, secretHash: string, code: string): Profile | null {
    const row = this.owner(id, secretHash);
    if (!row || !this.sql.exec('SELECT code FROM groups WHERE code = ?', code).toArray().length) return null;
    const already = this.sql.exec('SELECT 1 FROM members WHERE group_code = ? AND player_id = ?', code, id).toArray().length > 0;
    if (!already) {
      if (this.memberships(id) >= MAX_GROUPS_PER_PLAYER) return null;
      if (Number(this.sql.exec('SELECT COUNT(*) AS n FROM members WHERE group_code = ?', code).one().n) >= MAX_GROUP_MEMBERS) return null;
      this.sql.exec('INSERT INTO members (group_code, player_id) VALUES (?, ?)', code, id);
    }
    return this.profile(row);
  }

  leaveGroup(id: string, secretHash: string, code: string): Profile | null {
    const row = this.owner(id, secretHash);
    if (!row) return null;
    this.sql.exec('DELETE FROM members WHERE group_code = ? AND player_id = ?', code, id);
    return this.profile(row);
  }
}
