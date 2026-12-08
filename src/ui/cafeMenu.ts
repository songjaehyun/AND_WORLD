import { CAFE_DRINKS, getCafeDrink } from '../economy/cafeMenu';
import { ADMIN_COINS_LABEL } from '../economy/constants';
import type { EconomyClient, EconomySnapshot } from '../economy/types';
import { showToast } from './economyPanels';

let economy: EconomyClient | null = null;
let open = false;
let onCloseCb: (() => void) | null = null;
let unsub: (() => void) | null = null;
let busy = false;

export function wireCafeMenu(client: EconomyClient): () => void {
  economy = client;
  ensurePanel();

  const closeBtn = document.querySelector<HTMLButtonElement>('#cafe-menu-close');
  closeBtn?.addEventListener('click', () => hideCafeMenu());

  const onKey = (ev: KeyboardEvent) => {
    if (ev.key === 'Escape' && open) {
      ev.preventDefault();
      hideCafeMenu();
    }
  };
  window.addEventListener('keydown', onKey);

  unsub = client.subscribe((state) => {
    if (open) renderCafeMenu(state);
  });

  return () => {
    window.removeEventListener('keydown', onKey);
    unsub?.();
    unsub = null;
    economy = null;
    hideCafeMenu();
  };
}

export function isCafeMenuOpen(): boolean {
  return open;
}

export function showCafeMenu(opts?: { onClose?: () => void }): void {
  ensurePanel();
  onCloseCb = opts?.onClose ?? null;
  open = true;
  const panel = document.querySelector('#cafe-menu-panel');
  panel?.classList.add('is-open');
  const state = economy?.getState();
  if (state) renderCafeMenu(state);
}

export function hideCafeMenu(): void {
  if (!open) return;
  open = false;
  document.querySelector('#cafe-menu-panel')?.classList.remove('is-open');
  const cb = onCloseCb;
  onCloseCb = null;
  cb?.();
}

function ensurePanel(): void {
  if (document.querySelector('#cafe-menu-panel')) return;
  const aside = document.createElement('aside');
  aside.id = 'cafe-menu-panel';
  aside.className = 'side-panel cafe-menu-panel';
  aside.setAttribute('aria-label', '카페 메뉴');
  aside.innerHTML = `
    <div class="side-panel__head">
      <h2>카페 메뉴</h2>
      <button id="cafe-menu-close" type="button" class="side-panel__close" aria-label="메뉴 닫기">닫기</button>
    </div>
    <p class="side-panel__lead">저렴한 커피·음료를 코인으로 주문하세요. 마시면 잠깐 기분이 좋아져요.</p>
    <div id="cafe-menu-list" class="catalog-list"></div>
    <p class="panel-status" id="cafe-menu-status" aria-live="polite"></p>
  `;
  document.querySelector('#shell')?.appendChild(aside);
  aside
    .querySelector('#cafe-menu-close')
    ?.addEventListener('click', () => hideCafeMenu());
}

function renderCafeMenu(state: EconomySnapshot): void {
  const list = document.querySelector('#cafe-menu-list');
  if (!list) return;
  list.replaceChildren();

  const balance = document.createElement('p');
  balance.className = 'cafe-menu-balance';
  balance.textContent = state.isAdmin
    ? `잔액: ${ADMIN_COINS_LABEL}`
    : `잔액: ${Math.floor(state.coins)} 코인`;
  list.appendChild(balance);

  for (const drink of CAFE_DRINKS) {
    const row = document.createElement('div');
    row.className = 'catalog-row cafe-drink-row';

    const meta = document.createElement('div');
    meta.className = 'catalog-meta';
    const name = document.createElement('strong');
    name.textContent = drink.name;
    const blurb = document.createElement('span');
    blurb.textContent = `${drink.blurb} · ${drink.price} 코인`;
    meta.append(name, blurb);

    const action = document.createElement('button');
    action.type = 'button';
    action.textContent = '주문';
    const canAfford = state.isAdmin || state.coins >= drink.price;
    if (!canAfford) {
      action.disabled = true;
      action.title = '코인이 부족합니다.';
    }
    action.addEventListener('click', () => void onOrder(drink.id));

    row.append(meta, action);
    list.appendChild(row);
  }
}

async function onOrder(drinkId: string): Promise<void> {
  if (!economy || busy) return;
  busy = true;
  const status = document.querySelector<HTMLElement>('#cafe-menu-status');
  try {
    const result = await economy.buyCafeDrink(drinkId);
    if (!result.ok) {
      const msg =
        result.reason === 'not_enough_coins'
          ? '코인이 부족합니다.'
          : '주문할 수 없습니다.';
      if (status) status.textContent = msg;
      showToast(msg);
      return;
    }
    const drink = getCafeDrink(drinkId);
    const sip = drink?.sip ?? '음료를 마셨어요.';
    if (status) status.textContent = sip;
    showToast(sip);
  } finally {
    busy = false;
  }
}
