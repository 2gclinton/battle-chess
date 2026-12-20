import { ADJECTIVES, ANIMALS, groupName, nickname } from '../game/names';
import { ONLINE_URL } from '../online/connection';
import { createGroup, fetchBoard, identity, joinGroup, leaveGroup, register, rename } from '../online/profile';
import { cleanCode, CODE_LENGTH, type Board, type BoardScope, type Profile } from '../online/protocol';
import { navBar } from './nav';
import { el, type Screen } from './dom';

/** Ratings: this player's nickname and rating, and the leaderboards for everyone, a country, or a group. */

function countryName(code: string): string {
  try {
    return new Intl.DisplayNames(undefined, { type: 'region' }).of(code) ?? code;
  } catch {
    return code;
  }
}

export const ranks: Screen = (root, go) => {
  let alive = true;
  let profile: Profile | null = null;
  let board: Board | null = null;
  let view: { scope: BoardScope; key: string } = { scope: 'global', key: '' };
  let message = 'Loading…';
  let asked = 0;

  const back = el('button', { className: 'btn icon', type: 'button', textContent: '‹' });
  back.setAttribute('aria-label', 'Back to home');
  back.onclick = () => go('home');
  const name = el('p', { className: 'big name' });
  const standing = el('p', { className: 'caption' });
  const firstWord = el('button', { className: 'btn', type: 'button', textContent: 'Change first word' });
  const secondWord = el('button', { className: 'btn', type: 'button', textContent: 'Change second word' });
  const scopes = el('div', { className: 'row wrap' });
  const list = el('ol', { className: 'board-list' });
  const status = el('p', { className: 'hint' });
  status.setAttribute('aria-live', 'polite');
  const groupLine = el('p', { className: 'hint' });
  const input = el('input', { className: 'code', type: 'text', maxLength: CODE_LENGTH, placeholder: 'CODE', autocapitalize: 'characters', autocomplete: 'off', spellcheck: false });
  input.setAttribute('aria-label', 'Group code');
  const join = el('button', { className: 'btn', type: 'button', textContent: 'Join group' });
  const start = el('button', { className: 'btn', type: 'button', textContent: 'Start a group' });
  const leave = el('button', { className: 'btn', type: 'button', textContent: 'Leave this group' });

  function render(): void {
    const me = identity();
    name.textContent = nickname(me.adj, me.animal);
    standing.textContent = profile ? (profile.games ? `Rating ${profile.rating} after ${profile.games} rated ${profile.games === 1 ? 'game' : 'games'}` : `Rating ${profile.rating}. Play "Find a match" to get on the board.`) : '';
    const tabs: Array<{ scope: BoardScope; key: string; label: string }> = [{ scope: 'global', key: '', label: 'Everyone' }];
    if (profile?.country) tabs.push({ scope: 'country', key: profile.country, label: countryName(profile.country) });
    for (const g of profile?.groups ?? []) tabs.push({ scope: 'group', key: g.code, label: groupName(g.adj, g.place) });
    scopes.replaceChildren(
      ...tabs.map((tab) => {
        const b = el('button', { className: 'btn', type: 'button', textContent: tab.label });
        b.setAttribute('aria-pressed', String(tab.scope === view.scope && tab.key === view.key));
        b.onclick = () => show(tab.scope, tab.key);
        return b;
      }),
    );
    list.replaceChildren(
      ...(board?.rows ?? []).map((row) =>
        el('li', { className: row.me ? 'me' : '' }, [
          el('span', { className: 'place', textContent: String(row.rank) }),
          el('span', { className: 'who', textContent: nickname(row.adj, row.animal) + (row.me ? ' (you)' : '') }),
          el('span', { className: 'score', textContent: row.games ? String(row.rating) : 'new' }),
        ]),
      ),
    );
    const outside = board?.mine && board.mine.rank > (board.rows.length || 0);
    status.textContent = message || (board && board.rows.length === 0 ? 'Nobody is on this board yet.' : outside ? `You are number ${board!.mine!.rank} of ${board!.total}.` : '');
    const group = view.scope === 'group' ? profile?.groups.find((g) => g.code === view.key) : undefined;
    groupLine.textContent = group ? `${groupName(group.adj, group.place)}. Share this code so others can join: ${group.code}` : 'A group is a private board for a class, a school or friends. Join one with its code, or start one and share the code.';
    leave.hidden = !group;
  }

  async function show(scope: BoardScope, key: string): Promise<void> {
    view = { scope, key };
    const ticket = ++asked;
    message = 'Loading…';
    render();
    try {
      const got = await fetchBoard(scope, key);
      if (!alive || ticket !== asked) return;
      board = got;
      message = '';
    } catch {
      if (!alive || ticket !== asked) return;
      message = 'Could not reach the game service. Check your connection.';
    }
    render();
  }

  /** Runs a change to the profile, then shows the board it affects. */
  async function change(work: () => Promise<Profile>, failed: string, then?: (p: Profile) => { scope: BoardScope; key: string }): Promise<void> {
    try {
      const next = await work();
      if (!alive) return;
      profile = next;
      const target = then?.(next) ?? view;
      await show(target.scope, target.key);
    } catch {
      if (!alive) return;
      message = failed;
      render();
    }
  }

  firstWord.onclick = () => void change(() => rename((identity().adj + 1) % ADJECTIVES.length, identity().animal), 'Could not save the new name.');
  secondWord.onclick = () => void change(() => rename(identity().adj, (identity().animal + 1) % ANIMALS.length), 'Could not save the new name.');
  start.onclick = () => {
    const before = new Set((profile?.groups ?? []).map((g) => g.code));
    void change(createGroup, 'Could not start a group. You can be in five at most.', (p) => {
      const fresh = p.groups.find((g) => !before.has(g.code));
      return fresh ? { scope: 'group', key: fresh.code } : view;
    });
  };
  const enter = (): void => {
    const code = cleanCode(input.value);
    if (!code) {
      message = `A group code is ${CODE_LENGTH} letters.`;
      render();
      return;
    }
    input.value = '';
    void change(() => joinGroup(code), 'No group has that code, or it is full.', () => ({ scope: 'group', key: code }));
  };
  join.onclick = enter;
  input.onkeydown = (event) => {
    if (event.key === 'Enter') enter();
  };
  leave.onclick = () => {
    const code = view.key;
    void change(() => leaveGroup(code), 'Could not leave the group.', () => ({ scope: 'global', key: '' }));
  };

  root.replaceChildren(
    el('div', { className: 'bar' }, [back, el('p', { className: 'turn', textContent: 'Ratings' })]),
    ...(ONLINE_URL
      ? [
          el('div', { className: 'invite' }, [name, standing, el('div', { className: 'row' }, [firstWord, secondWord])]),
          el('p', { className: 'hint', textContent: 'Your name is two words from a list. Only games from "Find a match" change your rating.' }),
          scopes,
          list,
          status,
          groupLine,
          el('div', { className: 'row' }, [input, join]),
          el('div', { className: 'row' }, [start, leave]),
        ]
      : [el('p', { className: 'caption', textContent: 'Ratings need online play, which is not switched on yet.' })]),
    navBar('ranks', go),
  );
  if (ONLINE_URL) {
    render();
    void change(register, 'Could not reach the game service. Check your connection.');
  }
  return () => {
    alive = false;
  };
};
