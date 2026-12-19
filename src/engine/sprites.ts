/** Pixel art for every piece, stored as text grids: 16 rows of 16 characters, one palette key per pixel. */
export type Army = 'hero' | 'skel';
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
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

export type Pixel = [x: number, y: number, colour: string];

/** The coloured pixels of a sprite. Pure data, so it also runs outside a browser. */
export function pixels(army: Army, type: PieceType): Pixel[] {
  const rows = ART[army][type];
  const out: Pixel[] = [];
  for (let y = 0; y < SPRITE_SIZE; y++) {
    for (let x = 0; x < SPRITE_SIZE; x++) {
      const key = rows[y]?.[x];
      if (!key || key === '.') continue;
      const colour = PALETTE[key];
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

export function sprite(army: Army, type: PieceType): Sprite {
  const key = army + type;
  const hit = cache.get(key);
  if (hit) return hit;
  const img = document.createElement('canvas');
  const flash = document.createElement('canvas');
  img.width = img.height = flash.width = flash.height = SPRITE_SIZE;
  const a = img.getContext('2d')!;
  const b = flash.getContext('2d')!;
  b.fillStyle = '#ffffff';
  for (const [x, y, colour] of pixels(army, type)) {
    a.fillStyle = colour;
    a.fillRect(x, y, 1, 1);
    b.fillRect(x, y, 1, 1);
  }
  const made = { img, flash };
  cache.set(key, made);
  return made;
}
