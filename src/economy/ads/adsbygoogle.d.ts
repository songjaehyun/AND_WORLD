/** Google Ad Placement API (H5 Games Ads) — loaded via adsbygoogle.js. */

export type AdPlacementBreakStatus =
  | 'notReady'
  | 'timeout'
  | 'error'
  | 'noAdPreloaded'
  | 'frequencyCapped'
  | 'ignored'
  | 'other'
  | 'dismissed'
  | 'viewed'
  | string;

export type AdPlacementInfo = {
  breakType?: string;
  breakName?: string;
  breakStatus?: AdPlacementBreakStatus;
  breakFormat?: string;
};

export type AdBreakPlacement = {
  type: 'reward' | 'start' | 'pause' | 'next' | 'browse' | string;
  name?: string;
  beforeAd?: () => void;
  afterAd?: () => void;
  beforeReward?: (showAdFn: () => void) => void;
  adDismissed?: () => void;
  adViewed?: () => void;
  adBreakDone?: (placementInfo: AdPlacementInfo) => void;
};

export type AdConfigOptions = {
  sound?: 'on' | 'off';
  preloadAdBreaks?: 'on' | 'off';
};

declare global {
  interface Window {
    adsbygoogle?: object[];
    adBreak?: (placement: AdBreakPlacement) => void;
    adConfig?: (options: AdConfigOptions) => void;
  }
}

export {};
