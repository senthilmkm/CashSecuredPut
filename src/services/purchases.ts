import { Platform } from 'react-native';
import Purchases, { PurchasesPackage, PurchasesStoreProduct, INTRO_ELIGIBILITY_STATUS } from 'react-native-purchases';
import Constants from 'expo-constants';
import { extractTrialInfo } from './paywallUtils';

const REVENUECAT_API_KEYS = {
  apple: 'appl_ZbCxtdrMbIORlkCxysVNDhysoME', // Apple RevenueCat API key for CashSecuredProfit
  google: 'goog_placeholder_key_change_me',
};

export const PRODUCT_IDS = {
  ANNUAL: 'csp_annual_sub',
  MONTHLY: 'csp_monthly_sub',
};

import { ENTITLEMENT_ID, isCustomerEntitled, readPremiumAccess, PremiumAccess } from './entitlementUtils';
export { ENTITLEMENT_ID, isCustomerEntitled, readPremiumAccess };
export type { PremiumAccess };

let isPurchasesConfigured = false;

const isExpoGo = Constants.executionEnvironment === 'storeClient' || Constants.appOwnership === 'expo';

/**
 * Initializes RevenueCat Purchases SDK.
 */
export async function initializePurchases(): Promise<boolean> {
  if (Platform.OS === 'web' || isExpoGo) {
    console.log('[Purchases] Web or Expo Go environment detected. Native RevenueCat SDK bypass active.');
    return false;
  }

  if (isPurchasesConfigured) {
    return true;
  }

  const apiKey = Platform.OS === 'ios' ? REVENUECAT_API_KEYS.apple : REVENUECAT_API_KEYS.google;
  if (!apiKey || apiKey.includes('placeholder')) {
    console.warn('[Purchases] RevenueCat API key is not configured for this platform.');
    return false;
  }

  try {
    Purchases.setLogLevel(__DEV__ ? Purchases.LOG_LEVEL.DEBUG : Purchases.LOG_LEVEL.WARN);
    Purchases.configure({ apiKey });
    isPurchasesConfigured = true;
    return true;
  } catch (error) {
    console.error('[Purchases] Failed to initialize RevenueCat:', error);
    return false;
  }
}

/**
 * Checks if the user has active Premium entitlement.
 */
const NO_ACCESS: PremiumAccess = { isPremium: false, isTrial: false, trialDaysRemaining: 0 };

export async function checkPremiumAccess(): Promise<PremiumAccess> {
  if (Platform.OS === 'web' || isExpoGo) {
    return NO_ACCESS;
  }

  try {
    const configured = await initializePurchases();
    if (!configured) {
      return NO_ACCESS;
    }

    const customerInfo = await Purchases.getCustomerInfo();
    return readPremiumAccess(customerInfo);
  } catch (error) {
    console.error('[Purchases] Error checking customer info:', error);
    return NO_ACCESS;
  }
}

export async function checkPremiumStatus(): Promise<boolean> {
  const access = await checkPremiumAccess();
  return access.isPremium;
}

export interface PlanDetails {
  identifier: string;
  priceString: string;
  price?: number;
  pricePerMonthString?: string | null;
  hasFreeTrial?: boolean;
  trialDays?: number;
  trialLabel?: string;
  package?: PurchasesPackage;
  product?: PurchasesStoreProduct;
}

export interface AvailablePlans {
  annual?: PlanDetails;
  monthly?: PlanDetails;
}

function mapEligibilityStatus(
  status?: INTRO_ELIGIBILITY_STATUS
): 'eligible' | 'ineligible' | 'unknown' {
  if (status === INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_ELIGIBLE) {
    return 'eligible';
  }
  if (
    status === INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_INELIGIBLE ||
    status === INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_NO_INTRO_OFFER_EXISTS
  ) {
    return 'ineligible';
  }
  return 'unknown';
}

function buildPlanDetails(
  identifier: string,
  priceString: string,
  product?: PurchasesStoreProduct,
  pkg?: PurchasesPackage,
  eligibilityStatus?: 'eligible' | 'ineligible' | 'unknown'
): PlanDetails {
  const trialInfo = extractTrialInfo(product?.introPrice, eligibilityStatus);
  return {
    identifier,
    priceString,
    price: product?.price,
    pricePerMonthString: product?.pricePerMonthString,
    hasFreeTrial: trialInfo.hasFreeTrial,
    trialDays: trialInfo.trialDays,
    trialLabel: trialInfo.trialLabel,
    package: pkg,
    product,
  };
}

/**
 * Loads available subscription plans from RevenueCat offerings with direct StoreKit fallback.
 */
export async function getSubscriptionPlans(): Promise<AvailablePlans> {
  const result: AvailablePlans = {};

  if (Platform.OS === 'web' || isExpoGo) {
    return {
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
    };
  }

  try {
    await initializePurchases();

    // 1. Attempt to load from RevenueCat Offerings
    try {
      const offerings = await Purchases.getOfferings();
      const candidatePackages: PurchasesPackage[] = [];

      if (offerings.current?.availablePackages) {
        candidatePackages.push(...offerings.current.availablePackages);
      }

      if (offerings.all) {
        for (const offering of Object.values(offerings.all)) {
          if (offering?.availablePackages) {
            for (const pkg of offering.availablePackages) {
              if (!candidatePackages.some(existing => existing.identifier === pkg.identifier)) {
                candidatePackages.push(pkg);
              }
            }
          }
        }
      }

      for (const pkg of candidatePackages) {
        const prodId = (pkg.product?.identifier || pkg.identifier || '').toLowerCase();
        if ((prodId.includes('annual') || prodId.includes('yearly') || pkg.packageType === 'ANNUAL') && !result.annual) {
          result.annual = buildPlanDetails(
            pkg.product?.identifier || PRODUCT_IDS.ANNUAL,
            pkg.product?.priceString || '$39.99',
            pkg.product,
            pkg
          );
        } else if ((prodId.includes('monthly') || pkg.packageType === 'MONTHLY') && !result.monthly) {
          result.monthly = buildPlanDetails(
            pkg.product?.identifier || PRODUCT_IDS.MONTHLY,
            pkg.product?.priceString || '$4.99',
            pkg.product,
            pkg
          );
        }
      }
    } catch (offeringsErr) {
      console.warn('[Purchases] Offerings fetch warning, falling back to direct StoreKit products:', offeringsErr);
    }

    // 2. Direct StoreKit products fallback if offerings didn't return both plans
    if (!result.annual || !result.monthly) {
      try {
        const products = await Purchases.getProducts([PRODUCT_IDS.ANNUAL, PRODUCT_IDS.MONTHLY]);
        for (const prod of products) {
          const prodId = (prod.identifier || '').toLowerCase();
          if ((prodId.includes('annual') || prodId.includes('yearly')) && !result.annual) {
            result.annual = buildPlanDetails(prod.identifier, prod.priceString, prod);
          } else if (prodId.includes('monthly') && !result.monthly) {
            result.monthly = buildPlanDetails(prod.identifier, prod.priceString, prod);
          }
        }
      } catch (productsErr) {
        console.warn('[Purchases] Direct products fetch warning:', productsErr);
      }
    }

    // 3. Check real Apple introductory offer eligibility on iOS so UI never promises a trial when ineligible
    if (Platform.OS === 'ios') {
      const idsToCheck = [result.annual?.identifier, result.monthly?.identifier].filter(
        (id): id is string => Boolean(id)
      );
      if (idsToCheck.length > 0) {
        try {
          const eligibilityMap = await Purchases.checkTrialOrIntroductoryPriceEligibility(idsToCheck);
          if (result.annual && eligibilityMap[result.annual.identifier]) {
            const status = mapEligibilityStatus(eligibilityMap[result.annual.identifier].status);
            result.annual = buildPlanDetails(
              result.annual.identifier,
              result.annual.priceString,
              result.annual.product,
              result.annual.package,
              status
            );
          }
          if (result.monthly && eligibilityMap[result.monthly.identifier]) {
            const status = mapEligibilityStatus(eligibilityMap[result.monthly.identifier].status);
            result.monthly = buildPlanDetails(
              result.monthly.identifier,
              result.monthly.priceString,
              result.monthly.product,
              result.monthly.package,
              status
            );
          }
        } catch (eligErr) {
          console.warn('[Purchases] Intro eligibility check warning:', eligErr);
        }
      }
    }
  } catch (error) {
    console.warn('[Purchases] Error loading subscription plans:', error);
  }

  return result;
}

/**
 * Purchases a subscription package via RevenueCat Offerings or direct StoreKit product.
 */
export async function purchasePremiumPlan(planId: string): Promise<boolean> {
  if (Platform.OS === 'web' || isExpoGo) {
    throw new Error('Subscriptions can only be purchased in the App Store version of this app.');
  }

  try {
    await initializePurchases();
    const target = planId.toLowerCase();

    // Strategy 1: RevenueCat Offerings (current or any offering)
    try {
      const offerings = await Purchases.getOfferings();
      const allPackages: PurchasesPackage[] = [];

      if (offerings.current?.availablePackages) {
        allPackages.push(...offerings.current.availablePackages);
      }
      if (offerings.all) {
        for (const off of Object.values(offerings.all)) {
          if (off?.availablePackages) {
            allPackages.push(...off.availablePackages);
          }
        }
      }

      if (allPackages.length > 0) {
        let pkg = allPackages.find((p: PurchasesPackage) => {
          const prodId = (p.product?.identifier || '').toLowerCase();
          const pkgId = (p.identifier || '').toLowerCase();

          if (prodId === target || pkgId === target) return true;
          if (target.includes('monthly') && (prodId.includes('monthly') || pkgId.includes('monthly') || p.packageType === 'MONTHLY')) return true;
          if ((target.includes('annual') || target.includes('yearly')) &&
              (prodId.includes('annual') || prodId.includes('yearly') || pkgId.includes('annual') || pkgId.includes('yearly') || p.packageType === 'ANNUAL')) return true;

          return false;
        });

        if (!pkg && allPackages.length > 0) {
          pkg = allPackages[0];
        }

        if (pkg) {
          console.log('[Purchases] Launching Apple StoreKit purchase for package:', pkg.identifier);
          const { customerInfo } = await Purchases.purchasePackage(pkg);
          return isCustomerEntitled(customerInfo);
        }
      }
    } catch (offeringPurchaseErr: any) {
      if (
        offeringPurchaseErr?.userCancelled ||
        offeringPurchaseErr?.message === 'USER_CANCELLED' ||
        offeringPurchaseErr?.code === Purchases.PURCHASES_ERROR_CODE?.PURCHASE_CANCELLED_ERROR
      ) {
        throw new Error('USER_CANCELLED');
      }
      console.warn('[Purchases] Offering purchase failed, attempting direct StoreKit product purchase:', offeringPurchaseErr);
    }

    // Strategy 2: Direct StoreKit Product Purchase
    try {
      const directProductId = target.includes('annual') ? PRODUCT_IDS.ANNUAL : PRODUCT_IDS.MONTHLY;
      const products = await Purchases.getProducts([directProductId, PRODUCT_IDS.ANNUAL, PRODUCT_IDS.MONTHLY]);

      let productToPurchase = products.find(p => p.identifier.toLowerCase() === directProductId.toLowerCase());
      if (!productToPurchase && products.length > 0) {
        productToPurchase = products[0];
      }

      if (productToPurchase) {
        console.log('[Purchases] Launching Apple StoreKit direct product purchase for:', productToPurchase.identifier);
        const { customerInfo } = await Purchases.purchaseStoreProduct(productToPurchase);
        return isCustomerEntitled(customerInfo);
      }
    } catch (directErr: any) {
      if (
        directErr?.userCancelled ||
        directErr?.message === 'USER_CANCELLED' ||
        directErr?.code === Purchases.PURCHASES_ERROR_CODE?.PURCHASE_CANCELLED_ERROR
      ) {
        throw new Error('USER_CANCELLED');
      }
      throw directErr;
    }

    throw new Error('The subscription product is currently unavailable. Please verify your App Store connection and try again.');
  } catch (error: any) {
    if (
      error?.userCancelled ||
      error?.message === 'USER_CANCELLED' ||
      error?.code === Purchases.PURCHASES_ERROR_CODE?.PURCHASE_CANCELLED_ERROR
    ) {
      throw new Error('USER_CANCELLED');
    }
    console.warn('[Purchases] Native StoreKit purchase error:', error);
    throw error;
  }
}

/**
 * Restores previous purchases.
 */
export async function restorePremiumPurchases(): Promise<boolean> {
  if (Platform.OS === 'web' || isExpoGo) {
    return false;
  }

  try {
    await initializePurchases();
    const customerInfo = await Purchases.restorePurchases();
    return isCustomerEntitled(customerInfo);
  } catch (error: any) {
    if (
      error?.userCancelled ||
      error?.code === Purchases.PURCHASES_ERROR_CODE?.PURCHASE_CANCELLED_ERROR
    ) {
      return false;
    }
    console.error('[Purchases] Restore failed:', error);
    throw error;
  }
}