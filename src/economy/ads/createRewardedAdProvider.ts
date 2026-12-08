import { StubRewardedAdProvider } from './stubRewardedAdProvider';
import type { RewardedAdProvider } from './types';

/**
 * Factory for the active rewarded-ad backend.
 *
 * TODO(ads): When AdSense / Ad Manager credentials exist, branch here on
 * `import.meta.env.VITE_ADS_*` and return a real provider. Until then every
 * build uses the stub (no secrets required).
 */
export function createRewardedAdProvider(): RewardedAdProvider {
  // Real provider would check env + SDK readiness, then fall back to stub.
  return new StubRewardedAdProvider();
}
