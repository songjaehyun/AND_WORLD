import { getAdsConfig, shouldUseLiveAds } from './adsConfig';
import { GoogleRewardedAdProvider } from './googleRewardedAdProvider';
import { ensureAdsenseLoaded } from './loadAdsense';
import { StubRewardedAdProvider } from './stubRewardedAdProvider';
import type { RewardedAdProvider } from './types';

/**
 * Factory for the active rewarded-ad backend.
 *
 * - Live: AdSense / Ad Placement API when client id is present and stub is not forced.
 * - Stub: `VITE_ADS_FORCE_STUB=true`, or missing AdSense client after env+fallback.
 *
 * Kick off AdSense script load eagerly so site verification / preload can start.
 */
export function createRewardedAdProvider(): RewardedAdProvider {
  const config = getAdsConfig();

  if (!shouldUseLiveAds(config)) {
    return new StubRewardedAdProvider();
  }

  void ensureAdsenseLoaded();
  return new GoogleRewardedAdProvider(config);
}
