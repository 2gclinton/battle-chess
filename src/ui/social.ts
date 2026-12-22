import { ADJECTIVES, ANIMALS, BADGES, clanName, CREWS, nickname } from '../game/names';
import { levelProgress, loadXp, POWERS_IN_ORDER, unlockedPowers } from '../game/progress';
import { CLAN_SIZE, cleanSocialCode, seenText, SOCIAL_CODE_LENGTH, type Person, type SocialAction, type SocialState } from '../game/social';
import { loadWallet } from '../game/wallet';
import { ONLINE_URL } from '../online/connection';
import { identity, register, saveIdentity } from '../online/profile';
import { cachedSocial, social, SOCIAL_ON } from '../online/social';
import { el, type Screen } from './dom';
import { spriteIcon } from './gallery';
import { navBar } from './nav';

/**
 * The player's profile, friends and clan, on one screen with three parts. The profile works with no
 * network. Friends and clans need bonkmate.com; with no connection they show what was seen last.
 */

export type SocialTab = 'me' | 'friends' | 'clan';
const PREFILL = 'bonkmate.prefill';

/** A friend or clan link (?friend=CODE or ?clan=CODE) opens this screen with the code filled in. */
export function takePrefill(params: URLSearchParams): SocialTab | null {
  const friend = cleanSocialCode(params.get('friend') ?? '');
  const clan = cleanSocialCode(params.get('clan') ?? '');
  if (!friend && !clan) return null;
  sessionStorage.setItem(PREFILL, JSON.stringify({ friend, clan }));
  return friend ? 'friends' : 'clan';
}
function readPrefill(): { friend: string; clan: string } {
  try {
    const raw = JSON.parse(sessionStorage.getItem(PREFILL) ?? 'null') as { friend?: string; clan?: string } | null;
    sessionStorage.removeItem(PREFILL);
    return { friend: raw?.friend ?? '', clan: raw?.clan ?? '' };
  } catch {
    return { friend: '', clan: '' };
  }
}

const link = (key: 'friend' | 'clan', code: string): string => `${location.origin}${import.meta.env.BASE_URL}?${key}=${code}`;

async function share(text: string, url: string): Promise<string> {
  try {
    if (navigator.share) {
      await navigator.share({ text, url });
      return '';
    }
    await navigator.clipboard.writeText(`${text} ${url}`);
    return 'Copied. Paste it to your friend.';
  } catch {
    return '';
  }
}

/** A button that asks "Sure?" on the first tap and acts on the second. */
function sureButton(label: string, act: () => void, className = 'btn small'): HTMLButtonElement {
  const b = el('button', { className, type: 'button', textContent: label });
  let armed = false;
  b.onclick = () => {
    if (armed) return act();
    armed = true;
    b.textContent = 'Sure?';
    b.classList.add('danger');
    window.setTimeout(() => {
      armed = false;
      b.textContent = label;
      b.classList.remove('danger');
    }, 3000);
  };
  return b;
}

function badge(colour: number, size = 40): HTMLElement {
  const b = el('div', { className: 'badge' });
  b.style.setProperty('--badge', BADGES[colour] ?? BADGES[0]);
  b.style.width = `${size}px`;
  b.style.height = `${Math.round(size * 1.15)}px`;
  b.setAttribute('aria-hidden', 'true');
  return b;
}

/** A word picker: ‹ Brave › */
function wordPicker(label: string, list: readonly string[], get: () => number, set: (i: number) => void): HTMLElement {
  const word = el('span', { className: 'word' });
  const show = (): void => {
    word.textContent = list[get()] ?? '';
  };
  const step = (by: number): void => {
    set((get() + by + list.length) % list.length);
    show();
  };
  const prev = el('button', { className: 'btn icon', type: 'button', textContent: '‹' });
  const next = el('button', { className: 'btn icon', type: 'button', textContent: '›' });
  prev.setAttribute('aria-label', `Previous ${label}`);
  next.setAttribute('aria-label', `Next ${label}`);
  prev.onclick = () => step(-1);
  next.onclick = () => step(1);
  show();
  const row = el('div', { className: 'wordpick' }, [prev, word, next]);
  row.setAttribute('aria-label', label);
  return row;
}

export const socialScreen =
  (first: SocialTab): Screen =>
  (root, go) => {
    let alive = true;
    let tab = first;
    let state: SocialState | null = SOCIAL_ON ? cachedSocial() : null;
    let online = false;
    let busy = false;
    let message = '';
    const prefill = readPrefill();
    const draft = { adj: Math.floor(Math.random() * ADJECTIVES.length), crew: Math.floor(Math.random() * CREWS.length), badge: 0 };

    const back = el('button', { className: 'btn icon', type: 'button', textContent: '‹' });
    back.setAttribute('aria-label', 'Back to home');
    back.onclick = () => go('home');
    const title = el('p', { className: 'turn' });
    const segs = el('div', { className: 'segs' });
    segs.setAttribute('role', 'tablist');
    const body = el('div', { className: 'social' });
    const note = el('p', { className: 'status' });
    note.setAttribute('aria-live', 'polite');

    const friendInput = el('input', { className: 'code', type: 'text', maxLength: SOCIAL_CODE_LENGTH + 2, placeholder: 'FRIEND CODE', autocapitalize: 'characters', autocomplete: 'off', spellcheck: false, value: prefill.friend });
    friendInput.setAttribute('aria-label', 'Friend code');
    const clanInput = el('input', { className: 'code', type: 'text', maxLength: SOCIAL_CODE_LENGTH + 2, placeholder: 'CLAN CODE', autocapitalize: 'characters', autocomplete: 'off', spellcheck: false, value: prefill.clan });
    clanInput.setAttribute('aria-label', 'Clan code');

    async function send(action: SocialAction, done?: () => void): Promise<void> {
      if (busy) return;
      busy = true;
      message = action.action === 'hello' ? message : 'Saving…';
      render();
      try {
        const next = await social(action);
        if (!alive) return;
        state = next;
        online = true;
        message = '';
        done?.();
      } catch (e) {
        if (!alive) return;
        message = (e as Error).message;
        if (action.action === 'hello') online = false;
      }
      busy = false;
      render();
    }

    const personRow = (p: Person, extra: string, actions: HTMLElement[]): HTMLElement =>
      el('li', { className: 'person' }, [
        el('span', { className: 'lv', textContent: String(p.level) }),
        el('div', { className: 'who' }, [el('strong', { textContent: nickname(p.adj, p.animal) }), el('small', { textContent: [extra, p.clan ? clanName(p.clan.adj, p.clan.crew) : '', seenText(p.seenDays)].filter(Boolean).join(' · ') })]),
        ...actions,
      ]);
    const small = (label: string, act: () => void, cls = 'btn small'): HTMLButtonElement => {
      const b = el('button', { className: cls, type: 'button', textContent: label, disabled: busy || !online });
      b.onclick = act;
      return b;
    };

    function meTab(): HTMLElement[] {
      const me = identity();
      const xp = loadXp();
      const prog = levelProgress(xp);
      const fill = el('div');
      fill.style.width = `${Math.round((100 * prog.into) / prog.span)}%`;
      const name = el('p', { className: 'big name', textContent: nickname(me.adj, me.animal) });
      const setName = (adj: number, animal: number): void => {
        const next = { ...identity(), adj, animal };
        saveIdentity(next);
        name.textContent = nickname(adj, animal);
        // The ratings service and the friends service each keep a copy of the name.
        if (ONLINE_URL) void register().catch(() => {});
        if (SOCIAL_ON) void social({ action: 'hello' }).then((s) => (state = s)).catch(() => {});
      };
      const stat = (value: string, label: string): HTMLElement => el('div', { className: 'stat' }, [el('strong', { textContent: value }), el('small', { textContent: label })]);
      const avatar = el('div', { className: 'avatar big' }, [spriteIcon('hero', 'k'), el('span', { className: 'lvl', textContent: String(prog.level) })]);
      const parts: HTMLElement[] = [
        el('div', { className: 'profile-head' }, [avatar, el('div', { className: 'who' }, [name, el('div', { className: 'xpbar' }, [fill]), el('small', { textContent: `${prog.into} of ${prog.span} XP to level ${prog.level + 1}` })])]),
        el('div', { className: 'stats' }, [stat(String(prog.level), 'Level'), stat(String(loadWallet().coins), 'Coins'), stat(`${unlockedPowers(xp).length}/${POWERS_IN_ORDER.length}`, 'Powers')]),
        el('p', { className: 'label', textContent: 'YOUR NAME' }),
        wordPicker('first word', ADJECTIVES, () => identity().adj, (i) => setName(i, identity().animal)),
        wordPicker('second word', ANIMALS, () => identity().animal, (i) => setName(identity().adj, i)),
        el('p', { className: 'hint after', textContent: 'Names are made from two words on a list, so nobody can type a rude name or a real one.' }),
      ];
      if (SOCIAL_ON && state) {
        const clan = state.clan;
        parts.push(
          el('div', { className: 'stats' }, [stat(state.friendCode, 'Friend code'), stat(String(state.friends.length), 'Friends'), stat(clan ? clanName(clan.adj, clan.crew) : 'None', 'Clan')]),
        );
      }
      return parts;
    }

    function codeCard(label: string, code: string, onShare: () => void): HTMLElement {
      const b = el('button', { className: 'btn', type: 'button', textContent: 'Share' });
      b.onclick = onShare;
      return el('div', { className: 'codecard' }, [el('div', {}, [el('small', { textContent: label }), el('p', { className: 'big', textContent: code })]), b]);
    }

    function friendsTab(): HTMLElement[] {
      if (!state) return [];
      const s = state;
      const add = small('Add', () => {
        const code = cleanSocialCode(friendInput.value);
        if (!code) {
          message = `A friend code is ${SOCIAL_CODE_LENGTH} letters and numbers.`;
          return render();
        }
        void send({ action: 'friend-add', code }, () => {
          friendInput.value = '';
          message = 'Asked. They will see your request when they open Bonkmate.';
        });
      }, 'btn');
      friendInput.onkeydown = (e) => {
        if (e.key === 'Enter') add.click();
      };
      const parts: HTMLElement[] = [
        codeCard('YOUR FRIEND CODE', s.friendCode, () => void share(`Add me on Bonkmate! My friend code is ${s.friendCode}.`, link('friend', s.friendCode)).then((m) => ((message = m), render()))),
        el('div', { className: 'row' }, [friendInput, add]),
      ];
      if (s.incoming.length) {
        parts.push(
          el('p', { className: 'label', textContent: 'WANTS TO BE YOUR FRIEND' }),
          el('ul', { className: 'people' }, s.incoming.map((p) => personRow(p, '', [small('Yes', () => void send({ action: 'friend-add', code: p.code }), 'btn small yes'), small('No', () => void send({ action: 'friend-remove', code: p.code }))]))),
        );
      }
      parts.push(el('p', { className: 'label', textContent: `FRIENDS (${s.friends.length})` }));
      parts.push(
        s.friends.length
          ? el('ul', { className: 'people' }, s.friends.map((p) => personRow(p, '', [sureButton('Remove', () => void send({ action: 'friend-remove', code: p.code }))])))
          : el('p', { className: 'hint after', textContent: 'No friends yet. Share your code with a friend, or type theirs above. They have to say yes.' }),
      );
      if (s.outgoing.length) {
        parts.push(
          el('p', { className: 'label', textContent: 'WAITING FOR A YES' }),
          el('ul', { className: 'people' }, s.outgoing.map((p) => personRow(p, '', [small('Cancel', () => void send({ action: 'friend-remove', code: p.code }))]))),
        );
      }
      return parts;
    }

    function clanTab(): HTMLElement[] {
      if (!state) return [];
      const s = state;
      const clan = s.clan;
      if (!clan) {
        const join = small('Join', () => {
          const code = cleanSocialCode(clanInput.value);
          if (!code) {
            message = `A clan code is ${SOCIAL_CODE_LENGTH} letters and numbers.`;
            return render();
          }
          void send({ action: 'clan-join', code }, () => (clanInput.value = ''));
        }, 'btn');
        clanInput.onkeydown = (e) => {
          if (e.key === 'Enter') join.click();
        };
        const preview = el('div', { className: 'clanhead' });
        const showPreview = (): void => preview.replaceChildren(badge(draft.badge, 44), el('p', { className: 'big name', textContent: clanName(draft.adj, draft.crew) }));
        showPreview();
        const colours = el(
          'div',
          { className: 'picks centre' },
          BADGES.map((_, i) => {
            const b = el('button', { className: 'pick', type: 'button' }, [badge(i, 26)]);
            b.setAttribute('aria-label', `Badge colour ${i + 1}`);
            b.setAttribute('aria-pressed', String(i === draft.badge));
            b.onclick = () => {
              draft.badge = i;
              colours.querySelectorAll('.pick').forEach((x, j) => x.setAttribute('aria-pressed', String(j === i)));
              showPreview();
            };
            return b;
          }),
        );
        return [
          el('p', { className: 'label', textContent: 'JOIN A CLAN' }),
          el('div', { className: 'row' }, [clanInput, join]),
          el('p', { className: 'hint after', textContent: 'Clans are private. Ask a clan member for its code.' }),
          el('p', { className: 'label', textContent: 'OR START YOUR OWN' }),
          preview,
          wordPicker('first word', ADJECTIVES, () => draft.adj, (i) => ((draft.adj = i), showPreview())),
          wordPicker('second word', CREWS, () => draft.crew, (i) => ((draft.crew = i), showPreview())),
          colours,
          small('Start clan', () => void send({ action: 'clan-create', ...draft }), 'btn primary'),
        ];
      }
      const name = clanName(clan.adj, clan.crew);
      const friendCodes = new Set([...s.friends, ...s.outgoing, ...s.incoming].map((p) => p.code));
      const total = clan.members.reduce((sum, m) => sum + m.level, 0);
      return [
        el('div', { className: 'clanhead' }, [badge(clan.badge, 44), el('div', {}, [el('p', { className: 'big name', textContent: name }), el('small', { textContent: `${clan.members.length} of ${CLAN_SIZE} players · clan level ${total}` })])]),
        codeCard('CLAN CODE', clan.code, () => void share(`Join my Bonkmate clan, ${name}! The code is ${clan.code}.`, link('clan', clan.code)).then((m) => ((message = m), render()))),
        el('p', { className: 'label', textContent: 'MEMBERS' }),
        el(
          'ol',
          { className: 'people' },
          clan.members.map((m) => {
            const you = m.code === s.friendCode;
            const actions: HTMLElement[] = [];
            if (!you && !friendCodes.has(m.code)) actions.push(small('+ Friend', () => void send({ action: 'friend-add', code: m.code }, () => (message = 'Asked. They have to say yes.'))));
            if (!you && clan.mine) actions.push(sureButton('Remove', () => void send({ action: 'clan-remove', code: m.code })));
            return personRow({ ...m, clan: null }, [m.leader ? 'Leader' : '', you ? 'You' : ''].filter(Boolean).join(' · '), actions);
          }),
        ),
        sureButton('Leave clan', () => void send({ action: 'clan-leave' }), 'btn'),
        el('p', { className: 'hint after', textContent: clan.mine ? 'You lead this clan. If you leave, the longest-standing member takes over.' : 'Only the leader can remove players.' }),
      ];
    }

    function render(): void {
      const incoming = state?.incoming.length ?? 0;
      const labels: Array<[SocialTab, string]> = [
        ['me', 'Profile'],
        ['friends', incoming ? `Friends (${incoming})` : 'Friends'],
        ['clan', 'Clan'],
      ];
      title.textContent = tab === 'me' ? 'Profile' : tab === 'friends' ? 'Friends' : 'Clan';
      segs.replaceChildren(
        ...labels.map(([id, label]) => {
          const b = el('button', { className: 'btn seg', type: 'button', textContent: label });
          b.setAttribute('role', 'tab');
          b.setAttribute('aria-selected', String(id === tab));
          b.setAttribute('aria-pressed', String(id === tab));
          b.onclick = () => {
            tab = id;
            message = '';
            render();
          };
          return b;
        }),
      );
      let parts: HTMLElement[];
      if (tab === 'me') parts = meTab();
      else if (!SOCIAL_ON) parts = [el('p', { className: 'caption', textContent: 'Friends and clans are on bonkmate.com. Open the game there to use them.' })];
      else if (!state) parts = [el('p', { className: 'caption', textContent: busy ? 'Loading…' : 'Friends and clans need the internet.' })];
      else parts = tab === 'friends' ? friendsTab() : clanTab();
      body.replaceChildren(...parts);
      const offline = SOCIAL_ON && tab !== 'me' && state && !online && !busy;
      note.textContent = message || (offline ? 'Offline. This is what you saw last time.' : '');
    }

    root.replaceChildren(el('div', { className: 'bar' }, [back, title]), segs, body, note, navBar('friends', go));
    render();
    if (SOCIAL_ON) void send({ action: 'hello' });
    return () => {
      alive = false;
    };
  };
