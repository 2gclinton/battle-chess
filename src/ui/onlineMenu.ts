import { createRoom, findMatch, ONLINE_URL } from '../online/connection';
import { register } from '../online/profile';
import { cleanCode, CODE_LENGTH } from '../online/protocol';
import { el, type Screen } from './dom';

/** Online play: invite a friend, join with a code, or be matched with whoever is waiting. */
export const onlineMenu: Screen = (root, go) => {
  let stopWaiting: (() => void) | null = null;
  const status = el('p', { className: 'caption' });
  status.setAttribute('aria-live', 'polite');
  const back = el('button', { className: 'btn icon', type: 'button', textContent: '‹' });
  back.setAttribute('aria-label', 'Back to home');
  back.onclick = () => go('home');

  const invite = el('button', { className: 'btn primary tall', type: 'button', textContent: 'Invite a friend' });
  const match = el('button', { className: 'btn tall', type: 'button', textContent: 'Find a match' });
  const input = el('input', { className: 'code', type: 'text', maxLength: CODE_LENGTH, placeholder: 'CODE', autocapitalize: 'characters', autocomplete: 'off', spellcheck: false });
  input.setAttribute('aria-label', 'Game code from your friend');
  const join = el('button', { className: 'btn', type: 'button', textContent: 'Join' });

  invite.onclick = async () => {
    invite.disabled = true;
    status.textContent = 'Setting up your game…';
    try {
      go(`room:${await createRoom()}`);
    } catch {
      invite.disabled = false;
      status.textContent = 'Could not reach the game service. Check your connection and try again.';
    }
  };
  const enter = (): void => {
    const code = cleanCode(input.value);
    if (code) go(`room:${code}`);
    else status.textContent = `A game code is ${CODE_LENGTH} letters.`;
  };
  join.onclick = enter;
  input.onkeydown = (event) => {
    if (event.key === 'Enter') enter();
  };
  match.onclick = () => {
    if (stopWaiting) {
      stopWaiting();
      stopWaiting = null;
      match.textContent = 'Find a match';
      status.textContent = '';
      return;
    }
    match.textContent = 'Stop looking';
    status.textContent = 'Looking for another player. Keep this screen open.';
    // Matched games are rated, so make sure the service knows this phone's profile. The match goes ahead either way.
    void register().catch(() => {});
    stopWaiting = findMatch(
      (code) => go(`room:${code}`),
      () => {
        stopWaiting = null;
        match.textContent = 'Find a match';
        status.textContent = 'Lost the connection while looking. Try again.';
      },
    );
  };

  root.replaceChildren(
    el('div', { className: 'bar' }, [back, el('p', { className: 'turn', textContent: 'Play online' })]),
    ...(ONLINE_URL
      ? [
          el('div', { className: 'stack' }, [
            invite,
            el('p', { className: 'hint', textContent: 'Get a link to send. The game starts when your friend opens it.' }),
            el('div', { className: 'row' }, [input, join]),
            el('p', { className: 'hint', textContent: 'Or type the code a friend gave you.' }),
            match,
            el('p', { className: 'hint', textContent: 'Play whoever else is looking. These games count towards your rating. No chat.' }),
          ]),
          status,
        ]
      : [el('p', { className: 'caption', textContent: 'Online play is not switched on yet.' })]),
  );
  return () => stopWaiting?.();
};
