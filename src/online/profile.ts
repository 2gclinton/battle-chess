import { ADJECTIVES, ANIMALS } from '../game/names';
import { ONLINE_URL } from './connection';
import type { Board, BoardScope, Credentials, Profile } from './protocol';

/**
 * This phone's player profile. There is no sign-up: the phone makes a random id and a
 * secret the first time they are needed and keeps them. The nickname is two words from
 * fixed lists. Clearing the browser's data loses the profile and its rating.
 */

export interface Identity extends Credentials {
  adj: number;
  animal: number;
}

const KEY = 'battle-chess.player.v1';
const randomHex = (bytes: number): string => [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');

function readIdentity(): Identity | null {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Identity> | null;
    if (raw && typeof raw.id === 'string' && typeof raw.secret === 'string' && typeof raw.adj === 'number' && typeof raw.animal === 'number') return { id: raw.id, secret: raw.secret, adj: raw.adj, animal: raw.animal };
  } catch {
    /* Fall through and make a new one. */
  }
  return null;
}

export function saveIdentity(me: Identity): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(me));
  } catch {
    /* Without storage the profile lasts only for this visit. */
  }
}

let current: Identity | null = null;

/** The profile kept on this phone, made on first use. */
export function identity(): Identity {
  current ??= readIdentity();
  if (!current) {
    current = { id: crypto.randomUUID(), secret: randomHex(24), adj: Math.floor(Math.random() * ADJECTIVES.length), animal: Math.floor(Math.random() * ANIMALS.length) };
    saveIdentity(current);
  }
  return current;
}

/** The profile if this phone already has one. Used where making one would be a surprise. */
export const knownIdentity = (): Identity | null => (current ??= readIdentity());

async function post<T>(path: string, body: Record<string, unknown>): Promise<T> {
  const response = await fetch(`${ONLINE_URL}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!response.ok) throw new Error(`${path} ${response.status}`);
  return (await response.json()) as T;
}

/** Tells the service about this profile and returns its rating and groups. Safe to call often. */
export function register(): Promise<Profile> {
  const me = identity();
  return post<Profile>('/players', { id: me.id, secret: me.secret, adj: me.adj, animal: me.animal });
}

export function rename(adj: number, animal: number): Promise<Profile> {
  const me = { ...identity(), adj, animal };
  current = me;
  saveIdentity(me);
  return register();
}

export const fetchBoard = (scope: BoardScope, key: string): Promise<Board> => post<Board>('/board', { scope, key, id: identity().id });
const withMe = (): Credentials => ({ id: identity().id, secret: identity().secret });
export const createGroup = (): Promise<Profile> => post<Profile>('/groups', { ...withMe() });
export const joinGroup = (code: string): Promise<Profile> => post<Profile>('/groups/join', { ...withMe(), code });
export const leaveGroup = (code: string): Promise<Profile> => post<Profile>('/groups/leave', { ...withMe(), code });
