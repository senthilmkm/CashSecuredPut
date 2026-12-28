export type UserGoal = 'monthly_income' | 'buy_discount' | 'wheel_tracker';

export interface GoalPaywallCopy {
  headline: string;
  subtitle: string;
}

export interface TeaserStrikeRow {
  strike: number;
  otmPercent: number;
  estPremium: number;
  isPreview: boolean;
}

export function getGoalPaywallCopy(
  goal: UserGoal | null | undefined,
  trialDays = 7,
  hasFreeTrial = true
): GoalPaywallCopy {
  const days = Math.max(1, trialDays || 7);

  if (goal === 'monthly_income') {
    return {
      headline: 'Turn Cash Into Monthly Put Income',
      subtitle: hasFreeTrial
        ? `Try ${days} days free. Spot higher-yield live strikes, track monthly income, and get expiration alerts.`
        : 'Spot higher-yield live strikes, track monthly income, and get expiration alerts.',
    };
  }

  if (goal === 'buy_discount') {
    return {
      headline: 'Buy Great Stocks at a Discount',
      subtitle: hasFreeTrial
        ? `Try ${days} days free. Compare live put strikes, breakevens, and expiration reminders before you sell.`
        : 'Compare live put strikes, breakevens, and expiration reminders before you sell.',
    };
  }

  if (goal === 'wheel_tracker') {
    return {
      headline: 'Run the Full Wheel Without Guesswork',
      subtitle: hasFreeTrial
        ? `Try ${days} days free. Track unlimited puts, assigned shares, covered calls, and roll simulations.`
        : 'Track unlimited puts, assigned shares, covered calls, and roll simulations.',
    };
  }

  return {
    headline: 'Unlock CashSecuredProfit Pro',
    subtitle: hasFreeTrial
      ? `Try every Pro tool free for ${days} days. Cancel anytime in Apple ID.`
      : 'Live put strikes, unlimited trades & wheels, roll simulator, and expiration alerts.',
  };
}

/**
 * Generates 3 realistic OTM put strike teaser rows around the current stock price
 * so free users can preview the live chain layout before starting a trial.
 */
export function buildTeaserStrikes(stockPrice: number): TeaserStrikeRow[] {
  const basePrice = Number.isFinite(stockPrice) && stockPrice > 1 ? stockPrice : 150;
  const step = basePrice >= 200 ? 5 : basePrice >= 50 ? 2.5 : 1;
  const offsets = [0.05, 0.08, 0.11];

  return offsets.map((otm, idx) => {
    const rawStrike = basePrice * (1 - otm);
    const strike = Math.max(1, Math.round(rawStrike / step) * step);
    const actualOtm = Math.max(1, Math.round(((basePrice - strike) / basePrice) * 100));
    const yieldPct = Math.max(0.008, 0.022 - idx * 0.005);
    const estPremium = parseFloat((strike * yieldPct).toFixed(2));
    return {
      strike,
      otmPercent: actualOtm,
      estPremium,
      isPreview: idx === 0,
    };
  });
}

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
