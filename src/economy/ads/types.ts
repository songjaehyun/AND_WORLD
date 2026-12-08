/**
 * Adapter for rewarded ads that grant coins.
 *
 * Live path: Google AdSense H5 Games Ad Placement API (`GoogleRewardedAdProvider`).
 * Fallback: `StubRewardedAdProvider` when `VITE_ADS_FORCE_STUB` is set or
 * AdSense client id is missing.
 *
 * Keep publisher IDs in Vite env (`VITE_ADSENSE_*` / `VITE_ADMOB_*`); never put
 * private keys in the client bundle. Ad unit / client IDs are public by design.
 */
export type RewardedAdResult =
  | { status: 'completed' }
  | { status: 'dismissed' }
  | { status: 'unavailable'; reason: string };

export type RewardedAdProgress = {
  /** 0..1 while the stub / creative is "playing". */
  progress: number;
  label: string;
};

export type RewardedAdShowOptions = {
  onProgress?: (update: RewardedAdProgress) => void;
  /** Abort early (player closed the modal) → treat as dismissed, no grant. */
  signal?: AbortSignal;
  /**
   * Ad Placement API: fired when a rewarded creative is ready.
   * Call `startWatch()` from a direct user click (e.g. 「광고 시청하기」).
   */
  onAwaitingWatch?: (startWatch: () => void) => void;
};

export interface RewardedAdProvider {
  readonly id: string;
  /** Human-readable label for debug / HUD hints. */
  readonly label: string;
  isAvailable(): boolean;
  showRewarded(options?: RewardedAdShowOptions): Promise<RewardedAdResult>;
}
