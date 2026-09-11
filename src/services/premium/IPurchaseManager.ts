/**
 * IPurchaseManager
 *
 * Abstract interface for purchase implementations (mock or real).
 * Both MockPurchaseManager and RevenueCatManager implement this.
 *
 * This allows clean separation: premiumService depends only on this interface,
 * not on specific implementations.
 */

export type PremiumPlan = 'monthly' | 'yearly' | 'lifetime' | null

export interface EntitlementInfo {
  isActive:    boolean
  plan:        PremiumPlan
  expiresAt:   string | null
  purchasedAt: string | null
}

// Live, localized prices as returned by the store (StoreKit/Play Billing)
// via RevenueCat — never hardcode a currency symbol for these, the value
// already includes whatever's correct for the user's actual storefront.
export interface PremiumPrices {
  monthlyPrice:  string | null
  yearlyPrice:   string | null
  lifetimePrice: string | null
  // Human-readable free-trial phase actually attached to the yearly
  // subscription's default purchase option for this user right now (e.g.
  // "7-day free trial"), as reported by the store — null whenever no trial
  // applies (offer not configured with one, or this account already used
  // it). The paywall must only advertise a trial when this is non-null:
  // claiming one the payment sheet won't honor is a real Play/App Store
  // subscriptions-policy violation ("terms of trial offer are unclear"),
  // not just a display nicety.
  yearlyTrialLabel: string | null
}

export interface IPurchaseManager {
  /**
   * Get current entitlement status
   */
  getEntitlement(): Promise<EntitlementInfo>

  /**
   * Purchase monthly subscription (with trial if configured)
   * @returns true if successful
   */
  purchaseMonthly(): Promise<boolean>

  /**
   * Purchase yearly subscription (with trial if configured)
   * @returns true if successful
   */
  purchaseYearly(): Promise<boolean>

  /**
   * Purchase lifetime access (one-time)
   * @returns true if successful
   */
  purchaseLifetime(): Promise<boolean>

  /**
   * Restore previous purchases (for existing subscribers on new device)
   * @returns true if any purchases were restored
   */
  restorePurchases(): Promise<boolean>

  /**
   * Manually set entitlement (test/dev only)
   * @throws if called in production
   */
  grantTestEntitlement?(plan: PremiumPlan, months?: number): Promise<void>

  /**
   * Clear entitlement (test/dev only)
   * @throws if called in production
   */
  clearTestEntitlement?(): Promise<void>

  /**
   * Fetch live, localized prices from the store via RevenueCat's current
   * offering. Used so the paywall always shows exactly what the payment
   * cart will charge — a mismatch here is a genuine App/Play Store
   * subscriptions-policy violation, not just a display nicety.
   */
  getPremiumPrices?(): Promise<PremiumPrices>
}
