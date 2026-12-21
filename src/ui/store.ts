import { PIECE_TYPES, SKINS, wear, type Army, type PieceType } from '../engine/sprites';
import { COIN_PACKS, packCoins, packPrice, PACKS_PER_DAY, type CoinPack } from '../game/coinPackData';
import { grownUpQuestion } from '../game/coinPacks';
import { ACCOUNTS_ON, checkout, currentAccount, pushWallet, sendCode, signInWithCode, signOut, syncWallet, type Account } from '../online/account';
import { EMOTES } from '../game/emotes';
import { loadSettings } from '../game/save';
import {
  buyBundle, buyDeal, catalog, featuredBundles, claimGift, dayKey, DEAL_DISCOUNTS, giftFor, giftReady, loadStoreState, maxPieceLevel,
  nextStreak, nextUpgrade, pieceLevel, refresh, salePrice, saveStoreState, type Item,
} from '../game/store';
import { buy, loadWallet, saveWallet, type Wallet } from '../game/wallet';
import { el, type Screen } from './dom';
import { emoteFace } from './emoteFace';
import { PIECE_NAMES, spriteIcon } from './gallery';
import { pixelIcon } from './icons';
import { navBar } from './nav';

/**
 * The shop: a free gift each day, three daily deals, piece upgrades, bundles and coin packs.
 * Every coin purchase is confirmed first. Coin packs for real money pass a grown-up check.
 */

const ARMY_NAMES: Record<Army, string> = { hero: 'Heroes', skel: 'Skeletons' };
const cap = (s: string): string => s[0]!.toUpperCase() + s.slice(1);

/** Time left until local midnight, such as "5h 12m". */
function untilMidnight(now: Date): string {
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const mins = Math.max(1, Math.ceil((end.getTime() - now.getTime()) / 60000));
  return mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins}m`;
}

/** A picture of an item: the piece for an attack, the king in the skin's colours, or the emote's face. */
function itemIcon(it: Item): HTMLCanvasElement {
  if (it.kind === 'attack') return spriteIcon(it.army!, it.type!);
  if (it.kind === 'skin') {
    const skin = SKINS.find((s) => `skin:${s.id}` === it.id)!;
    const worn = loadSettings().skins[skin.army];
    wear(skin.army, skin.id);
    const icon = spriteIcon(skin.army, 'k');
    wear(skin.army, worn);
    return icon;
  }
  const emote = EMOTES.find((e) => `emote:${e.id}` === it.id)!;
  const face = emoteFace('hero', emote.mood);
  face.className = '';
  return face;
}

function itemKind(it: Item): string {
  if (it.kind === 'attack') return `${it.army === 'hero' ? 'Hero' : 'Skeleton'} ${PIECE_NAMES[it.type!]} attack`;
  if (it.kind === 'skin') return `${ARMY_NAMES[it.army!]} skin`;
  return 'Emote';
}

const coinTag = (n: number): HTMLElement => el('span', { className: 'cost' }, [pixelIcon('coin'), String(n)]);

export const store: Screen = (root, go) => {
  let wallet: Wallet = loadWallet();
  const today = dayKey(new Date());
  let state = refresh(loadStoreState(), wallet, today);
  saveStoreState(state);
  let army: Army = 'hero';
  let account: Account | null = null;

  const back = el('button', { className: 'btn icon', type: 'button', textContent: '‹' });
  back.setAttribute('aria-label', 'Back to home');
  back.onclick = () => go('home');
  const purse = el('div', { className: 'pill' });
  const body = el('div', { className: 'store' });
  const toast = el('p', { className: 'toast', hidden: true });
  toast.setAttribute('role', 'status');
  const sheet = el('div', { className: 'sheet', hidden: true });
  sheet.setAttribute('role', 'dialog');
  sheet.onclick = (e) => {
    if (e.target === sheet) closeSheet();
  };

  root.replaceChildren(el('div', { className: 'bar' }, [back, el('h1', { className: 'small', textContent: 'SHOP' }), purse]), body, toast, navBar('store', go), sheet);

  let toastTimer = 0;
  const say = (text: string): void => {
    toast.textContent = text;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => (toast.hidden = true), 2200);
  };

  function closeSheet(): void {
    sheet.hidden = true;
  }

  /** Asks before spending coins, so a stray tap never buys anything. */
  function confirmBuy(title: string, detail: string, price: number, pay: (w: Wallet) => Wallet | null, done: string): void {
    const short = price - wallet.coins;
    const ok = el('button', { className: 'btn primary', type: 'button' }, short > 0 ? [`${short} more coins needed`] : ['Buy for ', coinTag(price)]);
    ok.disabled = short > 0;
    const cancel = el('button', { className: 'btn', type: 'button', textContent: 'Not now' });
    cancel.onclick = closeSheet;
    ok.onclick = () => {
      const paid = pay(loadWallet());
      closeSheet();
      if (!paid) return;
      wallet = paid;
      saveWallet(wallet);
      if (account) void pushWallet(wallet);
      say(done);
      render();
    };
    sheet.setAttribute('aria-label', title);
    sheet.replaceChildren(el('div', { className: 'sheet-body' }, [el('p', { className: 'sheet-title', textContent: title }), el('p', { className: 'hint', textContent: detail }), el('div', { className: 'row' }, [cancel, ok])]));
    sheet.hidden = false;
    cancel.focus();
  }

  /** A sheet with a title, some lines and buttons. Returns the body so a step can add to it. */
  function showSheet(title: string, ...parts: HTMLElement[]): void {
    sheet.setAttribute('aria-label', title);
    sheet.replaceChildren(el('div', { className: 'sheet-body' }, [el('p', { className: 'sheet-title', textContent: title }), ...parts]));
    sheet.hidden = false;
  }

  /** Step 1 of buying coins: a sum in words that a young child cannot easily answer. */
  function grownUpCheck(intro: string, then: () => void): void {
    const q = grownUpQuestion(Math.random);
    const input = el('input', { className: 'code answer', inputMode: 'numeric', autocomplete: 'off' });
    input.setAttribute('aria-label', 'Answer');
    const wrong = el('p', { className: 'hint warn', hidden: true, textContent: 'That is not right. Ask a grown-up to help.' });
    const next = el('button', { className: 'btn primary', type: 'button', textContent: 'Continue' });
    const cancel = el('button', { className: 'btn', type: 'button', textContent: 'Cancel' });
    cancel.onclick = closeSheet;
    next.onclick = () => {
      if (Number(input.value.trim()) !== q.answer) {
        wrong.hidden = false;
        input.value = '';
        input.focus();
        return;
      }
      then();
    };
    const terms = el('p', { className: 'hint fine' }, [
      'Buying means you agree to the ',
      el('a', { href: `${import.meta.env.BASE_URL}terms/`, target: '_blank', textContent: 'terms' }),
      ' and ',
      el('a', { href: `${import.meta.env.BASE_URL}privacy/`, target: '_blank', textContent: 'privacy policy' }),
      '.',
    ]);
    showSheet('Grown-ups only', el('p', { className: 'hint', textContent: `${intro} To carry on, answer this:` }), el('p', { className: 'caption', textContent: q.question }), input, wrong, el('div', { className: 'row' }, [cancel, next]), terms);
    input.focus();
  }

  /** Step 2, if needed: the grown-up signs in with a code sent to their email. */
  function signIn(then: () => void): void {
    const email = el('input', { className: 'code email', type: 'email', autocomplete: 'email', placeholder: 'grown-up@example.com' });
    email.setAttribute('aria-label', 'Email address');
    const note = el('p', { className: 'hint warn', hidden: true });
    const send = el('button', { className: 'btn primary', type: 'button', textContent: 'Send code' });
    const cancel = el('button', { className: 'btn', type: 'button', textContent: 'Cancel' });
    cancel.onclick = closeSheet;
    send.onclick = async () => {
      const address = email.value.trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(address)) {
        note.textContent = 'Please type a whole email address.';
        note.hidden = false;
        return;
      }
      send.disabled = true;
      try {
        await sendCode(address);
        enterCode(address, then);
      } catch {
        note.textContent = 'The code could not be sent. Check the address and try again.';
        note.hidden = false;
        send.disabled = false;
      }
    };
    showSheet(
      'Grown-up sign-in',
      el('p', { className: 'hint', textContent: 'Coins you buy are kept in this account, so they follow the player to any phone. We only use the email to sign in.' }),
      email,
      note,
      el('div', { className: 'row' }, [cancel, send]),
    );
    email.focus();
  }

  function enterCode(address: string, then: () => void): void {
    const code = el('input', { className: 'code answer', inputMode: 'numeric', autocomplete: 'one-time-code' });
    code.setAttribute('aria-label', 'Code from the email');
    const note = el('p', { className: 'hint warn', hidden: true, textContent: 'That code did not work. Try again.' });
    const ok = el('button', { className: 'btn primary', type: 'button', textContent: 'Sign in' });
    const cancel = el('button', { className: 'btn', type: 'button', textContent: 'Cancel' });
    cancel.onclick = closeSheet;
    ok.onclick = async () => {
      ok.disabled = true;
      try {
        await signInWithCode(address, code.value.trim());
        account = await currentAccount();
        await sync();
        then();
      } catch {
        note.hidden = false;
        ok.disabled = false;
      }
    };
    showSheet('Check your email', el('p', { className: 'hint', textContent: `We sent a code to ${address}. Type it here.` }), code, note, el('div', { className: 'row' }, [cancel, ok]));
    code.focus();
  }

  /** Step 3: off to Stripe's own payment page. */
  async function pay(pack: CoinPack): Promise<void> {
    showSheet('Opening checkout...', el('p', { className: 'hint', textContent: `${pack.name}: ${packCoins(pack)} coins for ${packPrice(pack)}.` }));
    try {
      await checkout(pack.id);
    } catch (e) {
      const close = el('button', { className: 'btn', type: 'button', textContent: 'OK' });
      close.onclick = closeSheet;
      showSheet('Checkout did not open', el('p', { className: 'hint', textContent: e instanceof Error ? e.message : 'Please try again later.' }), close);
    }
  }

  function openPack(pack: CoinPack): void {
    grownUpCheck(`${pack.name} costs ${packPrice(pack)} of real money.`, () => (account ? void pay(pack) : signIn(() => void pay(pack))));
  }

  /** Brings in coins bought on any device, and saves this phone's unlocks to the account. */
  async function sync(): Promise<void> {
    if (!account) return;
    try {
      const got = await syncWallet();
      wallet = got.wallet;
      if (got.arrived) say(`+${got.arrived} coins arrived!`);
      render();
    } catch {
      /* Offline or signed out: the phone keeps its own wallet until next time. */
    }
  }

  function section(title: string, note: string, ...children: HTMLElement[]): HTMLElement {
    return el('section', { className: 'shelf' }, [el('div', { className: 'shelf-head' }, [el('h2', { textContent: title }), el('span', { textContent: note })]), ...children]);
  }

  function giftCard(): HTMLElement {
    const ready = giftReady(state, today);
    const streak = ready ? nextStreak(state, today) : state.streak;
    const coins = giftFor(ready ? streak : streak + 1);
    const b = el('button', { className: ready ? 'btn primary' : 'btn', type: 'button' }, ready ? ['Collect ', coinTag(giftFor(streak))] : [`Next in ${untilMidnight(new Date())}`]);
    b.disabled = !ready;
    b.onclick = () => {
      const got = claimGift(state, loadWallet(), today);
      if (!got) return;
      state = got.state;
      wallet = got.wallet;
      saveStoreState(state);
      saveWallet(wallet);
      if (account) void pushWallet(wallet);
      say(`+${got.coins} coins`);
      render();
    };
    const line = ready ? `Day ${streak} in a row. Come back daily for a bigger gift.` : `Tomorrow: ${coins} coins if you come back.`;
    return el('div', { className: 'gift' }, [pixelIcon('chest'), el('div', { className: 'gift-text' }, [el('strong', { textContent: 'Free daily gift' }), el('small', { textContent: line })]), b]);
  }

  function dealCards(): HTMLElement {
    const items = catalog();
    return el(
      'div',
      { className: 'deals' },
      state.deals.map((id, slot) => {
        const it = items.find((x) => x.id === id);
        if (!it) return el('div');
        const off = DEAL_DISCOUNTS[slot] ?? 30;
        const price = salePrice(it.price, off);
        const owned = wallet.owned.includes(id);
        const b = el('button', { className: owned ? 'deal sold' : 'deal', type: 'button' }, [
          el('span', { className: 'off', textContent: `-${off}%` }),
          itemIcon(it),
          el('strong', { textContent: it.name }),
          el('small', { textContent: itemKind(it) }),
          owned ? el('span', { className: 'cost', textContent: 'Bought' }) : el('span', { className: 'prices' }, [el('s', { textContent: String(it.price) }), coinTag(price)]),
        ]);
        b.disabled = owned;
        b.setAttribute('aria-label', owned ? `${it.name}, bought` : `${it.name}, ${itemKind(it)}, ${price} coins, ${off} percent off`);
        b.onclick = () => confirmBuy(it.name, `${itemKind(it)}. Today only: ${off}% off.`, price, (w) => buyDeal(state, w, id), `${it.name} unlocked!`);
        return b;
      }),
    );
  }

  function upgrades(): HTMLElement {
    const toggle = el(
      'div',
      { className: 'row' },
      (['hero', 'skel'] as Army[]).map((a) => {
        const b = el('button', { className: 'btn', type: 'button', textContent: ARMY_NAMES[a] });
        b.setAttribute('aria-pressed', String(a === army));
        b.onclick = () => {
          army = a;
          render();
        };
        return b;
      }),
    );
    const grid = el(
      'div',
      { className: 'cards' },
      PIECE_TYPES.map((type: PieceType) => {
        const level = pieceLevel(wallet, army, type);
        const top = maxPieceLevel(army, type);
        const next = nextUpgrade(wallet, army, type);
        const pips = el('div', { className: 'pips' }, Array.from({ length: top }, (_, i) => el('i', { className: i < level ? 'on' : '' })));
        const b = el('button', { className: next ? 'btn up' : 'btn up max', type: 'button' }, next ? ['Upgrade ', coinTag(next.price)] : ['Max level']);
        b.disabled = !next;
        if (next) b.onclick = () => confirmBuy(`Upgrade ${PIECE_NAMES[type]} to level ${level + 1}`, `Unlocks the attack "${next.name}". Your ${PIECE_NAMES[type]} picks from all its unlocked attacks in battles.`, next.price, (w) => buy(w, next.id, next.price), `${cap(PIECE_NAMES[type])} is now level ${level + 1}!`);
        return el('div', { className: 'card' }, [el('span', { className: 'lv', textContent: `Lv ${level}` }), spriteIcon(army, type), el('strong', { textContent: cap(PIECE_NAMES[type]) }), el('small', { className: 'next', textContent: next ? next.name : 'All attacks owned' }), pips, b]);
      }),
    );
    const watch = el('button', { className: 'btn', type: 'button', textContent: 'See all attacks and skins' });
    watch.onclick = () => go('gallery');
    return section('Upgrades', 'New attacks for each piece', toggle, grid, watch);
  }

  function bundleList(): HTMLElement | null {
    const list = featuredBundles(wallet, today);
    if (!list.length) return null;
    return section(
      'Bundles',
      '25% off · new picks daily',
      el(
        'div',
        { className: 'bundles' },
        list.map((bd) => {
          const b = el('button', { className: 'bundle', type: 'button' }, [
            itemIcon(bd.items[0]!),
            el('span', { className: 'gift-text' }, [el('strong', { textContent: bd.name }), el('small', { textContent: `${bd.items.length} items` })]),
            el('span', { className: 'prices' }, [el('s', { textContent: String(bd.full) }), coinTag(bd.price)]),
          ]);
          b.onclick = () => confirmBuy(bd.name, `Unlocks: ${bd.items.map((it) => it.name).join(', ')}.`, bd.price, (w) => buyBundle(w, bd), `${bd.name} unlocked!`);
          return b;
        }),
      ),
    );
  }

  function packs(): HTMLElement {
    const on = ACCOUNTS_ON;
    const who = account
      ? (() => {
          const out = el('button', { className: 'linkbtn', type: 'button', textContent: 'Sign out' });
          out.onclick = async () => {
            await signOut().catch(() => {});
            account = null;
            render();
          };
          return el('p', { className: 'hint fine' }, [`Grown-up account: ${account.email}. `, out]);
        })()
      : el('p', { className: 'hint fine', textContent: on ? `A grown-up signs in to buy coins. They then follow the player to any phone. Up to ${PACKS_PER_DAY} packs a day.` : 'Coins come from playing for now: every game, capture and win pays.' });
    return section(
      'Coins',
      on ? 'Grown-ups only' : 'Coming soon',
      el(
        'div',
        { className: 'deals' },
        COIN_PACKS.map((p) => {
          const b = el('button', { className: 'deal pack', type: 'button' }, [
            ...(p.bonus ? [el('span', { className: 'off', textContent: `+${p.bonus}` })] : []),
            pixelIcon(p.id === 'pouch' ? 'coin' : 'chest'),
            el('strong', { textContent: String(packCoins(p)) }),
            el('small', { textContent: p.name }),
            el('span', { className: 'cost money', textContent: on ? packPrice(p) : 'Soon' }),
          ]);
          b.disabled = !on;
          b.setAttribute('aria-label', on ? `${p.name}, ${packCoins(p)} coins, ${packPrice(p)}` : `${p.name}, coming soon`);
          b.onclick = () => openPack(p);
          return b;
        }),
      ),
      who,
    );
  }

  function render(): void {
    purse.replaceChildren(pixelIcon('coin'), String(wallet.coins));
    purse.setAttribute('aria-label', `${wallet.coins} coins`);
    body.replaceChildren(
      giftCard(),
      section('Daily deals', `New in ${untilMidnight(new Date())}`, dealCards()),
      upgrades(),
      ...[bundleList()].filter((x): x is HTMLElement => !!x),
      packs(),
    );
  }

  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' && !sheet.hidden) closeSheet();
  };
  document.addEventListener('keydown', onKey);
  render();
  const returned = sessionStorage.getItem('bonkmate.checkout');
  sessionStorage.removeItem('bonkmate.checkout');
  if (returned === 'cancelled') say('No payment was made.');
  if (ACCOUNTS_ON)
    void currentAccount().then(async (a) => {
      account = a;
      render();
      await sync();
      // Stripe tells the server a moment after the payment page closes, so look once more.
      if (returned === 'paid') {
        say('Payment done. Your coins are on the way.');
        setTimeout(() => void sync(), 4000);
      }
    });
  return () => {
    clearTimeout(toastTimer);
    document.removeEventListener('keydown', onKey);
  };
};
