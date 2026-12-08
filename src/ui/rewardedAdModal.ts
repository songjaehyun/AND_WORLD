import type { RewardedAdProgress } from '../economy/ads';

export type RewardedAdModalOutcome =
  | { status: 'completed' }
  | { status: 'dismissed' }
  | { status: 'unavailable'; reason: string };

type WatchOpts = {
  rewardHint: number;
  remainingToday: number;
  providerLabel?: string;
  run: (ctx: {
    onProgress: (update: RewardedAdProgress) => void;
    signal: AbortSignal;
    onAwaitingWatch: (startWatch: () => void) => void;
  }) => Promise<RewardedAdModalOutcome>;
  onClosed: (outcome: RewardedAdModalOutcome) => void;
};

let root: HTMLElement | null = null;
let abort: AbortController | null = null;
let active = false;
let pendingStartWatch: (() => void) | null = null;
/** When failure UI is visible, close acknowledges unavailable instead of mid-watch dismiss. */
let failureOutcome: RewardedAdModalOutcome | null = null;
let resolveFailureWait: (() => void) | null = null;
let onRetryClick: (() => void) | null = null;

function ensureRoot(): HTMLElement {
  if (root) return root;
  root = document.createElement('div');
  root.id = 'rewarded-ad-modal';
  root.className = 'rewarded-ad-modal';
  root.hidden = true;
  root.innerHTML = `
    <div class="rewarded-ad-modal__card" role="dialog" aria-modal="true" aria-labelledby="rewarded-ad-title">
      <p id="rewarded-ad-kicker" class="rewarded-ad-modal__kicker">리워드 광고</p>
      <h2 id="rewarded-ad-title" class="rewarded-ad-modal__title">광고 시청</h2>
      <p id="rewarded-ad-lead" class="rewarded-ad-modal__lead"></p>
      <div class="rewarded-ad-modal__stage" aria-hidden="true">
        <div class="rewarded-ad-modal__pulse"></div>
        <span id="rewarded-ad-label" class="rewarded-ad-modal__label">불러오는 중…</span>
      </div>
      <div class="rewarded-ad-modal__bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
        <div id="rewarded-ad-fill" class="rewarded-ad-modal__fill"></div>
      </div>
      <p id="rewarded-ad-hint" class="rewarded-ad-modal__hint"></p>
      <p id="rewarded-ad-error" class="rewarded-ad-modal__error" hidden></p>
      <div class="rewarded-ad-modal__actions">
        <button type="button" id="rewarded-ad-watch" class="rewarded-ad-modal__watch" hidden>광고 시청하기</button>
        <button type="button" id="rewarded-ad-retry" class="rewarded-ad-modal__watch" hidden>다시 시도</button>
        <button type="button" id="rewarded-ad-close" class="rewarded-ad-modal__close">닫기 (보상 없음)</button>
      </div>
    </div>
  `;
  document.querySelector('#shell')?.appendChild(root);

  root.querySelector('#rewarded-ad-close')?.addEventListener('click', () => {
    if (failureOutcome) {
      const done = resolveFailureWait;
      resolveFailureWait = null;
      done?.();
      return;
    }
    abort?.abort();
  });

  root.querySelector('#rewarded-ad-watch')?.addEventListener('click', () => {
    const start = pendingStartWatch;
    pendingStartWatch = null;
    const watchBtn = root?.querySelector<HTMLButtonElement>('#rewarded-ad-watch');
    if (watchBtn) {
      watchBtn.hidden = true;
      watchBtn.disabled = true;
    }
    start?.();
  });

  root.querySelector('#rewarded-ad-retry')?.addEventListener('click', () => {
    onRetryClick?.();
  });

  return root;
}

export function isRewardedAdModalOpen(): boolean {
  return active;
}

export async function openRewardedAdModal(opts: WatchOpts): Promise<void> {
  if (active) return;
  active = true;
  failureOutcome = null;
  resolveFailureWait = null;
  onRetryClick = null;

  const el = ensureRoot();
  const kicker = el.querySelector<HTMLElement>('#rewarded-ad-kicker');
  const lead = el.querySelector<HTMLElement>('#rewarded-ad-lead');
  const title = el.querySelector<HTMLElement>('#rewarded-ad-title');
  const hint = el.querySelector<HTMLElement>('#rewarded-ad-hint');
  const errorEl = el.querySelector<HTMLElement>('#rewarded-ad-error');
  const label = el.querySelector<HTMLElement>('#rewarded-ad-label');
  const fill = el.querySelector<HTMLElement>('#rewarded-ad-fill');
  const bar = el.querySelector<HTMLElement>('.rewarded-ad-modal__bar');
  const stage = el.querySelector<HTMLElement>('.rewarded-ad-modal__stage');
  const closeBtn = el.querySelector<HTMLButtonElement>('#rewarded-ad-close');
  const watchBtn = el.querySelector<HTMLButtonElement>('#rewarded-ad-watch');
  const retryBtn = el.querySelector<HTMLButtonElement>('#rewarded-ad-retry');

  if (kicker) kicker.textContent = opts.providerLabel ?? '리워드 광고';
  if (lead) {
    lead.textContent = `완료 시 ${opts.rewardHint} 코인 · 오늘 남은 횟수 ${opts.remainingToday}회`;
  }

  el.hidden = false;
  el.classList.add('is-visible');

  const resetLoadingUi = () => {
    failureOutcome = null;
    pendingStartWatch = null;
    if (title) title.textContent = '광고 시청';
    if (hint) {
      hint.hidden = false;
      hint.textContent =
        '끝까지 보면 코인이 적립됩니다. 중간에 닫으면 보상 없음.';
    }
    if (errorEl) {
      errorEl.hidden = true;
      errorEl.textContent = '';
    }
    if (label) label.textContent = '불러오는 중…';
    if (fill) fill.style.width = '0%';
    if (bar) {
      bar.hidden = false;
      bar.setAttribute('aria-valuenow', '0');
    }
    if (stage) stage.classList.remove('is-error');
    if (closeBtn) {
      closeBtn.disabled = false;
      closeBtn.textContent = '닫기 (보상 없음)';
    }
    if (watchBtn) {
      watchBtn.hidden = true;
      watchBtn.disabled = false;
    }
    if (retryBtn) {
      retryBtn.hidden = true;
      retryBtn.disabled = false;
    }
  };

  const onProgress = (update: RewardedAdProgress) => {
    const pct = Math.round(Math.min(1, Math.max(0, update.progress)) * 100);
    if (fill) fill.style.width = `${pct}%`;
    if (bar) bar.setAttribute('aria-valuenow', String(pct));
    if (label) label.textContent = update.label;
  };

  const onAwaitingWatch = (startWatch: () => void) => {
    pendingStartWatch = startWatch;
    if (watchBtn) {
      watchBtn.hidden = false;
      watchBtn.disabled = false;
    }
    if (retryBtn) retryBtn.hidden = true;
    if (label) label.textContent = '준비됨 — 시청하기를 누르세요';
    if (hint) {
      hint.hidden = false;
      hint.textContent =
        '광고가 준비되었습니다. 「광고 시청하기」를 누른 뒤 끝까지 시청하세요.';
    }
  };

  const showUnavailableUi = (reason: string) => {
    pendingStartWatch = null;
    if (title) title.textContent = '광고를 불러오지 못했습니다';
    if (label) label.textContent = '실패';
    if (fill) fill.style.width = '0%';
    if (bar) bar.hidden = true;
    if (stage) stage.classList.add('is-error');
    if (hint) hint.hidden = true;
    if (errorEl) {
      errorEl.hidden = false;
      errorEl.textContent = reason;
    }
    if (watchBtn) watchBtn.hidden = true;
    if (retryBtn) {
      retryBtn.hidden = false;
      retryBtn.disabled = false;
    }
    if (closeBtn) {
      closeBtn.disabled = false;
      closeBtn.textContent = '닫기';
    }
  };

  const runOnce = async (): Promise<RewardedAdModalOutcome> => {
    abort?.abort();
    abort = new AbortController();
    resetLoadingUi();
    try {
      return await opts.run({
        onProgress,
        signal: abort.signal,
        onAwaitingWatch,
      });
    } catch {
      return {
        status: 'unavailable',
        reason: '광고를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.',
      };
    }
  };

  let outcome = await runOnce();

  while (outcome.status === 'unavailable') {
    failureOutcome = outcome;
    showUnavailableUi(outcome.reason);

    const action = await new Promise<'retry' | 'close'>((resolve) => {
      onRetryClick = () => resolve('retry');
      resolveFailureWait = () => resolve('close');
    });
    onRetryClick = null;
    resolveFailureWait = null;

    if (action === 'close') {
      break;
    }
    outcome = await runOnce();
  }

  if (outcome.status === 'completed') {
    if (label) label.textContent = '시청 완료';
    if (fill) fill.style.width = '100%';
    if (bar) bar.hidden = false;
    if (closeBtn) closeBtn.disabled = true;
    if (watchBtn) watchBtn.hidden = true;
    if (retryBtn) retryBtn.hidden = true;
    if (errorEl) errorEl.hidden = true;
    await wait(420);
  }

  hideModal();
  opts.onClosed(outcome);
}

function hideModal(): void {
  active = false;
  abort = null;
  pendingStartWatch = null;
  failureOutcome = null;
  resolveFailureWait = null;
  onRetryClick = null;
  if (!root) return;
  root.classList.remove('is-visible');
  root.hidden = true;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
