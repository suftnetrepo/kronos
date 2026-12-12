import React from 'react'
import { View } from 'react-native'
import { Stack, StyledPressable } from 'fluent-styles'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'
import * as Haptics from 'expo-haptics'
import { useColors } from '../constants'
import { useAppStore } from '../stores'
import { useHomePane } from '../hooks/useHomePane'
import { Text } from './text'
import { PremiumIcon, type PremiumIconName } from './PremiumIcon'

const META: Record<string, [PremiumIconName, string]> = {
  index: ['home', 'Home'], tasks: ['tasks', 'Tasks'], exams: ['exam', 'Exams'], settings: ['settings', 'Settings'],
}

// Height of the floating bar itself, excluding the safe-area gap below it.
export const FLOATING_TAB_BAR_HEIGHT = 64

export function FloatingTabBar({ state, navigation }: any) {
  const C = useColors()
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const homePane = useHomePane()
  const setHomePane = useAppStore(s => s.setHomePane)
  const activeRoute = state.routes[state.index]?.name
  // What the central button adds on the current screen. Today and Calendar (and anything else) use Quick Add.
  const action: { label: string; href: any } =
    activeRoute === 'index' && homePane === 'timetable' ? { label: 'Add subject', href: '/add-subject' }
    : activeRoute === 'tasks' ? { label: 'Add task', href: { pathname: '/new-task', params: { type: 'task' } } }
    : activeRoute === 'exams' ? { label: 'Add exam', href: '/add-exam' }
    : { label: 'Quick Add', href: '/quick-add' }
  const contextual = action.label !== 'Quick Add'
  const routes = state.routes.filter((route: any) => META[route.name])

  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 16, right: 16, bottom: Math.max(insets.bottom, 10) }}>
      <Stack flexDirection="row" alignItems="center" backgroundColor={C.bgCard} borderRadius={28} paddingHorizontal={8}
        paddingVertical={7} borderWidth={1} borderColor={C.border} style={{ shadowColor: C.textPrimary, shadowOpacity: .08, shadowRadius: 14, shadowOffset: { width: 0, height: 5 }, elevation: 6 }}>
        {routes.map((route: any, i: number) => {
          const focused = state.routes[state.index]?.key === route.key
          const [icon, label] = META[route.name]
          return (
            <React.Fragment key={route.key}>
              {i === 2 && (
                <StyledPressable width={58} height={58} marginHorizontal={4} marginTop={-26} borderRadius={29}
                  backgroundColor={C.primary} borderWidth={4} borderColor={C.bgCard} alignItems="center" justifyContent="center"
                  style={{ shadowColor: C.primary, shadowOpacity: .18, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } }}
                  accessibilityRole="button" accessibilityLabel={action.label}
                  accessibilityHint={contextual ? 'Long press for Quick Add' : undefined}
                  accessibilityActions={contextual ? [{ name: 'longpress', label: 'Quick Add' }] : undefined}
                  onAccessibilityAction={() => router.push('/quick-add')}
                  onLongPress={contextual ? () => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy); router.push('/quick-add') } : undefined}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
                    router.push(action.href)
                  }}>
                  <PremiumIcon name="plus" size={25} color={C.white} strokeWidth={2.2} />
                </StyledPressable>
              )}
              <StyledPressable flex={1} alignItems="center" justifyContent="center" paddingVertical={6} gap={3}
                onPress={() => {
                  Haptics.selectionAsync()
                  // Selecting Home always returns to the saved Home screen preference.
                  if (route.name === 'index') setHomePane(null)
                  navigation.navigate(route.name)
                }}>
                <PremiumIcon name={icon} size={20} color={focused ? C.primary : C.textMuted} strokeWidth={focused ? 2.2 : 1.8} />
                <Text fontSize={10} fontWeight={focused ? '700' : '600'} color={focused ? C.primary : C.textMuted}>{label}</Text>
              </StyledPressable>
            </React.Fragment>
          )
        })}
      </Stack>
    </View>
  )
}
