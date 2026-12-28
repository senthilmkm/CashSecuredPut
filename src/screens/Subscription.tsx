import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
  SafeAreaView,
  Linking,
  Platform,
  StatusBar as RNStatusBar,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Crown,
  X,
  Shield,
  RefreshCw,
  Zap,
  TrendingUp,
  Sparkles,
  FileText,
  Check,
  Bell,
  Lock,
} from 'lucide-react-native';
import {
  purchasePremiumPlan,
  restorePremiumPurchases,
  getSubscriptionPlans,
  AvailablePlans,
  PRODUCT_IDS,
} from '../services/purchases';
import {
  buildTrialTimeline,
  formatAnnualMonthlyEquivalent,
} from '../services/paywallUtils';

interface SubscriptionProps {
  onClose: () => void;
  onSuccess: () => void;
}

export default function Subscription({ onClose, onSuccess }: SubscriptionProps) {
  const [selectedPlan, setSelectedPlan] = useState<'monthly' | 'annual'>('annual');
  const [loading, setLoading] = useState(false);
  const [plans, setPlans] = useState<AvailablePlans>({
    annual: {
      identifier: PRODUCT_IDS.ANNUAL,
      priceString: '$39.99',
      price: 39.99,
      pricePerMonthString: '$3.33',
      hasFreeTrial: true,
      trialDays: 7,
      trialLabel: '7-day',
    },
    monthly: {
      identifier: PRODUCT_IDS.MONTHLY,
      priceString: '$4.99',
      price: 4.99,
      pricePerMonthString: '$4.99',
      hasFreeTrial: true,
      trialDays: 7,
      trialLabel: '7-day',
    },
  });

  useEffect(() => {
    let isMounted = true;
    async function loadPlans() {
      try {
        const available = await getSubscriptionPlans();
        if (isMounted && (available.annual || available.monthly)) {
          setPlans(prev => ({
            annual: available.annual || prev.annual,
            monthly: available.monthly || prev.monthly,
          }));
        }
      } catch (err) {
        console.warn('[Subscription] Failed to load subscription plans:', err);
      }
    }
    loadPlans();
    return () => {
      isMounted = false;
    };
  }, []);

  const handlePurchase = async () => {
    setLoading(true);
    try {
      const planId = selectedPlan === 'annual' ? PRODUCT_IDS.ANNUAL : PRODUCT_IDS.MONTHLY;
      const success = await purchasePremiumPlan(planId);
      if (success) {
        Alert.alert(
          'Pro Access Activated!',
          'Welcome to CashSecuredProfit Pro. You now have full access to unlimited portfolio trades, Wheel Suite, and advanced tools.',
          [
            {
              text: 'Get Started',
              onPress: onSuccess,
            },
          ]
        );
      }
    } catch (error: any) {
      if (error?.message === 'USER_CANCELLED' || error?.userCancelled) {
        return;
      }
      Alert.alert(
        'Unable to Complete Purchase',
        error?.message || 'Could not complete the purchase with the App Store. Please verify your Apple ID and internet connection, then try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleRestore = async () => {
    setLoading(true);
    try {
      const restored = await restorePremiumPurchases();
      if (restored) {
        Alert.alert('Purchases Restored', 'Your Pro subscription has been restored.', [
          {
            text: 'OK',
            onPress: onSuccess,
          },
        ]);
      } else {
        Alert.alert('No Subscription Found', 'No active Pro subscription was found for your Apple ID.');
      }
    } catch (error: any) {
      Alert.alert('Restore Error', error?.message || 'Failed to restore purchases.');
    } finally {
      setLoading(false);
    }
  };

  const annualPlan = plans.annual;
  const monthlyPlan = plans.monthly;
  const activePlan = selectedPlan === 'annual' ? annualPlan : monthlyPlan;

  const annualPriceStr = annualPlan?.priceString || '$39.99';
  const monthlyPriceStr = monthlyPlan?.priceString || '$4.99';
  const annualPerMonthStr = formatAnnualMonthlyEquivalent(
    annualPlan?.pricePerMonthString,
    annualPlan?.price
  );

  const annualHasTrial = annualPlan?.hasFreeTrial !== false;
  const monthlyHasTrial = monthlyPlan?.hasFreeTrial !== false;
  const activeHasTrial = activePlan?.hasFreeTrial !== false;
  const activeTrialDays = activePlan?.trialDays || 7;
  const activeTrialLabel = activePlan?.trialLabel || `${activeTrialDays}-day`;

  const timeline = buildTrialTimeline(
    activeTrialDays,
    selectedPlan === 'annual' ? annualPriceStr : monthlyPriceStr,
    selectedPlan === 'annual' ? 'year' : 'month'
  );

  const ctaLabel = activeHasTrial
    ? `Start ${activeTrialDays}-Day Free Trial`
    : selectedPlan === 'annual'
      ? `Continue — ${annualPriceStr}/yr`
      : `Continue — ${monthlyPriceStr}/mo`;

  return (
    <SafeAreaView style={styles.container}>
      {/* Sticky Top Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity
          style={styles.restoreTopBtn}
          onPress={handleRestore}
          disabled={loading}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Text style={styles.restoreTopText}>Restore</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.closeBtn}
          onPress={onClose}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <X color="#94A3B8" size={22} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Compact Hero */}
        <View style={styles.heroSection}>
          <View style={styles.heroIconRow}>
            <LinearGradient colors={['#F59E0B', '#D97706']} style={styles.crownCircle}>
              <Crown color="#FFF" size={24} />
            </LinearGradient>
            {activeHasTrial && (
              <View style={styles.trialBadgeContainer}>
                <Sparkles color="#F59E0B" size={12} style={{ marginRight: 5 }} />
                <Text style={styles.trialBadgeText}>
                  {`${activeTrialLabel.toUpperCase()} FREE TRIAL`}
                </Text>
              </View>
            )}
          </View>

          <Text style={styles.heroTitle}>Unlock CashSecuredProfit Pro</Text>
          <Text style={styles.heroSubtitle}>
            {activeHasTrial
              ? `Try every Pro tool free for ${activeTrialDays} days. Cancel anytime in Apple ID.`
              : 'Live put strikes, unlimited trades & wheels, roll simulator, and expiration alerts.'}
          </Text>
        </View>

        {/* 3-Step Trial Trust Timeline (when trial-eligible) */}
        {activeHasTrial && (
          <View style={styles.timelineCard}>
            <Text style={styles.sectionLabel}>HOW YOUR FREE TRIAL WORKS</Text>
            {timeline.map((step, idx) => (
              <View key={step.dayLabel} style={styles.timelineRow}>
                <View style={styles.timelineTrack}>
                  <View
                    style={[
                      styles.timelineDot,
                      idx === 0
                        ? styles.timelineDotActive
                        : idx === 1
                          ? styles.timelineDotWarn
                          : styles.timelineDotNeutral,
                    ]}
                  >
                    {idx === 0 ? (
                      <Check color="#0B0F19" size={11} strokeWidth={3} />
                    ) : idx === 1 ? (
                      <Bell color="#0B0F19" size={10} strokeWidth={2.5} />
                    ) : (
                      <Crown color="#F8FAFC" size={10} />
                    )}
                  </View>
                  {idx < timeline.length - 1 && <View style={styles.timelineLine} />}
                </View>
                <View style={styles.timelineTextCol}>
                  <Text style={styles.timelineDay}>{step.dayLabel}</Text>
                  <Text style={styles.timelineTitle}>{step.title}</Text>
                  <Text style={styles.timelineSub}>{step.subtitle}</Text>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Pricing Tier Selector */}
        <View style={styles.plansContainer}>
          <TouchableOpacity
            style={[styles.planCard, selectedPlan === 'annual' && styles.selectedPlanCard]}
            onPress={() => setSelectedPlan('annual')}
            activeOpacity={0.85}
          >
            <View style={styles.bestValueBadge}>
              <Text style={styles.bestValueText}>
                {annualHasTrial ? `${annualPlan?.trialDays || 7} DAYS FREE • SAVE 33%` : 'BEST VALUE • SAVE 33%'}
              </Text>
            </View>
            <View style={styles.planHeader}>
              <View>
                <Text style={styles.planName}>Annual Pro</Text>
                <Text style={styles.planSubtext}>
                  {annualHasTrial
                    ? `${annualPlan?.trialDays || 7} days free, then ${annualPriceStr}/yr`
                    : `Billed ${annualPriceStr}/year`}
                </Text>
              </View>
              <View style={styles.planPriceCol}>
                <Text style={styles.planPrice}>
                  {annualPerMonthStr}
                  <Text style={styles.planPeriod}>/mo</Text>
                </Text>
                <Text style={styles.planBilledNote}>{annualPriceStr}/yr</Text>
              </View>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.planCard, selectedPlan === 'monthly' && styles.selectedPlanCard]}
            onPress={() => setSelectedPlan('monthly')}
            activeOpacity={0.85}
          >
            <View style={styles.planHeader}>
              <View>
                <Text style={styles.planName}>Monthly Pro</Text>
                <Text style={styles.planSubtext}>
                  {monthlyHasTrial
                    ? `${monthlyPlan?.trialDays || 7} days free, then ${monthlyPriceStr}/mo`
                    : `Billed ${monthlyPriceStr}/month`}
                </Text>
              </View>
              <View style={styles.planPriceCol}>
                <Text style={styles.planPrice}>
                  {monthlyPriceStr}
                  <Text style={styles.planPeriod}>/mo</Text>
                </Text>
              </View>
            </View>
          </TouchableOpacity>
        </View>

        {/* Compact Pro Features */}
        <View style={styles.featuresContainer}>
          <Text style={styles.sectionLabel}>INCLUDED IN PRO</Text>

          <View style={styles.featureRow}>
            <RefreshCw color="#3B82F6" size={16} style={styles.featureIcon} />
            <Text style={styles.featureLine}>
              <Text style={styles.featureBold}>Live put strikes & roll simulator</Text> — real chain data before you place orders.
            </Text>
          </View>

          <View style={styles.featureRow}>
            <Zap color="#10B981" size={16} style={styles.featureIcon} />
            <Text style={styles.featureLine}>
              <Text style={styles.featureBold}>Unlimited saved trades</Text> — track every active and closed put.
            </Text>
          </View>

          <View style={styles.featureRow}>
            <TrendingUp color="#F59E0B" size={16} style={styles.featureIcon} />
            <Text style={styles.featureLine}>
              <Text style={styles.featureBold}>Unlimited wheel tracking</Text> — puts, assigned shares, and covered calls.
            </Text>
          </View>

          <View style={styles.featureRow}>
            <Shield color="#8B5CF6" size={16} style={styles.featureIcon} />
            <Text style={styles.featureLine}>
              <Text style={styles.featureBold}>Expiration alerts</Text> — reminders before a put expires.
            </Text>
          </View>

          <View style={[styles.featureRow, { marginBottom: 0 }]}>
            <FileText color="#06B6D4" size={16} style={styles.featureIcon} />
            <Text style={styles.featureLine}>
              <Text style={styles.featureBold}>Full history & PDF/CSV export</Text> — keep every closed trade.
            </Text>
          </View>
        </View>

        {/* Legal Disclaimer & Guideline 3.1.2 Links */}
        <Text style={styles.legalText}>
          {activeHasTrial
            ? `Your ${activeTrialDays}-day free trial automatically converts to a paid subscription (${annualPriceStr}/yr or ${monthlyPriceStr}/mo) unless cancelled at least 24 hours before the trial ends. `
            : `Subscriptions (${annualPriceStr}/yr or ${monthlyPriceStr}/mo) renew automatically unless cancelled at least 24 hours before the current period ends. `}
          Payment is charged to your Apple ID Account at confirmation of purchase. Manage or cancel anytime in Apple ID Settings.
        </Text>

        <View style={styles.legalLinksRow}>
          <TouchableOpacity
            onPress={() => {
              Linking.openURL('https://senthilmkm.github.io/CashSecuredPut/terms.html').catch(() => {
                Alert.alert('Unable to Open Link', 'Could not open Terms of Use. Please check your internet connection.');
              });
            }}
          >
            <Text style={styles.legalLink}>Terms of Use (EULA)</Text>
          </TouchableOpacity>
          <Text style={styles.legalSep}>•</Text>
          <TouchableOpacity
            onPress={() => {
              Linking.openURL('https://senthilmkm.github.io/CashSecuredPut/privacy.html').catch(() => {
                Alert.alert('Unable to Open Link', 'Could not open Privacy Policy. Please check your internet connection.');
              });
            }}
          >
            <Text style={styles.legalLink}>Privacy Policy</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Sticky Bottom CTA Footer (Always Above the Fold) */}
      <View style={styles.stickyFooter}>
        <TouchableOpacity
          style={styles.ctaButton}
          onPress={handlePurchase}
          disabled={loading}
          activeOpacity={0.85}
        >
          <LinearGradient colors={['#10B981', '#059669']} style={styles.ctaGradient}>
            {loading ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <Text style={styles.ctaText}>{ctaLabel}</Text>
            )}
          </LinearGradient>
        </TouchableOpacity>

        <View style={styles.guaranteeRow}>
          <Lock color="#10B981" size={12} style={{ marginRight: 5 }} />
          <Text style={styles.guaranteeText}>
            {activeHasTrial
              ? `No charge for ${activeTrialDays} days • Cancel anytime in App Store`
              : 'Cancel anytime in Apple ID Settings'}
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B0F19',
    paddingTop: Platform.OS === 'android' ? RNStatusBar.currentHeight || 0 : 0,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 4,
  },
  restoreTopBtn: {
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  restoreTopText: {
    color: '#94A3B8',
    fontSize: 13,
    fontWeight: '600',
  },
  closeBtn: {
    padding: 6,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 20,
  },
  heroSection: {
    alignItems: 'center',
    marginBottom: 14,
  },
  heroIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  crownCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#F59E0B',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 6,
  },
  trialBadgeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#451A03',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#D97706',
  },
  trialBadgeText: {
    color: '#F59E0B',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#F8FAFC',
    textAlign: 'center',
    marginBottom: 4,
    letterSpacing: -0.3,
  },
  heroSubtitle: {
    fontSize: 13,
    color: '#94A3B8',
    textAlign: 'center',
    lineHeight: 18,
    paddingHorizontal: 8,
  },
  sectionLabel: {
    color: '#64748B',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginBottom: 10,
  },
  timelineCard: {
    backgroundColor: '#161E2E',
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  timelineRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  timelineTrack: {
    alignItems: 'center',
    width: 24,
    marginRight: 10,
  },
  timelineDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 2,
  },
  timelineDotActive: {
    backgroundColor: '#10B981',
  },
  timelineDotWarn: {
    backgroundColor: '#F59E0B',
  },
  timelineDotNeutral: {
    backgroundColor: '#334155',
  },
  timelineLine: {
    width: 2,
    flex: 1,
    minHeight: 24,
    backgroundColor: '#1E293B',
    marginVertical: 3,
  },
  timelineTextCol: {
    flex: 1,
    paddingBottom: 10,
  },
  timelineDay: {
    color: '#10B981',
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  timelineTitle: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '700',
    marginTop: 1,
  },
  timelineSub: {
    color: '#94A3B8',
    fontSize: 11,
    lineHeight: 15,
    marginTop: 1,
  },
  plansContainer: {
    marginBottom: 14,
  },
  planCard: {
    backgroundColor: '#161E2E',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 2,
    borderColor: '#1E293B',
    position: 'relative',
  },
  selectedPlanCard: {
    borderColor: '#10B981',
    backgroundColor: '#0F291E',
  },
  bestValueBadge: {
    position: 'absolute',
    top: -11,
    right: 14,
    backgroundColor: '#10B981',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 9,
  },
  bestValueText: {
    color: '#0B0F19',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  planHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  planName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  planSubtext: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 2,
  },
  planPriceCol: {
    alignItems: 'flex-end',
  },
  planPrice: {
    fontSize: 18,
    fontWeight: '800',
    color: '#10B981',
  },
  planPeriod: {
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '500',
  },
  planBilledNote: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  featuresContainer: {
    backgroundColor: '#161E2E',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 9,
  },
  featureIcon: {
    marginRight: 10,
    marginTop: 2,
  },
  featureLine: {
    flex: 1,
    fontSize: 12,
    color: '#94A3B8',
    lineHeight: 17,
  },
  featureBold: {
    color: '#F1F5F9',
    fontWeight: '700',
  },
  legalText: {
    fontSize: 10,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 14,
    marginTop: 2,
  },
  legalLinksRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 4,
  },
  legalLink: {
    color: '#94A3B8',
    fontSize: 12,
    textDecorationLine: 'underline',
  },
  legalSep: {
    color: '#64748B',
    marginHorizontal: 8,
    fontSize: 12,
  },
  stickyFooter: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 12 : 16,
    backgroundColor: '#0B0F19',
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
  },
  ctaButton: {
    borderRadius: 14,
    overflow: 'hidden',
  },
  ctaGradient: {
    paddingVertical: 15,
    alignItems: 'center',
  },
  ctaText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  guaranteeRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
  },
  guaranteeText: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '600',
  },
});
