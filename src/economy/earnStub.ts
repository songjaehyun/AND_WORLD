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
      'Ad rewards are not implemented yet. Regular players start with a small test balance; admins have unlimited coins.',
  };
}

export function describeEconomyPlan(): string {
  return `Users start with ${STARTING_COINS} coins for testing. Earn-via-ads comes later (see requestEarnStub). Admins have unlimited coins.`;
}
