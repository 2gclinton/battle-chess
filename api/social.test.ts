import { PGlite } from '@electric-sql/pglite';
import { beforeEach, describe, expect, it } from 'vitest';
import { handle, resetSchemaCache, type Db } from './_social';

let db: Db;
beforeEach(() => {
  const pg = new PGlite();
  resetSchemaCache();
  db = async (strings, ...values) => (await pg.sql(strings, ...values)).rows as Record<string, unknown>[];
});

let n = 0;
const kid = (adj = 0, animal = 0, level = 1) => ({ id: crypto.randomUUID(), secret: `secret-${++n}-0123456789abcdef`, adj, animal, level });
const call = (who: ReturnType<typeof kid>, action: string, extra: Record<string, unknown> = {}) => handle(db, { ...who, action, ...extra });

describe('friends and clans service', () => {
  it('makes a profile with a friend code and refuses the wrong secret', async () => {
    const a = kid();
    const s = await call(a, 'hello');
    expect(s.friendCode).toMatch(/^[A-Z2-9]{6}$/);
    expect((await call(a, 'hello')).friendCode).toBe(s.friendCode);
    await expect(call({ ...a, secret: 'someone-else-0123456789' }, 'hello')).rejects.toMatchObject({ status: 403 });
  });

  it('needs both players to say yes before they are friends', async () => {
    const a = kid(1, 2, 4);
    const b = kid(3, 4, 7);
    const sa = await call(a, 'hello');
    const sb = await call(b, 'hello');
    const asked = await call(a, 'friend-add', { code: sb.friendCode });
    expect(asked.outgoing.map((p) => p.code)).toEqual([sb.friendCode]);
    expect(asked.friends).toEqual([]);
    const waiting = await call(b, 'hello');
    expect(waiting.incoming).toEqual([expect.objectContaining({ code: sa.friendCode, adj: 1, animal: 2, level: 4, seenDays: 0 })]);
    const yes = await call(b, 'friend-add', { code: sa.friendCode.toLowerCase() });
    expect(yes.friends.map((p) => p.code)).toEqual([sa.friendCode]);
    expect((await call(a, 'hello')).friends[0]).toMatchObject({ code: sb.friendCode, level: 7 });
    const gone = await call(a, 'friend-remove', { code: sb.friendCode });
    expect(gone.friends).toEqual([]);
    expect((await call(b, 'hello')).friends).toEqual([]);
  });

  it('refuses unknown and own codes, and never shows device ids', async () => {
    const a = kid();
    const s = await call(a, 'hello');
    await expect(call(a, 'friend-add', { code: 'ZZZZZZ' })).rejects.toMatchObject({ status: 404 });
    await expect(call(a, 'friend-add', { code: s.friendCode })).rejects.toMatchObject({ status: 400 });
    await expect(call(a, 'friend-add', { code: 'abc' })).rejects.toMatchObject({ status: 400 });
    const b = kid();
    const sb = await call(b, 'hello');
    await call(a, 'friend-add', { code: sb.friendCode });
    expect(JSON.stringify(await call(b, 'hello'))).not.toContain(a.id);
  });

  it('runs a clan: create, join by code, remove, and hand over when the leader leaves', async () => {
    const lead = kid(0, 0, 9);
    const b = kid(1, 1, 3);
    const c = kid(2, 2, 5);
    const made = await call(lead, 'clan-create', { adj: 3, crew: 1, badge: 2 });
    const clan = made.clan!;
    expect(clan).toMatchObject({ adj: 3, crew: 1, badge: 2, mine: true });
    expect(clan.members).toHaveLength(1);
    await expect(call(b, 'clan-join', { code: 'ZZZZZZ' })).rejects.toMatchObject({ status: 404 });
    await call(b, 'clan-join', { code: clan.code });
    const joined = await call(c, 'clan-join', { code: clan.code });
    expect(joined.clan!.mine).toBe(false);
    expect(joined.clan!.members.map((m) => m.level)).toEqual([9, 5, 3]);
    await expect(call(b, 'clan-remove', { code: joined.clan!.members[1]!.code })).rejects.toMatchObject({ status: 403 });
    const cCode = (await call(c, 'hello')).friendCode;
    const after = await call(lead, 'clan-remove', { code: cCode });
    expect(after.clan!.members).toHaveLength(2);
    expect((await call(c, 'hello')).clan).toBeNull();
    await call(lead, 'clan-leave');
    const handed = await call(b, 'hello');
    expect(handed.clan).toMatchObject({ code: clan.code, mine: true });
    await call(b, 'clan-leave');
    await expect(call(c, 'clan-join', { code: clan.code })).rejects.toMatchObject({ status: 404 });
  });

  it('shows a friend\'s clan name and only takes names from the word lists', async () => {
    const a = kid();
    const b = kid();
    await call(a, 'clan-create', { adj: 5, crew: 6, badge: 0 });
    const sa = await call(a, 'hello');
    const sb = await call(b, 'hello');
    await call(a, 'friend-add', { code: sb.friendCode });
    const friends = (await call(b, 'friend-add', { code: sa.friendCode })).friends;
    expect(friends[0]!.clan).toEqual({ adj: 5, crew: 6 });
    await expect(call(a, 'clan-create', { adj: 999, crew: 0, badge: 0 })).rejects.toMatchObject({ status: 400 });
  });
});
