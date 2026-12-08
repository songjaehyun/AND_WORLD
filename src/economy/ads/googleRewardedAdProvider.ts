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
 *
 * Important: `adBreak()` must run in the same user-gesture turn as the click.
 * Do not `await` network/script load before calling it, or Google returns
 * `ignored` / no-fill and the UI looked like a vanishing modal.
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

  showRewarded(
    options: RewardedAdShowOptions = {},
  ): Promise<RewardedAdResult> {
    // Kick load in background — never await before adBreak (user-gesture).
    void ensureAdsenseLoaded();

    if (!isAdPlacementApiReady()) {
      return Promise.resolve({
        status: 'unavailable',
        reason: '광고를 불러오지 못했습니다. 광고 스크립트가 준비되지 않았습니다.',
      });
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
          reason:
            '광고를 불러오지 못했습니다. 광고 계정이 검토 중이거나 이 사이트에 인벤토리가 없을 수 있습니다.',
        });
      }, LOAD_TIMEOUT_MS);

      try {
        // Must stay synchronous with the player click that opened earn.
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
      return '광고를 불러오지 못했습니다. 광고 계정이 검토 중이거나 인벤토리가 아직 없을 수 있습니다.';
    case 'frequencyCapped':
      return '광고 시청 한도에 도달했습니다. 잠시 후 다시 시도해 주세요.';
    case 'ignored':
      return '광고를 불러오지 못했습니다. 페이지를 새로고침한 뒤 다시 눌러 주세요.';
    case 'error':
      return '광고를 불러오는 중 오류가 발생했습니다.';
    default:
      return '광고를 불러오지 못했습니다. AdMob/AdSense 앱이 「검토 필요」 상태이거나 이 도메인에 리워드 인벤토리가 없을 수 있습니다.';
  }
}
