import { envString } from '../../config/env';

/** Public AdMob / AdSense IDs — safe in the client; override via Vite env. */
export const DEFAULT_ADMOB_APP_ID = 'ca-app-pub-8715935220766558~7525370755';
export const DEFAULT_ADMOB_REWARDED_AD_UNIT_ID =
  'ca-app-pub-8715935220766558/2631749680';
export const DEFAULT_ADSENSE_CLIENT = 'ca-pub-8715935220766558';

export type AdsConfig = {
  admobAppId: string;
  admobRewardedAdUnitId: string;
  adsenseClient: string;
  forceStub: boolean;
};

function envOrDefault(
  key: keyof ImportMetaEnv,
  fallback: string,
): string {
  return envString(key) ?? fallback;
}

export function getAdsConfig(): AdsConfig {
  const forceRaw = envString('VITE_ADS_FORCE_STUB')?.toLowerCase();
  return {
    admobAppId: envOrDefault('VITE_ADMOB_APP_ID', DEFAULT_ADMOB_APP_ID),
    admobRewardedAdUnitId: envOrDefault(
      'VITE_ADMOB_REWARDED_AD_UNIT_ID',
      DEFAULT_ADMOB_REWARDED_AD_UNIT_ID,
    ),
    adsenseClient: envOrDefault('VITE_ADSENSE_CLIENT', DEFAULT_ADSENSE_CLIENT),
    forceStub: forceRaw === 'true' || forceRaw === '1' || forceRaw === 'yes',
  };
}

/** True when live web ads should be attempted (not stub-only). */
export function shouldUseLiveAds(config: AdsConfig = getAdsConfig()): boolean {
  if (config.forceStub) return false;
  return Boolean(config.adsenseClient);
}
