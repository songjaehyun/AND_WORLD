/** Starting coin balance for regular players (ads top up from here). */
export const STARTING_COINS = 250;

/** Coins granted when a rewarded ad completes (stub or real). */
export const AD_REWARD_COINS = 75;

/** Max successful rewarded ads per local calendar day. */
export const AD_DAILY_CAP = 5;

/** Minimum wait between successful grants (ms). */
export const AD_COOLDOWN_MS = 45_000;

/** Stub creative length before the reward callback fires. */
export const STUB_AD_DURATION_MS = 3_500;

/** Displayed when `isAdmin` — purchases never fail for funds. */
export const ADMIN_COINS_LABEL = '∞';

/** Mock/localStorage key prefix for economy persistence. */
export const MOCK_ECONOMY_STORAGE_PREFIX = 'and-world-economy-v1:';
