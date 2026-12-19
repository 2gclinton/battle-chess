import { sprite, type Army, type Look, type PieceType } from './sprites';

/** A piece on screen. x and y are the top-left of its sprite in world pixels; z lifts it off the ground. */
export interface Ent {
  army: Army;
  type: PieceType;
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  rot: number;
  alpha: number;
  flash: number;
  idle: boolean;
  phase: number;
  flip: boolean;
  /** Classic chess shape or character. New pieces are characters. */
  look: Look;
}

interface Tween {
  t: number;
  d: number;
  fn: ((p: number) => void) | null;
  res: () => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  colour: string;
  life: number;
  max: number;
  gravity: number;
  floor?: number;
  size: number;
}

interface Effect {
  t: number;
  d: number;
  draw: (ctx: CanvasRenderingContext2D, p: number) => void;
}

export interface ParticleOptions {
  gravity?: number;
  floor?: number;
  size?: number;
}

export const rnd = (a: number, b: number): number => a + Math.random() * (b - a);

/**
 * Holds everything that moves and advances it in time. update() needs no browser,
 * so scripts such as duels can be tested by stepping the clock.
 */
export class Scene {
  ents: Ent[] = [];
  shake = 0;
  speed = 1;
  time = 0;
  reducedMotion = false;
  background: ((ctx: CanvasRenderingContext2D) => void) | null = null;
  /** Where the view is centred, in world pixels, and how far it is zoomed in. */
  camera: { x: number; y: number; zoom: number };
  private tweens: Tween[] = [];
  private particles: Particle[] = [];
  private effects: Effect[] = [];
  private freezeMs = 0;

  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    this.camera = { x: width / 2, y: height / 2, zoom: 1 };
  }

  add(army: Army, type: PieceType, x: number, y: number): Ent {
    const e: Ent = { army, type, x, y, z: 0, sx: 1, sy: 1, rot: 0, alpha: 1, flash: 0, idle: true, phase: Math.random() * 6, flip: false, look: 'character' };
    this.ents.push(e);
    return e;
  }

  clear(): void {
    this.ents = [];
    this.particles = [];
    this.effects = [];
    this.shake = 0;
    this.freezeMs = 0;
  }

  /** Runs fn(0..1) over ms of scene time. */
  tween(ms: number, fn: ((p: number) => void) | null): Promise<void> {
    return new Promise((res) => {
      this.tweens.push({ t: 0, d: Math.max(1, ms), fn, res });
    });
  }

  wait(ms: number): Promise<void> {
    return this.tween(ms, null);
  }

  /**
   * Starts a script, cancelling any script already running. A cancelled script simply
   * stops at its current step: its pending tweens are dropped and never settle.
   */
  run(script: () => Promise<void>): Promise<void> {
    this.tweens = [];
    return Promise.resolve().then(script);
  }

  /** Holds the action for a moment, used to give heavy hits weight. */
  hitStop(ms: number): void {
    this.freezeMs = Math.max(this.freezeMs, ms);
  }

  particle(x: number, y: number, vx: number, vy: number, colour: string, life: number, o: ParticleOptions = {}): void {
    this.particles.push({ x, y, vx, vy, colour, life, max: life, gravity: o.gravity ?? 0, floor: o.floor, size: o.size ?? 1 });
  }

  burst(x: number, y: number, count: number, colours: string[], speed: number, life: number, o: ParticleOptions = {}): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = rnd(speed * 0.3, speed);
      this.particle(x, y, Math.cos(a) * v, Math.sin(a) * v, colours[i % colours.length]!, rnd(life * 0.5, life), o);
    }
  }

  effect(ms: number, draw: Effect['draw']): void {
    this.effects.push({ t: 0, d: ms, draw });
  }

  update(dtSeconds: number): void {
    this.time += dtSeconds;
    let dt = dtSeconds;
    if (this.freezeMs > 0) {
      this.freezeMs -= dt * 1000;
      dt = 0;
    }
    const d = dt * this.speed;
    for (const t of this.tweens.slice()) {
      t.t += d * 1000;
      const p = Math.min(1, t.t / t.d);
      t.fn?.(p);
      if (p >= 1) {
        const i = this.tweens.indexOf(t);
        if (i >= 0) this.tweens.splice(i, 1);
        t.res();
      }
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const q = this.particles[i]!;
      q.life -= d;
      if (q.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      q.vy += q.gravity * d;
      q.x += q.vx * d;
      q.y += q.vy * d;
      if (q.floor !== undefined && q.y >= q.floor && q.vy > 0) {
        q.y = q.floor;
        q.vx = q.vy = q.gravity = 0;
      }
    }
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const f = this.effects[i]!;
      f.t += d * 1000;
      if (f.t >= f.d) this.effects.splice(i, 1);
    }
    for (const e of this.ents) if (e.flash > 0) e.flash -= d * 1000;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - d * 26);
  }

  /** Draws the scene scaled by a whole number so every world pixel stays a sharp square. */
  draw(ctx: CanvasRenderingContext2D, scale: number): void {
    const shx = this.shake ? Math.round(rnd(-this.shake, this.shake)) : 0;
    const shy = this.shake ? Math.round(rnd(-this.shake, this.shake)) : 0;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0f1020';
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    const z = this.camera.zoom;
    const k = scale * z;
    // Keep the view inside the world so zooming near an edge never shows empty space.
    const cx = Math.min(Math.max(this.camera.x, this.width / (2 * z)), this.width - this.width / (2 * z));
    const cy = Math.min(Math.max(this.camera.y, this.height / (2 * z)), this.height - this.height / (2 * z));
    ctx.setTransform(k, 0, 0, k, Math.round((this.width * scale) / 2 - cx * k) + shx * scale, Math.round((this.height * scale) / 2 - cy * k) + shy * scale);
    ctx.imageSmoothingEnabled = false;
    this.background?.(ctx);
    const order = this.ents.slice().sort((a, b) => a.y - b.y);
    for (const e of order) {
      if (e.alpha <= 0) continue;
      const bob = e.idle && e.look === 'character' && !this.reducedMotion && Math.sin(this.time * 3.2 + e.phase) > 0.55 ? 1 : 0;
      const lift = e.z + bob;
      const shadow = Math.max(0.4, 1 - e.z / 30) * Math.min(1, e.sx);
      ctx.globalAlpha = 0.28 * e.alpha;
      ctx.fillStyle = '#000000';
      ctx.fillRect(Math.round(e.x + 8 - 5 * shadow), Math.round(e.y + 14), Math.round(10 * shadow), 2);
      ctx.globalAlpha = e.alpha;
      ctx.save();
      ctx.translate(Math.round(e.x) + 8, Math.round(e.y - lift) + 16);
      if (e.rot) {
        ctx.translate(0, -8);
        ctx.rotate(e.rot);
        ctx.translate(0, 8);
      }
      ctx.scale(e.sx * (e.flip ? -1 : 1), e.sy);
      const s = sprite(e.army, e.type, e.look);
      ctx.drawImage(e.flash > 0 ? s.flash : s.img, -8, -16);
      ctx.restore();
    }
    for (const q of this.particles) {
      ctx.globalAlpha = Math.min(1, q.life / (q.max * 0.3));
      ctx.fillStyle = q.colour;
      ctx.fillRect(Math.round(q.x), Math.round(q.y), q.size, q.size);
    }
    ctx.globalAlpha = 1;
    for (const f of this.effects) f.draw(ctx, f.t / f.d);
  }
}
