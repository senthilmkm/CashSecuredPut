export interface WheelCallLeg {
  id: string;
  strike: number;
  premium: number;
  dte: number;
  dateSold: string;
  status: 'active' | 'expired' | 'assigned';
}

export interface WheelLedgerPosition {
  initialStrike: number;
  initialPutPremium: number;
  shares: number;
  coveredCallsSold?: WheelCallLeg[];
}

export interface WheelLedgerSummary {
  shares: number;
  putTotalPrem: number;
  totalIncome: number;
  initialCostBasisPerShare: number;
  currentNetCostBasisPerShare: number;
  totalCapitalLocked: number;
  overallRocPercent: number;
  capitalGain: number;
  totalRealizedPnl: number;
  ccCount: number;
}

/**
 * Wheel ledger.
 * Premiums lower the share cost. If a call is assigned, the stock gain is
 * (call strike - put strike) × shares, and the return percent uses that full profit.
 */
export function calculateWheelSummary(pos: WheelLedgerPosition): WheelLedgerSummary {
  const shares = Math.max(1, pos.shares || 100);
  const putTotalPrem = (pos.initialPutPremium || 0) * shares;
  const calls = pos.coveredCallsSold || [];
  const ccTotalPrem = calls.reduce((sum, call) => sum + (call.premium || 0) * shares, 0);
  const totalIncome = putTotalPrem + ccTotalPrem;

  const initialCostBasisPerShare = Math.max(0, (pos.initialStrike || 0) - (pos.initialPutPremium || 0));
  const currentNetCostBasisPerShare = Math.max(0, (pos.initialStrike || 0) - (shares > 0 ? totalIncome / shares : 0));
  const totalCapitalLocked = (pos.initialStrike || 0) * shares;

  const assignedCall = calls.find((call) => call.status === 'assigned');
  const capitalGain = assignedCall ? (assignedCall.strike - (pos.initialStrike || 0)) * shares : 0;
  const totalRealizedPnl = totalIncome + capitalGain;
  const overallRocPercent = totalCapitalLocked > 0 ? (totalRealizedPnl / totalCapitalLocked) * 100 : 0;

  return {
    shares,
    putTotalPrem,
    totalIncome,
    initialCostBasisPerShare,
    currentNetCostBasisPerShare,
    totalCapitalLocked,
    overallRocPercent,
    capitalGain,
    totalRealizedPnl,
    ccCount: calls.length,
  };
}
