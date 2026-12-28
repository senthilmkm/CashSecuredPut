import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  SafeAreaView,
  ScrollView,
  Platform,
  Alert,
  StatusBar as RNStatusBar,
} from 'react-native';
import {
  TrendingUp,
  RotateCcw,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Percent,
  Crown,
} from 'lucide-react-native';
import { restorePremiumPurchases } from '../services/purchases';
import { UserGoal } from '../services/paywallUtils';

const GOAL_OPTIONS: { id: UserGoal; title: string; desc: string }[] = [
  {
    id: 'monthly_income',
    title: 'Generate monthly income',
    desc: 'Collect steady put premiums every month',
  },
  {
    id: 'buy_discount',
    title: 'Buy stocks at a discount',
    desc: 'Get paid while waiting for your target entry price',
  },
  {
    id: 'wheel_tracker',
    title: 'Run the full Wheel',
    desc: 'Track puts, assigned shares, and covered calls',
  },
];

interface OnboardingProps {
  visible: boolean;
  onComplete: () => void;
  onOpenPaywall: () => void;
  onRestored?: () => void;
  isReplay?: boolean;
  isPremium?: boolean;
  selectedGoal?: UserGoal | null;
  onSelectGoal?: (goal: UserGoal) => void;
}

export default function Onboarding({
  visible,
  onComplete,
  onOpenPaywall,
  onRestored,
  isReplay = false,
  isPremium = false,
  selectedGoal = null,
  onSelectGoal,
}: OnboardingProps) {
  const [currentSlide, setCurrentSlide] = useState<number>(0);
  const [isRestoring, setIsRestoring] = useState<boolean>(false);

  // Always start on Slide 0 whenever onboarding or replay tour opens
  useEffect(() => {
    if (visible) {
      setCurrentSlide(0);
    }
  }, [visible]);

  if (!visible) return null;

  const handleNext = () => {
    if (currentSlide < 2) {
      setCurrentSlide(currentSlide + 1);
    } else {
      onComplete();
    }
  };

  const handleRestore = async () => {
    try {
      setIsRestoring(true);
      const isRestored = await restorePremiumPurchases();
      if (isRestored) {
        onRestored?.();
        Alert.alert('Purchases Restored', 'Your Pro subscription has been successfully restored!', [
          { text: 'OK', onPress: onComplete },
        ]);
      } else {
        Alert.alert('No Active Subscription', 'We could not find an active subscription for your Apple ID.');
      }
    } catch (e) {
      Alert.alert('Restore Failed', 'Unable to reach the App Store. Please try again later.');
    } finally {
      setIsRestoring(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        {/* Top Header: Brand Indicator & Subtle Skip Button */}
        <View style={styles.headerRow}>
          <View style={styles.brandBadge}>
            <TrendingUp color="#10B981" size={16} />
            <Text style={styles.brandText}>CashSecuredPut</Text>
          </View>

          <TouchableOpacity
            onPress={isReplay || isPremium ? onComplete : onOpenPaywall}
            activeOpacity={0.7}
            hitSlop={{ top: 12, bottom: 12, left: 14, right: 14 }}
            style={styles.skipButton}
          >
            <Text style={styles.skipText}>{isReplay || isPremium ? 'Close' : 'Skip'}</Text>
          </TouchableOpacity>
        </View>

        {/* Scrollable Content Container (Guarantees zero UI clipping on iPhone SE) */}
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          {/* SLIDE 0: Mathematical Edge & Yield Efficiency */}
          {currentSlide === 0 && (
            <View style={styles.slideContainer}>
              <View style={styles.badgeRow}>
                <View style={[styles.pillBadge, { backgroundColor: 'rgba(16, 185, 129, 0.15)' }]}>
                  <Percent color="#10B981" size={13} style={{ marginRight: 5 }} />
                  <Text style={[styles.pillText, { color: '#10B981' }]}>FREE CHECK</Text>
                </View>
              </View>

              <Text style={styles.title}>Check a Put Before You Sell It</Text>
              <Text style={styles.subtitle}>
                This check is free. You see cash collected, cash set aside, the annualized return, and the breakeven.
              </Text>

              {/* Graphic Card */}
              <View style={styles.metricCard}>
                <View style={styles.metricCardHeader}>
                  <View>
                    <Text style={styles.metricTicker}>AAPL $170 PUT</Text>
                    <Text style={styles.metricSub}>30 DTE • 1 Contract</Text>
                  </View>
                  <View style={styles.scorePill}>
                    <Text style={styles.scorePillText}>92 · Solid</Text>
                  </View>
                </View>

                <View style={styles.metricDivider} />

                <View style={styles.metricGrid}>
                  <View style={styles.metricCol}>
                    <Text style={styles.metricLabel}>Cash collected</Text>
                    <Text style={[styles.metricValue, { color: '#10B981' }]}>+$320.00</Text>
                  </View>
                  <View style={styles.metricCol}>
                    <Text style={styles.metricLabel}>Annualized</Text>
                    <Text style={[styles.metricValue, { color: '#38BDF8' }]}>23.4%</Text>
                  </View>
                </View>

                <View style={styles.benchmarkBox}>
                  <CheckCircle2 color="#10B981" size={14} style={{ marginRight: 6 }} />
                  <Text style={styles.benchmarkText}>
                    Cash set aside $17,000
                  </Text>
                </View>

                <View style={styles.cushionRow}>
                  <ShieldCheck color="#F59E0B" size={14} style={{ marginRight: 6 }} />
                  <Text style={styles.cushionText}>Breakeven $166.80. Strike is below the stock.</Text>
                </View>
              </View>
            </View>
          )}

          {/* SLIDE 1: The Complete Wheel Strategy Suite */}
          {currentSlide === 1 && (
            <View style={styles.slideContainer}>
              <View style={styles.badgeRow}>
                <View style={[styles.pillBadge, { backgroundColor: 'rgba(99, 102, 241, 0.15)' }]}>
                  <RotateCcw color="#818CF8" size={13} style={{ marginRight: 5 }} />
                  <Text style={[styles.pillText, { color: '#818CF8' }]}>THE WHEEL STRATEGY</Text>
                </View>
              </View>

              <Text style={styles.title}>Follow the Wheel After Assignment</Text>
              <Text style={styles.subtitle}>
                If the put is assigned, the wheel tracks the shares and the covered calls. You can read this for free. Saving a wheel is offered when you create one.
              </Text>

              {/* Wheel Flow Graphic Card */}
              <View style={styles.wheelCard}>
                <View style={styles.wheelStep}>
                  <View style={[styles.wheelStepIcon, { backgroundColor: 'rgba(16, 185, 129, 0.2)' }]}>
                    <Text style={[styles.wheelStepNum, { color: '#10B981' }]}>1</Text>
                  </View>
                  <View style={styles.wheelStepInfo}>
                    <Text style={styles.wheelStepTitle}>Sell a cash-secured put</Text>
                    <Text style={styles.wheelStepDesc}>Collect cash. The cash for the shares stays set aside.</Text>
                  </View>
                </View>

                <View style={styles.wheelConnector} />

                <View style={styles.wheelStep}>
                  <View style={[styles.wheelStepIcon, { backgroundColor: 'rgba(245, 158, 11, 0.2)' }]}>
                    <Text style={[styles.wheelStepNum, { color: '#F59E0B' }]}>2</Text>
                  </View>
                  <View style={styles.wheelStepInfo}>
                    <Text style={styles.wheelStepTitle}>If you are assigned</Text>
                    <Text style={styles.wheelStepDesc}>You buy the shares at the strike. The premium lowers the breakeven.</Text>
                  </View>
                </View>

                <View style={styles.wheelConnector} />

                <View style={styles.wheelStep}>
                  <View style={[styles.wheelStepIcon, { backgroundColor: 'rgba(99, 102, 241, 0.2)' }]}>
                    <Text style={[styles.wheelStepNum, { color: '#818CF8' }]}>3</Text>
                  </View>
                  <View style={styles.wheelStepInfo}>
                    <Text style={styles.wheelStepTitle}>Sell covered calls</Text>
                    <Text style={styles.wheelStepDesc}>Collect more cash until the shares are called away.</Text>
                  </View>
                </View>
              </View>
            </View>
          )}

          {/* SLIDE 2: 1-Tap Goal Personalization & 7-Day Trial */}
          {currentSlide === 2 && (
            <View style={styles.slideContainer}>
              <View style={styles.badgeRow}>
                <View style={[styles.pillBadge, { backgroundColor: 'rgba(245, 158, 11, 0.15)' }]}>
                  <ShieldCheck color="#F59E0B" size={13} style={{ marginRight: 5 }} />
                  <Text style={[styles.pillText, { color: '#F59E0B' }]}>PERSONALIZE YOUR SETUP</Text>
                </View>
              </View>

              <Text style={styles.title}>What is Your Main Goal?</Text>
              <Text style={styles.subtitle}>
                Tap one to tailor your 7-day Pro trial—live strikes, expiration alerts, and roll simulations.
              </Text>

              {/* 1-Tap Goal Picker Cards */}
              <View style={styles.goalList}>
                {GOAL_OPTIONS.map((opt) => {
                  const isSelected = selectedGoal === opt.id;
                  return (
                    <TouchableOpacity
                      key={opt.id}
                      style={[styles.goalCard, isSelected && styles.goalCardSelected]}
                      onPress={() => onSelectGoal?.(opt.id)}
                      activeOpacity={0.85}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.goalCardTitle, isSelected && styles.goalCardTitleSelected]}>
                          {opt.title}
                        </Text>
                        <Text style={styles.goalCardDesc}>{opt.desc}</Text>
                      </View>
                      <View style={[styles.goalRadio, isSelected && styles.goalRadioSelected]}>
                        {isSelected && <CheckCircle2 color="#10B981" size={18} />}
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}
        </ScrollView>

        {/* Bottom Navigation & Action Controls */}
        <View style={styles.footer}>
          {/* Tappable Dot Indicators (allows jumping back to earlier slides) */}
          <View style={styles.dotsRow}>
            {[0, 1, 2].map((idx) => (
              <TouchableOpacity
                key={idx}
                onPress={() => setCurrentSlide(idx)}
                hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
                activeOpacity={0.7}
              >
                <View
                  style={[
                    styles.dot,
                    currentSlide === idx ? styles.dotActive : styles.dotInactive,
                  ]}
                />
              </TouchableOpacity>
            ))}
          </View>

          {/* Action Buttons */}
          {currentSlide < 2 ? (
            <TouchableOpacity
              style={styles.primaryButton}
              onPress={handleNext}
              activeOpacity={0.85}
            >
              <Text style={styles.primaryButtonText}>Next</Text>
              <ArrowRight color="#0B0F19" size={18} style={{ marginLeft: 6 }} />
            </TouchableOpacity>
          ) : isPremium ? (
            <TouchableOpacity
              style={styles.primaryButton}
              onPress={onComplete}
              activeOpacity={0.85}
            >
              <Text style={styles.primaryButtonText}>Done</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.finalActions}>
              <TouchableOpacity
                style={styles.primaryButton}
                onPress={onOpenPaywall}
                activeOpacity={0.85}
              >
                <Crown color="#0B0F19" size={18} style={{ marginRight: 6 }} />
                <Text style={styles.primaryButtonText}>See 7-Day Free Trial</Text>
              </TouchableOpacity>

              {isReplay && (
                <TouchableOpacity
                  style={styles.secondaryButton}
                  onPress={onComplete}
                  activeOpacity={0.7}
                >
                  <Text style={styles.secondaryButtonText}>Done</Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={styles.restoreButton}
                onPress={handleRestore}
                disabled={isRestoring}
                activeOpacity={0.7}
              >
                <Text style={styles.restoreText}>
                  {isRestoring ? 'Checking App Store...' : 'Restore Purchases'}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0B0F19',
    paddingTop: Platform.OS === 'android' ? RNStatusBar.currentHeight || 0 : 0,
  },
  container: {
    flex: 1,
    backgroundColor: '#0B0F19',
    justifyContent: 'space-between',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 8,
  },
  brandBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#161E2E',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  brandText: {
    color: '#E2E8F0',
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 6,
    letterSpacing: 0.3,
  },
  skipButton: {
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  skipText: {
    color: '#94A3B8',
    fontSize: 13,
    fontWeight: '500',
    letterSpacing: 0.2,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 22,
    paddingVertical: 12,
  },
  slideContainer: {
    alignItems: 'center',
  },
  badgeRow: {
    marginBottom: 12,
  },
  pillBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  pillText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  title: {
    color: '#F8FAFC',
    fontSize: 24,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 10,
    lineHeight: 30,
    letterSpacing: -0.3,
  },
  subtitle: {
    color: '#94A3B8',
    fontSize: 14,
    fontWeight: '400',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
    paddingHorizontal: 10,
  },
  metricCard: {
    width: '100%',
    backgroundColor: '#161E2E',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  metricCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  metricTicker: {
    color: '#F8FAFC',
    fontSize: 16,
    fontWeight: '700',
  },
  metricSub: {
    color: '#64748B',
    fontSize: 12,
    marginTop: 2,
  },
  scorePill: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
  },
  scorePillText: {
    color: '#10B981',
    fontSize: 11,
    fontWeight: '700',
  },
  metricDivider: {
    height: 1,
    backgroundColor: '#1E293B',
    marginVertical: 12,
  },
  metricGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  metricCol: {
    flex: 1,
  },
  metricLabel: {
    color: '#64748B',
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  metricValue: {
    fontSize: 20,
    fontWeight: '800',
  },
  benchmarkBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.08)',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.2)',
    marginBottom: 8,
  },
  benchmarkText: {
    color: '#A7F3D0',
    fontSize: 12,
    fontWeight: '500',
  },
  cushionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  cushionText: {
    color: '#F59E0B',
    fontSize: 12,
    fontWeight: '500',
  },
  wheelCard: {
    width: '100%',
    backgroundColor: '#161E2E',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  wheelStep: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  wheelStepIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  wheelStepNum: {
    fontSize: 14,
    fontWeight: '800',
  },
  wheelStepInfo: {
    flex: 1,
  },
  wheelStepTitle: {
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 2,
  },
  wheelStepDesc: {
    color: '#94A3B8',
    fontSize: 12,
    lineHeight: 16,
  },
  wheelConnector: {
    width: 2,
    height: 16,
    backgroundColor: '#1E293B',
    marginLeft: 15,
    marginVertical: 4,
  },
  goalList: {
    width: '100%',
    gap: 10,
  },
  goalCard: {
    width: '100%',
    backgroundColor: '#161E2E',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1.5,
    borderColor: '#1E293B',
    flexDirection: 'row',
    alignItems: 'center',
  },
  goalCardSelected: {
    borderColor: '#10B981',
    backgroundColor: '#0F291E',
  },
  goalCardTitle: {
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 2,
  },
  goalCardTitleSelected: {
    color: '#6EE7B7',
  },
  goalCardDesc: {
    color: '#94A3B8',
    fontSize: 12,
    lineHeight: 16,
  },
  goalRadio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: '#334155',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 10,
  },
  goalRadioSelected: {
    borderColor: 'transparent',
  },
  alertCard: {
    width: '100%',
    backgroundColor: '#161E2E',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  alertHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  alertIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  alertApp: {
    color: '#F59E0B',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  alertTitle: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '700',
  },
  alertTime: {
    color: '#64748B',
    fontSize: 11,
  },
  alertBody: {
    color: '#94A3B8',
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 12,
  },
  rollSimPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.25)',
  },
  rollSimText: {
    color: '#10B981',
    fontSize: 12,
    fontWeight: '600',
  },
  footer: {
    paddingHorizontal: 22,
    paddingBottom: Platform.OS === 'ios' ? 14 : 20,
    paddingTop: 10,
    backgroundColor: '#0B0F19',
  },
  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  dot: {
    height: 6,
    borderRadius: 3,
    marginHorizontal: 4,
  },
  dotActive: {
    width: 22,
    backgroundColor: '#10B981',
  },
  dotInactive: {
    width: 6,
    backgroundColor: '#334155',
  },
  primaryButton: {
    backgroundColor: '#10B981',
    height: 48,
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  primaryButtonText: {
    color: '#0B0F19',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  finalActions: {
    width: '100%',
    alignItems: 'center',
  },
  secondaryButton: {
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
  },
  secondaryButtonText: {
    color: '#94A3B8',
    fontSize: 13,
    fontWeight: '500',
  },
  restoreButton: {
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  restoreText: {
    color: '#64748B',
    fontSize: 11,
    fontWeight: '500',
  },
});
