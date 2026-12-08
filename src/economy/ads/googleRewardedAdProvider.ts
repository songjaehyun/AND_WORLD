import type { AdsConfig } from './adsConfig';
import { isAdPlacementApiReady, ensureAdsenseLoaded } from './loadAdsense';
import type {
  RewardedAdProvider,
  RewardedAdResult,
  RewardedAdShowOptions,
} from './types';

const LOAD_TIMEOUT_MS = 16_000;

/**
 * Browser rewarded ads via Google AdSense H5 Games **Ad Placement API**.
 *
 * This is NOT the native AdMob Mobile Ads SDK (that only runs inside an APK /
 * registered WebView). On a normal desktop/mobile browser, inventory is
 * AdSense-backed. The AdMob rewarded unit id is passed as
 * `data-admob-rewarded-slot` for in-app WebView hosts.
 *
 * Credits must only be granted when `adViewed` fires (full watch). Early close
 * → `adDismissed` → no coins.
 */
export class GoogleRewardedAdProvider implements RewardedAdProvider {
  readonly id = 'google-h5-placement';
  readonly label: string;
  private readonly config: AdsConfig;

  constructor(config: AdsConfig) {
    this.config = config;
    this.label = import.meta.env.DEV ? '리워드 광고 (테스트)' : '리워드 광고';
  }

  isAvailable(): boolean {
    return Boolean(this.config.adsenseClient) && isAdPlacementApiReady();
  }

  async showRewarded(
    options: RewardedAdShowOptions = {},
  ): Promise<RewardedAdResult> {
    await ensureAdsenseLoaded();

    if (!isAdPlacementApiReady()) {
      return {
        status: 'unavailable',
        reason: 'Ad Placement API를 불러오지 못했습니다.',
      };
    }

    options.onProgress?.({
      progress: 0.05,
      label: '광고 불러오는 중…',
    });

    return new Promise<RewardedAdResult>((resolve) => {
      let settled = false;
      let watching = false;

      const finish = (result: RewardedAdResult) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        options.signal?.removeEventListener('abort', onAbort);
        resolve(result);
      };

      const onAbort = () => finish({ status: 'dismissed' });
      if (options.signal?.aborted) {
        finish({ status: 'dismissed' });
        return;
      }
      options.signal?.addEventListener('abort', onAbort, { once: true });

      const timer = window.setTimeout(() => {
        finish({
          status: 'unavailable',
          reason: '광고 준비 중 — 잠시 후 다시 시도해 주세요.',
        });
      }, LOAD_TIMEOUT_MS);

      try {
        window.adBreak!({
          type: 'reward',
          name: 'earn_coins',
          beforeReward: (showAdFn) => {
            if (settled) return;
            options.onProgress?.({
              progress: 0.2,
              label: '광고 준비됨',
            });
            options.onAwaitingWatch?.(() => {
              if (settled || watching) return;
              watching = true;
              options.onProgress?.({
                progress: 0.35,
                label: '광고 시청 중…',
              });
              showAdFn();
            });
          },
          beforeAd: () => {
            options.onProgress?.({
              progress: 0.45,
              label: '광고 시청 중…',
            });
          },
          adViewed: () => {
            options.onProgress?.({
              progress: 1,
              label: '시청 완료',
            });
            finish({ status: 'completed' });
          },
          adDismissed: () => {
            finish({ status: 'dismissed' });
          },
          adBreakDone: (info) => {
            if (settled) return;
            const status = info?.breakStatus ?? 'other';
            if (status === 'viewed') {
              finish({ status: 'completed' });
              return;
            }
            if (status === 'dismissed') {
              finish({ status: 'dismissed' });
              return;
            }
            finish({
              status: 'unavailable',
              reason: describeBreakStatus(status),
            });
          },
        });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : '광고 호출에 실패했습니다.';
        finish({ status: 'unavailable', reason: message });
      }
    });
  }
}

function describeBreakStatus(status: string): string {
  switch (status) {
    case 'notReady':
    case 'timeout':
    case 'noAdPreloaded':
    case 'frequencyCapped':
      return '광고 준비 중 — 잠시 후 다시 시도해 주세요.';
    case 'ignored':
      return '지금은 광고를 표시할 수 없습니다.';
    case 'error':
      return '광고를 불러오는 중 오류가 발생했습니다.';
    default:
      return '광고 준비 중 / 인벤토리 없음 — 나중에 다시 시도해 주세요.';
  }
}
