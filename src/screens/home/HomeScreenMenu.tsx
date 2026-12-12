import React from 'react'
import { Pressable, View } from 'react-native'
import { actionSheetService } from 'fluent-styles'
import { Text, PremiumIcon } from '../../components'
import { useColors } from '../../constants'
import { useAppStore, useThemeStore, type HomePane } from '../../stores'
import { HOME_SCREENS } from '../../constants/homeScreens'
import { useHomePane } from '../../hooks/useHomePane'

function MenuContent({ onPick }: { onPick: (pane: HomePane) => void }) {
  const C = useColors()
  const current = useHomePane()
  return (
    <View style={{ paddingBottom: 8 }}>
      {HOME_SCREENS.map(screen => {
        const selected = screen.value === current
        return (
          <Pressable key={screen.value} accessibilityRole="menuitem" accessibilityLabel={screen.label}
            accessibilityState={{ selected }} onPress={() => onPick(screen.value)}
            style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 4 }}>
            <View style={{ width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: C.primary + '14' }}>
              <PremiumIcon name={screen.icon} size={20} color={C.primary} />
            </View>
            <Text variant="label" color={selected ? C.primary : C.textPrimary} style={{ flex: 1, marginLeft: 12 }}>{screen.label}</Text>
            {selected && <PremiumIcon name="check" size={18} color={C.primary} strokeWidth={2.2} />}
          </Pressable>
        )
      })}
    </View>
  )
}

/**
 * Opens the Home screen switcher. The choice is temporary: it only sets the
 * in-memory override and never touches the saved Home screen preference.
 */
export function openHomeScreenMenu() {
  const isMidnight = useThemeStore.getState().themeKey === 'midnight'
  const id: number = actionSheetService.present(
    <MenuContent onPick={pane => {
      useAppStore.getState().setHomePane(pane)
      actionSheetService.dismiss(id)
    }} />,
    { title: 'Open', theme: isMidnight ? 'dark' : 'light' },
  )
}
