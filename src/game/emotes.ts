/**
 * Emotes: the only way players talk to each other. There is no chat and no free text,
 * so nothing unkind can be typed. Each emote is a face and a fixed short phrase.
 * The room and the phones both import this file, so they agree on the list.
 */

export type Mood = 'happy' | 'wink' | 'oops' | 'hmm' | 'wow' | 'laugh' | 'thanks' | 'phew';

export interface Emote {
  id: string;
  phrase: string;
  mood: Mood;
  /** Coins to unlock. Free emotes cost 0. */
  price: number;
}

export const EMOTES: Emote[] = [
  { id: 'gg', phrase: 'Good game!', mood: 'happy', price: 0 },
  { id: 'nice', phrase: 'Nice move!', mood: 'wink', price: 0 },
  { id: 'oops', phrase: 'Oops!', mood: 'oops', price: 0 },
  { id: 'hmm', phrase: 'Hmm...', mood: 'hmm', price: 0 },
  { id: 'wow', phrase: 'Wow!', mood: 'wow', price: 50 },
  { id: 'haha', phrase: 'Ha ha!', mood: 'laugh', price: 50 },
  { id: 'thanks', phrase: 'Thanks!', mood: 'thanks', price: 50 },
  { id: 'phew', phrase: 'Close one!', mood: 'phew', price: 50 },
];

/** The shortest time between two emotes from one player, so nobody can flood the other. */
export const EMOTE_GAP_MS = 1500;

export const emoteById = (id: unknown): Emote | undefined => EMOTES.find((e) => e.id === id);
export const emoteOwnedId = (id: string): string => `emote:${id}`;
