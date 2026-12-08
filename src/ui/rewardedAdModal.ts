import type { RewardedAdProgress } from '../economy/ads';

type WatchOpts = {
  rewardHint: number;
  remainingToday: number;
  run: (ctx: {
    onProgress: (update: RewardedAdProgress) => void;
    signal: AbortSignal;
  }) => Promise<'completed' | 'dismissed' | 'unavailable'>;
  onClosed: (outcome: 'completed' | 'dismissed' | 'unavailable') => void;
};

let root: HTMLElement | null = null;
let abort: AbortController | null = null;
let active = false;

function ensureRoot(): HTMLElement {
  if (root) return root;
  root = document.createElement('div');
  root.id = 'rewarded-ad-modal';
  root.className = 'rewarded-ad-modal';
  root.hidden = true;
  root.innerHTML = `
    <div class="rewarded-ad-modal__card" role="dialog" aria-modal="true" aria-labelledby="rewarded-ad-title">
      <p class="rewarded-ad-modal__kicker">스텁 광고</p>
      <h2 id="rewarded-ad-title" class="rewarded-ad-modal__title">광고 시청 중</h2>
      <p id="rewarded-ad-lead" class="rewarded-ad-modal__lead"></p>
      <div class="rewarded-ad-modal__stage" aria-hidden="true">
        <div class="rewarded-ad-modal__pulse"></div>
        <span id="rewarded-ad-label" class="rewarded-ad-modal__label">시청 중…</span>
      </div>
      <div class="rewarded-ad-modal__bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
        <div id="rewarded-ad-fill" class="rewarded-ad-modal__fill"></div>
      </div>
      <p id="rewarded-ad-hint" class="rewarded-ad-modal__hint"></p>
      <button type="button" id="rewarded-ad-close" class="rewarded-ad-modal__close">닫기 (보상 없음)</button>
    </div>
  `;
  document.querySelector('#shell')?.appendChild(root);

  root
    .querySelector('#rewarded-ad-close')
    ?.addEventListener('click', () => abortWatch());

  return root;
}

export function isRewardedAdModalOpen(): boolean {
  return active;
}

export async function openRewardedAdModal(opts: WatchOpts): Promise<void> {
  if (active) return;
  active = true;
  const el = ensureRoot();
  abort = new AbortController();

  const lead = el.querySelector<HTMLElement>('#rewarded-ad-lead');
  const hint = el.querySelector<HTMLElement>('#rewarded-ad-hint');
  const label = el.querySelector<HTMLElement>('#rewarded-ad-label');
  const fill = el.querySelector<HTMLElement>('#rewarded-ad-fill');
  const bar = el.querySelector<HTMLElement>('.rewarded-ad-modal__bar');
  const closeBtn = el.querySelector<HTMLButtonElement>('#rewarded-ad-close');

  if (lead) {
    lead.textContent = `완료 시 ${opts.rewardHint} 코인 · 오늘 남은 횟수 ${opts.remainingToday}회`;
  }
  if (hint) {
    hint.textContent = '끝까지 보면 코인이 적립됩니다. 중간에 닫으면 보상 없음.';
  }
  if (label) label.textContent = '시청 중…';
  if (fill) fill.style.width = '0%';
  if (bar) bar.setAttribute('aria-valuenow', '0');
  if (closeBtn) closeBtn.disabled = false;

  el.hidden = false;
  el.classList.add('is-visible');

  const onProgress = (update: RewardedAdProgress) => {
    const pct = Math.round(Math.min(1, Math.max(0, update.progress)) * 100);
    if (fill) fill.style.width = `${pct}%`;
    if (bar) bar.setAttribute('aria-valuenow', String(pct));
    if (label) label.textContent = update.label;
  };

  let outcome: 'completed' | 'dismissed' | 'unavailable' = 'dismissed';
  try {
    outcome = await opts.run({
      onProgress,
      signal: abort.signal,
    });
  } catch {
    outcome = 'unavailable';
  }

  if (outcome === 'completed') {
    if (label) label.textContent = '시청 완료';
    if (fill) fill.style.width = '100%';
    if (closeBtn) closeBtn.disabled = true;
    await wait(420);
  }

  hideModal();
  opts.onClosed(outcome);
}

function abortWatch(): void {
  abort?.abort();
}

function hideModal(): void {
  active = false;
  abort = null;
  if (!root) return;
  root.classList.remove('is-visible');
  root.hidden = true;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
