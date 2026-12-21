import type Stripe from 'stripe';
import { packById, packCoins } from '../src/game/coinPackData.js';
import { json, sql, stripe } from './_lib.js';

/**
 * Stripe calls this when a checkout finishes. The signature proves the call is from Stripe.
 * Each checkout is recorded once by its id, so a repeated call never adds coins twice.
 */
export async function POST(req: Request): Promise<Response> {
  const raw = await req.text();
  let event: Stripe.Event;
  try {
    event = await stripe().webhooks.constructEventAsync(raw, req.headers.get('stripe-signature') ?? '', process.env.STRIPE_WEBHOOK_SECRET ?? '');
  } catch {
    return json({ error: 'Bad signature' }, 400);
  }
  if (event.type !== 'checkout.session.completed' && event.type !== 'checkout.session.async_payment_succeeded') return json({ ok: true });
  const s = event.data.object as Stripe.Checkout.Session;
  // The Stripe account also serves other businesses: only Bonkmate's own checkouts add coins.
  if (s.metadata?.app !== 'bonkmate') return json({ ok: true });
  const pack = packById(s.metadata?.pack);
  const id = s.metadata?.user_id;
  if (s.payment_status !== 'paid' || !pack || !id) return json({ ok: true });
  const coins = packCoins(pack);
  const db = sql();
  const added = await db`INSERT INTO purchases (session_id, user_id, pack, coins, amount, currency)
    VALUES (${s.id}, ${id}, ${pack.id}, ${coins}, ${s.amount_total ?? 0}, ${s.currency ?? ''})
    ON CONFLICT (session_id) DO NOTHING RETURNING session_id`;
  if (added.length) {
    await db`INSERT INTO players (user_id, bought) VALUES (${id}, ${coins})
      ON CONFLICT (user_id) DO UPDATE SET bought = players.bought + ${coins}, updated_at = now()`;
  }
  return json({ ok: true });
}
