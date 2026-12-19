import type { PieceType } from '../game/types';

/**
 * The computer opponent: Stockfish, running in a worker so the board never freezes.
 * The engine files live in public/engine and are stored for offline play with the rest of the game.
 */

export interface Level {
  id: string;
  name: string;
  about: string;
  /** Stockfish's own strength dial, 0 to 20. */
  skill: number;
  /** How far ahead it looks, in half-moves. */
  depth: number;
  /** Chance of playing any legal move at all, so new players get openings to pounce on. */
  slip: number;
}

export const LEVELS: Level[] = [
  { id: 'beginner', name: 'Beginner', about: 'Makes plenty of mistakes.', skill: 0, depth: 1, slip: 0.4 },
  { id: 'easy', name: 'Easy', about: 'Plays simply and misses tricks.', skill: 0, depth: 2, slip: 0.1 },
  { id: 'medium', name: 'Medium', about: 'A steady club player.', skill: 7, depth: 6, slip: 0 },
  { id: 'hard', name: 'Hard', about: 'Punishes most mistakes.', skill: 16, depth: 12, slip: 0 },
];

export const levelById = (id: string): Level => LEVELS.find((l) => l.id === id) ?? LEVELS[1]!;

export interface EngineMove {
  from: string;
  to: string;
  promotion?: PieceType;
}

/** Reads a move in engine notation, such as "e2e4" or "e7e8q". */
export function parseMove(text: string): EngineMove | null {
  const m = /^([a-h][1-8])([a-h][1-8])([qrbn])?$/.exec(text);
  if (!m) return null;
  return m[3] ? { from: m[1]!, to: m[2]!, promotion: m[3] as PieceType } : { from: m[1]!, to: m[2]! };
}

/** The part of a worker the engine needs. Tests pass in a stand-in. */
export interface EnginePort {
  postMessage(command: string): void;
  onmessage: ((event: { data: unknown }) => void) | null;
  onerror: ((event: unknown) => void) | null;
  terminate(): void;
}

const ANSWER_TIMEOUT_MS = 15_000;

export class Engine {
  private port: EnginePort | null = null;
  private waiting: { until: RegExp; done: (line: string | null) => void } | null = null;
  private ready: Promise<boolean> | null = null;

  constructor(
    private readonly open: () => EnginePort,
    private readonly random: () => number = Math.random,
  ) {}

  private say(command: string): void {
    this.port?.postMessage(command);
  }

  /** Resolves with the first line that matches, or null if the engine fails or takes too long. */
  private hear(until: RegExp): Promise<string | null> {
    return new Promise((resolve) => {
      const timer = setTimeout(() => finish(null), ANSWER_TIMEOUT_MS);
      const finish = (line: string | null): void => {
        clearTimeout(timer);
        if (this.waiting?.done === finish) this.waiting = null;
        resolve(line);
      };
      this.waiting?.done(null);
      this.waiting = { until, done: finish };
    });
  }

  private start(): Promise<boolean> {
    this.ready ??= (async () => {
      try {
        const port = this.open();
        this.port = port;
        port.onmessage = (event) => {
          const line = String(event.data);
          if (this.waiting?.until.test(line)) this.waiting.done(line);
        };
        port.onerror = () => this.waiting?.done(null);
        const heard = this.hear(/^uciok/);
        this.say('uci');
        return (await heard) !== null;
      } catch {
        return false;
      }
    })();
    return this.ready;
  }

  /**
   * Chooses a move. `played` is the game so far in engine notation and `legal` is every move allowed now.
   * Always answers with a legal move: if the engine cannot be loaded or goes quiet, one is picked at random.
   */
  async bestMove(played: string[], legal: string[], level: Level): Promise<EngineMove | null> {
    if (legal.length === 0) return null;
    const anyMove = (): EngineMove | null => parseMove(legal[Math.floor(this.random() * legal.length)]!);
    if (this.random() < level.slip) return anyMove();
    if (!(await this.start())) return anyMove();
    this.say(`setoption name Skill Level value ${level.skill}`);
    this.say(`position startpos${played.length ? ' moves ' + played.join(' ') : ''}`);
    const heard = this.hear(/^bestmove /);
    this.say(`go depth ${level.depth}`);
    const answer = (await heard)?.split(' ')[1];
    return answer && legal.includes(answer) ? parseMove(answer) : anyMove();
  }

  dispose(): void {
    this.waiting?.done(null);
    this.port?.terminate();
    this.port = null;
    this.ready = null;
  }
}

export function browserEngine(): Engine {
  return new Engine(() => new Worker(`${import.meta.env.BASE_URL}engine/stockfish-19-lite-single.js`) as unknown as EnginePort);
}
