import type {
  RewardedAdProvider,
  RewardedAdResult,
  RewardedAdShowOptions,
} from './types';
import { STUB_AD_DURATION_MS } from '../constants';

/**
 * Local stub that simulates a short rewarded creative.
 * No network calls, no AdSense/AdMob SDK — safe for Pages / mock mode.
 *
 * TODO(ads): Exchange this class for a real RewardedAdProvider that loads a
 * Google AdSense / Ad Manager rewarded unit, then resolves `completed` only
 * after the SDK reward callback. Keep unit IDs in env (`VITE_ADS_*`).
 */
export class StubRewardedAdProvider implements RewardedAdProvider {
  readonly id = 'stub';
  readonly label = '스텁 광고';

  isAvailable(): boolean {
    return true;
  }

  async showRewarded(
    options: RewardedAdShowOptions = {},
  ): Promise<RewardedAdResult> {
    const duration = STUB_AD_DURATION_MS;
    const started = performance.now();

    return new Promise<RewardedAdResult>((resolve) => {
      let settled = false;
      let raf = 0;

      const finish = (result: RewardedAdResult) => {
        if (settled) return;
        settled = true;
        cancelAnimationFrame(raf);
        options.signal?.removeEventListener('abort', onAbort);
        resolve(result);
      };

      const onAbort = () => finish({ status: 'dismissed' });
      if (options.signal?.aborted) {
        finish({ status: 'dismissed' });
        return;
      }
      options.signal?.addEventListener('abort', onAbort, { once: true });

      const tick = (now: number) => {
        if (settled) return;
        const elapsed = now - started;
        const progress = Math.min(1, elapsed / duration);
        options.onProgress?.({
          progress,
          label: progress >= 1 ? '시청 완료' : '시청 중…',
        });
        if (progress >= 1) {
          finish({ status: 'completed' });
          return;
        }
        raf = requestAnimationFrame(tick);
      };

      options.onProgress?.({ progress: 0, label: '시청 중…' });
      raf = requestAnimationFrame(tick);
    });
  }
}
