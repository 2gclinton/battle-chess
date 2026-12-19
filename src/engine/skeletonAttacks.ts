import { dust, fly, glide, hit, ring, shadow, shape, type Attack } from './fx';
import { rnd, type Ent, type Scene } from './scene';
import { pixels, type PieceType } from './sprites';

/**
 * The skeleton army's own attacks: four for every piece type, none shared with the heroes.
 * Same rules as the heroes' attacks: start at the strike spot, never remove the victim,
 * and leave the attacker upright and visible.
 */

type Ctx = CanvasRenderingContext2D;
const BONE = '#ece6cf';
const SHADE = '#b0a888';
const GLOW = '#5cf2c2';
const MOSS = '#4fae56';
const DARK = '#14142a';
const mid = (e: Ent): [number, number] => [e.x + 8, e.y + 8];
const facing = (ux: number): number => (ux >= 0 ? 1 : -1);

function box(c: Ctx, colour: string, x: number, y: number, w: number, h: number): void {
  c.fillStyle = colour;
  c.fillRect(Math.round(x), Math.round(y), w, h);
}

function skull(c: Ctx, x: number, y: number, tipped = false): void {
  box(c, BONE, x - 3, y - 3, 6, 5);
  box(c, BONE, x - 2, y + 2, 4, 1);
  box(c, DARK, tipped ? x - 2 : x - 2, tipped ? y : y - 2, 1, 2);
  box(c, DARK, tipped ? x + 1 : x + 1, tipped ? y : y - 2, 1, 2);
}

function bone(c: Ctx, x: number, y: number, upright: boolean): void {
  if (upright) {
    box(c, BONE, x, y - 3, 1, 7);
    box(c, BONE, x - 1, y - 3, 3, 1);
    box(c, BONE, x - 1, y + 3, 3, 1);
  } else {
    box(c, BONE, x - 3, y, 7, 1);
    box(c, BONE, x - 3, y - 1, 1, 3);
    box(c, BONE, x + 3, y - 1, 1, 3);
  }
}

function bat(c: Ctx, x: number, y: number, up: boolean): void {
  box(c, '#5a2f8a', x - 1, y - 1, 3, 3);
  box(c, '#9a5bd8', x - 4, up ? y - 3 : y, 3, 2);
  box(c, '#9a5bd8', x + 2, up ? y - 3 : y, 3, 2);
  box(c, '#dc4a3f', x - 1, y - 1, 1, 1);
  box(c, '#dc4a3f', x + 1, y - 1, 1, 1);
}

function spook(c: Ctx, x: number, y: number, wave: boolean): void {
  box(c, '#ffffff', x - 3, y - 4, 7, 7);
  box(c, '#ffffff', x - 2, y - 5, 5, 1);
  box(c, '#ffffff', wave ? x - 3 : x - 2, y + 3, 2, 1);
  box(c, '#ffffff', wave ? x + 1 : x + 2, y + 3, 2, 1);
  box(c, DARK, x - 2, y - 2, 1, 2);
  box(c, DARK, x + 1, y - 2, 1, 2);
}

/** Draws a see-through copy of a piece, for phantoms and souls. */
function phantom(c: Ctx, e: Ent, x: number, y: number, alpha: number, tint?: string): void {
  c.globalAlpha = alpha;
  for (const [px, py, colour] of pixels(e.army, e.type)) box(c, tint ?? colour, x + px, y + py, 1, 1);
  c.globalAlpha = 1;
}

async function hop(sc: Scene, e: Ent, height = 4, ms = 170): Promise<void> {
  await sc.tween(ms, (p) => {
    e.z = Math.sin(p * Math.PI) * height;
  });
  e.z = 0;
}

async function wobble(sc: Scene, v: Ent, ms: number, swing = 0.25): Promise<void> {
  await sc.tween(ms, (p) => {
    v.rot = Math.sin(p * Math.PI * 4) * swing * (1 - p);
  });
  v.rot = 0;
}

/** Shakes the victim on the spot and puts it back exactly where it stood. */
async function shiver(sc: Scene, v: Ent, ms: number, reach = 1.5): Promise<void> {
  const x0 = v.x;
  await sc.tween(ms, (p) => {
    v.x = x0 + Math.sin(p * ms * 0.09) * reach;
  });
  v.x = x0;
}

const PAWN: Record<string, Attack> = {
  // Takes off its own skull and bowls it. The victim goes over like a pin.
  bowl: async (sc, a, v, { ux, uy, sx, sy }) => {
    const side = facing(ux);
    await sc.tween(300, (p) => {
      a.x = sx - ux * 6 * p;
      a.y = sy - uy * 6 * p;
      a.rot = -0.3 * p * side;
    });
    await sc.tween(120, (p) => {
      a.x = sx - ux * 6 * (1 - p);
      a.y = sy - uy * 6 * (1 - p);
      a.rot = (-0.3 + 0.6 * p) * side;
    });
    await fly(sc, [a.x + 8, a.y + 12], [v.x + 8, v.y + 12], 340, 0, (c, x, y, p) => {
      skull(c, x, y, Math.floor(p * 8) % 2 === 1);
      if (Math.random() < 0.4) sc.particle(x, y + 3, rnd(-8, 8), -10, '#efe6c8', 0.25);
    });
    a.rot = 0;
    void hit(sc, v, ux, uy, 6);
    const x0 = v.x;
    const y0 = v.y;
    void hop(sc, a, 5);
    await sc.tween(640, (p) => {
      v.z = Math.sin(p * Math.PI) * 14;
      v.rot = p * Math.PI * 4 * side;
      v.x = x0 + ux * 5 * Math.sin(p * Math.PI);
      v.y = y0 + uy * 5 * Math.sin(p * Math.PI);
    });
    v.rot = 0;
    v.z = 0;
    v.x = x0;
    v.y = y0;
    dust(sc, v.x + 8, v.y + 15, 12);
    await hop(sc, a, 5);
  },
  // Swells to three times its size and shouts. The victim jumps out of its skin.
  boo: async (sc, a, v, { ux, uy }) => {
    await sc.tween(360, (p) => shape(a, 1 - 0.25 * p, 1 - 0.25 * p));
    await sc.wait(160);
    sc.shake = 6;
    sc.effect(520, (c, p) => {
      c.globalAlpha = 1 - p;
      for (let i = 0; i < 10; i++) {
        const t = (i / 10) * Math.PI * 2;
        const r = 16 + p * 14;
        box(c, i % 2 ? '#ffffff' : GLOW, a.x + 8 + Math.cos(t) * r, a.y + 2 + Math.sin(t) * r * 0.8, 2, 2);
      }
      c.globalAlpha = 1;
    });
    await sc.tween(90, (p) => shape(a, 0.75 + 1.75 * p, 0.75 + 1.75 * p));
    v.flash = 200;
    void shiver(sc, v, 700, 2);
    await sc.tween(700, (p) => {
      v.z = Math.sin(Math.min(1, p * 1.4) * Math.PI) * 16;
      shape(v, 1 - 0.3 * Math.sin(p * Math.PI), 1 + 0.5 * Math.sin(p * Math.PI));
    });
    v.z = 0;
    shape(v, 1.3, 0.6);
    void hit(sc, v, ux, uy, 5);
    dust(sc, v.x + 8, v.y + 15, 10);
    await sc.tween(260, (p) => shape(a, 2.5 - 1.5 * p, 2.5 - 1.5 * p));
    shape(a, 1, 1);
    await wobble(sc, v, 300);
  },
  // A bony hand comes up through the floor, grabs the victim and shakes it.
  grab: async (sc, a, v) => {
    const arm = { up: 0, on: true };
    void hop(sc, a, 3);
    dust(sc, v.x + 8, v.y + 15, 10);
    sc.effect(1900, (c) => {
      if (!arm.on) return;
      const x = v.x + 8;
      const top = v.y + 15 - arm.up - v.z;
      box(c, SHADE, x - 1, top, 3, arm.up + v.z);
      box(c, BONE, x - 1, top, 2, arm.up + v.z);
      for (const dx of [-4, -2, 1, 3]) box(c, BONE, x + dx, top - 3 + Math.abs(dx % 2), 1, 4);
      box(c, BONE, x - 4, top, 8, 2);
    });
    await sc.tween(300, (p) => {
      arm.up = 9 * p;
    });
    const x0 = v.x;
    for (let i = 0; i < 3; i++) {
      void hit(sc, v, 0, 0, 2 + i * 2);
      await sc.tween(300, (p) => {
        v.x = x0 + Math.sin(p * Math.PI * 4) * 4;
        v.rot = Math.sin(p * Math.PI * 4) * 0.35;
        v.z = Math.abs(Math.sin(p * Math.PI * 2)) * 3;
        a.z = Math.abs(Math.sin(p * Math.PI * 2)) * 3;
      });
    }
    v.x = x0;
    v.rot = 0;
    v.z = 0;
    a.z = 0;
    shape(v, 1.25, 0.6);
    await sc.tween(260, (p) => {
      arm.up = 9 * (1 - p);
    });
    arm.on = false;
    dust(sc, v.x + 8, v.y + 15, 8);
    await sc.wait(160);
  },
  // Whistles up a cloud of bats.
  bats: async (sc, a, v, { ux, uy, sx, sy }) => {
    await hop(sc, a, 6, 240);
    const [tx, ty] = mid(v);
    for (let i = 0; i < 10; i++) {
      const off = (i % 5) - 2;
      const from: [number, number] = [sx + 8 - ux * 40 - uy * off * 5, sy + 4 - uy * 40 + ux * off * 5 - 6];
      const to: [number, number] = [tx + ux * 45 - uy * off * 6, ty + uy * 45 + ux * off * 6 - 4];
      void fly(sc, from, to, 520, 4 + (i % 3) * 3, (c, x, y, p) => bat(c, x, y, Math.floor(p * 14 + i) % 2 === 0));
      if (i % 3 === 1) {
        void sc.wait(240).then(() => {
          void hit(sc, v, ux, uy, 1 + i / 2);
        });
      }
      await sc.wait(80);
    }
    await sc.tween(420, (p) => {
      v.rot = Math.sin(p * Math.PI * 6) * 0.35;
    });
    v.rot = 0;
    void hit(sc, v, ux, uy, 6);
    await hop(sc, a, 4);
  },
};

const KNIGHT: Record<string, Attack> = {
  // Turns into a ghost and rides straight through the victim, there and back.
  ghostride: async (sc, a, v, { ux, uy, sx, sy }) => {
    await sc.tween(260, (p) => {
      a.alpha = 1 - 0.55 * p;
      a.z = 3 * p;
    });
    const far: [number, number] = [v.x + ux * 15, v.y + uy * 15];
    const stops: Array<[number, number]> = [far, [sx, sy], far, [sx, sy]];
    for (const [i, [x, y]] of stops.entries()) {
      a.flip = i % 2 === 0 ? ux < 0 : ux >= 0;
      let chilled = false;
      await glide(sc, a, x, y, 230, 0, (p) => {
        a.z = 3;
        sc.particle(a.x + 8 + rnd(-4, 4), a.y + rnd(2, 12), 0, -12, i % 2 ? '#c8ffe9' : GLOW, 0.3);
        if (p > 0.5 && !chilled) {
          chilled = true;
          v.flash = 90;
          void shiver(sc, v, 220, 2);
        }
      });
    }
    a.flip = ux < -0.3;
    await sc.tween(200, (p) => {
      a.alpha = 0.45 + 0.55 * p;
      a.z = 3 * (1 - p);
    });
    a.alpha = 1;
    a.z = 0;
    await hit(sc, v, ux, uy, 6);
    await wobble(sc, v, 300);
  },
  // Ropes the victim with a chain of bones and swings it round twice.
  lasso: async (sc, a, v, { ux, uy }) => {
    const x0 = v.x;
    const y0 = v.y;
    const start = Math.atan2(uy, ux);
    const rope = { on: true };
    sc.effect(2200, (c) => {
      if (!rope.on) return;
      for (let i = 1; i < 6; i++) box(c, i % 2 ? BONE : SHADE, a.x + 8 + (v.x - a.x) * (i / 6), a.y + 6 + (v.y - v.z - a.y) * (i / 6), 2, 2);
    });
    await sc.tween(240, (p) => {
      a.z = Math.sin(p * Math.PI) * 4;
    });
    await sc.tween(1100, (p) => {
      const t = start + p * p * Math.PI * 4;
      v.x = a.x + Math.cos(t) * 15;
      v.y = a.y + Math.sin(t) * 15;
      v.z = 7 * Math.sin(p * Math.PI);
      v.rot = p * Math.PI * 6;
      a.flip = Math.cos(t) < 0;
      if (Math.random() < 0.4) sc.particle(v.x + 8, v.y + 14, 0, -8, '#efe6c8', 0.25);
    });
    rope.on = false;
    v.x = x0;
    v.y = y0;
    v.z = 0;
    v.rot = 0;
    a.flip = ux < -0.3;
    sc.shake = 7;
    shape(v, 1.3, 0.5);
    dust(sc, v.x + 8, v.y + 15, 16);
    void hit(sc, v, ux, uy, 7);
    await hop(sc, a, 5, 260);
  },
  // Rears up, and three phantom riders gallop through the victim.
  stampede: async (sc, a, v, { ux, uy, sx, sy }) => {
    const side = facing(ux);
    await sc.tween(260, (p) => {
      a.rot = -0.4 * p * side;
      a.z = 3 * p;
    });
    for (let i = 0; i < 3; i++) {
      const from: [number, number] = [sx - ux * 34, sy - uy * 34];
      const to: [number, number] = [v.x + ux * 40, v.y + uy * 40];
      void fly(sc, from, to, 380, 3, (c, x, y) => phantom(c, a, x, y, 0.6, i === 1 ? '#c8ffe9' : GLOW));
      void sc.wait(250).then(() => {
        void hit(sc, v, ux, uy, 3 + i * 2);
        dust(sc, v.x + 8, v.y + 15, 5);
      });
      await sc.wait(190);
    }
    await sc.tween(260, (p) => {
      a.rot = -0.4 * (1 - p) * side;
      a.z = 3 * (1 - p);
    });
    a.rot = 0;
    await wobble(sc, v, 360, 0.35);
  },
  // Gallops rings round the victim until it is too dizzy to stand, then kicks.
  gallop: async (sc, a, v, { ux, uy, sx, sy }) => {
    const start = Math.atan2(-uy, -ux);
    await sc.tween(1300, (p) => {
      const t = start + p * Math.PI * 6;
      a.x = v.x + Math.cos(t) * 15;
      a.y = v.y + Math.sin(t) * 13;
      a.z = Math.abs(Math.sin(p * Math.PI * 12)) * 3;
      a.flip = Math.sin(t) > 0;
      v.rot = Math.sin(p * Math.PI * 6) * 0.5 * p;
      v.flip = Math.cos(t) < 0;
      sc.particle(a.x + 8, a.y + 14, rnd(-10, 10), rnd(-14, -4), '#efe6c8', 0.4);
    });
    a.x = sx;
    a.y = sy;
    a.z = 0;
    a.flip = ux < -0.3;
    v.flip = false;
    void wobble(sc, v, 500, 0.5);
    await sc.wait(260);
    await sc.tween(90, (p) => {
      a.x = sx + ux * 7 * p;
      a.y = sy + uy * 7 * p;
    });
    void hit(sc, v, ux, uy, 7);
    await glide(sc, a, sx, sy, 200, 3);
    await sc.wait(160);
  },
};

const BISHOP: Record<string, Attack> = {
  // Draws a circle under the victim and lights it.
  flame: async (sc, a, v, { ux, uy }) => {
    const [tx] = mid(v);
    const floor = v.y + 15;
    for (let i = 0; i < 3; i++) {
      ring(sc, tx, floor - 1, 10, GLOW);
      await sc.tween(170, (p) => {
        a.z = 2 * Math.sin(p * Math.PI);
      });
    }
    sc.effect(820, (c, p) => {
      const tall = p < 0.15 ? p * 240 : p > 0.8 ? (1 - p) * 180 : 36;
      for (let dx = -6; dx <= 6; dx++) {
        const h = Math.max(0, tall - Math.abs(dx) * 2 + Math.sin(sc.time * 40 + dx) * 4);
        box(c, Math.abs(dx) > 3 ? MOSS : GLOW, tx + dx, floor - h, 1, Math.round(h));
        if (Math.abs(dx) < 2) box(c, '#ffffff', tx + dx, floor - h * 0.6, 1, Math.round(h * 0.6));
      }
    });
    sc.shake = 5;
    void hit(sc, v, ux, uy, 6);
    await sc.tween(820, (p) => {
      v.z = 4 + Math.sin(p * 50) * 2;
      if (Math.floor(p * 12) % 2 === 0) v.flash = 50;
      sc.particle(tx + rnd(-6, 6), floor - rnd(10, 36), rnd(-8, 8), -40, Math.random() < 0.5 ? GLOW : '#c8ffe9', 0.35);
    });
    v.z = 0;
    for (let i = 0; i < 5; i++) sc.particle(tx + rnd(-4, 4), v.y + 2, rnd(-4, 4), -18, '#8b8fa8', 0.8, { size: 2 });
    await wobble(sc, v, 320);
  },
  // Turns the victim into a frog for a while.
  frog: async (sc, a, v, { ux, uy }) => {
    const poof = (): void => sc.burst(v.x + 8, v.y + 9, 22, ['#9a5bd8', '#e6d8ff', '#ffffff'], 45, 0.5);
    await hop(sc, a, 3, 240);
    await fly(sc, [a.x + 14, a.y + 1], mid(v), 240, 6, (c, x, y, p) => box(c, Math.floor(p * 8) % 2 ? '#9a5bd8' : '#ffffff', x - 2, y - 2, 4, 4));
    poof();
    v.alpha = 0;
    const frog = { x: v.x + 8, z: 0, on: true, wide: false };
    sc.effect(2400, (c) => {
      if (!frog.on) return;
      const x = frog.x;
      const y = v.y + 14 - frog.z;
      const w = frog.wide ? 1 : 0;
      box(c, '#2c6e34', x - 4 - w, y - 3, 8 + w * 2, 4);
      box(c, MOSS, x - 3 - w, y - 4, 6 + w * 2, 4);
      box(c, MOSS, x - 4, y - 6, 2, 2);
      box(c, MOSS, x + 2, y - 6, 2, 2);
      box(c, DARK, x - 3, y - 6, 1, 1);
      box(c, DARK, x + 2, y - 6, 1, 1);
      box(c, '#ffffff', x - 2, y - 1, 4, 1);
    });
    await sc.wait(380);
    const home = frog.x;
    for (const to of [-7, 6, 0]) {
      const from = frog.x;
      frog.wide = false;
      await sc.tween(300, (p) => {
        frog.x = from + (home + to - from) * p;
        frog.z = Math.sin(p * Math.PI) * 9;
      });
      frog.z = 0;
      frog.wide = true;
      dust(sc, frog.x, v.y + 15, 3);
      await sc.wait(170);
    }
    frog.on = false;
    poof();
    v.alpha = 1;
    void hit(sc, v, ux, uy, 5);
    await wobble(sc, v, 480, 0.4);
  },
  // Parks a small storm cloud over the victim.
  cloud: async (sc, a, v) => {
    const [tx] = mid(v);
    const top = v.y - 16;
    const cloud = { size: 0, on: true };
    sc.effect(2400, (c) => {
      if (!cloud.on) return;
      const s = cloud.size;
      for (const [dx, dy, r] of [[-6, 1, 4], [0, -1, 6], [6, 1, 4], [0, 2, 5]] as const) {
        const w = Math.round(r * s);
        box(c, '#6b7689', tx + dx * s - w, top + dy - w, w * 2, Math.round(w * 1.6));
        box(c, '#6b7689', tx + dx * s - w + 1, top + dy - w - 1, Math.max(0, w * 2 - 2), Math.round(w * 1.6) + 2);
      }
      box(c, '#b4bfd0', tx - 4 * s, top - 5, Math.round(8 * s), 2);
      box(c, '#3a3d52', tx - 9 * s, top + 4, Math.round(18 * s), 1);
    });
    void hop(sc, a, 3, 300);
    await sc.tween(420, (p) => {
      cloud.size = p;
    });
    await sc.tween(760, (p) => {
      sc.particle(tx + rnd(-9, 9), top + 4, 0, 70, '#86dcff', 0.4, { floor: v.y + 15 });
      shape(v, 1 + 0.12 * p, 1 - 0.18 * p);
    });
    const kinks = [0, 4, -3, 3, -2, 0];
    sc.effect(200, (c, p) => {
      for (let i = 0; i < 5; i++) {
        const y = top + 4 + i * 4;
        box(c, p < 0.5 ? '#ffffff' : '#f6c945', tx + kinks[i]! - 1, y, 3, 4);
        box(c, '#ffffff', tx + (kinks[i]! + kinks[i + 1]!) / 2, y + 3, 2, 2);
      }
    });
    sc.shake = 9;
    shape(v, 1, 1);
    void hit(sc, v, 0, 0, 8);
    await sc.tween(360, (p) => {
      v.flash = 40;
      v.z = Math.sin(p * Math.PI) * 6;
    });
    v.z = 0;
    await sc.tween(260, (p) => {
      cloud.size = 1 - p;
    });
    cloud.on = false;
    for (let i = 0; i < 4; i++) sc.particle(tx + rnd(-4, 4), v.y + 2, rnd(-4, 4), -16, '#8b8fa8', 0.7, { size: 2 });
    await sc.wait(160);
  },
  // Pulls the victim's soul halfway out, then lets it snap back.
  soul: async (sc, a, v, { ux, uy }) => {
    const side = facing(ux);
    const soul = { out: 0, on: true };
    sc.effect(2000, (c) => {
      if (!soul.on) return;
      const x = v.x + (a.x - v.x) * soul.out * 0.7;
      const y = v.y + (a.y - v.y) * soul.out * 0.7 - 5 * soul.out;
      phantom(c, v, x, y, 0.55, '#c8ffe9');
      for (let i = 1; i < 4; i++) box(c, GLOW, v.x + 8 + (x - v.x) * (i / 4), v.y + 8 + (y - v.y) * (i / 4), 1, 1);
    });
    await sc.tween(900, (p) => {
      soul.out = p + Math.sin(p * 30) * 0.04;
      a.rot = -0.25 * p * side;
      v.rot = -0.3 * p * side;
      shape(v, 1 - 0.2 * p, 1 + 0.15 * p);
    });
    await sc.wait(200);
    await sc.tween(90, (p) => {
      soul.out = 1 - p;
    });
    soul.on = false;
    a.rot = 0;
    v.rot = 0;
    shape(v, 1, 1);
    sc.burst(v.x + 8, v.y + 8, 16, [GLOW, '#ffffff'], 50, 0.4);
    void hit(sc, v, ux, uy, 6);
    await wobble(sc, v, 460, 0.45);
  },
};

const ROOK: Record<string, Attack> = {
  // Drops a tombstone on the victim.
  tomb: async (sc, a, v) => {
    const stone = { y: v.y - 90, on: true };
    void hop(sc, a, 3, 220);
    shadow(sc, v.x + 8, v.y + 15, 420, 8);
    await sc.wait(260);
    sc.effect(1500, (c) => {
      if (!stone.on) return;
      const x = v.x + 1;
      const y = stone.y;
      box(c, '#6b7689', x, y + 2, 14, 14);
      box(c, '#6b7689', x + 2, y, 10, 2);
      box(c, '#b4bfd0', x + 1, y + 2, 12, 12);
      box(c, '#b4bfd0', x + 3, y + 1, 8, 1);
      box(c, '#6b7689', x + 3, y + 5, 2, 4);
      box(c, '#6b7689', x + 6, y + 5, 1, 4);
      box(c, '#6b7689', x + 8, y + 5, 3, 1);
      box(c, '#6b7689', x + 8, y + 7, 3, 1);
      box(c, '#6b7689', x + 8, y + 5, 1, 4);
      box(c, '#6b7689', x + 10, y + 5, 1, 3);
    });
    const top = stone.y;
    await sc.tween(160, (p) => {
      stone.y = top + (v.y - top) * p * p;
    });
    shape(v, 1.45, 0.18);
    sc.shake = 10;
    ring(sc, v.x + 8, v.y + 14, 26);
    dust(sc, v.x + 8, v.y + 15, 24);
    void hit(sc, v, 0, 0, 8);
    await sc.wait(620);
    stone.on = false;
    sc.burst(v.x + 8, v.y + 8, 26, ['#b4bfd0', '#6b7689'], 55, 0.6, { gravity: 220 });
    await sc.wait(220);
  },
  // Stamps, and a landslide of bones pours past.
  avalanche: async (sc, a, v, { ux, uy, sx, sy }) => {
    await hop(sc, a, 7, 240);
    sc.shake = 5;
    dust(sc, a.x + 8, a.y + 15, 10);
    const x0 = v.x;
    const y0 = v.y;
    for (let i = 0; i < 24; i++) {
      const off = rnd(-9, 9);
      const from: [number, number] = [sx + 8 - ux * 46 - uy * off, sy + 8 - uy * 46 + ux * off];
      const to: [number, number] = [v.x + 8 + ux * 44 - uy * off, v.y + 8 + uy * 44 + ux * off];
      void fly(sc, from, to, 460, rnd(2, 12), (c, x, y, p) => (i % 4 === 3 ? skull(c, x, y, Math.floor(p * 6) % 2 === 1) : bone(c, x, y, Math.floor(p * 8 + i) % 2 === 0)));
      if (i % 4 === 2) {
        void sc.wait(230).then(() => {
          void hit(sc, v, ux, uy, 2 + i / 3);
        });
      }
      v.rot = Math.sin(i * 1.3) * 0.25;
      await sc.wait(42);
    }
    await sc.tween(360, (p) => {
      v.rot = (1 - p) * 0.3 * Math.sin(p * 20);
    });
    v.rot = 0;
    v.x = x0;
    v.y = y0;
    shape(v, 1.2, 0.7);
    await hit(sc, v, ux, uy, 7);
  },
  // Jumps three times, each harder, until the floor cracks under the victim.
  quake: async (sc, a, v, { ux, uy }) => {
    const reach = { p: 0, on: true };
    sc.effect(2400, (c) => {
      if (!reach.on) return;
      const steps = Math.round(reach.p * 8);
      for (let i = 0; i < steps; i++) {
        const zig = i % 2 ? 2 : -2;
        box(c, DARK, a.x + 8 + ux * i * 2.6 - uy * zig, a.y + 14 + uy * i * 2.6 + ux * zig * 0.5, 2, 1);
      }
    });
    for (let i = 0; i < 3; i++) {
      await sc.tween(150, (p) => shape(a, 1 + 0.2 * p, 1 - 0.25 * p));
      shape(a, 1, 1);
      await hop(sc, a, 8 + i * 7, 260 + i * 60);
      reach.p = (i + 1) / 3;
      sc.shake = 4 + i * 3;
      ring(sc, a.x + 8, a.y + 14, 14 + i * 8);
      dust(sc, a.x + 8, a.y + 15, 6 + i * 5);
      void hit(sc, v, 0, 0, 2 + i * 3);
      void sc.tween(260 + i * 60, (p) => {
        v.z = Math.sin(p * Math.PI) * (4 + i * 6);
        v.rot = i === 2 ? p * Math.PI * 2 : 0;
      });
    }
    await sc.wait(460);
    v.z = 0;
    v.rot = 0;
    shape(v, 1.3, 0.55);
    dust(sc, v.x + 8, v.y + 15, 12);
    reach.on = false;
    await sc.wait(120);
  },
  // Swings a spiked ball on a chain, faster and faster.
  ball: async (sc, a, v, { ux, uy }) => {
    const aim = Math.atan2(uy, ux);
    const ball = { t: aim + Math.PI, r: 4, on: true };
    sc.effect(2200, (c) => {
      if (!ball.on) return;
      const cx = a.x + 8;
      const cy = a.y + 8;
      const bx = cx + Math.cos(ball.t) * ball.r;
      const by = cy + Math.sin(ball.t) * ball.r;
      for (let i = 1; i < 5; i++) box(c, '#8b8fa8', cx + (bx - cx) * (i / 5), cy + (by - cy) * (i / 5), 1, 1);
      box(c, '#3a3d52', bx - 3, by - 2, 6, 5);
      box(c, '#3a3d52', bx - 2, by - 3, 4, 7);
      box(c, '#8b8fa8', bx - 2, by - 2, 2, 2);
      for (const [dx, dy] of [[-4, 0], [3, 0], [0, -4], [0, 4]] as const) box(c, BONE, bx + dx, by + dy, 1, 1);
    });
    let hits = 0;
    await sc.tween(1500, (p) => {
      const q = p * p * (3 - 2 * p) * 0.4 + p * 0.6;
      ball.t = aim + Math.PI + q * Math.PI * 5;
      ball.r = 4 + 12 * Math.min(1, p * 2.5);
      a.rot = Math.sin(ball.t) * 0.12;
      const laps = (ball.t - aim) / (Math.PI * 2);
      if (laps >= hits + 1 && hits < 3) {
        hits++;
        void hit(sc, v, ux, uy, hits === 3 ? 8 : 2 + hits * 2);
        v.rot = 0.25 * hits * facing(ux);
      }
    });
    ball.on = false;
    a.rot = 0;
    sc.burst(v.x + 8, v.y + 8, 10, ['#8b8fa8', '#ffffff'], 50, 0.4);
    await wobble(sc, v, 360, 0.4);
  },
};

const QUEEN: Record<string, Attack> = {
  // A scream you can see.
  wail: async (sc, a, v, { ux, uy }) => {
    const aim = Math.atan2(uy, ux);
    await sc.tween(300, (p) => {
      a.z = 4 * p;
      shape(a, 1 - 0.1 * p, 1 + 0.15 * p);
    });
    sc.effect(1100, (c, p) => {
      for (let w = 0; w < 5; w++) {
        const r = ((p * 3 + w / 5) % 1) * 46;
        c.globalAlpha = Math.max(0, 1 - r / 46);
        for (let i = -5; i <= 5; i++) {
          const t = aim + i * 0.13;
          box(c, w % 2 ? GLOW : '#ffffff', a.x + 8 + Math.cos(t) * (6 + r), a.y + 4 - a.z + Math.sin(t) * (6 + r), 2, 2);
        }
      }
      c.globalAlpha = 1;
    });
    const x0 = v.x;
    const y0 = v.y;
    await sc.tween(1100, (p) => {
      sc.shake = Math.max(sc.shake, 3);
      shape(a, 1.15, 1.1);
      const push = Math.sin(p * Math.PI) * 7;
      v.x = x0 + ux * push + Math.sin(p * 90) * 1.2;
      v.y = y0 + uy * push;
      v.rot = 0.3 * Math.sin(p * Math.PI) * facing(ux);
      shape(v, 1 - 0.2 * Math.sin(p * Math.PI), 1);
      if (Math.floor(p * 10) % 3 === 0) v.flash = 40;
    });
    v.x = x0;
    v.y = y0;
    v.rot = 0;
    shape(v, 1, 1);
    shape(a, 1, 1);
    void hit(sc, v, ux, uy, 6);
    await sc.tween(200, (p) => {
      a.z = 4 * (1 - p);
    });
    await wobble(sc, v, 300, 0.35);
  },
  // Sends a parade of little ghosts through the victim.
  parade: async (sc, a, v, { ux, uy }) => {
    await sc.tween(260, (p) => {
      a.z = 4 * p;
    });
    const [tx, ty] = mid(v);
    for (let i = 0; i < 6; i++) {
      const from: [number, number] = [a.x + 8, a.y - 2];
      const to: [number, number] = [tx + ux * 42, ty + uy * 42 - 6];
      void fly(sc, from, to, 700, i % 2 ? 10 : -6, (c, x, y, p) => {
        c.globalAlpha = 0.85;
        spook(c, x, y + Math.sin(p * 18 + i) * 2, Math.floor(p * 10) % 2 === 0);
        c.globalAlpha = 1;
      });
      void sc.wait(250).then(() => {
        v.flash = 70;
        v.rot += Math.PI / 3;
        void hit(sc, v, ux, uy, i === 5 ? 6 : 1);
      });
      await sc.wait(150);
    }
    await sc.wait(420);
    v.rot = 0;
    await sc.tween(200, (p) => {
      a.z = 4 * (1 - p);
    });
    await wobble(sc, v, 300, 0.4);
  },
  // Opens a pit under the victim, which falls in and is thrown back out.
  pit: async (sc, a, v) => {
    const pit = { size: 0, on: true };
    const [tx] = mid(v);
    const floor = v.y + 14;
    sc.effect(3200, (c) => {
      if (!pit.on || pit.size <= 0) return;
      const w = Math.round(9 * pit.size);
      box(c, '#5a2f8a', tx - w - 1, floor - 2, w * 2 + 2, 4);
      box(c, DARK, tx - w, floor - 1, w * 2, 3);
      box(c, DARK, tx - w + 2, floor - 2, Math.max(0, w * 2 - 4), 5);
    });
    void hop(sc, a, 4, 300);
    await sc.tween(360, (p) => {
      pit.size = p;
    });
    await sc.tween(620, (p) => {
      v.rot = p * Math.PI * 4;
      const s = Math.max(0.08, 1 - p);
      shape(v, s, s);
      sc.particle(tx + rnd(-8, 8), floor, 0, -20, '#9a5bd8', 0.3);
    });
    v.alpha = 0;
    await sc.wait(420);
    sc.burst(tx, floor, 18, ['#9a5bd8', '#e6d8ff'], 60, 0.5);
    v.alpha = 1;
    shape(v, 1, 1);
    await sc.tween(520, (p) => {
      v.z = Math.sin(p * Math.PI) * 46;
      v.rot = Math.PI * 4 + p * Math.PI * 4;
    });
    v.z = 0;
    v.rot = 0;
    void sc.tween(260, (p) => {
      pit.size = 1 - p;
    }).then(() => {
      pit.on = false;
    });
    sc.shake = 8;
    shape(v, 1.35, 0.45);
    dust(sc, v.x + 8, v.y + 15, 18);
    await hit(sc, v, 0, 0, 8);
    await sc.wait(200);
  },
  // Grows a cage of bones round the victim and squeezes.
  cage: async (sc, a, v) => {
    const cage = { up: 0, squeeze: 0, on: true };
    const floor = v.y + 15;
    sc.effect(2600, (c) => {
      if (!cage.on) return;
      const half = 9 - cage.squeeze * 5;
      const tall = Math.round(18 * cage.up);
      for (let i = 0; i < 5; i++) {
        const x = v.x + 8 - half + (i / 4) * half * 2;
        box(c, i % 2 ? SHADE : BONE, x, floor - tall, 1, tall);
      }
      if (cage.up >= 1) {
        box(c, BONE, v.x + 8 - half - 1, floor - tall - 1, Math.round(half * 2) + 3, 2);
        box(c, BONE, v.x + 8 - half - 1, floor - 9, Math.round(half * 2) + 3, 1);
      }
    });
    void hop(sc, a, 4, 300);
    await sc.tween(380, (p) => {
      cage.up = p;
    });
    void shiver(sc, v, 500);
    await sc.wait(420);
    for (let i = 0; i < 3; i++) {
      await sc.tween(170, (p) => {
        cage.squeeze = (i + p) / 3;
        shape(v, 1 - 0.18 * (i + p), 1 + 0.12 * (i + p));
        a.z = 3 * Math.sin(p * Math.PI);
      });
      void hit(sc, v, 0, 0, 2 + i * 2);
      await sc.wait(150);
    }
    cage.on = false;
    for (let i = 0; i < 14; i++) sc.particle(v.x + 8 + rnd(-5, 5), floor - rnd(0, 18), rnd(-60, 60), rnd(-70, -10), i % 2 ? SHADE : BONE, 0.7, { gravity: 240, size: 2 });
    await sc.tween(220, (p) => {
      const s = Math.sin(p * Math.PI) * 0.3;
      shape(v, 0.46 + 0.54 * p + s, 1.36 - 0.36 * p);
    });
    shape(v, 1, 1);
    await wobble(sc, v, 300, 0.4);
  },
};

const KING: Record<string, Attack> = {
  // Lines up a golf swing and sends the victim into the sky.
  golf: async (sc, a, v, { ux, uy, sx, sy }) => {
    const side = facing(ux);
    for (let i = 0; i < 2; i++) {
      await sc.tween(200, (p) => {
        a.rot = -0.2 * Math.sin(p * Math.PI) * side;
      });
    }
    await sc.tween(380, (p) => {
      a.rot = -0.9 * p * side;
    });
    await sc.wait(140);
    await sc.tween(90, (p) => {
      a.rot = (-0.9 + 1.6 * p) * side;
      a.x = sx + ux * 5 * p;
      a.y = sy + uy * 5 * p;
    });
    void hit(sc, v, ux, uy, 8);
    shadow(sc, v.x + 8, v.y + 15, 1500, 6);
    await sc.tween(420, (p) => {
      v.z = p * 170;
      v.rot = p * Math.PI * 6;
      a.rot = 0.7 * (1 - p) * side;
    });
    a.rot = 0;
    void glide(sc, a, sx, sy, 200);
    sc.effect(520, (c, p) => {
      const s = p < 0.5 ? 1 : 0;
      box(c, '#ffffff', v.x + 8 - 2 - s, v.y - 26, 5 + s * 2, 1);
      box(c, '#ffffff', v.x + 8, v.y - 28 - s, 1, 5 + s * 2);
    });
    await sc.tween(520, (p) => {
      a.z = Math.abs(Math.sin(p * Math.PI * 2)) * 3;
    });
    await sc.tween(320, (p) => {
      v.z = 170 * (1 - p * p);
      v.rot = p * Math.PI * 4;
    });
    v.z = 0;
    v.rot = 0;
    sc.shake = 9;
    shape(v, 1.4, 0.3);
    ring(sc, v.x + 8, v.y + 14, 24);
    dust(sc, v.x + 8, v.y + 15, 22);
    await hit(sc, v, 0, 0, 7);
    await sc.wait(200);
  },
  // Snaps his fingers, and three tiny skeletons run in to do the work.
  minions: async (sc, a, v, { ux, uy, sx, sy }) => {
    const tiny = (c: Ctx, x: number, y: number, step: boolean): void => {
      box(c, BONE, x - 2, y - 7, 4, 3);
      box(c, DARK, x - 1, y - 6, 1, 1);
      box(c, DARK, x + 1, y - 6, 1, 1);
      box(c, BONE, x - 1, y - 4, 2, 3);
      box(c, SHADE, x - 2, y - 3, 1, 2);
      box(c, SHADE, x + 2, y - 3, 1, 2);
      box(c, BONE, step ? x - 2 : x - 1, y - 1, 1, 2);
      box(c, BONE, step ? x + 1 : x, y - 1, 1, 2);
    };
    await hop(sc, a, 4, 220);
    const [tx, ty] = mid(v);
    for (let i = 0; i < 3; i++) {
      const off = (i - 1) * 6;
      const from: [number, number] = [sx + 8 - ux * 40 - uy * off, sy + 14 - uy * 40 + ux * off];
      const at: [number, number] = [tx - ux * 6 - uy * off * 0.6, ty + 6 - uy * 6 + ux * off * 0.6];
      const away: [number, number] = [tx + ux * 44 - uy * off, ty + 6 + uy * 44 + ux * off];
      void (async () => {
        await sc.wait(i * 130);
        await fly(sc, from, at, 420, 0, (c, x, y, p) => tiny(c, x, y, Math.floor(p * 10) % 2 === 0));
        for (let j = 0; j < 3; j++) {
          await fly(sc, at, at, 190, 7, (c, x, y) => tiny(c, x, y, false));
          void hit(sc, v, ux, uy, 1 + j);
        }
        await fly(sc, at, away, 420, 0, (c, x, y, p) => tiny(c, x, y, Math.floor(p * 10) % 2 === 0));
      })();
    }
    await sc.tween(1300, (p) => {
      a.rot = Math.sin(p * Math.PI * 6) * 0.1;
      v.rot = Math.sin(p * 40) * 0.2 * (p > 0.3 && p < 0.9 ? 1 : 0);
    });
    a.rot = 0;
    v.rot = 0;
    shape(v, 1.2, 0.7);
    await sc.wait(400);
  },
  // A skull the size of a house comes down and takes three bites.
  chomp: async (sc, a, v) => {
    const head = { y: v.y - 90, jaw: 6, on: true };
    void hop(sc, a, 4, 260);
    shadow(sc, v.x + 8, v.y + 15, 500, 11);
    sc.effect(2600, (c) => {
      if (!head.on) return;
      const x = v.x - 4;
      const y = head.y;
      box(c, SHADE, x, y - 16, 24, 16);
      box(c, BONE, x + 1, y - 17, 22, 15);
      box(c, BONE, x + 3, y - 19, 18, 2);
      box(c, DARK, x + 4, y - 12, 6, 6);
      box(c, DARK, x + 14, y - 12, 6, 6);
      box(c, GLOW, x + 6, y - 10, 2, 2);
      box(c, GLOW, x + 16, y - 10, 2, 2);
      box(c, DARK, x + 11, y - 6, 2, 3);
      for (let i = 0; i < 5; i++) box(c, BONE, x + 3 + i * 4, y - 1, 3, 3);
      const j = y + 2 + head.jaw;
      box(c, SHADE, x + 2, j + 2, 20, 4);
      box(c, BONE, x + 3, j + 2, 18, 3);
      for (let i = 0; i < 4; i++) box(c, BONE, x + 5 + i * 4, j, 3, 3);
    });
    const top = head.y;
    const bite = v.y + 2;
    await sc.tween(320, (p) => {
      head.y = top + (bite - top) * p * p;
    });
    for (let i = 0; i < 3; i++) {
      await sc.tween(110, (p) => {
        head.jaw = 6 * (1 - p);
      });
      sc.shake = 5 + i * 2;
      shape(v, 1 + 0.12 * (i + 1), 1 - 0.2 * (i + 1));
      void hit(sc, v, 0, 0, 3 + i * 2);
      await sc.wait(120);
      await sc.tween(130, (p) => {
        head.jaw = 6 * p;
      });
    }
    await sc.tween(360, (p) => {
      head.y = bite + (top - bite) * p * p;
    });
    head.on = false;
    await sc.wait(140);
  },
  // Drops a bell over the victim and rings it.
  bell: async (sc, a, v, { ux, uy, sx, sy }) => {
    const bell = { y: v.y - 90, tilt: 0, on: true };
    shadow(sc, v.x + 8, v.y + 15, 360, 9);
    sc.effect(3200, (c) => {
      if (!bell.on) return;
      const x = v.x - 2 + bell.tilt;
      const y = bell.y;
      box(c, '#b8862a', x + 3, y - 4, 14, 6);
      box(c, '#b8862a', x + 1, y + 2, 18, 14);
      box(c, '#b8862a', x - 1, y + 14, 22, 4);
      box(c, '#f6c945', x + 4, y - 3, 10, 5);
      box(c, '#f6c945', x + 2, y + 2, 14, 12);
      box(c, '#ffffff', x + 4, y + 1, 2, 9);
      box(c, '#b8862a', x + 8, y - 7, 4, 3);
    });
    const top = bell.y;
    const rest = v.y - 2;
    await sc.tween(220, (p) => {
      bell.y = top + (rest - top) * p * p;
    });
    sc.shake = 6;
    dust(sc, v.x + 8, v.y + 15, 14);
    for (let i = 0; i < 3; i++) {
      await sc.tween(110, (p) => {
        a.x = sx + ux * 6 * p;
        a.y = sy + uy * 6 * p;
        a.rot = 0.4 * p * facing(ux);
      });
      sc.shake = 5 + i * 2;
      ring(sc, v.x + 8, v.y + 6, 22 + i * 6, '#f6c945');
      ring(sc, v.x + 8, v.y + 6, 12 + i * 6, '#ffffff');
      void sc.tween(260, (p) => {
        bell.tilt = Math.sin(p * Math.PI * 4) * 2 * (1 - p);
      });
      await sc.tween(200, (p) => {
        a.x = sx + ux * 6 * (1 - p);
        a.y = sy + uy * 6 * (1 - p);
        a.rot = 0.4 * (1 - p) * facing(ux);
      });
      await sc.wait(90);
    }
    a.rot = 0;
    bell.tilt = 0;
    await sc.tween(260, (p) => {
      bell.y = rest + (top - rest) * p * p;
    });
    bell.on = false;
    void hit(sc, v, 0, 0, 6);
    void shiver(sc, v, 700, 2.5);
    await sc.tween(700, (p) => {
      v.rot = Math.sin(p * Math.PI * 5) * 0.4 * (1 - p);
      shape(v, 1 + Math.sin(p * 60) * 0.12, 1 - Math.sin(p * 60) * 0.12);
    });
    v.rot = 0;
    shape(v, 1, 1);
  },
};

const named = (names: Record<string, string>, set: Record<string, Attack>): Array<{ name: string; run: Attack }> =>
  Object.entries(names).map(([key, name]) => ({ name, run: set[key]! }));

export const SKELETON_ATTACKS: Record<PieceType, Array<{ name: string; run: Attack }>> = {
  p: named({ bowl: 'Skull bowling', boo: 'Big boo', grab: 'Grave grab', bats: 'Bat swarm' }, PAWN),
  n: named({ ghostride: 'Ghost ride', lasso: 'Bone lasso', stampede: 'Phantom stampede', gallop: 'Dizzy gallop' }, KNIGHT),
  b: named({ flame: 'Green flame', frog: 'Frog curse', cloud: 'Storm cloud', soul: 'Soul tug' }, BISHOP),
  r: named({ tomb: 'Tombstone drop', avalanche: 'Bone avalanche', quake: 'Grave quake', ball: 'Wrecking ball' }, ROOK),
  q: named({ wail: 'Banshee wail', parade: 'Ghost parade', pit: 'Bottomless pit', cage: 'Bone cage' }, QUEEN),
  k: named({ golf: 'Sceptre golf', minions: 'Tiny army', chomp: 'Giant skull', bell: 'Doom bell' }, KING),
};
