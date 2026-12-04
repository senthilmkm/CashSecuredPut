export const ENTITLEMENT_ID = 'Premium';

/**
 * Grants Pro only when RevenueCat reports an active entitlement named Premium.
 * Other entitlements, aliases, and an empty active map do not qualify.
 */
export function isCustomerEntitled(customerInfo: any): boolean {
  return findPremiumEntitlement(customerInfo) !== null;
}

export interface PremiumAccess {
  isPremium: boolean;
  isTrial: boolean;
  trialDaysRemaining: number;
}

export function readPremiumAccess(customerInfo: any, now = Date.now()): PremiumAccess {
  const entitlement = findPremiumEntitlement(customerInfo);
  if (!entitlement) {
    return { isPremium: false, isTrial: false, trialDaysRemaining: 0 };
  }

  const period = String(entitlement.periodType || '').toUpperCase();
  const isTrial = period === 'TRIAL' || period === 'INTRO';
  let trialDaysRemaining = 0;
  if (isTrial && entitlement.expirationDate) {
    const expiresAt = new Date(entitlement.expirationDate).getTime();
    if (!Number.isNaN(expiresAt)) {
      trialDaysRemaining = Math.max(0, Math.ceil((expiresAt - now) / 86400000));
    }
  }

  return { isPremium: true, isTrial, trialDaysRemaining };
}

function findPremiumEntitlement(customerInfo: any): any | null {
  if (!customerInfo || !customerInfo.entitlements || !customerInfo.entitlements.active) {
    return null;
  }
  const active = customerInfo.entitlements.active;
  const premiumKey = ENTITLEMENT_ID.toLowerCase();
  const match = Object.keys(active).find((key) => key.toLowerCase() === premiumKey);
  return match ? active[match] : null;
}
