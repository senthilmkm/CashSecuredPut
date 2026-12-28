export interface IntroPriceLike {
  price: number;
  periodNumberOfUnits?: number;
  periodUnit?: string;
}

export interface TrialInfo {
  hasFreeTrial: boolean;
  trialDays: number;
  trialLabel: string;
}

export interface TimelineStep {
  dayLabel: string;
  title: string;
  subtitle: string;
}

/**
 * Extracts normalized free-trial metadata from a StoreKit/RevenueCat introPrice object.
 * If eligibilityStatus is explicitly 'ineligible', returns hasFreeTrial: false.
 */
export function extractTrialInfo(
  introPrice: IntroPriceLike | null | undefined,
  eligibilityStatus?: 'eligible' | 'ineligible' | 'unknown'
): TrialInfo {
  if (eligibilityStatus === 'ineligible') {
    return { hasFreeTrial: false, trialDays: 0, trialLabel: '' };
  }

  if (!introPrice || introPrice.price > 0) {
    return { hasFreeTrial: false, trialDays: 0, trialLabel: '' };
  }

  const units = Math.max(1, introPrice.periodNumberOfUnits ?? 7);
  const unit = (introPrice.periodUnit || 'DAY').toUpperCase();

  let trialDays = units;
  let trialLabel = `${units}-day`;

  if (unit === 'WEEK') {
    trialDays = units * 7;
    trialLabel = trialDays === 7 ? '7-day' : `${units}-week`;
  } else if (unit === 'MONTH') {
    trialDays = units * 30;
    trialLabel = units === 1 ? '1-month' : `${units}-month`;
  } else if (unit === 'YEAR') {
    trialDays = units * 365;
    trialLabel = units === 1 ? '1-year' : `${units}-year`;
  } else {
    trialDays = units;
    trialLabel = `${units}-day`;
  }

  return {
    hasFreeTrial: true,
    trialDays,
    trialLabel,
  };
}

/**
 * Formats an annual plan's monthly equivalent price string.
 * Prefers StoreKit's localized pricePerMonthString when available.
 */
export function formatAnnualMonthlyEquivalent(
  pricePerMonthString?: string | null,
  annualPrice?: number | null
): string {
  if (pricePerMonthString && pricePerMonthString.trim().length > 0) {
    return pricePerMonthString.trim();
  }
  if (typeof annualPrice === 'number' && Number.isFinite(annualPrice) && annualPrice > 0) {
    return `$${(annualPrice / 12).toFixed(2)}`;
  }
  return '$3.33';
}

/**
 * Builds the 3-step trial trust timeline shown on the paywall.
 */
export function buildTrialTimeline(
  trialDays: number,
  priceString: string,
  periodUnitLabel: 'year' | 'month'
): TimelineStep[] {
  const safeDays = Math.max(3, trialDays || 7);
  const reminderDay = Math.max(1, safeDays - 2);

  return [
    {
      dayLabel: 'Today',
      title: 'Unlock all Pro tools — $0 due',
      subtitle: 'Live put strikes, unlimited trades & wheels, roll simulator, and alerts.',
    },
    {
      dayLabel: `Day ${reminderDay}`,
      title: 'Decide risk-free',
      subtitle: 'Cancel in 1 tap in Apple ID Settings if it is not for you.',
    },
    {
      dayLabel: `Day ${safeDays}`,
      title: 'Trial converts to Pro',
      subtitle: `Billed ${priceString}/${periodUnitLabel} unless cancelled 24h before trial ends.`,
    },
  ];
}
