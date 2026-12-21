import { CURRENCY, packById, packCoins, PACKS_PER_DAY } from '../src/game/coinPackData.js';
import { json, sql, stripe, userId } from './_lib.js';

/** Starts a Stripe Checkout page for one coin pack. Coins are added only when Stripe confirms payment (see stripe-webhook.ts). */
export async function POST(req: Request): Promise<Response> {
  const id = await userId(req);
  if (!id) return json({ error: 'Sign in first' }, 401);
  const body = (await req.json().catch(() => null)) as { pack?: unknown } | null;
  const pack = packById(body?.pack);
  if (!pack) return json({ error: 'Unknown pack' }, 400);
  const recent = await sql()`SELECT count(*)::int AS n FROM purchases WHERE user_id = ${id} AND created_at > now() - interval '24 hours'`;
  if (((recent[0] as { n: number } | undefined)?.n ?? 0) >= PACKS_PER_DAY) return json({ error: `That's the limit of ${PACKS_PER_DAY} packs a day. Try again tomorrow.` }, 429);
  const site = new URL(req.url).origin;
  const session = await stripe().checkout.sessions.create({
    mode: 'payment',
    line_items: [{ quantity: 1, price_data: { currency: CURRENCY, unit_amount: pack.cents, product_data: { name: `Bonkmate! ${pack.name} (${packCoins(pack)} coins)` } } }],
    client_reference_id: id,
    metadata: { app: 'bonkmate', user_id: id, pack: pack.id },
    success_url: `${site}/?bought=1`,
    cancel_url: `${site}/?bought=0`,
  });
  return json({ url: session.url });
}
