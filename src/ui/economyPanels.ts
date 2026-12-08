import { createRewardedAdProvider } from '../economy/ads';
import { CATALOG, SLOT_LABELS, getItem } from '../economy/catalog';
import { ADMIN_COINS_LABEL } from '../economy/constants';
import type {
  CosmeticSlot,
  EconomyClient,
  EconomySnapshot,
} from '../economy/types';
import {
  isRewardedAdModalOpen,
  openRewardedAdModal,
} from './rewardedAdModal';

type PanelKind = 'shop' | 'wardrobe' | null;

let economy: EconomyClient | null = null;
let active: PanelKind = null;
let onEquipApplied: ((state: EconomySnapshot) => void) | null = null;
let statusTimer: ReturnType<typeof setTimeout> | null = null;
let toastTimer: ReturnType<typeof setTimeout> | null = null;
let cooldownTimer: ReturnType<typeof setTimeout> | null = null;
const adProvider = createRewardedAdProvider();
let earnBusy = false;

const SLOTS: CosmeticSlot[] = ['hat', 'clothes', 'shoes'];

export function wireEconomyPanels(
  client: EconomyClient,
  opts: { onLoadoutChange: (state: EconomySnapshot) => void },
): () => void {
  economy = client;
  onEquipApplied = opts.onLoadoutChange;

  const shopBtn = document.querySelector<HTMLButtonElement>('#shop-btn');
  const wardrobeBtn = document.querySelector<HTMLButtonElement>('#wardrobe-btn');
  const shopClose = document.querySelector<HTMLButtonElement>('#shop-close');
  const wardrobeClose =
    document.querySelector<HTMLButtonElement>('#wardrobe-close');
  const earnHudBtn = document.querySelector<HTMLButtonElement>('#earn-ad-btn');
  const earnShopBtn = document.querySelector<HTMLButtonElement>('#earn-stub-btn');

  shopBtn?.addEventListener('click', () => openPanel('shop'));
  wardrobeBtn?.addEventListener('click', () => openPanel('wardrobe'));
  shopClose?.addEventListener('click', () => closePanels());
  wardrobeClose?.addEventListener('click', () => closePanels());
  earnHudBtn?.addEventListener('click', () => void onEarnAd());
  earnShopBtn?.addEventListener('click', () => void onEarnAd());

  const onKey = (ev: KeyboardEvent) => {
    if (ev.key === 'Escape' && active && !isRewardedAdModalOpen()) {
      ev.preventDefault();
      closePanels();
    }
  };
  window.addEventListener('keydown', onKey);

  const unsub = client.subscribe((state) => {
    renderCoins(state);
    renderEarnButtons(state);
    if (active === 'shop') renderShop(state);
    if (active === 'wardrobe') renderWardrobe(state);
  });

  showEconomyHud(true);

  return () => {
    window.removeEventListener('keydown', onKey);
    unsub();
    economy = null;
    showEconomyHud(false);
    closePanels();
    hideToast();
    clearCooldownTimer();
  };
}

export function isEconomyPanelOpen(): boolean {
  return active !== null;
}

/** True when any overlay should pause WASD (shop/wardrobe/ad modal). */
export function isBlockingOverlayOpen(): boolean {
  return active !== null || isRewardedAdModalOpen();
}

function showEconomyHud(visible: boolean): void {
  document.querySelector('#economy-hud')?.classList.toggle('is-visible', visible);
}

function openPanel(kind: 'shop' | 'wardrobe'): void {
  active = kind;
  const shop = document.querySelector('#shop-panel');
  const wardrobe = document.querySelector('#wardrobe-panel');
  shop?.classList.toggle('is-open', kind === 'shop');
  wardrobe?.classList.toggle('is-open', kind === 'wardrobe');
  const state = economy?.getState();
  if (!state) return;
  if (kind === 'shop') renderShop(state);
  else renderWardrobe(state);
}

function closePanels(): void {
  active = null;
  document.querySelector('#shop-panel')?.classList.remove('is-open');
  document.querySelector('#wardrobe-panel')?.classList.remove('is-open');
}

function renderCoins(state: EconomySnapshot): void {
  const el = document.querySelector<HTMLElement>('#coin-balance');
  if (!el) return;
  el.textContent = state.isAdmin
    ? ADMIN_COINS_LABEL
    : String(Math.floor(state.coins));
  el.dataset.admin = state.isAdmin ? '1' : '0';
}

function clearCooldownTimer(): void {
  if (cooldownTimer) {
    clearTimeout(cooldownTimer);
    cooldownTimer = null;
  }
}

function scheduleEarnButtonRefresh(retryAfterMs: number): void {
  clearCooldownTimer();
  const wait = Math.max(250, retryAfterMs + 50);
  cooldownTimer = setTimeout(() => {
    cooldownTimer = null;
    const state = economy?.getState();
    if (state) renderEarnButtons(state);
  }, wait);
}

function renderEarnButtons(state: EconomySnapshot): void {
  const hudBtn = document.querySelector<HTMLButtonElement>('#earn-ad-btn');
  const shopBtn = document.querySelector<HTMLButtonElement>('#earn-stub-btn');
  const buttons = [hudBtn, shopBtn].filter(
    (b): b is HTMLButtonElement => !!b,
  );

  let retryAfterMs: number | null = null;

  for (const btn of buttons) {
    if (state.isAdmin) {
      btn.hidden = true;
      btn.disabled = true;
      continue;
    }
    btn.hidden = false;
    const eligibility = economy?.getAdEarnEligibility();
    if (!eligibility || earnBusy) {
      btn.disabled = earnBusy;
      continue;
    }
    if (!eligibility.ok) {
      btn.disabled = eligibility.reason === 'daily_cap';
      btn.title = eligibility.message;
      btn.textContent =
        eligibility.reason === 'cooldown'
          ? '광고 대기 중…'
          : eligibility.reason === 'daily_cap'
            ? '오늘 광고 한도 도달'
            : '광고 보고 코인 받기';
      if (
        eligibility.reason === 'cooldown' &&
        typeof eligibility.retryAfterMs === 'number'
      ) {
        retryAfterMs = eligibility.retryAfterMs;
      }
    } else {
      btn.disabled = false;
      btn.title = `시청 완료 시 ${eligibility.reward} 코인 (오늘 ${eligibility.remainingToday}회 남음)`;
      btn.textContent = '광고 보고 코인 받기';
    }
  }

  if (retryAfterMs != null) scheduleEarnButtonRefresh(retryAfterMs);
  else clearCooldownTimer();
}

function renderShop(state: EconomySnapshot): void {
  const list = document.querySelector<HTMLElement>('#shop-list');
  if (!list) return;
  list.replaceChildren();

  for (const slot of SLOTS) {
    const heading = document.createElement('h3');
    heading.className = 'panel-section-title';
    heading.textContent = SLOT_LABELS[slot];
    list.appendChild(heading);

    for (const item of CATALOG.filter((c) => c.slot === slot)) {
      const owned = state.owned.includes(item.id);
      const row = document.createElement('div');
      row.className = 'catalog-row';
      row.innerHTML = '';

      const swatch = document.createElement('span');
      swatch.className = 'catalog-swatch';
      swatch.style.background = `#${item.tint.toString(16).padStart(6, '0')}`;

      const meta = document.createElement('div');
      meta.className = 'catalog-meta';
      const name = document.createElement('strong');
      name.textContent = item.name;
      const blurb = document.createElement('span');
      blurb.textContent = item.blurb;
      meta.append(name, blurb);

      const action = document.createElement('button');
      action.type = 'button';
      if (owned) {
        action.textContent = '보유 중';
        action.disabled = true;
      } else {
        action.textContent = state.isAdmin
          ? `받기 · ${item.price}`
          : `${item.price} 코인`;
        action.addEventListener('click', () => void onBuy(item.id));
      }

      row.append(swatch, meta, action);
      list.appendChild(row);
    }
  }
}

function renderWardrobe(state: EconomySnapshot): void {
  const list = document.querySelector<HTMLElement>('#wardrobe-list');
  if (!list) return;
  list.replaceChildren();

  for (const slot of SLOTS) {
    const heading = document.createElement('h3');
    heading.className = 'panel-section-title';
    heading.textContent = SLOT_LABELS[slot];
    list.appendChild(heading);

    const unequip = document.createElement('button');
    unequip.type = 'button';
    unequip.className = 'catalog-unequip';
    unequip.textContent =
      state.equipped[slot] === null ? '장착 없음' : '장착 해제';
    unequip.disabled = state.equipped[slot] === null;
    unequip.addEventListener('click', () => void onEquip(null, slot));
    list.appendChild(unequip);

    const ownedItems = state.owned
      .map((id) => getItem(id))
      .filter((item): item is NonNullable<typeof item> => !!item && item.slot === slot);

    if (ownedItems.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'panel-empty';
      empty.textContent = '아직 아이템이 없습니다 — 상점을 둘러보세요.';
      list.appendChild(empty);
      continue;
    }

    for (const item of ownedItems) {
      const row = document.createElement('div');
      row.className = 'catalog-row';
      if (state.equipped[slot] === item.id) row.classList.add('is-equipped');

      const swatch = document.createElement('span');
      swatch.className = 'catalog-swatch';
      swatch.style.background = `#${item.tint.toString(16).padStart(6, '0')}`;

      const meta = document.createElement('div');
      meta.className = 'catalog-meta';
      const name = document.createElement('strong');
      name.textContent = item.name;
      const blurb = document.createElement('span');
      blurb.textContent = item.blurb;
      meta.append(name, blurb);

      const action = document.createElement('button');
      action.type = 'button';
      if (state.equipped[slot] === item.id) {
        action.textContent = '장착됨';
        action.disabled = true;
      } else {
        action.textContent = '장착';
        action.addEventListener('click', () => void onEquip(item.id, slot));
      }

      row.append(swatch, meta, action);
      list.appendChild(row);
    }
  }
}

async function onBuy(itemId: string): Promise<void> {
  if (!economy) return;
  const result = await economy.purchase(itemId);
  if (!result.ok) {
    const msg =
      result.reason === 'already_owned'
        ? '이미 보유한 아이템입니다.'
        : result.reason === 'not_enough_coins'
          ? '코인이 부족합니다.'
          : '구매할 수 없습니다.';
    setStatus(msg);
    return;
  }
  setStatus('구매 완료!');
}

async function onEquip(
  itemId: string | null,
  slot: CosmeticSlot,
): Promise<void> {
  if (!economy) return;
  const result = await economy.equip(itemId, slot);
  if (!result.ok) {
    setStatus('장착할 수 없습니다.');
    return;
  }
  onEquipApplied?.(result.state);
  setStatus(itemId ? '장착했습니다.' : '장착을 해제했습니다.');
}

async function onEarnAd(): Promise<void> {
  if (!economy || earnBusy || isRewardedAdModalOpen()) return;

  const eligibility = economy.getAdEarnEligibility();
  if (!eligibility.ok) {
    setStatus(eligibility.message);
    showToast(eligibility.message);
    renderEarnButtons(economy.getState());
    return;
  }

  if (!adProvider.isAvailable()) {
    const msg = '지금은 광고를 불러올 수 없습니다. 잠시 후 다시 시도해 주세요.';
    setStatus(msg);
    showToast(msg);
    return;
  }

  earnBusy = true;
  renderEarnButtons(economy.getState());

  await openRewardedAdModal({
    rewardHint: eligibility.reward,
    remainingToday: eligibility.remainingToday,
    providerLabel: adProvider.label,
    run: async ({ onProgress, signal, onAwaitingWatch }) => {
      const result = await adProvider.showRewarded({
        onProgress,
        signal,
        onAwaitingWatch,
      });
      if (result.status === 'completed') return 'completed';
      if (result.status === 'dismissed') return 'dismissed';
      return 'unavailable';
    },
    onClosed: (outcome) => {
      void finishEarn(outcome);
    },
  });
}

async function finishEarn(
  outcome: 'completed' | 'dismissed' | 'unavailable',
): Promise<void> {
  try {
    if (!economy) return;

    if (outcome === 'dismissed') {
      const msg = '광고를 끝까지 보지 않아 코인이 지급되지 않았습니다.';
      setStatus(msg);
      showToast(msg);
      return;
    }

    if (outcome === 'unavailable') {
      const msg =
        '광고 준비 중입니다. 잠시 후 다시 시도해 주세요. (로컬/미승인 사이트는 .env에서 VITE_ADS_FORCE_STUB=true로 테스트 모드)';
      setStatus(msg);
      showToast('광고 준비 중 — 잠시 후 다시 시도해 주세요.');
      return;
    }

    const result = await economy.grantAdReward();
    if (!result.ok) {
      setStatus(result.message);
      showToast(result.message);
      return;
    }

    const msg = `${result.granted} 코인을 받았어요!`;
    setStatus(msg);
    showToast(msg);
  } finally {
    earnBusy = false;
    if (economy) renderEarnButtons(economy.getState());
  }
}

function setStatus(text: string): void {
  const els = document.querySelectorAll<HTMLElement>('.panel-status');
  for (const el of els) el.textContent = text;
  if (statusTimer) clearTimeout(statusTimer);
  statusTimer = setTimeout(() => {
    for (const el of els) el.textContent = '';
  }, 3200);
}

export function showToast(text: string): void {
  let toast = document.querySelector<HTMLElement>('#economy-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'economy-toast';
    toast.className = 'economy-toast';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    document.querySelector('#shell')?.appendChild(toast);
  }
  toast.textContent = text;
  toast.classList.add('is-visible');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => hideToast(), 3400);
}

function hideToast(): void {
  document.querySelector('#economy-toast')?.classList.remove('is-visible');
}
