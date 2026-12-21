import { parseServerWallet } from '../src/game/accountSync.js';
import { json, sql, userId } from './_lib.js';

/**
 * The account's saved wallet, plus `bought`: every coin ever paid for. The phone merges these with
 * its own wallet (see src/game/accountSync.ts) and saves the result back here.
 */

export async function GET(req: Request): Promise<Response> {
  const id = await userId(req);
  if (!id) return json({ error: 'Sign in first' }, 401);
  const rows = await sql()`SELECT wallet, bought FROM players WHERE user_id = ${id}`;
  const row = rows[0] as { wallet: unknown; bought: number } | undefined;
  return json({ wallet: row ? row.wallet : null, bought: row?.bought ?? 0 });
}

export async function PUT(req: Request): Promise<Response> {
  const id = await userId(req);
  if (!id) return json({ error: 'Sign in first' }, 401);
  const wallet = parseServerWallet(await req.json().catch(() => null));
  if (!wallet) return json({ error: 'Bad wallet' }, 400);
  await sql()`INSERT INTO players (user_id, wallet) VALUES (${id}, ${JSON.stringify(wallet)})
    ON CONFLICT (user_id) DO UPDATE SET wallet = EXCLUDED.wallet, updated_at = now()`;
  return json({ ok: true });
}
