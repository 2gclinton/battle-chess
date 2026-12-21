/**
 * Friends and clans, as the phone and the bonkmate.com service both see them. Players are
 * children, so nothing here is ever typed by a player except a code: names come from the word
 * lists in names.ts, friends must accept each other, and a clan is joined only with its code.
 * Other players are known by their friend code, never by their device id.
 */

export const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const SOCIAL_CODE_LENGTH = 6;
export const MAX_FRIENDS = 100;
export const MAX_PENDING = 20;
export const CLAN_SIZE = 30;

/** Upper-cases a typed code and drops anything that cannot be in one. Returns '' unless it is the right length. */
export function cleanSocialCode(raw: string): string {
  const code = raw
    .toUpperCase()
    .split('')
    .filter((c) => CODE_CHARS.includes(c))
    .join('');
  return code.length === SOCIAL_CODE_LENGTH ? code : '';
}

export interface Person {
  /** Their friend code, which is how the phone points at them. */
  code: string;
  adj: number;
  animal: number;
  level: number;
  /** Days since they last opened the game; 0 is today. */
  seenDays: number;
  clan: { adj: number; crew: number } | null;
}

export interface Member extends Person {
  leader: boolean;
}

export interface Clan {
  code: string;
  adj: number;
  crew: number;
  badge: number;
  /** True when this player leads the clan. */
  mine: boolean;
  members: Member[];
}

export interface SocialState {
  friendCode: string;
  friends: Person[];
  /** Asked to be this player's friend and waiting for an answer. */
  incoming: Person[];
  /** This player asked them, and they have not answered yet. */
  outgoing: Person[];
  clan: Clan | null;
}

export type SocialAction =
  | { action: 'hello' }
  | { action: 'friend-add'; code: string }
  | { action: 'friend-remove'; code: string }
  | { action: 'clan-create'; adj: number; crew: number; badge: number }
  | { action: 'clan-join'; code: string }
  | { action: 'clan-leave' }
  | { action: 'clan-remove'; code: string };

/** Every request carries the device profile, so the service can keep the name and level up to date. */
export interface SocialRequest {
  id: string;
  secret: string;
  adj: number;
  animal: number;
  level: number;
}

export const seenText = (days: number): string => (days <= 0 ? 'Played today' : days === 1 ? 'Played yesterday' : days < 30 ? `Played ${days} days ago` : 'Not seen for a while');
