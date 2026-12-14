import React, { useState } from "react";
import { ScrollView, ActivityIndicator, Linking, Platform } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Stack, StyledPressable, StyledCard } from "fluent-styles";
import { Text } from "../../components";
import { useColors } from "../../constants";
import { PREMIUM_FEATURES, PREMIUM_PRICING, FREE_LIMITS } from "../../constants/premium";
import { PREMIUM_FEATURE_ICONS } from "../../constants/icons";
import { BoltIcon } from "../../icons/ui";
import { usePremium } from "../../hooks/usePremium";

// Copy shown when Premium was opened because a free-tier limit was hit,
// keyed by the `reason` route param a caller can pass in. Only "subjects"
// is wired up today; unrecognised/absent reasons render nothing extra, so
// Premium opened normally from Settings/More is unaffected.
const LIMIT_CONTEXT: Record<string, { title: string; body: string }> = {
  subjects: {
    title: "Subject limit reached",
    body: `You can create up to ${FREE_LIMITS.SUBJECTS} subjects on the free plan. Upgrade to Premium for unlimited subjects.`,
  },
}

type PlanKey = "MONTHLY" | "YEARLY" | "ONE_TIME";

// ─── Feature row icon circles ──────────────────────────────────────────────────
const FeatureIconCircle: React.FC<{
  index: number;
  colors: ReturnType<typeof useColors>;
}> = ({ index, colors }) => {
  const IconComponent = PREMIUM_FEATURE_ICONS[index];
  return (
    <Stack
      width={40}
      height={40}
      borderRadius={20}
      backgroundColor={colors.primary + "15"}
      alignItems="center"
      justifyContent="center"
    >
      {IconComponent && (
        <IconComponent size={20} color={colors.primary} strokeWidth={2} />
      )}
    </Stack>
  );
};

// ─── Main screen ───────────────────────────────────────────────────────────────
export default function PremiumScreen() {
  const Colors = useColors();
  const premium = usePremium();
  const { reason, returnTo } = useLocalSearchParams<{ reason?: string; returnTo?: string }>();
  const limitContext = reason ? LIMIT_CONTEXT[reason] : undefined;

  const [selected, setSelected] = useState<PlanKey>("YEARLY");

  // Live, localized price if the store's returned one yet, else the static
  // estimate from constants/premium.ts. Never skip straight to the static
  // value in production — a mismatch between what's shown here and what
  // the payment sheet actually charges is a real App/Play Store policy
  // violation, not just a display nicety.
  const livePriceFor = (key: PlanKey): string => {
    if (key === "MONTHLY") return premium.prices.monthlyPrice ?? PREMIUM_PRICING.MONTHLY.price;
    if (key === "YEARLY") return premium.prices.yearlyPrice ?? PREMIUM_PRICING.YEARLY.price;
    return premium.prices.lifetimePrice ?? PREMIUM_PRICING.ONE_TIME.price;
  };

  const subscriptionManagementHint =
    Platform.OS === "ios"
      ? "Settings > your name > Subscriptions"
      : "Google Play > Payments & subscriptions > Subscriptions";

  const handlePurchasePress = async () => {
    let success = false;
    if (selected === "MONTHLY") success = await premium.buyMonthly();
    if (selected === "YEARLY") success = await premium.buyYearly();
    if (selected === "ONE_TIME") success = await premium.buyLifetime();
    if (!success) return;
    // buy*() already awaits refresh() internally, so entitlement is current
    // by the time we get here. Only resume the flow that sent the user to
    // Premium when it told us to — a normal Settings/More purchase keeps
    // the existing back-to-previous-screen behaviour.
    if (returnTo) router.replace(returnTo as any);
    else router.back();
  };

  // ── Already premium ──────────────────────────────────────────────────────────
  if (premium.isPremium) {
    return (
      <Stack
        flex={1}
        backgroundColor={Colors.bg}
        alignItems="center"
        justifyContent="center"
        gap={16}
        padding={32}
      >
        <BoltIcon size={48} color={Colors.primary} strokeWidth={1.5} />
        <Text variant="display" color={Colors.textPrimary} textAlign="center">
          You're on Premium
        </Text>
        <Text variant="body" color={Colors.textMuted} textAlign="center">
          {premium.plan === "lifetime"
            ? "Lifetime access — enjoy all features forever."
            : `Your ${premium.plan} subscription is active.`}
        </Text>
        <StyledPressable
          marginTop={8}
          paddingVertical={14}
          paddingHorizontal={32}
          borderRadius={30}
          backgroundColor={Colors.primary}
          onPress={() => router.back()}
        >
          <Text variant="button" color="#fff">
            Back to Kronos
          </Text>
        </StyledPressable>
      </Stack>
    );
  }

  // ── Store unavailable (initialization failed) ────────────────────────────────
  if (premium.purchaseManagerError) {
    return (
      <Stack
        flex={1}
        backgroundColor={Colors.bg}
        alignItems="center"
        justifyContent="center"
        gap={16}
        padding={32}
      >
        <Stack
          width={52}
          height={52}
          borderRadius={26}
          backgroundColor={Colors.error + "15"}
          alignItems="center"
          justifyContent="center"
        >
          <Text variant="header">⚠️</Text>
        </Stack>
        <Text variant="display" color={Colors.textPrimary} textAlign="center">
          Store Unavailable
        </Text>
        <Text variant="body" color={Colors.textMuted} textAlign="center">
          The App Store is temporarily unavailable. Please try again shortly.
        </Text>
        <StyledPressable
          marginTop={16}
          paddingVertical={14}
          paddingHorizontal={32}
          borderRadius={30}
          backgroundColor={Colors.primary}
          onPress={() => router.back()}
        >
          <Text variant="button" color="#fff">
            Back to Kronos
          </Text>
        </StyledPressable>
      </Stack>
    );
  }

  return (
    <Stack flex={1} backgroundColor={Colors.bg}>
      {/* Close button */}
      <Stack
        paddingVertical={16}
        paddingHorizontal={24}
        zIndex={10}
        alignItems="flex-end"
        justifyContent="flex-end"
      >
        <StyledPressable
          width={48}
          height={48}
          borderRadius={999}
          backgroundColor={Colors.bgMuted}
          alignItems="center"
          justifyContent="center"
          onPress={() => router.back()}
        >
          <Text variant="button">✕</Text>
        </StyledPressable>
      </Stack>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        {/* ── Hero ──────────────────────────────────────────────────── */}
        <Stack alignItems="center" paddingHorizontal={24} paddingBottom={20}>
          <Stack horizontal alignItems="center" gap={10} marginBottom={6}>
            <Stack
              width={40}
              height={40}
              borderRadius={20}
              backgroundColor={Colors.primary + "18"}
              alignItems="center"
              justifyContent="center"
            >
              <BoltIcon size={20} color={Colors.primary} strokeWidth={2} />
            </Stack>
            <Text
              variant="header"
              color={Colors.textPrimary}
              letterSpacing={-0.5}
            >
              Kronos Premium
            </Text>
          </Stack>
          <Text variant="bodySmall" color={Colors.textMuted} textAlign="center">
            Unlock everything. No limits, no ads, no nonsense.
          </Text>
        </Stack>

        {/* ── Contextual reason — only when Premium was opened from a
              free-limit gate; the generic Settings/More entry point is
              unaffected since `reason` is absent there. ─────────────── */}
        {limitContext ? (
          <Stack
            horizontal
            alignItems="flex-start"
            gap={10}
            marginHorizontal={20}
            marginBottom={16}
            padding={14}
            borderRadius={16}
            backgroundColor={Colors.primary + "0D"}
            borderWidth={1}
            borderColor={Colors.primary + "26"}
          >
            <BoltIcon size={16} color={Colors.primary} strokeWidth={2.2} />
            <Stack flex={1} gap={2}>
              <Text variant="subtitle" color={Colors.textPrimary}>
                {limitContext.title}
              </Text>
              <Text variant="bodySmall" color={Colors.textMuted}>
                {limitContext.body}
              </Text>
            </Stack>
          </Stack>
        ) : null}

        {/* ── Feature list ──────────────────────────────────────────── */}
        <StyledCard
          marginHorizontal={20}
          marginBottom={20}
          borderRadius={20}
          backgroundColor={Colors.bgCard}
          borderWidth={1}
          borderColor={Colors.border}
          paddingVertical={12}
          paddingHorizontal={16}
        >
          {PREMIUM_FEATURES.map((f, i) => (
            <Stack key={i}>
              <Stack
                horizontal
                alignItems="center"
                gap={12}
                paddingVertical={10}
              >
                <FeatureIconCircle index={i} colors={Colors} />
                <Stack flex={1} gap={1}>
                  <Text variant="subtitle" color={Colors.textPrimary}>
                    {f.title}
                  </Text>
                  <Text variant="bodySmall" color={Colors.textMuted}>
                    {f.description}
                  </Text>
                </Stack>
                <Text variant="button" color={Colors.primary}>
                  ✓
                </Text>
              </Stack>
              {i < PREMIUM_FEATURES.length - 1 && (
                <Stack
                  height={1}
                  backgroundColor={Colors.border}
                  marginLeft={52}
                />
              )}
            </Stack>
          ))}
        </StyledCard>

        {/* ── Plan selector ─────────────────────────────────────────── */}
        <Stack paddingHorizontal={20} gap={10} marginBottom={20}>
          <Text variant="overline" color={Colors.textMuted} marginBottom={2}>
            CHOOSE YOUR PLAN
          </Text>

          {(["YEARLY", "ONE_TIME", "MONTHLY"] as PlanKey[]).map((key) => {
            const p = PREMIUM_PRICING[key];
            const active = selected === key;
            const isBestValue = key === "ONE_TIME";

            return (
              <StyledPressable
                key={key}
                onPress={() => setSelected(key)}
                borderRadius={16}
                borderWidth={2}
                borderColor={active ? Colors.primary : Colors.border}
                backgroundColor={active ? Colors.primary + "10" : Colors.bgCard}
                paddingVertical={14}
                paddingHorizontal={16}
              >
                <Stack horizontal alignItems="center" gap={12}>
                  {/* Radio dot */}
                  <Stack
                    width={22}
                    height={22}
                    borderRadius={11}
                    borderWidth={2}
                    borderColor={active ? Colors.primary : Colors.textMuted}
                    alignItems="center"
                    justifyContent="center"
                    flexShrink={0}
                  >
                    {active && (
                      <Stack
                        width={11}
                        height={11}
                        borderRadius={6}
                        backgroundColor={Colors.primary}
                      />
                    )}
                  </Stack>

                  {/* Label + badges */}
                  <Stack flex={1} gap={2}>
                    <Stack
                      horizontal
                      alignItems="center"
                      gap={6}
                      flexWrap="wrap"
                    >
                      <Text variant="subtitle" color={Colors.textPrimary}>
                        {p.label}
                      </Text>
                      {"saving" in p && (
                        <Stack
                          paddingHorizontal={7}
                          paddingVertical={2}
                          borderRadius={6}
                          backgroundColor={Colors.primary}
                        >
                          <Text variant="caption" color="#fff">
                            {(p as any).saving}
                          </Text>
                        </Stack>
                      )}
                      {isBestValue && (
                        <Stack
                          paddingHorizontal={7}
                          paddingVertical={2}
                          borderRadius={6}
                          backgroundColor={Colors.warning}
                        >
                          <Text variant="caption" color="#fff">
                            BEST VALUE
                          </Text>
                        </Stack>
                      )}
                    </Stack>
                    {/* Only claim a trial once the store has confirmed one
                        actually applies to this purchase — see
                        yearlyTrialLabel in RevenueCatManager. Advertising a
                        trial the payment sheet won't honor is what caused
                        the Play Store "trial terms unclear" rejection. */}
                    {key === "YEARLY" && premium.prices.yearlyTrialLabel && (
                      <Text variant="subLabel" color={Colors.primary}>
                        {premium.prices.yearlyTrialLabel}, then {livePriceFor(key)}/year
                      </Text>
                    )}
                    {key === "ONE_TIME" && (
                      <Text variant="bodySmall" color={Colors.textMuted}>
                        Pay once, use forever
                      </Text>
                    )}
                    {key === "MONTHLY" && (
                      <Text variant="bodySmall" color={Colors.textMuted}>
                        Billed monthly, cancel anytime
                      </Text>
                    )}
                  </Stack>

                  {/* Price */}
                  <Stack alignItems="flex-end" gap={1} flexShrink={0}>
                    <Text
                      variant="metric"
                      color={active ? Colors.primary : Colors.textPrimary}
                    >
                      {livePriceFor(key)}
                    </Text>
                    <Text variant="caption" color={Colors.textMuted}>
                      {p.period}
                    </Text>
                  </Stack>
                </Stack>
              </StyledPressable>
            );
          })}
        </Stack>
        {/* ── CTA ───────────────────────────────────────────────────── */}
        <Stack paddingHorizontal={20} gap={12}>
          <StyledPressable
            paddingVertical={18}
            borderRadius={30}
            backgroundColor={
              premium.purchaseManagerLoading ? Colors.textMuted : Colors.primary
            }
            alignItems="center"
            justifyContent="center"
            onPress={handlePurchasePress}
            disabled={
              premium.purchaseManagerLoading || !premium.purchaseManagerReady
            }
            style={{
              shadowColor: Colors.primary,
              shadowOffset: { width: 0, height: 6 },
              shadowOpacity: 0.35,
              shadowRadius: 12,
              elevation: 6,
              opacity:
                premium.purchaseManagerLoading || !premium.purchaseManagerReady
                  ? 0.6
                  : 1,
            }}
          >
            {premium.purchaseManagerLoading ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Text variant="button" color="#fff">
                {selected === "YEARLY"
                  ? premium.prices.yearlyTrialLabel
                    ? "Start Free Trial"
                    : "Start Yearly Plan"
                  : selected === "ONE_TIME"
                    ? "Buy Lifetime Access"
                    : "Start Monthly Plan"}
              </Text>
            )}
          </StyledPressable>

          {selected === "YEARLY" && (
            <Stack gap={4}>
              {/* The required trial/price terms — kept high-contrast and
                  derived from what the store actually confirmed (never the
                  hardcoded constant), since a mismatch with the real
                  payment sheet is a Subscriptions-policy violation. */}
              <Text
                variant="label"
                color={Colors.textPrimary}
                textAlign="center"
                lineHeight={20}
              >
                {premium.prices.yearlyTrialLabel
                  ? `${premium.prices.yearlyTrialLabel}, then ${livePriceFor("YEARLY")}/year, billed annually. Cancel anytime before the trial ends and you won't be charged.`
                  : `${livePriceFor("YEARLY")}/year, billed annually. Cancel anytime.`}
              </Text>
              <Text
                variant="subLabel"
                color={Colors.textMuted}
                textAlign="center"
                lineHeight={18}
              >
                Manage or cancel in {subscriptionManagementHint}.
              </Text>
            </Stack>
          )}

          {selected === "MONTHLY" && (
            <Text
              variant="subLabel"
              color={Colors.textMuted}
              textAlign="center"
              lineHeight={18}
            >
              {livePriceFor("MONTHLY")}/month. Cancel anytime.{"\n"}
              Manage or cancel in {subscriptionManagementHint}.
            </Text>
          )}

          {selected === "ONE_TIME" && (
            <Text
              variant="subLabel"
              color={Colors.textMuted}
              textAlign="center"
              lineHeight={18}
            >
              One-time purchase. Lifetime access to premium features.
            </Text>
          )}

          <Stack alignItems="center" gap={6}>
            <StyledPressable
              onPress={premium.restore}
              disabled={
                premium.purchaseManagerLoading || !premium.purchaseManagerReady
              }
            >
              <Text
                variant="subLabel"
                color={
                  premium.purchaseManagerLoading ||
                  !premium.purchaseManagerReady
                    ? Colors.textMuted
                    : Colors.primary
                }
              >
                Restore purchases
              </Text>
            </StyledPressable>

            <Text
              variant="subLabel"
              color={Colors.textMuted}
              textAlign="center"
              lineHeight={16}
            >
              {Platform.OS === "ios"
                ? "Payment charged to your Apple ID at confirmation."
                : "Payment charged to your Google Play account at confirmation."}
            </Text>

            <Stack
              horizontal
              alignItems="center"
              justifyContent="center"
              gap={8}
              flexWrap="wrap"
            >
              <StyledPressable
                onPress={() =>
                  Linking.openURL(
                    "https://suftnetrepo.github.io/kronos/privacy-policy.html",
                  )
                }
              >
                <Text variant="subLabel" color={Colors.primary}>
                  Privacy Policy
                </Text>
              </StyledPressable>

              <Text variant="subLabel" color={Colors.textMuted}>
                •
              </Text>

              <StyledPressable
                onPress={() =>
                  Linking.openURL(
                    "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/",
                  )
                }
              >
                <Text variant="subLabel" color={Colors.primary}>
                  Terms of Use
                </Text>
              </StyledPressable>
            </Stack>
          </Stack>
        </Stack>
      </ScrollView>
    </Stack>
  );
}
