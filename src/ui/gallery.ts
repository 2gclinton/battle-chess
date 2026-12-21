import { drawSquares, squareOrigin } from '../engine/board';
import { ATTACKS, duel } from '../engine/duel';
import { Scene, type Ent } from '../engine/scene';
import { PIECE_TYPES, skinsFor, sprite, wear, type Army, type PieceType } from '../engine/sprites';
import { loadSettings, saveSettings } from '../game/save';
import { attackId, attackPrice, buy, loadWallet, ownsAttack, saveWallet } from '../game/wallet';
import { pixelIcon } from './icons';
import { navBar } from './nav';
import { el, fitCanvas, type Screen } from './dom';
import { startLoop } from './loop';

/**
 * Attacks: what is for sale comes first. Pick a piece, see its attacks with their prices, and buy from the
 * offer panel. The battle preview is a small picture beside the price, not the main thing on the screen.
 */

export const PIECE_NAMES: Record<PieceType, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const ARMY_NAMES: Record<Army, string> = { hero: 'Hero', skel: 'Skeleton' };
const COLS = 4;
const ROWS = 3;
const FROM = squareOrigin(0, 1);
const TO = squareOrigin(2, 1);

export function spriteIcon(army: Army, type: PieceType): HTMLCanvasElement {
  const icon = el('canvas', { width: 16, height: 16 });
  icon.setAttribute('aria-hidden', 'true');
  icon.getContext('2d')!.drawImage(sprite(army, type).img, 0, 0);
  return icon;
}

export const gallery: Screen = (root, go) => {
  let wallet = loadWallet();
  /** The first attack of a piece that is still for sale, so the price and Buy button show straight away. */
  const firstLocked = (army: Army, type: PieceType): number => Math.max(0, ATTACKS[army][type].findIndex((_, i) => !ownsAttack(wallet, army, type, i)));
  const state = { army: 'hero' as Army, attacker: 'n' as PieceType, victim: 'p' as PieceType, attack: firstLocked('hero', 'n'), quick: true, playing: false };
  const canvas = el('canvas', { className: 'arena' });
  canvas.setAttribute('role', 'img');
  const ctx = canvas.getContext('2d')!;
  const caption = el('p', { className: 'sr' });
  caption.setAttribute('aria-live', 'polite');
  const sideRow = el('div', { className: 'row' });
  const attackerRow = el('div', { className: 'picks' });
  const victimRow = el('div', { className: 'picks' });
  const attackRow = el('div', { className: 'row wrap' });
  const settings = loadSettings();
  // The skin being looked at for each army. It is only kept if it is owned.
  const viewing = { ...settings.skins };
  const skinRow = el('div', { className: 'row wrap' });
  const skinLine = el('div', { className: 'row' });
  const skinOwned = (id: string, price: number): boolean => price === 0 || wallet.owned.includes(`skin:${id}`);
  const purse = el('div', { className: 'pill' });
  const shopLine = el('div', { className: 'offer-buy' });
  const offerName = el('strong');
  const offerKind = el('small');
  const playButton = el('button', { className: 'linkbtn', type: 'button', textContent: 'Replay' });
  const speedButton = el('button', { className: 'linkbtn', type: 'button' });
  const back = el('button', { className: 'btn icon', type: 'button', textContent: '‹' });
  back.setAttribute('aria-label', 'Back to the shop');
  back.onclick = () => go('store');

  root.replaceChildren(
    el('div', { className: 'bar' }, [back, el('h1', { className: 'small', textContent: 'ATTACKS' }), purse]),
    sideRow,
    attackerRow,
    el('div', {}, [el('p', { className: 'label', textContent: 'ATTACKS' }), attackRow]),
    el('div', { className: 'offer' }, [el('div', { className: 'offer-view' }, [canvas, el('div', { className: 'row' }, [playButton, speedButton])]), el('div', { className: 'offer-text' }, [offerName, offerKind, shopLine])]),
    caption,
    el('div', {}, [el('p', { className: 'label', textContent: 'SKINS' }), skinRow]),
    skinLine,
    el('div', {}, [el('p', { className: 'label', textContent: 'TRY IT AGAINST' }), victimRow]),
    navBar('store', go),
  );

  const scene = new Scene(COLS * 22, ROWS * 22);
  scene.background = (c) => drawSquares(c, COLS, ROWS);
  let scale = 4;
  const fit = (): void => {
    scale = fitCanvas(canvas, scene.width, scene.height, 150);
  };
  const foe = (): Army => (state.army === 'hero' ? 'skel' : 'hero');
  const describe = (): string => `${ARMY_NAMES[state.army]} ${PIECE_NAMES[state.attacker]} takes ${PIECE_NAMES[state.victim]} with ${ATTACKS[state.army][state.attacker][state.attack]?.name ?? "an attack"}`;
  const normalSpeed = (): number => (state.quick ? 2.5 : 1);

  function standPieces(): [Ent, Ent] {
    scene.clear();
    return [scene.add(state.army, state.attacker, FROM.x, FROM.y), scene.add(foe(), state.victim, TO.x, TO.y)];
  }

  function play(): void {
    scene.speed = normalSpeed();
    state.playing = true;
    caption.textContent = describe();
    canvas.setAttribute('aria-label', `${describe()}, seen from above. Tap to skip.`);
    void scene.run(async () => {
      const [attacker, victim] = standPieces();
      await scene.wait(350);
      await duel(scene, attacker, victim, undefined, state.attack);
      state.playing = false;
      scene.speed = normalSpeed();
    });
  }

  function choose(change: Partial<typeof state>): void {
    Object.assign(state, change);
    renderControls();
    play();
  }

  function renderControls(): void {
    sideRow.replaceChildren(
      ...(['hero', 'skel'] as Army[]).map((army) => {
        const b = el('button', { className: 'btn', type: 'button', textContent: army === 'hero' ? 'Heroes' : 'Skeletons' });
        b.setAttribute('aria-pressed', String(state.army === army));
        b.onclick = () => choose({ army, attack: firstLocked(army, state.attacker) });
        return b;
      }),
    );
    const picker = (types: PieceType[], army: Army, selected: PieceType, key: 'attacker' | 'victim'): HTMLButtonElement[] =>
      types.map((type) => {
        const left = key === 'attacker' ? ATTACKS[army][type].filter((_, i) => !ownsAttack(wallet, army, type, i)).length : 0;
        const b = el('button', { className: 'pick', type: 'button' }, [spriteIcon(army, type), ...(left ? [el('i', { className: 'left', textContent: String(left) })] : [])]);
        b.setAttribute('aria-label', `${ARMY_NAMES[army]} ${PIECE_NAMES[type]}${left ? `, ${left} attacks to buy` : ''}`);
        b.setAttribute('aria-pressed', String(type === selected));
        b.onclick = () => choose(key === 'attacker' ? { attacker: type, attack: firstLocked(army, type) } : { victim: type });
        return b;
      });
    attackRow.replaceChildren(
      ...ATTACKS[state.army][state.attacker].map((attack, i) => {
        const owned = ownsAttack(wallet, state.army, state.attacker, i);
        const tag = owned ? el('small', { className: 'owned', textContent: 'Owned' }) : el('small', { className: 'cost' }, [pixelIcon('coin'), String(attackPrice(i))]);
        const b = el('button', { className: owned ? 'btn product' : 'btn product forsale', type: 'button' }, [el('span', { textContent: attack.name }), tag]);
        b.setAttribute('aria-label', owned ? attack.name : `${attack.name}, locked, ${attackPrice(i)} coins`);
        b.setAttribute('aria-pressed', String(i === state.attack));
        b.onclick = () => choose({ attack: i });
        return b;
      }),
    );
    purse.replaceChildren(pixelIcon('coin'), String(wallet.coins));
    purse.setAttribute('aria-label', `${wallet.coins} coins`);
    wear('hero', viewing.hero);
    wear('skel', viewing.skel);
    skinRow.replaceChildren(
      ...skinsFor(state.army).map((skin) => {
        const owned = skinOwned(skin.id, skin.price);
        const b = el('button', { className: owned ? 'btn' : 'btn locked', type: 'button' }, [skin.name, ...(owned ? [] : [el('small', { textContent: `${skin.price} coins` })])]);
        b.setAttribute('aria-pressed', String(viewing[state.army] === skin.id));
        b.onclick = () => {
          viewing[state.army] = skin.id;
          if (owned) {
            settings.skins[state.army] = skin.id;
            saveSettings(settings);
          }
          renderControls();
          play();
        };
        return b;
      }),
    );
    const look = skinsFor(state.army).find((k) => k.id === viewing[state.army]);
    if (look && !skinOwned(look.id, look.price)) {
      const short = look.price - wallet.coins;
      const b = el('button', { className: 'btn primary', type: 'button', textContent: short > 0 ? `${short} more coins needed` : `Unlock ${look.name} for ${look.price} coins` });
      b.disabled = short > 0;
      b.onclick = () => {
        const paid = buy(loadWallet(), `skin:${look.id}`, look.price);
        if (!paid) return;
        wallet = paid;
        saveWallet(wallet);
        settings.skins[state.army] = look.id;
        saveSettings(settings);
        renderControls();
      };
      skinLine.replaceChildren(b);
    } else {
      skinLine.replaceChildren(el('p', { className: 'hint', textContent: look ? `Your ${state.army === 'hero' ? 'Heroes' : 'Skeletons'} wear ${look.name}.` : '' }));
    }
    const price = attackPrice(state.attack);
    const name = ATTACKS[state.army][state.attacker][state.attack]?.name ?? '';
    offerName.textContent = name;
    offerKind.textContent = `${ARMY_NAMES[state.army]} ${PIECE_NAMES[state.attacker]} attack`;
    if (ownsAttack(wallet, state.army, state.attacker, state.attack)) {
      shopLine.replaceChildren(el('p', { className: 'owned', textContent: 'Owned. Used in your games.' }));
    } else {
      const short = price - wallet.coins;
      const b = el('button', { className: 'btn primary', type: 'button' }, ['Buy ', el('span', { className: 'cost' }, [pixelIcon('coin'), String(price)])]);
      b.setAttribute('aria-label', `Buy ${name} for ${price} coins`);
      b.disabled = short > 0;
      b.onclick = () => {
        const paid = buy(loadWallet(), attackId(state.army, state.attacker, state.attack), price);
        if (!paid) return;
        wallet = paid;
        saveWallet(wallet);
        renderControls();
      };
      const free = el('button', { className: 'linkbtn', type: 'button', textContent: 'Get coins in the Shop' });
      free.onclick = () => go('store');
      shopLine.replaceChildren(b, ...(short > 0 ? [el('small', { className: 'hint', textContent: `${short} more coins needed.` }), free] : []));
    }
    attackerRow.replaceChildren(...picker(PIECE_TYPES, state.army, state.attacker, 'attacker'));
    // A king is never captured in chess, so it is never a victim.
    victimRow.replaceChildren(...picker(PIECE_TYPES.filter((t) => t !== 'k'), foe(), state.victim, 'victim'));
    speedButton.textContent = state.quick ? 'Slow it down' : 'Speed it up';
  }

  playButton.onclick = () => play();
  speedButton.onclick = () => {
    state.quick = !state.quick;
    if (!state.playing || scene.speed < 5) scene.speed = normalSpeed();
    renderControls();
  };
  // Tapping the arena skips to the end of the battle. The result is the same either way.
  const skip = (): void => {
    if (state.playing) scene.speed = 12;
  };
  canvas.addEventListener('pointerdown', skip);
  window.addEventListener('resize', fit);

  fit();
  renderControls();
  standPieces();
  caption.textContent = describe();
  canvas.setAttribute('aria-label', `${describe()}, seen from above.`);
  // With reduced motion on, nothing moves until the player asks for it.
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) play();
  const stop = startLoop(scene, ctx, () => scale);
  return () => {
    stop();
    // A skin that was only being looked at comes off again.
    wear('hero', settings.skins.hero);
    wear('skel', settings.skins.skel);
    window.removeEventListener('resize', fit);
  };
};
