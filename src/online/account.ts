import { mergeWallets } from '../game/accountSync';
import { loadWallet, saveWallet, type Wallet } from '../game/wallet';

/**
 * Grown-up accounts, for buying coins. Only the bonkmate.com build has them: it is built with
 * VITE_NEON_AUTH_URL set and serves the API at /api. Sign-in is by a code sent to an email address.
 * The sign-in library is loaded only when needed, so the offline game stays small.
 */

const AUTH_URL = (import.meta.env.VITE_NEON_AUTH_URL as string | undefined) ?? '';
const API = `${import.meta.env.BASE_URL}api`;
export const ACCOUNTS_ON = !!AUTH_URL;

type AuthClient = Awaited<ReturnType<typeof makeClient>>;
async function makeClient() {
  const { createInternalNeonAuth } = await import('@neon/auth');
  return createInternalNeonAuth(AUTH_URL);
}
let client: Promise<AuthClient> | null = null;
const auth = (): Promise<AuthClient> => (client ??= makeClient());

export interface Account {
  email: string;
}

export async function currentAccount(): Promise<Account | null> {
  if (!ACCOUNTS_ON) return null;
  try {
    const { data } = await (await auth()).adapter.getSession();
    return data?.user?.email ? { email: data.user.email } : null;
  } catch {
    return null;
  }
}

export async function sendCode(email: string): Promise<void> {
  await (await auth()).adapter.emailOtp.sendVerificationOtp({ email, type: 'sign-in' });
}

export async function signInWithCode(email: string, otp: string): Promise<void> {
  await (await auth()).adapter.signIn.emailOtp({ email, otp });
}

export async function signOut(): Promise<void> {
  await (await auth()).adapter.signOut();
}

async function call(path: string, init: RequestInit = {}): Promise<Response> {
  const a = await auth();
  const token = await a.getJWTToken();
  if (!token) throw new Error('Sign in first');
  return fetch(`${API}/${path}`, { ...init, headers: { ...(init.headers ?? {}), authorization: `Bearer ${token}`, 'content-type': 'application/json' } });
}

/**
 * Joins this phone's wallet with the account's, saves both, and returns the result with
 * the number of paid coins that just arrived.
 */
export async function syncWallet(): Promise<{ wallet: Wallet; arrived: number }> {
  const res = await call('wallet');
  if (!res.ok) throw new Error('Could not reach your account');
  const remote = (await res.json()) as { wallet: Wallet | null; bought: number };
  const { wallet, arrived } = mergeWallets(loadWallet(), remote.wallet, remote.bought);
  saveWallet(wallet);
  await call('wallet', { method: 'PUT', body: JSON.stringify(wallet) });
  return { wallet, arrived };
}

/** Saves the wallet to the account after a purchase in the shop. Failures wait for the next sync. */
export async function pushWallet(w: Wallet): Promise<void> {
  try {
    await call('wallet', { method: 'PUT', body: JSON.stringify(w) });
  } catch {
    /* The next sync catches up. */
  }
}

/** Sends the grown-up to Stripe's checkout page for a coin pack. */
export async function checkout(pack: string): Promise<void> {
  const res = await call('checkout', { method: 'POST', body: JSON.stringify({ pack }) });
  const body = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!res.ok || !body.url) throw new Error(body.error ?? 'Checkout is not available right now');
  location.href = body.url;
}
