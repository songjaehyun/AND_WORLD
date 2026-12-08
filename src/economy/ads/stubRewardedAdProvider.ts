import type {
  RewardedAdProvider,
  RewardedAdResult,
  RewardedAdShowOptions,
} from './types';
import { STUB_AD_DURATION_MS } from '../constants';

/**
 * Local stub that simulates a short rewarded creative.
 * No network calls — used when `VITE_ADS_FORCE_STUB=true` or ads IDs are missing.
 * Production with live IDs uses `GoogleRewardedAdProvider` instead.
 */
export class StubRewardedAdProvider implements RewardedAdProvider {
  readonly id = 'stub';
  readonly label = '테스트 모드 (스텁)';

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
