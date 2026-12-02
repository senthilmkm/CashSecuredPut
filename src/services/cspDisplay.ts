/** Short health-score words for the Analyzer pill. Earnings and assignment outrank the score. */
export function cspScoreLabel(score: number, isITM: boolean, hasEarningsRisk: boolean): string {
  if (hasEarningsRisk) return 'Earnings';
  if (isITM) return 'In the money';
  if (score >= 70) return 'Solid';
  if (score >= 40) return 'Fair';
  return 'Weak';
}

/**
 * One line under the four decision numbers.
 * Breakeven, distance to the strike, and earnings only when earnings fall before expiration.
 */
export function cspDecisionLine(input: {
  breakeven: number;
  isITM: boolean;
  cushionPercent: number;
  earningsDate?: string;
}): string {
  const breakeven = `Breakeven $${input.breakeven.toFixed(2)}.`;
  const distance = input.isITM
    ? 'Strike is above the stock. Assignment is likely.'
    : `Strike is ${input.cushionPercent.toFixed(1)}% below the stock.`;
  const earnings = input.earningsDate
    ? ` Earnings on ${input.earningsDate}, before expiration.`
    : '';
  return `${breakeven} ${distance}${earnings}`;
}

/** Closed-trade win rate. An empty history is not a 100% win rate. */
export function formatClosedWinRate(closedCount: number, expiredWorthlessCount: number): string {
  if (!Number.isFinite(closedCount) || closedCount <= 0) return '—';
  const rate = Math.round((expiredWorthlessCount / closedCount) * 100);
  return `${rate}%`;
}
