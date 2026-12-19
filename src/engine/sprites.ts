/** Pixel art for every piece, stored as text grids: 16 rows of 16 characters, one palette key per pixel. */
import type { Army, PieceType } from '../game/types';
export type { Army, PieceType };
export const PIECE_TYPES: PieceType[] = ['p', 'n', 'b', 'r', 'q', 'k'];
export const ARMIES: Army[] = ['hero', 'skel'];
export const SPRITE_SIZE = 16;

/** Palette key to colour. A dot in a grid means a transparent pixel. */
export const PALETTE: Record<string, string> = { k: '#14142a', w: '#f6f3e8', s: '#f0c8a0', S: '#c08a62', b: '#3f74e0', B: '#27448c', y: '#f6c945', Y: '#b8862a', r: '#dc4a3f', R: '#8f2a2a', g: '#b4bfd0', G: '#6b7689', n: '#96623a', N: '#5c3a20', p: '#9a5bd8', P: '#5a2f8a', e: '#ece6cf', E: '#b0a888', o: '#5cf2c2', v: '#4fae56', V: '#2c6e34', c: '#86dcff' };

export const ART: Record<Army, Record<PieceType, string[]>> = {
    hero: {
      p: ['................', '................', '.....kkkkkk.....', '....knnnnnnk....', '....knsssskn....', '....ksksskSk....', '....kssssssk....', '.....kssssk.....', '....kkbbbbkk..g.', '...kbbbybbbbkgk.', '...ksbbbbbbskgk.', '...kskbbbbkskgk.', '....kkBBBBkknnk.', '.....kBkkBk..k..', '.....kNk.kNk....', '.....kkk.kkk....'],
      n: ['.......rr.......', '......krrk......', '.....kggggk...g.', '....kgkggkgk..g.', '....kggggggk..g.', '.....kgGGgk..kgk', '....kkbbbbkk..g.', '...kgbbybbbgk.g.', '...kgkbbbbkgkng.', '....knnnnnnk.k..', '...knnknnknnk...', '...knnnnnnnnk...', '...kNnwnnwnNk...', '....knnnnnnk....', '....kNk..kNk....', '....kkk..kkk....'],
      b: ['......kkk.......', '.....kwywk....c.', '....kwwywwk..kck', '....kwyyywk...n.', '....kkkkkkk...n.', '....ksksksk...n.', '....kssssssk..n.', '...kkwwwwwkk.kn.', '..kwwwyywwwkksn.', '..kwswyywswk.kn.', '..kkkwyywkkk..n.', '...kwwyywwk...n.', '...kwwyywwk...n.', '...kwwwwwwk...k.', '...kwwwwwwk.....', '....kkkkkk......'],
      r: ['................', '....kkkkkkkk....', '...kggggggggk...', '...kgkkggkkgk...', '...kgsksskSgk...', '...kggssssggk...', '..kkkGggggGkkk..', '.kbbbkggggkgggk.', '.kbybkggggkgGgk.', '.kbybkGggGkgggk.', '.kbybkggggkkkk..', '.kbbbkggggk.....', '..kkkkGGGGk.....', '....kGGkkGGk....', '....kGGkkGGk....', '....kkkk.kkkk...'],
      q: ['.....y.y.y......', '.....kyyyk......', '....kyyyyyk.....', '...kyysssyyk....', '...kyksskSyk..c.', '...kyysssyyk.kck', '...kykssskyk..k.', '..kkyppppykk..n.', '.kppkpyyppkpkkn.', '.kpskppppksk.kn.', '.kkkpppppkkk..n.', '..kppppppppk..n.', '..kpPppppPpk....', '.kppPppppPppk...', '.kpppppppppk....', '..kkkkkkkkkk....'],
      k: ['....y..y..y.....', '....kyykyyk.....', '....kyyryyk..g..', '....kkkkkkk..g..', '....ksksksk..g..', '....kswwwsk..g..', '....kwwwwwk..g..', '...kkrwwwrkk.g..', '..krrrbybrrrkgk.', '..krskbbbkskyyy.', '..krskbybkrk.n..', '..krrkbbbkrk.k..', '..krrkBBBkrk....', '..krrkBkBkrk....', '..kRRkNkNkRk....', '..kkkkkkkkkk....']
    },
    skel: {
      p: ['................', '................', '.....kkkkkk.....', '....keeeeeek....', '....keoeeoek....', '....keeeeeek....', '.....kekekk.....', '......kEEk......', '....kkeEEekk..G.', '...kekeEEekek.G.', '...kekkeekkek.G.', '...kk.kEEk.kknG.', '......keek...k..', '.....kekkek.....', '.....kek.kek....', '.....kkk.kkk....'],
      n: ['....k......k....', '....kk....kk....', '.....kGGGGk...G.', '....kGGGGGGk..G.', '....keoeeoek..G.', '.....kekekk..kGk', '....kkPPPPkk..G.', '...kekPePPkek.G.', '...kekkPPkkeknG.', '....keeeeeek.k..', '...keekeekeek...', '...keeeeeeeek...', '...kEeoeeoeEk...', '....kekekekk....', '....kEk..kEk....', '....kkk..kkk....'],
      b: ['......kkk.......', '.....kPPPk....o.', '....kPPPPPk..kok', '....kPPPPPk...N.', '...kPkkkkkPk..N.', '...kPeoeoePk..N.', '...kPkekekPk..N.', '...kkPPPPPkk.kN.', '..kPPPPpPPPPkeN.', '..kPePPpPPePkkN.', '..kkkPPpPPkkk.N.', '...kPPPpPPPk..N.', '...kPPPpPPPk..N.', '...kPPPPPPPk..k.', '...kPPPPPPPk....', '....kkkkkkk.....'],
      r: ['................', '....kkkkkkkk....', '...keeeeeeeek...', '...kekkeekkek...', '...keokeekoek...', '...keeeeeeeek...', '..kkkekekekkkk..', '.kGGGkEEEEkeeek.', '.kGGGkeEEekeEek.', '.kGGGkEEEEkeeek.', '.kkGkkeEEekkkk..', '..kekkEEEEk.....', '..kkkkGGGGk.....', '....keekkeek....', '....keekkeek....', '....kkkk.kkkk...'],
      q: ['....k.....k.....', '....kk...kk.....', '....kvkkkvk.....', '...kkeeeeekk....', '...kkeoeoekk..o.', '...kkeeeeekk.kok', '...kVkekekVk..k.', '..kkVvvvvvVkk.N.', '.kvvkvovovkvkkN.', '.kvekvvvvvkek.N.', '.kkkvvvvvvkkk.N.', '..kvvvvvvvvk..N.', '..kvVvvvvVvk....', '.kvvVvvvvVvvk...', '.kvvvvvvvvvk....', '..kkkkkkkkkk....'],
      k: ['....G..G..G.....', '....kGGkGGk.....', '....kGGrGGk..G..', '....kkkkkkk..G..', '....keoeoek..G..', '....keeeeek..G..', '....kkekekk..G..', '...kkREEERkk.G..', '..kRRReEeRRRkGk.', '..kRekeEekekrrr.', '..kRekEEEkRk.N..', '..kRRkeEekRk.k..', '..kRRkEEEkRk....', '..kRRkekekRk....', '..kPPkekekPk....', '..kkkkkkkkkk....']
    }
  };

/**
 * Classic chess shapes for the board, so the side and the kind of piece read at a glance.
 * k is the outline, f the body and s the shaded base. Each army colours them its own way.
 */
export const CLASSIC: Record<PieceType, string[]> = {
  p: ['................', '................', '................', '......kkkk......', '.....kffffk.....', '.....kffffk.....', '.....kffffk.....', '......kffk......', '.....kffffk.....', '......kffk......', '......kffk......', '.....kffffk.....', '....kffffffk....', '...kffffffffk...', '...kssssssssk...', '...kkkkkkkkkk...'],
  n: ['................', '.......k.k......', '......kfkfk.....', '.....kffffffk...', '....kffkfffffk..', '...kffffffffffk.', '..kfffffkfffffk.', '..kffkkk.kffffk.', '...kk...kfffffk.', '.......kffffffk.', '......kffffffk..', '.....kfffffffk..', '....kffffffffk..', '...kffffffffffk.', '...kssssssssssk.', '...kkkkkkkkkkkk.'],
  b: ['.......kk.......', '......kffk......', '.....kffffk.....', '....kfffkffk....', '....kffkfffk....', '....kfkffffk....', '....kffffffk....', '.....kffffk.....', '......kffk......', '.....kffffk.....', '......kffk......', '.....kffffk.....', '....kffffffk....', '...kffffffffk...', '...kssssssssk...', '...kkkkkkkkkk...'],
  r: ['................', '................', '..kkk.kkkk.kkk..', '..kfk.kffk.kfk..', '..kfkkkffkkkfk..', '..kffffffffffk..', '...kffffffffk...', '....kffffffk....', '....kffffffk....', '....kffffffk....', '....kffffffk....', '....kffffffk....', '...kffffffffk...', '..kffffffffffk..', '..kssssssssssk..', '..kkkkkkkkkkkk..'],
  q: ['.......kk.......', '..k...kffk...k..', '.kfk..kffk..kfk.', '.kfk.kffffk.kfk.', '..kfkkffffkkfk..', '..kffffffffffk..', '...kffffffffk...', '...kffffffffk...', '....kkkkkkkk....', '....kffffffk....', '.....kffffk.....', '....kffffffk....', '...kffffffffk...', '..kffffffffffk..', '..kssssssssssk..', '..kkkkkkkkkkkk..'],
  k: ['.......kk.......', '......kffk......', '....kkkffkkk....', '....kffffffk....', '....kkkffkkk....', '..kkk.kffk.kkk..', '.kfffkkffkkfffk.', '.kffffkffkffffk.', '.kffffffffffffk.', '..kffffffffffk..', '...kkkkkkkkkk...', '...kffffffffk...', '...kffffffffk...', '..kffffffffffk..', '..kssssssssssk..', '..kkkkkkkkkkkk..'],
};
export const CLASSIC_COLOURS: Record<Army, Record<string, string>> = {
  hero: { k: '#1b1b2f', f: '#fbf8ee', s: '#c9c2ad' },
  skel: { k: '#f1eee2', f: '#26263c', s: '#0f0f1c' },
};
/** How a piece is drawn on the board. Battles always use the characters. */
export type Look = 'classic' | 'character';

export type Pixel = [x: number, y: number, colour: string];

/**
 * A skin recolours one army's characters by swapping palette colours. It never changes a
 * shape, and it never touches the classic chess pieces, so the board reads the same.
 */
export interface Skin {
  id: string;
  army: Army;
  name: string;
  /** Coins to unlock. The first skin of each army is free. */
  price: number;
  swap: Record<string, string>;
}

export const SKINS: Skin[] = [
  { id: 'hero-classic', army: 'hero', name: 'Royal blue', price: 0, swap: {} },
  { id: 'hero-crimson', army: 'hero', name: 'Crimson guard', price: 150, swap: { b: '#dc4a3f', B: '#8f2a2a', r: '#3f74e0', R: '#27448c' } },
  { id: 'hero-forest', army: 'hero', name: 'Forest rangers', price: 150, swap: { b: '#4fae56', B: '#2c6e34', p: '#2f9c95', P: '#1d5f5b', r: '#e08a2f', R: '#9a5a1c' } },
  { id: 'hero-gold', army: 'hero', name: 'Golden order', price: 250, swap: { g: '#f6c945', G: '#b8862a', b: '#9a5bd8', B: '#5a2f8a' } },
  { id: 'skel-classic', army: 'skel', name: 'Old bones', price: 0, swap: {} },
  { id: 'skel-frost', army: 'skel', name: 'Frostbone', price: 150, swap: { e: '#d8efff', E: '#86a8c8', o: '#86dcff', P: '#27448c', p: '#3f74e0', v: '#3f9fd0', V: '#27608c' } },
  { id: 'skel-ember', army: 'skel', name: 'Emberbone', price: 150, swap: { e: '#f3dcc0', E: '#c08a62', o: '#ff8a3a', P: '#8f2a2a', p: '#dc4a3f', v: '#dc6a2f', V: '#8f3a1a', G: '#5c3a20' } },
  { id: 'skel-gold', army: 'skel', name: 'Gilded bones', price: 250, swap: { e: '#f6c945', E: '#b8862a', o: '#ffffff' } },
];

export const skinsFor = (army: Army): Skin[] => SKINS.filter((s) => s.army === army);
const worn: Record<Army, Record<string, string>> = { hero: {}, skel: {} };

/** Dresses an army in a skin. An id that is unknown, or belongs to the other army, puts the first skin back. */
export function wear(army: Army, skinId: string | undefined): void {
  worn[army] = SKINS.find((s) => s.id === skinId && s.army === army)?.swap ?? {};
  cache.clear();
}

/** The coloured pixels of a sprite. Pure data, so it also runs outside a browser. */
export function pixels(army: Army, type: PieceType, look: Look = 'character'): Pixel[] {
  const rows = look === 'classic' ? CLASSIC[type] : ART[army][type];
  const palette = look === 'classic' ? CLASSIC_COLOURS[army] : PALETTE;
  const out: Pixel[] = [];
  for (let y = 0; y < SPRITE_SIZE; y++) {
    for (let x = 0; x < SPRITE_SIZE; x++) {
      const key = rows[y]?.[x];
      if (!key || key === '.') continue;
      const colour = (look === 'character' ? worn[army][key] : undefined) ?? palette[key];
      if (colour) out.push([x, y, colour]);
    }
  }
  return out;
}

export interface Sprite {
  img: HTMLCanvasElement;
  /** All-white copy, shown for a moment when the piece is hit. */
  flash: HTMLCanvasElement;
}

const cache = new Map<string, Sprite>();

export function sprite(army: Army, type: PieceType, look: Look = 'character'): Sprite {
  const key = army + type + look;
  const hit = cache.get(key);
  if (hit) return hit;
  const img = document.createElement('canvas');
  const flash = document.createElement('canvas');
  img.width = img.height = flash.width = flash.height = SPRITE_SIZE;
  const a = img.getContext('2d')!;
  const b = flash.getContext('2d')!;
  b.fillStyle = '#ffffff';
  for (const [x, y, colour] of pixels(army, type, look)) {
    a.fillStyle = colour;
    a.fillRect(x, y, 1, 1);
    b.fillRect(x, y, 1, 1);
  }
  const made = { img, flash };
  cache.set(key, made);
  return made;
}
