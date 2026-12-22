import { neon } from '@neondatabase/serverless';
import { verifyToken } from '@clerk/backend';
import Stripe from 'stripe';

/**
 * Shared helpers for the Vercel functions behind bonkmate.com/api.
 * Files starting with "_" are not routes. Settings come from the Vercel project's environment:
 * DATABASE_URL, CLERK_SECRET_KEY, STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET.
 */

const need = (name: string): string => {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not set`);
  return v;
};

export const sql = () => neon(need('DATABASE_URL'));
export const stripe = () => new Stripe(need('STRIPE_SECRET_KEY'));

/** The signed-in grown-up's Clerk user id from the bearer token, or null. */
export async function userId(req: Request): Promise<string | null> {
  const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return null;
  try {
    const payload = await verifyToken(token, { secretKey: need('CLERK_SECRET_KEY') });
    return typeof payload.sub === 'string' ? payload.sub : null;
  } catch {
    return null;
  }
}

export const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
