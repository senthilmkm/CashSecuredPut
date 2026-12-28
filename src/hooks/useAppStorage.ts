import { useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { checkPremiumAccess } from '../services/purchases';
import { useFreeTierQuota } from './useFreeTierQuota';
import {
  CSPTrade,
  pruneHistoryByRetention,
  FREE_TIER_MAX_TRADES,
  FREE_TIER_MAX_HISTORY,
  STORAGE_KEY_ONBOARDING,
  shouldShowOnboarding,
} from '../services/storageUtils';

export { CSPTrade, pruneHistoryByRetention, FREE_TIER_MAX_TRADES, FREE_TIER_MAX_HISTORY };

const STORAGE_KEYS = {
  TRADES: '@CashSecuredProfit:trades',
  HISTORY: '@CashSecuredProfit:history',
  RETENTION_DAYS: '@CashSecuredProfit:retention_days',
  ALERT_THRESHOLD: '@CashSecuredProfit:alert_threshold',
  IS_PREMIUM: '@CashSecuredProfit:is_premium',
  FIRST_LAUNCH_DATE: '@CashSecuredProfit:first_launch_date',
  WHEEL: '@csp_wheel_positions_v1',
  ONBOARDING: STORAGE_KEY_ONBOARDING,
};

export const TRIAL_DURATION_DAYS = 7;

export function useAppStorage() {
  const [trades, setTrades] = useState<CSPTrade[]>([]);
  const [history, setHistory] = useState<CSPTrade[]>([]);
  const [isPremium, setIsPremium] = useState<boolean>(false);
  const [isTrialActive, setIsTrialActive] = useState<boolean>(false);
  const [trialDaysRemaining, setTrialDaysRemaining] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [retentionDays, setRetentionDays] = useState<number>(90);
  const [expirationAlertThreshold, setExpirationAlertThreshold] = useState<number>(3);
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState<boolean>(true);


  // Load storage & evaluate 7-Day Free App Trial
  const loadStorage = useCallback(async () => {
    try {
      setLoading(true);
      const [
        savedTrades,
        savedHistory,
        savedRetention,
        savedAlerts,
        premiumAccess,
        firstLaunch,
        savedOnboarding,
      ] = await Promise.all([
        AsyncStorage.getItem(STORAGE_KEYS.TRADES),
        AsyncStorage.getItem(STORAGE_KEYS.HISTORY),
        AsyncStorage.getItem(STORAGE_KEYS.RETENTION_DAYS),
        AsyncStorage.getItem(STORAGE_KEYS.ALERT_THRESHOLD),
        checkPremiumAccess(),
        AsyncStorage.getItem(STORAGE_KEYS.FIRST_LAUNCH_DATE),
        AsyncStorage.getItem(STORAGE_KEYS.ONBOARDING),
      ]);

      setIsPremium(premiumAccess.isPremium);
      setIsTrialActive(premiumAccess.isTrial);
      setTrialDaysRemaining(premiumAccess.trialDaysRemaining);

      let effectiveRetention = 90;
      if (savedRetention) {
        effectiveRetention = parseInt(savedRetention, 10);
        setRetentionDays(effectiveRetention);
      }
      if (savedAlerts) {
        setExpirationAlertThreshold(parseInt(savedAlerts, 10));
      }

      let parsedTrades: CSPTrade[] = [];
      if (savedTrades) {
        try {
          parsedTrades = JSON.parse(savedTrades);
          setTrades(parsedTrades);
        } catch (e) {
          setTrades([]);
        }
      }

      let parsedHistory: CSPTrade[] = [];
      if (savedHistory) {
        try {
          const rawHistory = JSON.parse(savedHistory);
          const pruned = pruneHistoryByRetention(rawHistory, effectiveRetention);
          parsedHistory = pruned;
          setHistory(pruned);
          if (pruned.length !== rawHistory.length) {
            await AsyncStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(pruned));
          }
        } catch (e) {
          setHistory([]);
        }
      }

      // Evaluate onboarding status using pure helper
      const shouldShow = shouldShowOnboarding(savedOnboarding, parsedTrades.length, parsedHistory.length);
      setHasCompletedOnboarding(!shouldShow);

      // Auto-migrate existing active users so they are never ambushed on future launches
      if (!shouldShow && savedOnboarding !== 'true') {
        AsyncStorage.setItem(STORAGE_KEYS.ONBOARDING, 'true').catch(() => {});
      }
    } catch (error) {
      console.error('[useAppStorage] Error loading storage:', error);
    } finally {
      setLoading(false);
    }
  }, []);


  useEffect(() => {
    loadStorage();
  }, [loadStorage]);

  const refreshPremiumStatus = async (): Promise<boolean> => {
    const access = await checkPremiumAccess();
    setIsPremium(access.isPremium);
    setIsTrialActive(access.isTrial);
    setTrialDaysRemaining(access.trialDaysRemaining);
    return access.isPremium;
  };

  // Full Pro access is granted exclusively via verified Apple StoreKit / RevenueCat Premium entitlement!
  const hasProAccess = isPremium;
  const {
    tradeUsed,
    wheelUsed,
    quotaReady,
    claimTradeSlot,
    claimWheelSlot,
    noteExisting,
  } = useFreeTierQuota(isPremium, loading);

  useEffect(() => {
    if (loading || isPremium || trades.length + history.length === 0) {
      return;
    }
    noteExisting('trade', trades.length + history.length).catch(() => undefined);
  }, [loading, isPremium, trades.length, history.length, noteExisting]);

  /**
   * Adds a new trade. Free tier can save one trade per device, ever.
   */
  const addTrade = async (newTradeData: Omit<CSPTrade, 'id' | 'createdAt' | 'status'>): Promise<{ success: boolean; paywallTriggered?: boolean; message?: string }> => {
    const claim = await claimTradeSlot();
    if (!claim.ok) {
      if (claim.paywall) {
        return { success: false, paywallTriggered: true };
      }
      return { success: false, message: claim.message };
    }

    const newTrade: CSPTrade = {
      ...newTradeData,
      id: Date.now().toString() + '_' + Math.random().toString(36).substring(2, 6),
      status: 'active',
      createdAt: new Date().toISOString(),
      cumulativePremium: newTradeData.premium,
    };

    const updatedTrades = [newTrade, ...trades];
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.TRADES, JSON.stringify(updatedTrades));
    } catch {
      return {
        success: false,
        message: hasProAccess
          ? 'Could not save this trade on your device. Please try again.'
          : 'Could not save this trade on your device. Your free save stays reserved.',
      };
    }
    setTrades(updatedTrades);

    return { success: true };
  };

  const updateTradeStatus = async (tradeId: string, status: 'expired_worthless' | 'assigned' | 'closed_early') => {
    const targetTrade = trades.find((t: CSPTrade) => t.id === tradeId);
    if (!targetTrade) return;

    const updatedTarget: CSPTrade = {
      ...targetTrade,
      status,
      closedAt: new Date().toISOString(),
    };
    const updatedTrades = trades.filter((t: CSPTrade) => t.id !== tradeId);
    const updatedHistory = [updatedTarget, ...history];

    setTrades(updatedTrades);
    setHistory(updatedHistory);

    await Promise.all([
      AsyncStorage.setItem(STORAGE_KEYS.TRADES, JSON.stringify(updatedTrades)),
      AsyncStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(updatedHistory)),
    ]);
  };

  const removeTrade = async (tradeId: string) => {
    const updatedTrades = trades.filter((t: CSPTrade) => t.id !== tradeId);
    setTrades(updatedTrades);
    await AsyncStorage.setItem(STORAGE_KEYS.TRADES, JSON.stringify(updatedTrades));
  };

  const executeRoll = async (
    originalTradeId: string,
    rollDetails: {
      newStrike: number;
      newPremium: number;
      newExpirationDate: string;
      newDte: number;
      closeDebitPerShare: number;
    }
  ): Promise<{ success: boolean; paywallTriggered?: boolean }> => {
    if (!hasProAccess) {
      return { success: false, paywallTriggered: true };
    }

    const originalTrade = trades.find((t: CSPTrade) => t.id === originalTradeId);
    if (!originalTrade) return { success: false };

    const netCreditPerShare = rollDetails.newPremium - rollDetails.closeDebitPerShare;
    const previousCumulativeBasis = originalTrade.cumulativeCostBasisCredit || originalTrade.cumulativePremium || originalTrade.premium;
    const newCumulativeBasis = previousCumulativeBasis + netCreditPerShare;

    // Realized P&L on Leg 1 = initial premium received minus debit paid to buy back / close
    const leg1RealizedPremium = parseFloat((originalTrade.premium - rollDetails.closeDebitPerShare).toFixed(2));

    const archivedOriginal: CSPTrade = {
      ...originalTrade,
      status: 'closed_early',
      closedAt: new Date().toISOString(),
      cumulativePremium: leg1RealizedPremium,
      notes: `${originalTrade.notes ? originalTrade.notes + ' • ' : ''}Rolled to ${rollDetails.newStrike} Strike (Closed @ $${rollDetails.closeDebitPerShare.toFixed(2)})`,
    };
    const updatedHistory = [archivedOriginal, ...history];

    const rolledTrade: CSPTrade = {
      id: Date.now().toString() + '_rolled_' + Math.random().toString(36).substring(2, 6),
      ticker: originalTrade.ticker,
      stockPrice: originalTrade.stockPrice,
      strikePrice: rollDetails.newStrike,
      premium: rollDetails.newPremium,
      contracts: originalTrade.contracts,
      expirationDate: rollDetails.newExpirationDate,
      dte: rollDetails.newDte,
      commissions: originalTrade.commissions,
      status: 'active',
      createdAt: new Date().toISOString(),
      rolledFromId: originalTrade.id,
      cumulativePremium: rollDetails.newPremium,
      cumulativeCostBasisCredit: parseFloat(newCumulativeBasis.toFixed(2)),
      notes: `Rolled from ${originalTrade.strikePrice} Strike on ${new Date().toLocaleDateString()}`,
    };

    const updatedTrades = [rolledTrade, ...trades.filter((t: CSPTrade) => t.id !== originalTradeId)];

    setTrades(updatedTrades);
    setHistory(updatedHistory);

    await Promise.all([
      AsyncStorage.setItem(STORAGE_KEYS.TRADES, JSON.stringify(updatedTrades)),
      AsyncStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(updatedHistory)),
    ]);

    return { success: true };
  };

  const updateRetentionDays = async (days: number) => {
    setRetentionDays(days);
    await AsyncStorage.setItem(STORAGE_KEYS.RETENTION_DAYS, days.toString());
    const pruned = pruneHistoryByRetention(history, days);
    if (pruned.length !== history.length) {
      setHistory(pruned);
      await AsyncStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(pruned));
    }
  };

  const updateExpirationAlertThreshold = async (days: number) => {
    setExpirationAlertThreshold(days);
    await AsyncStorage.setItem(STORAGE_KEYS.ALERT_THRESHOLD, days.toString());
  };

  const clearAllData = async () => {
    setTrades([]);
    setHistory([]);
    await Promise.all([
      AsyncStorage.setItem(STORAGE_KEYS.TRADES, JSON.stringify([])),
      AsyncStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify([])),
      AsyncStorage.setItem(STORAGE_KEYS.WHEEL, JSON.stringify([])),
      AsyncStorage.setItem('@csp_wheel_initialized', 'true'),
      AsyncStorage.removeItem('@CashSecuredProfit:annual_income_goal'),
      AsyncStorage.removeItem('@csp_notified_dates'),
    ]);
  };

  const completeOnboarding = useCallback(async () => {
    setHasCompletedOnboarding(true);
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.ONBOARDING, 'true');
    } catch (e) {
      console.warn('[useAppStorage] Error saving onboarding state:', e);
    }
  }, []);

  return {
    trades,
    history,
    isPremium,
    isTrialActive,
    trialDaysRemaining,
    hasProAccess,
    loading,
    tradeUsed,
    wheelUsed,
    quotaReady,
    claimWheelSlot,
    noteExisting,
    hasCompletedOnboarding,
    completeOnboarding,
    retentionDays,
    expirationAlertThreshold,
    addTrade,
    updateTradeStatus,
    removeTrade,
    executeRoll,
    refreshPremiumStatus,
    updateRetentionDays,
    updateExpirationAlertThreshold,
    clearAllData,
  };

}