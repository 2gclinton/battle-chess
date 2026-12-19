import { describe, expect, it } from 'vitest';
import { Engine, LEVELS, parseMove, type EnginePort } from './engine';

const steady = LEVELS.find((l) => l.id === 'medium')!;

function fakeEngine(reply: (command: string) => string | null): { port: EnginePort; heard: string[] } {
  const heard: string[] = [];
  const port: EnginePort = {
    onmessage: null,
    onerror: null,
    terminate: () => {},
    postMessage(command) {
      heard.push(command);
      const line = reply(command);
      if (line) queueMicrotask(() => port.onmessage?.({ data: line }));
    },
  };
  return { port, heard };
}

describe('computer opponent', () => {
  it('reads engine notation', () => {
    expect(parseMove('e2e4')).toEqual({ from: 'e2', to: 'e4' });
    expect(parseMove('e7e8q')).toEqual({ from: 'e7', to: 'e8', promotion: 'q' });
    expect(parseMove('(none)')).toBeNull();
  });

  it('sends the game so far and plays the engine answer', async () => {
    const { port, heard } = fakeEngine((c) => (c === 'uci' ? 'uciok' : c.startsWith('go') ? 'bestmove g8f6 ponder d2d4' : null));
    const engine = new Engine(() => port, () => 0.99);
    expect(await engine.bestMove(['e2e4'], ['g8f6', 'e7e5'], steady)).toEqual({ from: 'g8', to: 'f6' });
    expect(heard).toContain('position startpos moves e2e4');
    expect(heard).toContain('setoption name Skill Level value 7');
    expect(heard).toContain('go depth 6');
  });

  it('falls back to a legal move when the engine cannot start', async () => {
    const engine = new Engine(() => {
      throw new Error('no workers here');
    }, () => 0.5);
    expect(await engine.bestMove([], ['e2e4', 'd2d4'], steady)).toEqual({ from: 'd2', to: 'd4' });
  });

  it('never plays an answer that is not legal', async () => {
    const { port } = fakeEngine((c) => (c === 'uci' ? 'uciok' : c.startsWith('go') ? 'bestmove a1a8' : null));
    const engine = new Engine(() => port, () => 0.99);
    expect(await engine.bestMove([], ['e2e4'], steady)).toEqual({ from: 'e2', to: 'e4' });
  });

  it('lets the beginner level slip without asking the engine', async () => {
    let opened = false;
    const engine = new Engine(() => {
      opened = true;
      throw new Error('unused');
    }, () => 0);
    expect(await engine.bestMove([], ['a2a3', 'h2h4'], LEVELS[0]!)).toEqual({ from: 'a2', to: 'a3' });
    expect(opened).toBe(false);
  });
});
