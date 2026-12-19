import { loadSeat, saveSeat } from '../game/save';
import type { ClientMessage, LobbyMessage, ServerMessage } from './protocol';
import { knownIdentity } from './profile';

/** The phone's side of online play. The address of the service is set when the site is built. */

const configured = (import.meta.env.VITE_ONLINE_URL as string | undefined)?.replace(/\/+$/, '');
export const ONLINE_URL: string | null = configured || null;

const socketUrl = (path: string): string => `${ONLINE_URL!.replace(/^http/, 'ws')}${path}`;

export function inviteLink(code: string): string {
  return `${location.origin}${import.meta.env.BASE_URL}?g=${code}`;
}

export async function createRoom(): Promise<string> {
  const response = await fetch(`${ONLINE_URL}/rooms`, { method: 'POST' });
  if (!response.ok) throw new Error(`rooms ${response.status}`);
  return ((await response.json()) as { code: string }).code;
}

export interface RoomConnection {
  send(message: ClientMessage): void;
  close(): void;
}

/** Joins a game room and keeps the connection alive, reconnecting whenever the phone drops off the network. */
export function joinRoom(code: string, onMessage: (message: ServerMessage) => void, onStatus: (connected: boolean) => void): RoomConnection {
  let ws: WebSocket | null = null;
  let done = false;
  let attempt = 0;
  let retry = 0;

  const open = (): void => {
    if (done) return;
    const socket = new WebSocket(socketUrl(`/rooms/${code}/ws`));
    ws = socket;
    socket.onopen = () => {
      attempt = 0;
      // A profile, if this phone has one, lets a matched game count towards its rating.
      const me = knownIdentity();
      socket.send(JSON.stringify({ t: 'join', key: loadSeat(code), ...(me ? { player: { id: me.id, secret: me.secret } } : {}) } satisfies ClientMessage));
    };
    socket.onmessage = (event) => {
      if (event.data === 'pong' || typeof event.data !== 'string') return;
      const message = JSON.parse(event.data) as ServerMessage;
      if (message.t === 'state') {
        saveSeat(code, message.key);
        onStatus(true);
      }
      // A full or missing room will not change, so stop trying.
      if (message.t === 'error' && message.code !== 'bad-message') done = true;
      onMessage(message);
    };
    socket.onclose = () => {
      if (ws !== socket) return;
      ws = null;
      if (done) return;
      onStatus(false);
      retry = window.setTimeout(open, Math.min(8000, 500 * 2 ** attempt++));
    };
  };

  const ping = window.setInterval(() => {
    if (ws?.readyState === WebSocket.OPEN) ws.send('ping');
  }, 30_000);
  // Phones cut connections in the background. Reconnect as soon as the game is looked at again.
  const wake = (): void => {
    if (document.visibilityState === 'visible' && !ws && !done) {
      window.clearTimeout(retry);
      open();
    }
  };
  document.addEventListener('visibilitychange', wake);
  window.addEventListener('online', wake);
  open();

  return {
    send(message) {
      if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(message));
    },
    close() {
      done = true;
      window.clearTimeout(retry);
      window.clearInterval(ping);
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('online', wake);
      ws?.close();
    },
  };
}

/** Waits in the lobby for another player. Returns a function that stops waiting. */
export function findMatch(onMatched: (code: string) => void, onFailed: () => void): () => void {
  let stopped = false;
  const ws = new WebSocket(socketUrl('/lobby/ws'));
  const ping = window.setInterval(() => {
    if (ws.readyState === WebSocket.OPEN) ws.send('ping');
  }, 30_000);
  ws.onmessage = (event) => {
    if (event.data === 'pong' || typeof event.data !== 'string') return;
    const message = JSON.parse(event.data) as LobbyMessage;
    if (message.t === 'matched' && !stopped) {
      stopped = true;
      onMatched(message.code);
    }
  };
  ws.onclose = () => {
    window.clearInterval(ping);
    if (!stopped) onFailed();
  };
  return () => {
    stopped = true;
    ws.close();
  };
}
