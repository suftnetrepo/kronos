import { useCallback, useEffect, useState } from 'react'
import { usePremiumStore, usePurchaseReadinessStore } from '../stores'
import {
  purchaseMonthly, purchaseYearly, purchaseLifetime,
  restorePurchases, getEntitlement, getPremiumPrices,
} from '../services/premiumService'
import type { PremiumPrices } from '../services/premiumService'
import { toastService, loaderService } from 'fluent-styles'
import { FREE_LIMITS } from '../constants/premium'

const EMPTY_PRICES: PremiumPrices = { monthlyPrice: null, yearlyPrice: null, lifetimePrice: null, yearlyTrialLabel: null }

export function usePremium() {
  const { isPremium, plan, setEntitlement } = usePremiumStore()
  const { isReady, isLoading: purchaseInitLoading, error: purchaseInitError } = usePurchaseReadinessStore()
  const [prices, setPrices] = useState<PremiumPrices>(EMPTY_PRICES)

  const refresh = useCallback(async () => {
    const info = await getEntitlement()
    setEntitlement(info.isActive, info.plan)
  }, [setEntitlement])

  // Live, localized prices from the store — the paywall must never show a
  // hardcoded price, since it has to match what the payment sheet actually
  // charges for this user's storefront/currency. Falls back to the static
  // PREMIUM_PRICING estimates (via null) if the store can't be reached yet.
  useEffect(() => {
    if (!isReady) return
    let cancelled = false
    getPremiumPrices()
      .then((result) => { if (!cancelled) setPrices(result) })
      .catch(() => { if (!cancelled) setPrices(EMPTY_PRICES) })
    return () => { cancelled = true }
  }, [isReady])

  const buyMonthly = useCallback(async () => {
    if (!isReady) {
      const msg = purchaseInitError 
        ? `Store unavailable: ${purchaseInitError}`
        : 'Store is loading. Please wait...'
      toastService.error('Cannot purchase', msg)
      return false
    }
    
    try {
      await loaderService.wrap(
        () => purchaseMonthly(),
        { label: 'Processing…', variant: 'spinner' },
      )
      await refresh()
      toastService.success('Welcome to Kronos Premium! 🎉')
      return true
    } catch (err: any) {
      toastService.error('Purchase failed', err?.message)
      return false
    }
  }, [isReady, purchaseInitError, refresh])

  const buyYearly = useCallback(async () => {
    if (!isReady) {
      const msg = purchaseInitError 
        ? `Store unavailable: ${purchaseInitError}`
        : 'Store is loading. Please wait...'
      toastService.error('Cannot purchase', msg)
      return false
    }
    
    try {
      await loaderService.wrap(
        () => purchaseYearly(),
        { label: 'Processing…', variant: 'spinner' },
      )
      await refresh()
      toastService.success('Welcome to Kronos Premium! 🎉')
      return true
    } catch (err: any) {
      toastService.error('Purchase failed', err?.message)
      return false
    }
  }, [isReady, purchaseInitError, refresh])

  const buyLifetime = useCallback(async () => {
    if (!isReady) {
      const msg = purchaseInitError 
        ? `Store unavailable: ${purchaseInitError}`
        : 'Store is loading. Please wait...'
      toastService.error('Cannot purchase', msg)
      return false
    }
    
    try {
      await loaderService.wrap(
        () => purchaseLifetime(),
        { label: 'Processing…', variant: 'spinner' },
      )
      await refresh()
      toastService.success('Welcome to Kronos Premium! 🎉')
      return true
    } catch (err: any) {
      toastService.error('Purchase failed', err?.message)
      return false
    }
  }, [isReady, purchaseInitError, refresh])

  const restore = useCallback(async () => {
    if (!isReady) {
      const msg = purchaseInitError 
        ? `Store unavailable: ${purchaseInitError}`
        : 'Store is loading. Please wait...'
      toastService.error('Cannot restore', msg)
      return false
    }
    
    try {
      const restored = await loaderService.wrap(
        () => restorePurchases(),
        { label: 'Restoring…', variant: 'spinner' },
      )
      if (restored) {
        await refresh()
        toastService.success('Purchases restored!')
      } else {
        toastService.info('No purchases found', 'No active subscription found for this account')
      }
      return restored
    } catch (err: any) {
      toastService.error('Restore failed', err?.message)
      return false
    }
  }, [isReady, purchaseInitError, refresh])

  return {
    isPremium,
    plan,
    prices,
    refresh,
    buyMonthly,
    buyYearly,
    buyLifetime,
    restore,
    limits: FREE_LIMITS,
    // Purchase manager state (for UI feedback)
    purchaseManagerReady: isReady,
    purchaseManagerLoading: purchaseInitLoading,
    purchaseManagerError: purchaseInitError,
    // Gate helpers — call with current count to check if action is allowed
    canAddSubject:  (count: number) => isPremium || count < FREE_LIMITS.SUBJECTS,
    canAddHomework: (count: number) => isPremium || count < FREE_LIMITS.HOMEWORK_MONTH,
    canAddExam:     (count: number) => isPremium || count < FREE_LIMITS.EXAMS,
    canUseTheme:    (key: string)   => isPremium || key === 'indigo',
  }
}
