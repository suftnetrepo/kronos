import React from 'react'
import { Pressable, View } from 'react-native'
import { StyledPage } from 'fluent-styles'
import { Text, PremiumIcon } from '../../components'
import { useColors } from '../../constants'
import { HOME_GUTTER } from '../../constants/homeLayout'
import { useAppStore, useThemeStore } from '../../stores'
import { useHomePane } from '../../hooks/useHomePane'
import TodayScreen from './TodayScreen'
import HomeTimetableView from './HomeTimetableView'
import CalendarScreen from '../calendar/CalendarScreen'
import { openHomeScreenMenu } from './HomeScreenMenu'

const greetingFor = (hour: number) =>
  hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'

function SwitchButton() {
  const C = useColors()
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Switch Home screen" hitSlop={6}
      onPress={openHomeScreenMenu}
      style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bgCard, borderWidth: 1, borderColor: C.border }}>
      <PremiumIcon name="more" size={17} color={C.textSecondary} />
    </Pressable>
  )
}

/**
 * Home shows exactly one screen: the saved Home screen preference, unless the
 * user temporarily opened another one from the header menu.
 */
export default function HomePlanningScreen() {
  const C = useColors()
  const isMidnight = useThemeStore(s => s.themeKey === 'midnight')
  const view = useHomePane()
  const setView = useAppStore(s => s.setHomePane)

  return (
    <StyledPage flex={1} showStatusBar statusBarStyle={isMidnight ? 'light-content' : 'dark-content'} backgroundColor={view === 'today' ? C.homeBg : C.bg}>
      <View style={{ paddingHorizontal: HOME_GUTTER, paddingTop: 6, paddingBottom: view === 'today' ? 8 : 2 }}>
        {view === 'today' ? (
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 10 }}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text variant="title" style={{ fontSize: 22, lineHeight: 29 }} color={C.textPrimary}>{greetingFor(new Date().getHours())} 👋</Text>
              <Text variant="bodySmall" color={C.textSecondary}>Stay focused. You've got this!</Text>
            </View>
            <SwitchButton />
          </View>
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 36, marginBottom: 4 }}>
            <Text variant="title" color={C.textPrimary}>{view === 'timetable' ? 'Timetable' : 'Calendar'}</Text>
            <SwitchButton />
          </View>
        )}
      </View>

      {view === 'today' && <TodayScreen embedded onViewTimetable={() => setView('timetable')} />}
      {view === 'timetable' && <HomeTimetableView />}
      {view === 'calendar' && <CalendarScreen embedded />}
    </StyledPage>
  )
}
