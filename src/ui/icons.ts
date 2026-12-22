import { PALETTE } from '../engine/sprites';
import { el } from './dom';

/** Small pixel icons for menus, drawn from text grids in the same palette as the pieces. */
export const ICONS = {
  sword: [
    '..........kk',
    '.........kgk',
    '........kgGk',
    '.......kgGk.',
    '......kgGk..',
    '..k..kgGk...',
    '..kkkgGk....',
    '...kYYk.....',
    '..kYkkk.....',
    '.kYk..k.....',
    'kYk.........',
    'kk..........',
  ],
  coin: [
    '...kkkkkk...',
    '..kyyyyyyk..',
    '.kyywwyyyYk.',
    'kyywyyyyyyYk',
    'kyyyykkyyyYk',
    'kyyykyykyyYk',
    'kyyykyykyyYk',
    'kyyyykkyyyYk',
    'kyyyyyyyyyYk',
    '.kyyyyyyyYk.',
    '..kYYYYYYk..',
    '...kkkkkk...',
  ],
  chest: [
    '............',
    '..kkkkkkkk..',
    '.knnnnnnnnk.',
    'knNnnnnnnNnk',
    'kkkkkkkkkkkk',
    'knnnnkyknnnk',
    'knnnnkkknnnk',
    'knnnnnnnnnnk',
    'kNnnnnnnnnNk',
    'kNNNNNNNNNNk',
    'kkkkkkkkkkkk',
    '............',
  ],
  book: [
    '............',
    '.kkkkkkkkkk.',
    '.kPppppppPk.',
    '.kPppyypppk.',
    '.kPpyyyyppk.',
    '.kPppyypppk.',
    '.kPpppppppk.',
    '.kPpppppppk.',
    '.kPwwwwwwwk.',
    '.kPEEEEEEEk.',
    '.kkkkkkkkkk.',
    '............',
  ],
  trophy: [
    '..kkkkkkkk..',
    'kkkyyyyyYkkk',
    'kykyyyyyYkyk',
    'kykyyyyyYkyk',
    '.kkyyyyyYkk.',
    '...kyyyYk...',
    '....kyYk....',
    '....kyYk....',
    '...kkyYkk...',
    '..kyyyyYYk..',
    '..kkkkkkkk..',
    '............',
  ],
  friends: [
    '............',
    '.kkk...kkkk.',
    'ksssk.kssssk',
    'ksssk.kssssk',
    '.kkk..kssssk',
    'kbbbk..kkkk.',
    'kbbbbkkrrrrk',
    'kbbbbkrrrrrk',
    'kbbbbkrrrrrk',
    'kbbbbkrrrrrk',
    'kkkkkkkkkkkk',
    '............',
  ],
} satisfies Record<string, string[]>;

export type IconName = keyof typeof ICONS;

export function pixelIcon(name: IconName): HTMLCanvasElement {
  const grid = ICONS[name];
  const icon = el('canvas', { width: grid[0]!.length, height: grid.length, className: 'picon' });
  icon.setAttribute('aria-hidden', 'true');
  const ctx = icon.getContext('2d')!;
  grid.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      const colour = PALETTE[ch];
      if (!colour) return;
      ctx.fillStyle = colour;
      ctx.fillRect(x, y, 1, 1);
    }),
  );
  return icon;
}
