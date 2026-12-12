import React from 'react'
import { Pressable, View } from 'react-native'
import { StyledPage } from 'fluent-styles'
import { useRouter } from 'expo-router'
import Svg, { Circle, Path } from 'react-native-svg'
import { Text, PremiumIcon } from '../../components'
import { useColors } from '../../constants'
import { HOME_SCREENS } from '../../constants/homeScreens'
import { useAppStore, useSettingsStore, useThemeStore } from '../../stores'

function Radio({ selected, color, idle }: { selected: boolean; color: string; idle: string }) {
  return selected ? (
    <Svg width={26} height={26} viewBox="0 0 26 26" fill="none">
      <Circle cx={13} cy={13} r={11.5} stroke={color} strokeWidth={1.8} />
      <Path d="m8 13.4 3.4 3.4L18 9.8" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  ) : (
    <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: idle }} />
  )
}

export default function PersonalisationScreen() {
  const C = useColors()
  const router = useRouter()
  const isMidnight = useThemeStore(s => s.themeKey === 'midnight')
  const defaultTab = useSettingsStore(s => s.defaultTab)
  const setDefaultTab = useSettingsStore(s => s.setDefaultTab)
  const setHomePane = useAppStore(s => s.setHomePane)

  const choose = (value: typeof defaultTab) => {
    if (value === defaultTab) return
    // The store updates synchronously (Home reacts immediately) and persists to
    // the existing settings table. A new preference replaces any temporary choice.
    setHomePane(null)
    void setDefaultTab(value)
  }

  return (
    <StyledPage flex={1} showStatusBar statusBarStyle={isMidnight ? 'light-content' : 'dark-content'} backgroundColor={C.bg}>
      <View style={{ paddingHorizontal: 16, paddingTop: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 48 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Go back" hitSlop={8} onPress={() => router.back()}
            style={{ width: 40, height: 44, justifyContent: 'center' }}>
            <Svg width={22} height={22} viewBox="0 0 24 24" fill="none"><Path d="M15 18l-6-6 6-6" stroke={C.textPrimary} strokeWidth={2.25} strokeLinecap="round" strokeLinejoin="round" /></Svg>
          </Pressable>
          <Text variant="header" fontSize={25} color={C.textPrimary}>Personalisation</Text>
        </View>

        <Text variant="bodySmall" color={C.textMuted} style={{ marginTop: 14, marginBottom: 10, marginLeft: 4 }}>Home screen</Text>
        <View accessibilityRole="radiogroup" style={{ borderRadius: 22, backgroundColor: C.bgCard, borderWidth: 1, borderColor: C.border, paddingHorizontal: 14 }}>
          {HOME_SCREENS.map((screen, i) => {
            const selected = screen.value === defaultTab
            return (
              <Pressable key={screen.value} accessibilityRole="radio" accessibilityLabel={screen.label}
                accessibilityHint={screen.description} accessibilityState={{ checked: selected }}
                onPress={() => choose(screen.value)}
                style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 16, borderTopWidth: i ? 1 : 0, borderTopColor: C.border }}>
                <View style={{ width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: C.primary + '14' }}>
                  <PremiumIcon name={screen.icon} size={22} color={C.primary} />
                </View>
                <View style={{ flex: 1, marginLeft: 14, marginRight: 10 }}>
                  <Text variant="label" fontSize={16} color={C.textPrimary}>{screen.label}</Text>
                  <Text variant="bodySmall" color={C.textSecondary} style={{ marginTop: 2 }}>{screen.description}</Text>
                </View>
                <Radio selected={selected} color={C.primary} idle={C.border} />
              </Pressable>
            )
          })}
        </View>
        <Text variant="caption" color={C.textSecondary} style={{ marginTop: 12, marginHorizontal: 4 }}>
          Choose which screen appears when you open Kronos or select the Home tab.
        </Text>
      </View>
    </StyledPage>
  )
}
