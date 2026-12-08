import { AD_DAILY_CAP, AD_REWARD_COINS, STARTING_COINS } from './constants';

/**
 * @deprecated Prefer createRewardedAdProvider() + EconomyClient.grantAdReward().
 * Kept as a short description helper for join-screen / README copy.
 */
export function describeEconomyPlan(): string {
  return `테스트용으로 ${STARTING_COINS} 코인으로 시작합니다. 광고를 시청하면 ${AD_REWARD_COINS} 코인(하루 최대 ${AD_DAILY_CAP}회). 관리자는 코인 무제한.`;
}
