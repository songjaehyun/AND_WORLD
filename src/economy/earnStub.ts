import { STARTING_COINS } from './constants';

/**
 * Placeholder for future ad-reward coin earning.
 * Call sites / UI may expose this as "Earn (coming soon)" — no real ads yet.
 *
 * TODO(ads): wire a rewarded-ad provider, then grant coins server-side (or via
 * a Cloud Function) instead of trusting the client.
 */
export async function requestEarnStub(): Promise<{
  granted: 0;
  reason: string;
}> {
  return {
    granted: 0,
    reason:
      '광고 적립은 아직 없습니다. 일반 플레이어는 테스트용 소액 코인으로 시작하고, 관리자는 코인 무제한입니다.',
  };
}

export function describeEconomyPlan(): string {
  return `테스트용으로 ${STARTING_COINS} 코인으로 시작합니다. 광고 적립은 나중에(requestEarnStub). 관리자는 코인 무제한.`;
}
