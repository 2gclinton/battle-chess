import { DurableObject } from 'cloudflare:workers';
import { CODE_ALPHABET, CODE_LENGTH, cleanCode, type ClientMessage, type LobbyMessage, type Presence, type ServerMessage } from '../../src/online/protocol';
import type { Color } from '../../src/game/chess';
import { EMOTE_GAP_MS, emoteById } from '../../src/game/emotes';
import { awaySince, claimWin, newRoom, playMove, ratedScore, resign, takeSeat, type RoomData } from './room';
import { Ranks } from './ranks';

export { Ranks };

/**
 * The online service: passes moves between two phones.
 * One GameRoom per game is the referee. One Lobby pairs players who ask for a match.
 * No accounts, names or chat are stored. A room is deleted a day after its last move.
 */

interface Env {
  ROOMS: DurableObjectNamespace<GameRoom>;
  LOBBY: DurableObjectNamespace<Lobby>;
  RANKS: DurableObjectNamespace<Ranks>;
  ALLOWED_ORIGINS: string;
}

const ROOM_LIFETIME_MS = 24 * 60 * 60 * 1000;
const PIECES = new Set(['q', 'r', 'b', 'n']);
const SQUARE = /^[a-h][1-8]$/;

const ranks = (env: Env): DurableObjectStub<Ranks> => env.RANKS.get(env.RANKS.idFromName('ranks'));

/** Secrets are stored hashed, so a copy of the database cannot be used to play as someone else. */
async function hashSecret(secret: unknown): Promise<string | null> {
  if (typeof secret !== 'string' || secret.length < 16 || secret.length > 128) return null;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function randomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH));
  return [...bytes].map((b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}

async function createRoom(env: Env, matched: boolean): Promise<string | null> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = randomCode();
    const made = await env.ROOMS.get(env.ROOMS.idFromName(code)).init(matched);
    if (made) return code;
  }
  return null;
}

function socketResponse(accept: (server: WebSocket) => void): Response {
  const pair = new WebSocketPair();
  accept(pair[1]);
  return new Response(null, { status: 101, webSocket: pair[0] });
}

export class GameRoom extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // Keep-alive pings are answered without waking the room, so they cost nothing.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  private async load(): Promise<RoomData | undefined> {
    return this.ctx.storage.get<RoomData>('room');
  }

  private async save(room: RoomData, touch = false): Promise<void> {
    await this.ctx.storage.put('room', room);
    if (touch) await this.ctx.storage.setAlarm(Date.now() + ROOM_LIFETIME_MS);
  }

  /** Creates the room. False if the code is already in use. */
  async init(matched: boolean): Promise<boolean> {
    if (await this.load()) return false;
    await this.save(newRoom(matched, Date.now()), true);
    return true;
  }

  override async fetch(): Promise<Response> {
    return socketResponse((server) => this.ctx.acceptWebSocket(server));
  }

  /** Counts a finished matched game towards both players' ratings, once, and tells them. */
  private async rate(room: RoomData): Promise<void> {
    const score = ratedScore(room);
    const { w, b } = room.players ?? {};
    if (score === null || !w || !b) return;
    // Mark first, so a second message arriving meanwhile cannot count the game again.
    room.rated = true;
    await this.save(room);
    const change = await ranks(this.env).report(w, b, score);
    if (change) this.broadcast({ t: 'rated', change });
  }

  private colorOf(ws: WebSocket): Color | null {
    return (ws.deserializeAttachment() as { color?: Color } | null)?.color ?? null;
  }

  private present(except?: WebSocket): Presence {
    const present: Presence = { w: false, b: false };
    for (const ws of this.ctx.getWebSockets()) {
      const color = ws === except ? null : this.colorOf(ws);
      if (color) present[color] = true;
    }
    return present;
  }

  private send(ws: WebSocket, message: ServerMessage): void {
    try {
      ws.send(JSON.stringify(message));
    } catch {
      /* The socket has gone. Its close handler tidies up. */
    }
  }

  private broadcast(message: ServerMessage, except?: WebSocket): void {
    for (const ws of this.ctx.getWebSockets()) if (ws !== except && this.colorOf(ws)) this.send(ws, message);
  }

  private presenceFor(room: RoomData, color: Color, except?: WebSocket): ServerMessage {
    return { t: 'presence', present: this.present(except), awaySince: room.matched ? awaySince(room, color === 'w' ? 'b' : 'w') : null };
  }

  private announcePresence(room: RoomData, except?: WebSocket): void {
    for (const ws of this.ctx.getWebSockets()) {
      const color = ws === except ? null : this.colorOf(ws);
      if (color) this.send(ws, this.presenceFor(room, color, except));
    }
  }

  override async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    let message: ClientMessage;
    try {
      if (typeof raw !== 'string' || raw.length > 300) throw new Error('size');
      message = JSON.parse(raw) as ClientMessage;
    } catch {
      this.send(ws, { t: 'error', code: 'bad-message' });
      return;
    }
    const room = await this.load();
    if (!room) {
      this.send(ws, { t: 'error', code: 'no-room' });
      ws.close(4004, 'no-room');
      return;
    }

    if (message.t === 'join') {
      const key = typeof message.key === 'string' ? message.key.slice(0, 64) : undefined;
      const seat = takeSeat(room, key, () => crypto.randomUUID(), crypto.getRandomValues(new Uint8Array(1))[0]! % 2 ? 'w' : 'b');
      if (!seat) {
        this.send(ws, { t: 'error', code: 'full' });
        ws.close(4003, 'full');
        return;
      }
      ws.serializeAttachment({ color: seat.color });
      delete room.away[seat.color];
      // In a matched game each seat is tied to the first checked profile that sits in it.
      const claimed = message.player;
      if (room.matched && claimed && typeof claimed.id === 'string' && !room.players?.[seat.color] && !room.result) {
        const hash = await hashSecret(claimed.secret);
        if (hash && (await ranks(this.env).verify(claimed.id, hash))) room.players = { ...room.players, [seat.color]: claimed.id };
      }
      await this.save(room);
      this.send(ws, { t: 'state', color: seat.color, key: seat.key, pgn: room.pgn, present: this.present(), result: room.result, matched: room.matched });
      this.announcePresence(room);
      return;
    }

    const color = this.colorOf(ws);
    if (!color) {
      this.send(ws, { t: 'error', code: 'bad-message' });
      return;
    }
    if (message.t === 'sync') {
      this.send(ws, { t: 'state', color, key: room.seats[color]!, pgn: room.pgn, present: this.present(), result: room.result, matched: room.matched });
    } else if (message.t === 'move') {
      const promotion = typeof message.promotion === 'string' && PIECES.has(message.promotion) ? message.promotion : undefined;
      const played = SQUARE.test(String(message.from)) && SQUARE.test(String(message.to)) ? playMove(room, color, message.from, message.to, promotion) : null;
      if (!played) {
        // The phone is out of step with the room, so send it the true position.
        this.send(ws, { t: 'state', color, key: room.seats[color]!, pgn: room.pgn, present: this.present(), result: room.result, matched: room.matched });
        return;
      }
      await this.save(room, true);
      this.broadcast(played);
      await this.rate(room);
    } else if (message.t === 'resign' || message.t === 'claim') {
      const result = message.t === 'resign' ? resign(room, color) : claimWin(room, color, Date.now());
      if (!result) return;
      await this.save(room);
      this.broadcast({ t: 'over', result });
      await this.rate(room);
    } else if (message.t === 'emote') {
      // Only ids on the shared list are passed on, and not too often.
      const emote = emoteById(message.id);
      const seat = (ws.deserializeAttachment() ?? {}) as { color?: Color; emoteAt?: number };
      const now = Date.now();
      if (!emote || (seat.emoteAt && now - seat.emoteAt < EMOTE_GAP_MS)) return;
      ws.serializeAttachment({ ...seat, emoteAt: now });
      this.broadcast({ t: 'emote', from: color, id: emote.id }, ws);
    }
  }

  override async webSocketClose(ws: WebSocket): Promise<void> {
    const color = this.colorOf(ws);
    const room = await this.load();
    if (!color || !room) return;
    if (!this.present(ws)[color]) {
      room.away[color] = Date.now();
      await this.save(room);
    }
    this.announcePresence(room, ws);
  }

  override async webSocketError(ws: WebSocket): Promise<void> {
    await this.webSocketClose(ws);
  }

  override async alarm(): Promise<void> {
    for (const ws of this.ctx.getWebSockets()) ws.close(4004, 'expired');
    await this.ctx.storage.deleteAll();
  }
}

export class Lobby extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // Keep-alive pings are answered without waking the lobby, so they cost nothing.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  override async fetch(): Promise<Response> {
    const waiting = this.ctx.getWebSockets().filter((ws) => ws.readyState === WebSocket.OPEN);
    return socketResponse((server) => {
      this.ctx.acceptWebSocket(server);
      const say = (ws: WebSocket, message: LobbyMessage): void => {
        try {
          ws.send(JSON.stringify(message));
        } catch {
          /* Gone. */
        }
      };
      const partner = waiting[0];
      if (!partner) {
        say(server, { t: 'waiting' });
        return;
      }
      this.ctx.waitUntil(
        createRoom(this.env, true).then((code) => {
          for (const ws of [partner, server]) {
            if (code) say(ws, { t: 'matched', code });
            ws.close(1000, 'matched');
          }
        }),
      );
    });
  }

  override async webSocketClose(): Promise<void> {
    /* A player who stops waiting simply drops out of the list. */
  }
}

const PROFILE_PATHS = new Set(['/players', '/board', '/groups', '/groups/join', '/groups/leave']);

function cors(env: Env, request: Request): Record<string, string> | null {
  const origin = request.headers.get('Origin');
  if (!origin || !env.ALLOWED_ORIGINS.split(',').includes(origin)) return null;
  return { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', Vary: 'Origin' };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/') return new Response('battle-chess rooms');
    // Only the game's own site may use the service.
    const headers = cors(env, request);
    if (!headers) return new Response('Forbidden', { status: 403 });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });

    if (url.pathname === '/rooms' && request.method === 'POST') {
      const code = await createRoom(env, false);
      return code ? Response.json({ code }, { headers }) : new Response('Busy', { status: 503, headers });
    }
    if (request.method === 'POST' && PROFILE_PATHS.has(url.pathname)) {
      let body: Record<string, unknown>;
      try {
        const text = await request.text();
        if (text.length > 500) throw new Error('size');
        body = JSON.parse(text) as Record<string, unknown>;
      } catch {
        return new Response('Bad request', { status: 400, headers });
      }
      const id = typeof body.id === 'string' ? body.id : '';
      const store = ranks(env);
      if (url.pathname === '/board') {
        const scope = body.scope === 'country' || body.scope === 'group' ? body.scope : 'global';
        const key = scope === 'group' ? (cleanCode(String(body.key ?? '')) ?? '') : scope === 'country' ? String(body.key ?? '').slice(0, 2).toUpperCase() : '';
        return Response.json(await store.board(scope, key, id), { headers });
      }
      const hash = await hashSecret(body.secret);
      if (!hash) return new Response('Bad request', { status: 400, headers });
      const code = cleanCode(String(body.code ?? '')) ?? '';
      // The country comes from the connection, never from what the phone says.
      const country = typeof request.cf?.country === 'string' ? request.cf.country.slice(0, 2).toUpperCase() : '';
      const profile =
        url.pathname === '/players'
          ? await store.register(id, hash, body.adj, body.animal, country)
          : url.pathname === '/groups'
            ? await store.createGroup(id, hash)
            : url.pathname === '/groups/join'
              ? await store.joinGroup(id, hash, code)
              : await store.leaveGroup(id, hash, code);
      return profile ? Response.json(profile, { headers }) : new Response('Refused', { status: 403, headers });
    }
    const isSocket = request.headers.get('Upgrade') === 'websocket';
    const room = /^\/rooms\/([A-Za-z]+)\/ws$/.exec(url.pathname);
    const code = room ? cleanCode(room[1]!) : null;
    if (isSocket && code) return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(request);
    if (isSocket && url.pathname === '/lobby/ws') return env.LOBBY.get(env.LOBBY.idFromName('lobby')).fetch(request);
    return new Response('Not found', { status: 404, headers });
  },
} satisfies ExportedHandler<Env>;
