/**
 * Adapter for rewarded ads that grant coins.
 *
 * Stub implementation ships now. Later swap in a real Google AdSense /
 * Google Ad Manager (or AdMob web) rewarded unit without changing call sites.
 *
 * TODO(ads): Replace StubRewardedAdProvider with an AdSense/Ad Manager
 * RewardedAdProvider. Keep ad unit IDs in Vite env (e.g. VITE_ADS_*); never
 * hardcode publisher secrets or private keys in the client bundle.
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
};

export interface RewardedAdProvider {
  readonly id: string;
  /** Human-readable label for debug / HUD hints. */
  readonly label: string;
  isAvailable(): boolean;
  showRewarded(options?: RewardedAdShowOptions): Promise<RewardedAdResult>;
}
