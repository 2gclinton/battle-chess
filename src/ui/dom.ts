/** Small helper for building elements without a framework. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> = {},
  children: Array<Node | string> = [],
): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

/** A screen draws itself into the root and returns a function that stops it. */
export type Screen = (root: HTMLElement, go: (to: Route) => void) => () => void;
/** `room:CODE` opens the online game with that code. `bot:LEVEL:SIDE` starts a game against the computer. */
export type Route = 'home' | 'new-game' | 'continue' | 'gallery' | 'store' | 'online' | 'computer' | 'brawl' | 'ranks' | 'powers' | `social:${'me' | 'friends' | 'clan'}` | `room:${string}` | `bot:${string}:${'w' | 'b'}`;

/** Sizes a canvas so each world pixel covers a whole number of device pixels and stays sharp. */
export function fitCanvas(canvas: HTMLCanvasElement, worldW: number, worldH: number, roomCssPx: number): number {
  const dpr = window.devicePixelRatio || 1;
  const scale = Math.max(1, Math.floor((roomCssPx * dpr) / worldW));
  canvas.width = worldW * scale;
  canvas.height = worldH * scale;
  canvas.style.width = `${(worldW * scale) / dpr}px`;
  canvas.style.height = `${(worldH * scale) / dpr}px`;
  return scale;
}
