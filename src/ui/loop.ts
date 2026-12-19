import type { Scene } from '../engine/scene';

/** Drives a scene from the browser's frame clock until stopped. */
export function startLoop(scene: Scene, ctx: CanvasRenderingContext2D, scale: () => number): () => void {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let last = performance.now();
  let id = 0;
  const frame = (now: number): void => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    scene.reducedMotion = reduced.matches;
    scene.update(dt);
    scene.draw(ctx, scale());
    id = requestAnimationFrame(frame);
  };
  id = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(id);
}
