import type { Clerk } from '@clerk/clerk-js';
import { mergeWallets } from '../game/accountSync';
import { loadWallet, saveWallet, type Wallet } from '../game/wallet';

/**
 * Grown-up accounts, for buying coins, run by Clerk. Only the bonkmate.com build has them: it is
 * built with VITE_CLERK_PUBLISHABLE_KEY set and serves the API at /api. Clerk's sign-in screen
 * comes from Clerk's own servers, and its library is loaded only when needed, so the offline game stays small.
 */

const KEY = (import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string | undefined) ?? '';
const API = `${import.meta.env.BASE_URL}api`;
export const ACCOUNTS_ON = !!KEY;

let client: Promise<Clerk> | null = null;
function clerk(): Promise<Clerk> {
  client ??= (async () => {
    const { Clerk } = await import('@clerk/clerk-js');
    const c = new Clerk(KEY);
    await c.load();
    return c;
  })();
  return client;
}

export interface Account {
  email: string;
}

export async function currentAccount(): Promise<Account | null> {
  if (!ACCOUNTS_ON) return null;
  try {
    const user = (await clerk()).user;
    return user ? { email: user.primaryEmailAddress?.emailAddress ?? 'signed in' } : null;
  } catch {
    return null;
  }
}

/** Opens Clerk's sign-in window. Resolves with the account once someone signs in, or null if the window is closed. */
export async function signIn(): Promise<Account | null> {
  const c = await clerk();
  if (c.user) return currentAccount();
  return new Promise((resolve) => {
    let opened = false;
    const stop = c.addListener(({ user }) => {
      if (user) {
        stop();
        resolve(currentAccount());
      }
    });
    c.openSignIn({ withSignUp: true });
    // Notice the window closing without a sign-in, so the shop can carry on.
    const timer = window.setInterval(() => {
      const open = !!document.querySelector('.cl-modalBackdrop, .cl-rootBox');
      if (open) opened = true;
      else if (opened) {
        window.clearInterval(timer);
        stop();
        resolve(c.user ? currentAccount() : null);
      }
    }, 400);
  });
}

export async function signOut(): Promise<void> {
  await (await clerk()).signOut();
}

async function call(path: string, init: RequestInit = {}): Promise<Response> {
  const token = await (await clerk()).session?.getToken();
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
