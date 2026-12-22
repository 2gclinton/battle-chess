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

/** Second words for clan names, such as "Mighty Comets". */
export const CREWS = [
  'Comets', 'Dragons', 'Knights', 'Rooks', 'Wizards', 'Giants', 'Rockets', 'Pirates', 'Ninjas', 'Thunder', 'Meteors', 'Titans', 'Rangers', 'Sparks', 'Yetis', 'Krakens',
  'Phoenixes', 'Griffins', 'Unicorns', 'Robots', 'Vikings', 'Jesters', 'Cyclones', 'Shadows', 'Bandits', 'Lions', 'Sharks', 'Hawks', 'Bears', 'Wolves', 'Foxes', 'Owls',
] as const;

/** Clan badge colours, by position. */
export const BADGES = ['#f2c14e', '#e85d75', '#4aa8ff', '#5ad17a', '#b07cff', '#ff8a3d', '#3fd0c9', '#f0f0f0'] as const;

const pick = (list: readonly string[], index: number): string => list[((Math.floor(index) % list.length) + list.length) % list.length] ?? list[0]!;

export const nickname = (adj: number, animal: number): string => `${pick(ADJECTIVES, adj)} ${pick(ANIMALS, animal)}`;
export const groupName = (adj: number, place: number): string => `${pick(ADJECTIVES, adj)} ${pick(PLACES, place)}`;
export const validIndex = (value: unknown, list: readonly string[]): value is number => typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < list.length;
export const clanName = (adj: number, crew: number): string => `${pick(ADJECTIVES, adj)} ${pick(CREWS, crew)}`;
