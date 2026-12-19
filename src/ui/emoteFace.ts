import type { Mood } from '../game/emotes';
import type { Army } from '../game/types';
import { el } from './dom';

/** Emote faces, drawn pixel by pixel: a round face for the Heroes and a skull for the Skeletons. */

type Dot = [x: number, y: number, w: number, h: number, colour?: string];
const INK = '#14142a';
const EYES: Dot[] = [[3, 4, 1, 2], [7, 4, 1, 2]];
const SMILE: Dot[] = [[3, 7, 1, 1], [4, 8, 3, 1], [7, 7, 1, 1]];

const FEATURES: Record<Mood, Dot[]> = {
  happy: [...EYES, ...SMILE],
  wink: [[3, 4, 1, 2], [6, 5, 3, 1], ...SMILE],
  oops: [...EYES, [5, 7, 2, 2], [9, 2, 1, 2, '#86dcff']],
  hmm: [[3, 4, 1, 2], [7, 3, 1, 2], [6, 2, 3, 1], [4, 8, 3, 1]],
  wow: [[2, 3, 2, 2], [7, 3, 2, 2], [4, 6, 3, 3]],
  laugh: [[2, 5, 1, 1], [3, 4, 1, 1], [4, 5, 1, 1], [6, 5, 1, 1], [7, 4, 1, 1], [8, 5, 1, 1], [3, 7, 5, 1], [4, 8, 3, 1, '#dc4a3f']],
  thanks: [...EYES, ...SMILE, [8, 0, 1, 1, '#dc4a3f'], [10, 0, 1, 1, '#dc4a3f'], [8, 1, 3, 1, '#dc4a3f'], [9, 2, 1, 1, '#dc4a3f']],
  phew: [[2, 4, 2, 1], [3, 5, 1, 1], [7, 4, 2, 1], [7, 5, 1, 1], [3, 8, 1, 1], [4, 7, 1, 1], [5, 8, 1, 1], [6, 7, 1, 1], [7, 8, 1, 1], [9, 2, 1, 2, '#86dcff']],
};

export function emoteFace(army: Army, mood: Mood): HTMLCanvasElement {
  const canvas = el('canvas', { width: 11, height: 11, className: 'face' });
  canvas.setAttribute('aria-hidden', 'true');
  const c = canvas.getContext('2d')!;
  const box = (colour: string, x: number, y: number, w: number, h: number): void => {
    c.fillStyle = colour;
    c.fillRect(x, y, w, h);
  };
  box(INK, 2, 0, 7, 11);
  box(INK, 0, 2, 11, 7);
  box(INK, 1, 1, 9, 9);
  const skin = army === 'hero' ? '#f0c8a0' : '#ece6cf';
  box(skin, 2, 1, 7, 9);
  box(skin, 1, 2, 9, 7);
  if (army === 'hero') box('#96623a', 2, 1, 7, 2);
  else box('#b0a888', 2, 9, 7, 1);
  for (const [x, y, w, h, colour] of FEATURES[mood]) box(colour ?? (army === 'skel' && !colour ? INK : INK), x, y, w, h);
  return canvas;
}
