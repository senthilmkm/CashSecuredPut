import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';
import { CSPTrade } from '../hooks/useAppStorage';

function escapeHtml(value: string): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function calculateDaysRemaining(expDate?: string, fallbackDte?: number): number {
  const safeFallback = Math.max(0, Number.isFinite(fallbackDte) ? Math.round(fallbackDte!) : 0);
  if (!expDate || typeof expDate !== 'string') return safeFallback;

  const trimmed = expDate.trim();
  const ymdMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (ymdMatch) {
    const year = parseInt(ymdMatch[1], 10);
    const month = parseInt(ymdMatch[2], 10);
    const day = parseInt(ymdMatch[3], 10);
    const now = new Date();
    const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const expMidnight = new Date(year, month - 1, day).getTime();
    if (isNaN(expMidnight)) return safeFallback;
    return Math.max(0, Math.round((expMidnight - todayMidnight) / (1000 * 60 * 60 * 24)));
  }

  const parsed = new Date(trimmed).getTime();
  if (isNaN(parsed)) return safeFallback;
  return Math.max(0, Math.ceil((parsed - Date.now()) / (1000 * 60 * 60 * 24)));
}

/**
 * Converts trades array into CSV text string
 */
export function generateTradesCSV(trades: CSPTrade[], history: CSPTrade[] = []): string {
  const headers = [
    'Ticker',
    'Status',
    'Stock Price',
    'Strike Price',
    'Premium',
    'Contracts',
    'Collateral ($)',
    'Net Income ($)',
    'Effective Cost Basis ($)',
    'DTE Left',
    'Expiration Date',
    'Date Logged',
  ];

  const allTrades = [...trades, ...history];

  const rows = allTrades.map((t) => {
    const isHistory = t.status !== 'active';
    const prem = isHistory
      ? (t.cumulativePremium !== undefined ? t.cumulativePremium : t.premium)
      : t.premium;
    const basisCredit = t.cumulativeCostBasisCredit || t.cumulativePremium || t.premium;
    const effBasis = Math.max(0, t.strikePrice - basisCredit);
    const dteLeft = calculateDaysRemaining(t.expirationDate, t.dte);

    return [
      t.ticker,
      t.status || 'active',
      t.stockPrice.toFixed(2),
      t.strikePrice.toFixed(2),
      t.premium.toFixed(2),
      t.contracts,
      (t.strikePrice * 100 * t.contracts).toFixed(2),
      (prem * 100 * t.contracts - t.commissions).toFixed(2),
      effBasis.toFixed(2),
      dteLeft,
      t.expirationDate,
      t.createdAt ? new Date(t.createdAt).toISOString().split('T')[0] : '',
    ];
  });

  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

/**
 * Exports trades as CSV and presents native iOS share sheet
 */
export async function exportPortfolioCSV(trades: CSPTrade[], history: CSPTrade[] = []): Promise<boolean> {
  try {
    const csvData = generateTradesCSV(trades, history);
    const filename = `csp_portfolio_${new Date().toISOString().split('T')[0]}.csv`;
    const targetUri = `${FileSystem.cacheDirectory}${filename}`;

    await FileSystem.writeAsStringAsync(targetUri, csvData, {
      encoding: FileSystem.EncodingType.UTF8,
    });

    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(targetUri, {
        mimeType: 'text/csv',
        dialogTitle: 'Export Portfolio CSV',
        UTI: 'public.comma-separated-values-text',
      });
      return true;
    }
    return false;
  } catch (err) {
    console.warn('CSV export failed:', err);
    return false;
  }
}

/**
 * Generates and shares a PDF portfolio report using Expo Print & Sharing
 */
export async function exportPortfolioPDF(trades: CSPTrade[], history: CSPTrade[] = []): Promise<boolean> {
  const totalCollateral = trades.reduce((sum, t) => sum + t.strikePrice * 100 * t.contracts, 0);
  const activeIncome = trades.reduce((sum, t) => sum + t.premium * 100 * t.contracts - t.commissions, 0);
  const historicIncome = history.reduce((sum, t) => sum + ((t.cumulativePremium !== undefined ? t.cumulativePremium : t.premium) * 100 * t.contracts - t.commissions), 0);
  const totalIncome = historicIncome;

  const tradeRowsHtml = trades
    .map(
      (t) => {
        const basisCredit = t.cumulativeCostBasisCredit || t.cumulativePremium || t.premium;
        const effBasis = Math.max(0, t.strikePrice - basisCredit);
        const dteLeft = calculateDaysRemaining(t.expirationDate, t.dte);

        return `
    <tr>
      <td style="padding: 8px; border-bottom: 1px solid #ddd; font-weight: bold;">${escapeHtml(t.ticker)}</td>
      <td style="padding: 8px; border-bottom: 1px solid #ddd;">$${t.strikePrice.toFixed(2)} Put</td>
      <td style="padding: 8px; border-bottom: 1px solid #ddd;">$${t.stockPrice.toFixed(2)}</td>
      <td style="padding: 8px; border-bottom: 1px solid #ddd; color: #10B981; font-weight: bold;">+$${(t.premium * 100 * t.contracts - t.commissions).toFixed(2)}</td>
      <td style="padding: 8px; border-bottom: 1px solid #ddd;">$${effBasis.toFixed(2)}</td>
      <td style="padding: 8px; border-bottom: 1px solid #ddd;">$${(t.strikePrice * 100 * t.contracts).toLocaleString()}</td>
      <td style="padding: 8px; border-bottom: 1px solid #ddd;">${dteLeft} days (${escapeHtml(t.expirationDate || '')})</td>
    </tr>
  `;
      }
    )
    .join('');

  const historyRowsHtml = history
    .map((t) => {
      const realizedPrem = t.cumulativePremium !== undefined ? t.cumulativePremium : t.premium;
      const net = realizedPrem * 100 * t.contracts - t.commissions;
      const color = net >= 0 ? '#10B981' : '#EF4444';
      const sign = net >= 0 ? '+' : '-';
      const closedDate = t.closedAt ? new Date(t.closedAt).toLocaleDateString() : '';
      return `
    <tr>
      <td style="padding: 8px; border-bottom: 1px solid #ddd; font-weight: bold;">${escapeHtml(t.ticker)}</td>
      <td style="padding: 8px; border-bottom: 1px solid #ddd;">$${t.strikePrice.toFixed(2)} Put</td>
      <td style="padding: 8px; border-bottom: 1px solid #ddd;">${escapeHtml(t.status || 'closed')}</td>
      <td style="padding: 8px; border-bottom: 1px solid #ddd; color: ${color}; font-weight: bold;">${sign}$${Math.abs(net).toFixed(2)}</td>
      <td style="padding: 8px; border-bottom: 1px solid #ddd;">${t.contracts}</td>
      <td style="padding: 8px; border-bottom: 1px solid #ddd;">${escapeHtml(closedDate)}</td>
    </tr>
  `;
    })
    .join('');

  const htmlContent = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <title>CashSecuredProfit Portfolio Report</title>
        <style>
          body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; color: #1e293b; padding: 24px; }
          h1 { color: #0b0f19; font-size: 24px; margin-bottom: 4px; }
          p { color: #64748b; font-size: 13px; margin-top: 0; }
          .summary-card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin: 16px 0; display: flex; justify-content: space-between; }
          .stat-box { display: inline-block; width: 30%; }
          .stat-label { font-size: 11px; color: #64748b; text-transform: uppercase; }
          .stat-val { font-size: 18px; font-weight: bold; color: #0f172a; margin-top: 4px; }
          .stat-val-green { font-size: 18px; font-weight: bold; color: #059669; margin-top: 4px; }
          table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 12px; }
          th { background: #0f172a; color: #fff; padding: 10px 8px; text-align: left; }
        </style>
      </head>
      <body>
        <h1>CashSecuredProfit Portfolio Report</h1>
        <p>Generated on ${new Date().toLocaleDateString()} | All-in-One Options Income Suite</p>

        <div class="summary-card">
          <div class="stat-box">
            <div class="stat-label">Total Collateral Locked</div>
            <div class="stat-val">$${totalCollateral.toLocaleString()}</div>
          </div>
          <div class="stat-box">
            <div class="stat-label">Active Premium Income</div>
            <div class="stat-val-green">+$${activeIncome.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
          </div>
          <div class="stat-box">
            <div class="stat-label">Lifetime Realized Income</div>
            <div class="stat-val-green">${totalIncome >= 0 ? '+' : '-'}$${Math.abs(totalIncome).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
          </div>
        </div>

        <h2>Active Cash-Secured Put Positions (${trades.length})</h2>
        <table>
          <thead>
            <tr>
              <th>Ticker</th>
              <th>Strike</th>
              <th>Stock Price</th>
              <th>Net Premium</th>
              <th>Cost Basis</th>
              <th>Collateral</th>
              <th>Expiration</th>
            </tr>
          </thead>
          <tbody>
            ${tradeRowsHtml || '<tr><td colspan="7" style="padding: 12px; text-align: center;">No active positions</td></tr>'}
          </tbody>
        </table>

        ${history.length > 0 ? `
        <h2 style="margin-top: 24px;">Closed / Historical Trades (${history.length})</h2>
        <table>
          <thead>
            <tr>
              <th>Ticker</th>
              <th>Strike</th>
              <th>Outcome</th>
              <th>Realized P&amp;L</th>
              <th>Contracts</th>
              <th>Closed</th>
            </tr>
          </thead>
          <tbody>
            ${historyRowsHtml}
          </tbody>
        </table>
        ` : ''}
      </body>
    </html>
  `;

  try {
    const { uri } = await Print.printToFileAsync({ html: htmlContent });
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, { UTI: '.pdf', mimeType: 'application/pdf' });
      return true;
    }
    return false;
  } catch (error) {
    console.warn('PDF export failed:', error);
    return false;
  }
}
