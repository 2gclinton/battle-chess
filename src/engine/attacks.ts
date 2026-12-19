import { dust, fly, glide, hit, ring, shadow, shape, slash, type Attack } from './fx';
import { rnd, type Ent, type Scene } from './scene';
import type { PieceType } from './sprites';

/**
 * Three more attacks for every piece type, on top of the first one in duel.ts.
 * Rules for an attack: it starts with the attacker at the strike spot beside the victim,
 * it never removes the victim (the defeat scene does that), and it leaves the attacker
 * upright and visible. The duel then walks the attacker onto its square.
 */

const mid = (e: Ent): [number, number] => [e.x + 8, e.y + 8];
const STAR = ['#f6c945', '#ffffff'];

function star(c: CanvasRenderingContext2D, x: number, y: number, colour = '#f6c945'): void {
  c.fillStyle = colour;
  c.fillRect(x - 2, y, 5, 1);
  c.fillRect(x, y - 2, 1, 5);
  c.fillStyle = '#ffffff';
  c.fillRect(x, y, 1, 1);
}

/** Makes the victim sway as if dizzy, then stand straight again. */
async function wobble(sc: Scene, v: Ent, ms: number, swing = 0.25): Promise<void> {
  await sc.tween(ms, (p) => {
    v.rot = Math.sin(p * Math.PI * 4) * swing * (1 - p);
  });
  v.rot = 0;
}

const PAWN: Record<string, Attack> = {
  // Bounces on the victim's head like a pogo stick, flattening it a little more each time.
  pogo: async (sc, a, v, { sx, sy }) => {
    const x0 = a.x;
    const y0 = a.y;
    await sc.tween(260, (p) => {
      a.x = x0 + (v.x - x0) * p;
      a.y = y0 + (v.y - y0) * p;
      a.z = Math.sin(p * Math.PI) * 12 + 9 * p;
    });
    for (let i = 0; i < 3; i++) {
      const perch = 9 - (i + 1) * 2;
      shape(v, 1 + 0.12 * (i + 1), 1 - 0.22 * (i + 1));
      shape(a, 1.2, 0.8);
      void hit(sc, v, 0, 0, 2 + i * 2);
      dust(sc, v.x + 8, v.y + 15, 4 + i * 3);
      await sc.tween(230 + i * 40, (p) => {
        a.z = perch + Math.sin(p * Math.PI) * (10 + i * 5);
        const squash = p < 0.15 ? 0.8 + p * 1.3 : 1;
        shape(a, 2 - squash, squash);
      });
    }
    shape(a, 1, 1);
    await glide(sc, a, sx, sy, 240, 8);
  },
  // Stretches back like a rubber band, pings straight through the victim and boomerangs home.
  slingshot: async (sc, a, v, { ux, uy, sx, sy }) => {
    const band = { on: true };
    sc.effect(560, (c) => {
      if (!band.on) return;
      c.fillStyle = '#f6f3e8';
      for (let i = 0; i <= 6; i++) c.fillRect(Math.round(sx + 8 + (a.x - sx) * (i / 6)), Math.round(sy + 10 + (a.y - sy) * (i / 6)), 1, 1);
    });
    await sc.tween(380, (p) => {
      a.x = sx - ux * 11 * p;
      a.y = sy - uy * 11 * p;
      shape(a, 1 + 0.5 * p * Math.abs(ux), 1 + 0.5 * p * Math.abs(uy));
    });
    await sc.tween(160, (p) => {
      a.x = sx - ux * 11 + Math.sin(p * 40) * 0.6;
    });
    band.on = false;
    shape(a, 1, 1);
    const bx = a.x;
    const by = a.y;
    const ex = v.x + ux * 16;
    const ey = v.y + uy * 16;
    let struck = false;
    await sc.tween(130, (p) => {
      a.x = bx + (ex - bx) * p;
      a.y = by + (ey - by) * p;
      sc.particle(a.x + 8, a.y + rnd(3, 13), -ux * 50, -uy * 50, '#ffffff', 0.2);
      if (p > 0.5 && !struck) {
        struck = true;
        void hit(sc, v, ux, uy, 6);
      }
    });
    await glide(sc, a, sx, sy, 300, 9, (p) => {
      a.rot = p * Math.PI * 2;
    });
    a.rot = 0;
    void wobble(sc, v, 300);
    await sc.wait(200);
  },
  // Lobs a cream pie.
  pie: async (sc, a, v, { ux }) => {
    const side = ux >= 0 ? 1 : -1;
    await sc.tween(240, (p) => {
      a.rot = -0.35 * p * side;
      a.z = Math.sin(p * Math.PI) * 2;
    });
    a.rot = 0.2 * side;
    const [tx, ty] = mid(v);
    await fly(sc, [a.x + 8, a.y + 2], [tx, ty - 3], 420, 18, (c, x, y) => {
      c.fillStyle = '#c08a62';
      c.fillRect(x - 3, y + 1, 7, 2);
      c.fillStyle = '#ffffff';
      c.fillRect(x - 2, y - 1, 5, 2);
      c.fillRect(x - 1, y - 2, 3, 1);
    });
    a.rot = 0;
    sc.burst(tx, ty - 3, 28, ['#ffffff', '#fbf8ee', '#f0c8a0'], 55, 0.6, { gravity: 120 });
    sc.effect(900, (c, p) => {
      c.fillStyle = '#ffffff';
      c.fillRect(Math.round(v.x) + 4, Math.round(v.y) + 2, 8, 5);
      c.fillRect(Math.round(v.x) + 5, Math.round(v.y) + 1, 6, 7);
      c.fillRect(Math.round(v.x) + 5, Math.round(v.y) + 7, 1, Math.round(p * 6));
      c.fillRect(Math.round(v.x) + 10, Math.round(v.y) + 7, 1, Math.round(p * 4));
    });
    void hit(sc, v, ux, 0, 3);
    for (let i = 0; i < 2; i++) {
      await sc.tween(170, (p) => {
        a.z = Math.sin(p * Math.PI) * 4;
      });
    }
    await wobble(sc, v, 520, 0.3);
  },
};

const KNIGHT: Record<string, Attack> = {
  // Spins like a top and drills through the victim in a spiral.
  tornado: async (sc, a, v, { ux, uy, sx, sy }) => {
    await sc.tween(420, (p) => {
      a.rot = p * p * Math.PI * 6;
      const t = Math.random() * Math.PI * 2;
      sc.particle(a.x + 8 + Math.cos(t) * 8, a.y + 14, Math.cos(t) * 20, -10, '#efe6c8', 0.3);
    });
    const ex = v.x + ux * 15;
    const ey = v.y + uy * 15;
    let hits = 0;
    await sc.tween(760, (p) => {
      const sway = Math.sin(p * Math.PI * 4) * 5;
      a.x = sx + (ex - sx) * p - uy * sway;
      a.y = sy + (ey - sy) * p + ux * sway;
      a.rot = Math.PI * 6 + p * Math.PI * 10;
      sc.particle(a.x + 8 + rnd(-6, 6), a.y + 14, rnd(-25, 25), rnd(-25, -5), '#efe6c8', 0.35);
      if (p > 0.3 + hits * 0.15 && hits < 3) {
        void hit(sc, v, ux, uy, 2 + hits * 2);
        hits++;
      }
      if (hits) v.rot = p * Math.PI * 4;
    });
    a.rot = 0;
    v.rot = 0;
    await wobble(sc, a, 320, 0.2);
  },
  // Leaps clean out of sight and comes back down like a meteor.
  meteor: async (sc, a, v, { ux, uy }) => {
    await sc.tween(150, (p) => shape(a, 1 + 0.2 * p, 1 - 0.3 * p));
    shape(a, 0.8, 1.3);
    dust(sc, a.x + 8, a.y + 15, 8);
    await sc.tween(260, (p) => {
      a.z = p * p * 150;
    });
    a.x = v.x - ux * 5;
    a.y = v.y - uy * 5;
    shadow(sc, v.x + 8, v.y + 15, 640);
    await sc.tween(520, () => {
      sc.particle(v.x + 8 + rnd(-3, 3), v.y - 40 + rnd(0, 20), 0, 90, '#ffb347', 0.15);
    });
    shape(a, 1, 1);
    await sc.tween(120, (p) => {
      a.z = 150 * (1 - p);
      sc.particle(a.x + 8 + rnd(-3, 3), a.y - a.z, rnd(-10, 10), -60, p > 0.5 ? '#f6c945' : '#e8362b', 0.3);
    });
    a.z = 0;
    sc.shake = 9;
    ring(sc, a.x + 8, a.y + 14, 26, '#ffb347');
    dust(sc, a.x + 8, a.y + 15, 22);
    shape(v, 1.35, 0.4);
    void hit(sc, v, ux, uy, 8);
    await sc.tween(200, (p) => shape(a, 1 + 0.3 * Math.sin(p * Math.PI), 1 - 0.3 * Math.sin(p * Math.PI)));
    shape(a, 1, 1);
    await sc.wait(180);
  },
  // Strikes from six sides faster than the eye, then waits for the hits to land.
  blur: async (sc, a, v, { sx, sy }) => {
    for (let i = 0; i < 6; i++) {
      const t = (i * 2.4 + 0.5) % (Math.PI * 2);
      sc.burst(a.x + 8, a.y + 8, 5, ['#ffffff', '#d9dcec'], 30, 0.2);
      a.x = v.x + Math.cos(t) * 13;
      a.y = v.y + Math.sin(t) * 11;
      a.flip = Math.cos(t) > 0;
      slash(sc, v.x + 8, v.y + 8, 7, t + Math.PI);
      v.flash = 60;
      await sc.wait(85);
    }
    sc.burst(a.x + 8, a.y + 8, 5, ['#ffffff', '#d9dcec'], 30, 0.2);
    a.x = sx;
    a.y = sy;
    a.flip = v.x < sx;
    await sc.wait(380);
    for (let i = 0; i < 3; i++) {
      slash(sc, v.x + 8, v.y + 8, 6 + i * 3, i * 2.1);
      void hit(sc, v, 0, 0, 2 + i * 3);
      await sc.wait(90);
    }
    await sc.wait(160);
  },
};

const BISHOP: Record<string, Attack> = {
  // Charges up, then fires a beam that runs clear off the board.
  beam: async (sc, a, v, { ux, uy }) => {
    const cols = a.army === 'hero' ? ['#86dcff', '#ffffff'] : ['#5cf2c2', '#c8ffe9'];
    const x0 = a.x + 14;
    const y0 = a.y + 1;
    await sc.tween(520, (p) => {
      a.z = 2 * p;
      const t = Math.random() * Math.PI * 2;
      const r = 12 - p * 6;
      sc.particle(x0 + Math.cos(t) * r, y0 - 2 * p + Math.sin(t) * r, -Math.cos(t) * 35, -Math.sin(t) * 35, cols[0]!, 0.25);
    });
    const [tx, ty] = mid(v);
    const len = Math.hypot(tx - x0, ty - y0) || 1;
    const bx = (tx - x0) / len;
    const by = (ty - y0) / len;
    sc.effect(520, (c, p) => {
      const width = p < 0.15 ? 1 : p > 0.8 ? 1 : 3 + Math.round(Math.sin(p * 60));
      for (let t = 0; t < 220; t += 2) {
        const x = Math.round(x0 + bx * t);
        const y = Math.round(y0 - 2 + by * t);
        c.fillStyle = cols[0]!;
        c.fillRect(x - width, y - width, width * 2 + 1, width * 2 + 1);
        c.fillStyle = '#ffffff';
        c.fillRect(x - 1, y - 1, 2, 2);
      }
    });
    void hit(sc, v, ux, uy, 6);
    await sc.tween(520, (p) => {
      sc.shake = Math.max(sc.shake, 3);
      if (Math.floor(p * 10) % 2 === 0) v.flash = 60;
      sc.particle(tx + rnd(-5, 5), ty + rnd(-5, 5), bx * 60 + rnd(-20, 20), by * 60 + rnd(-20, 20), cols[Math.floor(p * 20) % 2]!, 0.3);
    });
    await sc.tween(160, (p) => {
      a.z = 2 * (1 - p);
    });
  },
  // Lifts the victim high into the air, spins it and lets go.
  levitate: async (sc, a, v) => {
    const cols = a.army === 'hero' ? ['#86dcff', '#ffffff'] : ['#5cf2c2', '#c8ffe9'];
    const sparkle = (): void => {
      const t = Math.random() * Math.PI * 2;
      sc.particle(v.x + 8 + Math.cos(t) * 9, v.y + 8 - v.z + Math.sin(t) * 9, 0, -14, cols[Math.random() < 0.5 ? 0 : 1]!, 0.35);
    };
    await sc.tween(650, (p) => {
      a.z = 3 * p;
      v.z = 24 * p * p;
      v.rot = Math.sin(p * 18) * 0.12;
      sparkle();
    });
    await sc.tween(560, (p) => {
      v.rot = p * Math.PI * 4;
      v.z = 24 + Math.sin(p * Math.PI * 3) * 2;
      sparkle();
    });
    v.rot = 0;
    await sc.wait(140);
    await sc.tween(130, (p) => {
      v.z = 24 * (1 - p * p);
    });
    v.z = 0;
    sc.shake = 6;
    dust(sc, v.x + 8, v.y + 15, 16);
    ring(sc, v.x + 8, v.y + 14, 16);
    shape(v, 1.3, 0.6);
    void hit(sc, v, 0, 0, 6);
    await sc.tween(260, (p) => {
      v.z = Math.sin(p * Math.PI) * 5;
      a.z = 3 * (1 - p);
    });
    v.z = 0;
    shape(v, 1, 1);
  },
  // Shrinks the victim to a quarter of its size and watches it panic.
  shrink: async (sc, a, v, { ux }) => {
    const cols = a.army === 'hero' ? ['#ff9de1', '#ffffff'] : ['#b98cff', '#e6d8ff'];
    await sc.tween(260, (p) => {
      a.z = 2 * Math.sin(p * Math.PI);
    });
    await fly(sc, [a.x + 14, a.y + 1], mid(v), 200, 0, (c, x, y, p) => {
      c.fillStyle = cols[Math.floor(p * 8) % 2]!;
      c.fillRect(x - 2, y - 2, 4, 4);
    });
    sc.burst(v.x + 8, v.y + 8, 20, cols, 60, 0.45);
    v.flash = 110;
    await sc.tween(260, (p) => {
      const s = 1 - 0.65 * p + Math.sin(p * Math.PI) * 0.2;
      shape(v, s, s);
    });
    const home = v.x;
    await sc.tween(900, (p) => {
      v.x = home + Math.sin(p * Math.PI * 4) * 6;
      v.z = Math.abs(Math.sin(p * Math.PI * 8)) * 4;
      v.flip = Math.cos(p * Math.PI * 4) < 0;
    });
    v.x = home;
    v.z = 0;
    v.flip = false;
    await fly(sc, [a.x + 8, a.y - 2], [v.x + 8, v.y + 10], 260, 14, (c, x, y) => star(c, x, y));
    void hit(sc, v, ux, 0, 4);
    await sc.tween(180, (p) => {
      const s = 0.35 + 0.65 * p + Math.sin(p * Math.PI) * 0.25;
      shape(v, s, s);
    });
    shape(v, 1, 1);
  },
};

const ROOK: Record<string, Attack> = {
  // Fires itself across the gap like a cannonball.
  cannonball: async (sc, a, v, { ux, uy, sx, sy }) => {
    await sc.tween(260, (p) => {
      a.x = sx - ux * 5 * p;
      a.y = sy - uy * 5 * p;
      shape(a, 1 + 0.25 * p, 1 - 0.3 * p);
    });
    sc.burst(a.x + 8 - ux * 8, a.y + 8 - uy * 8, 18, ['#d9dcec', '#8b8fa8', '#ffffff'], 45, 0.6);
    sc.shake = 4;
    shape(a, 1, 1);
    const bx = a.x;
    const by = a.y;
    const ex = v.x - ux * 3;
    const ey = v.y - uy * 3;
    await sc.tween(170, (p) => {
      a.x = bx + (ex - bx) * p;
      a.y = by + (ey - by) * p;
      a.rot = p * Math.PI * 4;
      a.z = 3;
      sc.particle(a.x + 8, a.y + 8, -ux * 30 + rnd(-10, 10), -uy * 30 + rnd(-10, 10), '#8b8fa8', 0.35, { size: 2 });
    });
    void hit(sc, v, ux, uy, 7);
    const vx = v.x;
    const vy = v.y;
    void sc.tween(300, (p) => {
      v.x = vx + ux * 4 * Math.sin(p * Math.PI);
      v.y = vy + uy * 4 * Math.sin(p * Math.PI);
      v.rot = Math.sin(p * Math.PI * 2) * 0.4;
    });
    await glide(sc, a, sx, sy, 360, 12, (p) => {
      a.rot = Math.PI * 4 + p * Math.PI * 2;
    });
    a.rot = 0;
    v.rot = 0;
    dust(sc, a.x + 8, a.y + 15, 8);
    await sc.wait(120);
  },
  // Calls down a wall, one brick at a time.
  bricks: async (sc, a, v) => {
    const landed: Array<[number, number]> = [];
    const pile = { up: true };
    const brick = (c: CanvasRenderingContext2D, x: number, y: number): void => {
      c.fillStyle = '#7a3324';
      c.fillRect(x - 5, y - 2, 10, 5);
      c.fillStyle = '#b5533c';
      c.fillRect(x - 4, y - 1, 8, 3);
      c.fillStyle = '#d98a6a';
      c.fillRect(x - 4, y - 1, 8, 1);
    };
    sc.effect(2400, (c) => {
      if (pile.up) for (const [x, y] of landed) brick(c, x, y);
    });
    for (let i = 0; i < 4; i++) {
      void sc.tween(140, (p) => {
        a.z = Math.sin(p * Math.PI) * 3;
      });
      const x = Math.round(v.x + 8 + (i % 2 ? 3 : -3));
      const y = Math.round(v.y + 4 - i * 3);
      shadow(sc, v.x + 8, v.y + 15, 200, 5);
      await fly(sc, [x, y - 70], [x, y], 200, 0, brick);
      landed.push([x, y]);
      shape(v, 1 + 0.08 * (i + 1), 1 - 0.17 * (i + 1));
      dust(sc, v.x + 8, v.y + 15, 4 + i * 2);
      void hit(sc, v, 0, 0, 2 + i * 2);
      await sc.wait(i === 3 ? 380 : 110);
    }
    pile.up = false;
    for (const [x, y] of landed) sc.burst(x, y, 8, ['#b5533c', '#7a3324', '#d98a6a'], 50, 0.6, { gravity: 200 });
    await sc.wait(200);
  },
  // Rolls right over the victim like a steamroller.
  steamroller: async (sc, a, v, { ux, uy, sx, sy }) => {
    const side = ux >= 0 ? 1 : -1;
    const ex = v.x + ux * 15;
    const ey = v.y + uy * 15;
    let flat = false;
    await sc.tween(180, (p) => {
      a.x = sx - ux * 4 * p;
      a.y = sy - uy * 4 * p;
    });
    const bx = a.x;
    const by = a.y;
    await sc.tween(900, (p) => {
      a.x = bx + (ex - bx) * p;
      a.y = by + (ey - by) * p;
      a.rot = p * Math.PI * 4 * side;
      if (Math.random() < 0.5) sc.particle(a.x + 8, a.y + 15, rnd(-12, 12), rnd(-18, -4), '#efe6c8', 0.35);
      if (p > 0.45 && !flat) {
        flat = true;
        shape(v, 1.45, 0.15);
        sc.shake = 5;
        void hit(sc, v, 0, 0, 5);
      }
    });
    a.rot = 0;
    dust(sc, a.x + 8, a.y + 15, 8);
    await sc.wait(260);
  },
};

const QUEEN: Record<string, Attack> = {
  // Eight stars circle her, then dive at the victim one after another.
  stars: async (sc, a, v) => {
    const cols = a.army === 'hero' ? '#f6c945' : '#5cf2c2';
    const waiting = new Set([0, 1, 2, 3, 4, 5, 6, 7]);
    const spot = (i: number): [number, number] => {
      const t = sc.time * 5 + (i / 8) * Math.PI * 2;
      return [Math.round(a.x + 8 + Math.cos(t) * 13), Math.round(a.y + 6 - a.z + Math.sin(t) * 8)];
    };
    sc.effect(1700, (c) => {
      for (const i of waiting) star(c, ...spot(i), cols);
    });
    await sc.tween(620, (p) => {
      a.z = 4 * p;
    });
    for (let i = 0; i < 8; i++) {
      const from = spot(i);
      waiting.delete(i);
      void fly(sc, from, mid(v), 170, 5, (c, x, y) => star(c, x, y, cols)).then(() => {
        sc.burst(v.x + 8, v.y + 8, 5, [cols, '#ffffff'], 45, 0.3);
        void hit(sc, v, 0, 0, i === 7 ? 6 : 1);
      });
      await sc.wait(95);
    }
    await sc.wait(260);
    await sc.tween(180, (p) => {
      a.z = 4 * (1 - p);
    });
  },
  // Vanishes and strikes from four corners before the victim can turn round.
  blink: async (sc, a, v, { sx, sy }) => {
    const puff = (): void => sc.burst(a.x + 8, a.y + 8, 10, ['#ffffff', a.army === 'hero' ? '#d9a8ff' : '#5cf2c2'], 35, 0.35);
    for (let i = 0; i < 4; i++) {
      puff();
      a.alpha = 0;
      await sc.wait(110);
      const dx = i % 2 ? 12 : -12;
      const dy = i < 2 ? -10 : 10;
      a.x = v.x + dx;
      a.y = v.y + dy;
      a.flip = dx > 0;
      a.alpha = 1;
      puff();
      slash(sc, v.x + 8, v.y + 8, 8, Math.atan2(-dy, -dx));
      void hit(sc, v, -dx / 16, -dy / 16, 2);
      await sc.wait(150);
    }
    puff();
    a.alpha = 0;
    await sc.wait(140);
    a.x = sx;
    a.y = sy;
    a.flip = v.x < sx;
    a.alpha = 1;
    puff();
    await sc.wait(300);
    for (let i = 0; i < 4; i++) slash(sc, v.x + 8, v.y + 8, 9, i * 1.57 + 0.4);
    await hit(sc, v, 0, 0, 7);
    await sc.wait(120);
  },
  // Grows a small sun over the victim and drops it.
  sun: async (sc, a, v) => {
    const cols = a.army === 'hero' ? ['#f6c945', '#ffb347', '#ffffff'] : ['#5cf2c2', '#4fae56', '#ffffff'];
    const orb = { x: v.x + 8, y: v.y - 22, r: 1, on: true };
    sc.effect(1300, (c) => {
      if (!orb.on) return;
      const r = Math.round(orb.r);
      for (let dy = -r; dy <= r; dy++) {
        const w = Math.round(Math.sqrt(r * r - dy * dy));
        c.fillStyle = Math.abs(dy) > r * 0.6 ? cols[1]! : cols[0]!;
        c.fillRect(Math.round(orb.x) - w, Math.round(orb.y) + dy, w * 2 + 1, 1);
      }
      c.fillStyle = cols[2]!;
      c.fillRect(Math.round(orb.x) - 1, Math.round(orb.y) - Math.max(1, r - 3), 2, 2);
    });
    await sc.tween(900, (p) => {
      a.z = 5 * Math.min(1, p * 3);
      orb.r = 1 + 9 * p;
      shape(v, 1 - 0.15 * p, 1 + 0.3 * p);
      v.z = 3 * p;
      const t = Math.random() * Math.PI * 2;
      sc.particle(orb.x + Math.cos(t) * 18, orb.y + Math.sin(t) * 18, -Math.cos(t) * 45, -Math.sin(t) * 45, cols[Math.random() < 0.5 ? 0 : 1]!, 0.3);
    });
    await sc.wait(160);
    const top = orb.y;
    await sc.tween(110, (p) => {
      orb.y = top + (v.y + 6 - top) * p;
    });
    orb.on = false;
    shape(v, 1, 1);
    v.z = 0;
    sc.shake = 9;
    sc.burst(v.x + 8, v.y + 8, 44, cols, 95, 0.7);
    ring(sc, v.x + 8, v.y + 14, 28, cols[0]!);
    void hit(sc, v, 0, 0, 8);
    await sc.tween(240, (p) => {
      a.z = 5 * (1 - p);
    });
    await sc.wait(120);
  },
};

const KING: Record<string, Attack> = {
  // Throws his crown like a boomerang. Twice.
  crown: async (sc, a, v, { ux, uy }) => {
    const side = ux >= 0 ? 1 : -1;
    const crown = (c: CanvasRenderingContext2D, x: number, y: number, p: number): void => {
      const turn = Math.floor(p * 12) % 2;
      c.fillStyle = a.army === 'hero' ? '#f6c945' : '#9aa0b5';
      c.fillRect(x - 3, y, 7, 2);
      c.fillRect(x - 3 + turn, y - 2, 1, 2);
      c.fillRect(x, y - 2 - turn, 1, 2);
      c.fillRect(x + 3 - turn, y - 2, 1, 2);
      c.fillStyle = '#e8362b';
      c.fillRect(x, y, 1, 1);
    };
    for (let i = 0; i < 2; i++) {
      await sc.tween(200, (p) => {
        a.rot = -0.3 * p * side;
      });
      a.rot = 0.2 * side;
      const hand: [number, number] = [a.x + 8, a.y + 1];
      await fly(sc, hand, mid(v), 220 - i * 50, 6, crown);
      slash(sc, v.x + 8, v.y + 8, 7, Math.atan2(uy, ux));
      void hit(sc, v, ux, uy, 3 + i * 4);
      await fly(sc, mid(v), hand, 260 - i * 50, -8, crown);
      a.rot = 0;
      sc.burst(hand[0], hand[1], 5, STAR, 25, 0.3);
      await sc.tween(140, (p) => {
        a.z = Math.sin(p * Math.PI) * 3;
      });
    }
    await sc.wait(100);
  },
  // Takes a long run-up in the air and belly flops.
  bellyflop: async (sc, a, v, { ux, sx, sy }) => {
    const side = ux >= 0 ? 1 : -1;
    await sc.tween(200, (p) => shape(a, 1 + 0.2 * p, 1 - 0.25 * p));
    shape(a, 1, 1);
    shadow(sc, v.x + 8, v.y + 15, 700, 9);
    const x0 = a.x;
    const y0 = a.y;
    await sc.tween(700, (p) => {
      a.x = x0 + (v.x - x0) * p;
      a.y = y0 + (v.y - y0) * p;
      a.z = Math.sin(p * Math.PI) * 34 + 3 * p;
      a.rot = Math.min(1, p * 1.6) * 1.5 * side;
    });
    a.rot = 0;
    a.z = 2;
    shape(a, 1.6, 0.45);
    shape(v, 1.5, 0.18);
    sc.shake = 10;
    ring(sc, v.x + 8, v.y + 14, 28);
    dust(sc, v.x + 8, v.y + 15, 26);
    void hit(sc, v, 0, 0, 8);
    await sc.wait(480);
    await sc.tween(180, (p) => shape(a, 1.6 - 0.6 * p, 0.45 + 0.55 * p));
    shape(a, 1, 1);
    a.z = 0;
    await glide(sc, a, sx, sy, 260, 7);
  },
  // Points, and a giant boot comes down from the sky.
  boot: async (sc, a, v, { ux }) => {
    const side = ux >= 0 ? 1 : -1;
    const trim = a.army === 'hero' ? '#f6c945' : '#5cf2c2';
    const boot = { y: v.y - 110, on: true };
    await sc.tween(260, (p) => {
      a.rot = 0.25 * p * side;
      a.z = Math.sin(p * Math.PI) * 3;
    });
    shadow(sc, v.x + 8, v.y + 15, 520, 11);
    await sc.wait(420);
    sc.effect(1100, (c) => {
      if (!boot.on) return;
      const x = Math.round(v.x) - 3;
      const y = Math.round(boot.y);
      c.fillStyle = '#4a2c18';
      c.fillRect(x + 6, y - 60, 12, 62);
      c.fillRect(x, y, 22, 12);
      c.fillStyle = '#7a4a2a';
      c.fillRect(x + 7, y - 60, 10, 62);
      c.fillRect(x + 1, y + 1, 20, 8);
      c.fillStyle = trim;
      c.fillRect(x + 6, y - 4, 12, 2);
      c.fillStyle = '#14142a';
      c.fillRect(x, y + 10, 22, 2);
    });
    const top = boot.y;
    const ground = v.y + 4;
    await sc.tween(150, (p) => {
      boot.y = top + (ground - top) * p * p;
    });
    shape(v, 1.5, 0.15);
    sc.shake = 11;
    ring(sc, v.x + 8, v.y + 14, 30);
    dust(sc, v.x + 8, v.y + 15, 28);
    void hit(sc, v, 0, 0, 8);
    await sc.wait(420);
    await sc.tween(300, (p) => {
      boot.y = ground + (top - ground) * p * p;
      a.rot = 0.25 * (1 - p) * side;
    });
    boot.on = false;
    a.rot = 0;
    await sc.wait(100);
  },
};

const named = (names: Record<string, string>, set: Record<string, Attack>): Array<{ name: string; run: Attack }> =>
  Object.entries(names).map(([key, name]) => ({ name, run: set[key]! }));

export const MORE_ATTACKS: Record<PieceType, Array<{ name: string; run: Attack }>> = {
  p: named({ pogo: 'Pogo stomp', slingshot: 'Slingshot', pie: 'Cream pie' }, PAWN),
  n: named({ tornado: 'Tornado drill', meteor: 'Meteor leap', blur: 'Six-way blur' }, KNIGHT),
  b: named({ beam: 'Mega beam', levitate: 'Lift and drop', shrink: 'Shrink ray' }, BISHOP),
  r: named({ cannonball: 'Cannonball', bricks: 'Brick rain', steamroller: 'Steamroller' }, ROOK),
  q: named({ stars: 'Star storm', blink: 'Blink strike', sun: 'Pocket sun' }, QUEEN),
  k: named({ crown: 'Crown boomerang', bellyflop: 'Belly flop', boot: 'Giant boot' }, KING),
};
