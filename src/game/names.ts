/**
 * Nicknames and group names are built from these lists, never typed, so no name can be
 * rude or reveal who someone is. The phone and the service both import this file.
 * Only add to the ends of the lists: players are stored by position.
 */

export const ADJECTIVES = [
  'Brave', 'Clever', 'Swift', 'Mighty', 'Sneaky', 'Jolly', 'Calm', 'Bold', 'Lucky', 'Wise', 'Fierce', 'Gentle', 'Speedy', 'Curious', 'Daring', 'Cosmic',
  'Sunny', 'Stormy', 'Quiet', 'Noble', 'Plucky', 'Witty', 'Golden', 'Silver', 'Frosty', 'Fiery', 'Royal', 'Rapid', 'Steady', 'Merry', 'Dizzy', 'Epic',
] as const;

export const ANIMALS = [
  'Otter', 'Falcon', 'Badger', 'Panda', 'Tiger', 'Owl', 'Fox', 'Wolf', 'Dolphin', 'Gecko', 'Heron', 'Lynx', 'Moose', 'Newt', 'Puffin', 'Rhino',
  'Seal', 'Turtle', 'Yak', 'Zebra', 'Koala', 'Lemur', 'Hedgehog', 'Penguin', 'Parrot', 'Beaver', 'Camel', 'Eagle', 'Mantis', 'Walrus', 'Bison', 'Crane',
] as const;

export const PLACES = ['Castle', 'Tower', 'Keep', 'Guild', 'Academy', 'Lodge', 'Harbour', 'Garden', 'Fortress', 'Workshop', 'Library', 'Arena', 'Camp', 'Hall', 'Court', 'Club'] as const;

const pick = (list: readonly string[], index: number): string => list[((Math.floor(index) % list.length) + list.length) % list.length] ?? list[0]!;

export const nickname = (adj: number, animal: number): string => `${pick(ADJECTIVES, adj)} ${pick(ANIMALS, animal)}`;
export const groupName = (adj: number, place: number): string => `${pick(ADJECTIVES, adj)} ${pick(PLACES, place)}`;
export const validIndex = (value: unknown, list: readonly string[]): value is number => typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < list.length;
