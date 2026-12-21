import { levelFor, loadXp } from '../game/progress';
import type { SocialAction, SocialState } from '../game/social';
import { identity } from './profile';

/**
 * The phone's side of friends and clans. Only the bonkmate.com build has the service (it is built on
 * Vercel, which serves /api); elsewhere the profile still works but friends and clans say where to find them.
 * The last answer is kept so friends and the clan still show with no network.
 */

export const SOCIAL_ON = (import.meta.env.VITE_SOCIAL_API as string | undefined) === '1';
const API = `${import.meta.env.BASE_URL}api/social`;
const KEY = 'bonkmate.social.v1';

export function cachedSocial(): SocialState | null {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as SocialState | null;
    return raw && typeof raw.friendCode === 'string' && Array.isArray(raw.friends) ? raw : null;
  } catch {
    return null;
  }
}

/** Sends one action and returns the new state. Throws an Error whose message can be shown to the player. */
export async function social(action: SocialAction): Promise<SocialState> {
  const me = identity();
  let res: Response;
  try {
    res = await fetch(API, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...action, id: me.id, secret: me.secret, adj: me.adj, animal: me.animal, level: levelFor(loadXp()) }),
    });
  } catch {
    throw new Error('No connection. Friends and clans need the internet.');
  }
  const body = (await res.json().catch(() => ({}))) as SocialState & { error?: string };
  if (!res.ok) throw new Error(body.error ?? 'Could not reach Bonkmate. Try again.');
  try {
    localStorage.setItem(KEY, JSON.stringify(body));
  } catch {
    /* Without storage, friends show only while online. */
  }
  return body;
}
