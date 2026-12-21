import type { Color } from './chess';

/** Chess clocks for games on this device. Online games have no clock yet: the room would have to keep time. */

export interface TimeControl {
  id: string;
  name: string;
  /** Short form shown on buttons, such as 3+2. */
  short: string;
  /** Starting time for each side, in milliseconds. */
  base: number;
  /** Added to a side's clock after each of its turns. */
  increment: number;
}

const MIN = 60_000;
export const TIME_CONTROLS: TimeControl[] = [
  { id: 'off', name: 'No clock', short: 'Off', base: 0, increment: 0 },
  { id: '1+0', name: 'Bullet, 1 minute', short: '1 min', base: MIN, increment: 0 },
  { id: '3+2', name: 'Blitz, 3 minutes plus 2 seconds a move', short: '3+2', base: 3 * MIN, increment: 2000 },
  { id: '5+0', name: 'Blitz, 5 minutes', short: '5 min', base: 5 * MIN, increment: 0 },
  { id: '10+0', name: 'Rapid, 10 minutes', short: '10 min', base: 10 * MIN, increment: 0 },
];

export const controlById = (id: string | undefined): TimeControl | null => {
  const c = TIME_CONTROLS.find((t) => t.id === id);
  return c && c.base > 0 ? c : null;
};

export interface ClockState {
  control: string;
  left: Record<Color, number>;
}

export const startClock = (c: TimeControl): ClockState => ({ control: c.id, left: { w: c.base, b: c.base } });

/** The time a clock power moves: a fifth of the starting time, never less than ten seconds. */
export const timeSwing = (c: TimeControl): number => Math.max(10_000, Math.round(c.base / 5 / 1000) * 1000);
/** A drain never takes a clock below this, so a power alone cannot win on time. */
export const DRAIN_FLOOR = 10_000;

/** Shows m:ss, and tenths of a second in the last ten seconds. */
export function formatClock(ms: number): string {
  const t = Math.max(0, ms);
  if (t < 10_000) return `0:0${(Math.floor(t / 100) / 10).toFixed(1)}`;
  const s = Math.ceil(t / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
