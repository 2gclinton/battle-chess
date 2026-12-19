import { describe, expect, it } from 'vitest';
import { squareOrigin } from './board';
import { ATTACK, DEFEAT, duel } from './duel';
import { Scene } from './scene';
import { ARMIES, PIECE_TYPES, type Army, type PieceType } from './sprites';

/** Steps the scene clock until the duel's promise settles, as the browser's frame loop would. */
async function playToEnd(sc: Scene, script: Promise<void>): Promise<number> {
  let done = false;
  let failure: unknown;
  script.then(
    () => (done = true),
    (e: unknown) => {
      failure = e;
      done = true;
    },
  );
  let frames = 0;
  while (!done && frames < 3000) {
    sc.update(1 / 60);
    frames++;
    await new Promise((r) => setImmediate(r));
  }
  if (failure) throw failure;
  expect(done).toBe(true);
  return frames;
}

describe('duels', () => {
  it('has an attack for every piece type and a defeat for every army', () => {
    expect(Object.keys(ATTACK).sort()).toEqual([...PIECE_TYPES].sort());
    expect(Object.keys(DEFEAT).sort()).toEqual([...ARMIES].sort());
  });

  it('finishes on the square behind the pawn for an en passant capture', async () => {
    const sc = new Scene(88, 66);
    const from = squareOrigin(1, 1);
    const pawn = squareOrigin(2, 1);
    const behind = squareOrigin(2, 0);
    const attacker = sc.add('hero', 'p', from.x, from.y);
    const victim = sc.add('skel', 'p', pawn.x, pawn.y);
    await playToEnd(sc, duel(sc, attacker, victim, behind));
    expect([attacker.x, attacker.y]).toEqual([behind.x, behind.y]);
    expect(victim.alpha).toBe(0);
  });

  const victims = PIECE_TYPES.filter((t) => t !== 'k');
  const directions: Array<[string, number, number, number, number]> = [
    ['sideways', 0, 1, 2, 1],
    ['a knight jump up the board', 2, 2, 1, 0],
    ['backwards', 3, 0, 0, 0],
  ];
  for (const army of ARMIES) {
    const foe: Army = army === 'hero' ? 'skel' : 'hero';
    for (const a of PIECE_TYPES) {
      for (const v of victims) {
        it(`${army} ${a} takes ${foe} ${v} and finishes exactly on the captured square`, async () => {
          for (const [, c0, r0, c1, r1] of directions) {
            const sc = new Scene(88, 66);
            const from = squareOrigin(c0, r0);
            const to = squareOrigin(c1, r1);
            const attacker = sc.add(army, a as PieceType, from.x, from.y);
            const victim = sc.add(foe, v, to.x, to.y);
            const frames = await playToEnd(sc, duel(sc, attacker, victim));
            expect(frames).toBeGreaterThan(120);
            expect(attacker.x).toBe(to.x);
            expect(attacker.y).toBe(to.y);
            expect(attacker.z).toBe(0);
            expect(attacker.rot).toBe(0);
            expect(attacker.sx).toBe(1);
            expect(attacker.sy).toBe(1);
            expect(victim.alpha).toBe(0);
          }
        });
      }
    }
  }
});
