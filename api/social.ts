import { json, sql } from './_lib.js';
import { handle, SocialError, type Db } from './_social.js';

/** Friends and clans. One POST route; the body names the action (see src/game/social.ts). No grown-up sign-in is needed. */
export async function POST(req: Request): Promise<Response> {
  try {
    const state = await handle(sql() as unknown as Db, await req.json().catch(() => null));
    return json(state);
  } catch (e) {
    if (e instanceof SocialError) return json({ error: e.message }, e.status);
    console.error(e);
    return json({ error: 'Something went wrong. Try again.' }, 500);
  }
}
