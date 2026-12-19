import { pixels, type Army, type PieceType } from './sprites';
import { rnd, type Ent, type Scene } from './scene';

/** Unit direction from attacker to victim, and the spot where the attacker stands to strike. */
interface Stance {
  ux: number;
  uy: number;
  sx: number;
  sy: number;
}

type Attack = (sc: Scene, a: Ent, v: Ent, s: Stance) => Promise<void>;
type Defeat = (sc: Scene, v: Ent) => Promise<void>;

function hit(sc: Scene, v: Ent, ux: number, uy: number, power: number): Promise<void> {
  v.flash = 110;
  sc.shake = Math.max(sc.shake, power);
  sc.hitStop(power > 4 ? 110 : 40);
  sc.burst(v.x + 8, v.y + 8, 6 + power * 2, ['#ffffff', '#f6c945', '#ffb347'], 50 + power * 8, 0.35);
  const x0 = v.x;
  const y0 = v.y;
  return sc.tween(160, (p) => {
    const k = Math.sin(p * Math.PI) * (1.5 + power * 0.4);
    v.x = x0 + ux * k;
    v.y = y0 + uy * k;
  });
}

function slash(sc: Scene, x: number, y: number, radius: number, angle: number): void {
  sc.effect(150, (c, p) => {
    c.fillStyle = p < 0.5 ? '#ffffff' : '#f6c945';
    for (let i = 0; i < 9; i++) {
      const a = angle - 1.1 + i * 0.27 * (0.4 + p);
      c.fillRect(Math.round(x + Math.cos(a) * radius), Math.round(y + Math.sin(a) * radius), 2, 2);
    }
  });
}

function dust(sc: Scene, x: number, y: number, count: number): void {
  sc.burst(x, y, count, ['#efe6c8', '#c9bd94'], 26, 0.4);
}

/** One signature attack per piece type. Each ends with the victim struck and still standing. */
export const ATTACK: Record<PieceType, Attack> = {
  // Pawn: two quick jabs.
  p: async (sc, a, v, { ux, uy, sx, sy }) => {
    for (let i = 0; i < 2; i++) {
      await sc.tween(80, (p) => {
        a.x = sx + ux * 6 * p;
        a.y = sy + uy * 6 * p;
      });
      slash(sc, v.x + 8, v.y + 8, 6, Math.atan2(uy, ux) + (i ? 0.8 : -0.8));
      void hit(sc, v, ux, uy, i ? 4 : 2);
      await sc.tween(120, (p) => {
        a.x = sx + ux * 6 * (1 - p);
        a.y = sy + uy * 6 * (1 - p);
      });
      await sc.wait(60);
    }
  },
  // Knight: backs up, then charges straight through.
  n: async (sc, a, v, { ux, uy, sx, sy }) => {
    await sc.tween(220, (p) => {
      a.x = sx - ux * 7 * p;
      a.y = sy - uy * 7 * p;
      a.z = Math.sin(p * Math.PI) * 2;
    });
    dust(sc, a.x + 8, a.y + 15, 5);
    await sc.wait(140);
    const bx = a.x;
    const by = a.y;
    const ex = v.x + ux * 15;
    const ey = v.y + uy * 15;
    let struck = false;
    await sc.tween(240, (p) => {
      a.x = bx + (ex - bx) * p;
      a.y = by + (ey - by) * p;
      sc.particle(a.x + 8 - ux * 6, a.y + rnd(4, 14), -ux * 40, -uy * 40, '#ffffff', 0.18);
      if (p > 0.5 && !struck) {
        struck = true;
        void hit(sc, v, ux, uy, 5);
      }
    });
    dust(sc, a.x + 8, a.y + 15, 7);
  },
  // Bishop: gathers light at the staff, then fires a bolt.
  b: async (sc, a, v, { ux, uy }) => {
    const cols = a.army === 'hero' ? ['#86dcff', '#ffffff'] : ['#5cf2c2', '#c8ffe9'];
    await sc.tween(420, (p) => {
      a.z = 2 * p;
      const t = Math.random() * Math.PI * 2;
      sc.particle(a.x + 14 + Math.cos(t) * 9, a.y + 1 + Math.sin(t) * 9, -Math.cos(t) * 30, -Math.sin(t) * 30, cols[0]!, 0.28);
    });
    const x0 = a.x + 14;
    const y0 = a.y + 1;
    const x1 = v.x + 8;
    const y1 = v.y + 8;
    let bx = x0;
    let by = y0;
    sc.effect(240, (c) => {
      c.fillStyle = '#ffffff';
      c.fillRect(Math.round(bx) - 1, Math.round(by) - 1, 3, 3);
      c.fillStyle = cols[0]!;
      c.fillRect(Math.round(bx) - 2, Math.round(by), 5, 1);
      c.fillRect(Math.round(bx), Math.round(by) - 2, 1, 5);
    });
    await sc.tween(240, (p) => {
      bx = x0 + (x1 - x0) * p;
      by = y0 + (y1 - y0) * p;
      sc.particle(bx, by, rnd(-8, 8), rnd(-8, 8), cols[Math.floor(p * 10) % 2]!, 0.25);
    });
    sc.burst(x1, y1, 18, cols, 70, 0.45);
    await hit(sc, v, ux, uy, 5);
    await sc.tween(150, (p) => {
      a.z = 2 * (1 - p);
    });
  },
  // Rook: leaps and slams down beside the victim.
  r: async (sc, a, v, { ux, uy, sx, sy }) => {
    const ex = v.x - ux * 8;
    const ey = v.y - uy * 8;
    await sc.tween(160, (p) => {
      a.sy = 1 - 0.2 * Math.sin(p * Math.PI);
    });
    await sc.tween(380, (p) => {
      a.x = sx + (ex - sx) * p;
      a.y = sy + (ey - sy) * p;
      a.z = Math.sin(p * Math.PI) * 18;
    });
    a.z = 0;
    sc.shake = 7;
    dust(sc, a.x + 8, a.y + 15, 16);
    const cx = a.x + 8;
    const cy = a.y + 14;
    sc.effect(320, (c, p) => {
      c.fillStyle = '#ffffff';
      c.globalAlpha = 1 - p;
      const r = 4 + p * 20;
      for (let i = 0; i < 22; i++) {
        const t = (i / 22) * Math.PI * 2;
        c.fillRect(Math.round(cx + Math.cos(t) * r), Math.round(cy + Math.sin(t) * r * 0.55), 1, 1);
      }
      c.globalAlpha = 1;
    });
    void hit(sc, v, ux, uy, 6);
    await sc.tween(120, (p) => {
      v.sy = 1 - 0.55 * p;
      v.sx = 1 + 0.25 * p;
      a.sy = 1 - 0.25 * Math.sin(p * Math.PI);
    });
    a.sy = 1;
    await sc.wait(160);
  },
  // Queen: floats and calls down three strikes.
  q: async (sc, a, v) => {
    const cols = a.army === 'hero' ? ['#f6c945', '#ffffff'] : ['#5cf2c2', '#4fae56'];
    await sc.tween(260, (p) => {
      a.z = 4 * p;
    });
    for (let i = 0; i < 3; i++) {
      const pts: Array<[number, number]> = [];
      const tx = v.x + 8 + rnd(-2, 2);
      let yy = v.y - 34;
      let xx = tx + rnd(-6, 6);
      while (yy < v.y + 8) {
        pts.push([xx, yy]);
        yy += 3;
        xx += (tx - xx) * 0.3 + rnd(-3, 3);
      }
      sc.effect(120, (c, p) => {
        c.fillStyle = p < 0.5 ? '#ffffff' : cols[0]!;
        for (const [px, py] of pts) c.fillRect(Math.round(px), Math.round(py), 2, 3);
      });
      sc.burst(v.x + 8, v.y + 8, 8, cols, 60, 0.3);
      void hit(sc, v, 0, 0.6, i === 2 ? 5 : 2);
      await sc.wait(190);
    }
    await sc.tween(180, (p) => {
      a.z = 4 * (1 - p);
    });
  },
  // King: slow wind-up, one heavy swing.
  k: async (sc, a, v, { ux, uy, sx, sy }) => {
    const side = ux >= 0 ? 1 : -1;
    await sc.tween(460, (p) => {
      a.x = sx - ux * 4 * p;
      a.y = sy - uy * 4 * p;
      a.rot = -0.3 * p * side;
    });
    await sc.wait(120);
    await sc.tween(90, (p) => {
      a.x = sx - ux * 4 + ux * 11 * p;
      a.y = sy - uy * 4 + uy * 11 * p;
      a.rot = (-0.3 + 0.65 * p) * side;
    });
    slash(sc, v.x + 8, v.y + 8, 9, Math.atan2(uy, ux));
    slash(sc, v.x + 8, v.y + 8, 12, Math.atan2(uy, ux) + 0.3);
    await hit(sc, v, ux, uy, 8);
    await sc.tween(220, (p) => {
      a.rot = 0.35 * (1 - p) * side;
      a.x = sx + ux * 7 * (1 - p);
      a.y = sy + uy * 7 * (1 - p);
    });
    a.rot = 0;
  },
};

/** How each army leaves the board. Slapstick, never gory. */
export const DEFEAT: Record<Army, Defeat> = {
  // Skeletons fall apart into a pile of their own pixels.
  skel: async (sc, v) => {
    v.alpha = 0;
    for (const [px, py, colour] of pixels(v.army, v.type)) {
      sc.particle(v.x + px, v.y + py, rnd(-34, 34), rnd(-70, -15), colour, rnd(1.3, 1.7), { gravity: 260, floor: v.y + 13 + rnd(0, 3) });
    }
    await sc.wait(750);
  },
  // Heroes spin away in a puff of smoke and stars.
  hero: async (sc, v) => {
    const x0 = v.x;
    await sc.tween(520, (p) => {
      v.rot = p * Math.PI * 4;
      v.sx = v.sy = Math.max(0.05, 1 - p * 0.9);
      v.z = Math.sin(p * Math.PI) * 12;
      v.x = x0 + Math.sin(p * 9) * 1.5;
    });
    v.alpha = 0;
    sc.burst(v.x + 8, v.y + 10, 16, ['#ffffff', '#d9dcec'], 34, 0.55);
    for (let i = 0; i < 6; i++) sc.particle(v.x + 8 + rnd(-5, 5), v.y + 8, rnd(-10, 10), rnd(-38, -18), '#f6c945', rnd(0.6, 0.9), { size: 2 });
    await sc.wait(450);
  },
};

/**
 * Plays a capture: the attacker walks up, attacks, the victim is defeated, and the
 * attacker finishes standing exactly on its destination square. That is where the victim
 * stood, except for en passant, where the caller passes the square behind the pawn.
 * The chess move is already decided before this runs, so the scene can be skipped
 * without changing the game.
 */
export async function duel(sc: Scene, attacker: Ent, victim: Ent, finish?: { x: number; y: number }): Promise<void> {
  const ax = attacker.x;
  const ay = attacker.y;
  const targetX = victim.x;
  const targetY = victim.y;
  const dist = Math.hypot(targetX - ax, targetY - ay) || 1;
  const ux = (targetX - ax) / dist;
  const uy = (targetY - ay) / dist;
  const sx = targetX - ux * 15;
  const sy = targetY - uy * 15;
  attacker.idle = victim.idle = false;
  attacker.flip = ux < -0.3;

  const hops = Math.max(1, Math.round(Math.hypot(sx - ax, sy - ay) / 11));
  await sc.tween(150 * hops, (p) => {
    attacker.x = ax + (sx - ax) * p;
    attacker.y = ay + (sy - ay) * p;
    attacker.z = Math.abs(Math.sin(p * Math.PI * hops)) * 3;
  });
  attacker.z = 0;
  dust(sc, attacker.x + 8, attacker.y + 15, 4);
  await sc.wait(160);

  await ATTACK[attacker.type](sc, attacker, victim, { ux, uy, sx, sy });
  await DEFEAT[victim.army](sc, victim);
  victim.alpha = 0;

  for (let i = 0; i < 2; i++) {
    await sc.tween(230, (p) => {
      attacker.z = Math.sin(p * Math.PI) * 5;
    });
  }
  const endX = finish?.x ?? targetX;
  const endY = finish?.y ?? targetY;
  const mx = attacker.x;
  const my = attacker.y;
  await sc.tween(300, (p) => {
    attacker.x = mx + (endX - mx) * p;
    attacker.y = my + (endY - my) * p;
    attacker.z = Math.sin(p * Math.PI) * 3;
  });
  attacker.x = endX;
  attacker.y = endY;
  attacker.z = 0;
  attacker.rot = 0;
  attacker.sx = attacker.sy = 1;
  attacker.flip = false;
  attacker.idle = true;
}
