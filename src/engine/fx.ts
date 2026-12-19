import type { Ent, Scene } from './scene';

/** Shared building blocks for battle animations. */

/** Unit direction from attacker to victim, and the spot where the attacker stands to strike. */
export interface Stance {
  ux: number;
  uy: number;
  sx: number;
  sy: number;
}

export type Attack = (sc: Scene, a: Ent, v: Ent, s: Stance) => Promise<void>;

export function hit(sc: Scene, v: Ent, ux: number, uy: number, power: number): Promise<void> {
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

export function slash(sc: Scene, x: number, y: number, radius: number, angle: number): void {
  sc.effect(150, (c, p) => {
    c.fillStyle = p < 0.5 ? '#ffffff' : '#f6c945';
    for (let i = 0; i < 9; i++) {
      const a = angle - 1.1 + i * 0.27 * (0.4 + p);
      c.fillRect(Math.round(x + Math.cos(a) * radius), Math.round(y + Math.sin(a) * radius), 2, 2);
    }
  });
}

export function dust(sc: Scene, x: number, y: number, count: number): void {
  sc.burst(x, y, count, ['#efe6c8', '#c9bd94'], 26, 0.4);
}


/** Moves a piece to a spot over some time, with an optional hop. */
export async function glide(sc: Scene, e: Ent, x1: number, y1: number, ms: number, arc = 0, also?: (p: number) => void): Promise<void> {
  const x0 = e.x;
  const y0 = e.y;
  await sc.tween(ms, (p) => {
    e.x = x0 + (x1 - x0) * p;
    e.y = y0 + (y1 - y0) * p;
    e.z = Math.sin(p * Math.PI) * arc;
    also?.(p);
  });
  e.z = 0;
}

/** Something drawn that flies from one point to another, resolving when it lands. */
export async function fly(
  sc: Scene,
  from: [number, number],
  to: [number, number],
  ms: number,
  arc: number,
  draw: (c: CanvasRenderingContext2D, x: number, y: number, p: number) => void,
): Promise<void> {
  let x = from[0];
  let y = from[1];
  let at = 0;
  sc.effect(ms, (c) => draw(c, Math.round(x), Math.round(y), at));
  await sc.tween(ms, (p) => {
    at = p;
    x = from[0] + (to[0] - from[0]) * p;
    y = from[1] + (to[1] - from[1]) * p - Math.sin(p * Math.PI) * arc;
  });
}

/** A ring of dots spreading along the ground from an impact. */
export function ring(sc: Scene, x: number, y: number, reach = 20, colour = '#ffffff'): void {
  sc.effect(320, (c, p) => {
    c.fillStyle = colour;
    c.globalAlpha = 1 - p;
    const r = 4 + p * reach;
    for (let i = 0; i < 22; i++) {
      const t = (i / 22) * Math.PI * 2;
      c.fillRect(Math.round(x + Math.cos(t) * r), Math.round(y + Math.sin(t) * r * 0.55), 1, 1);
    }
    c.globalAlpha = 1;
  });
}

/** A shadow that grows under something about to land. */
export function shadow(sc: Scene, x: number, y: number, ms: number, size = 7): void {
  sc.effect(ms, (c, p) => {
    c.fillStyle = '#14142a';
    c.globalAlpha = 0.15 + 0.35 * p;
    const w = Math.round(2 + size * p);
    c.fillRect(Math.round(x) - w, Math.round(y) - 1, w * 2, 3);
    c.fillRect(Math.round(x) - w + 1, Math.round(y) - 2, w * 2 - 2, 5);
    c.globalAlpha = 1;
  });
}

/** Flattens or stretches a piece. 1 and 1 puts it back. */
export function shape(e: Ent, wide: number, tall: number): void {
  e.sx = wide;
  e.sy = tall;
}
