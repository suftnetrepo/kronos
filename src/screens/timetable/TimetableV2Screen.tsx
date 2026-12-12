import React, { useMemo, useRef, useState } from 'react'
import { Animated, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native'
import { StyledPage } from 'fluent-styles'
import { useRouter } from 'expo-router'
import { Text, ScreenHeader } from '../../components'
import { AddFab, ADD_FAB_SIZE } from '../../components/AddFab'
import { SegmentedControl } from '../../components/SegmentedControl'
import { useColors } from '../../constants'
import { HOME_GUTTER, HOME_NAV_CLEARANCE } from '../../constants/homeLayout'
import { useSubjects } from '../../hooks/useSubjects'
import { useAppStore, useThemeStore } from '../../stores'
import { DAYS, DAY_FULL, DAY_LABELS, type Day } from '../../db/schema'
import {
  formatTimetableTime, layoutDayEvents, minutesToOffset, subjectOccursOnDay,
  SUBJECT_FIRST_MINUTE, SUBJECT_LAST_MINUTE, SUBJECT_SLOT_MINUTES,
} from '../../utils/timetableLayout'

const HOUR_HEIGHT = 52
const TIME_WIDTH = 46
const PADDING = 12
const SLOT_HEIGHT = HOUR_HEIGHT * SUBJECT_SLOT_MINUTES / 60
const FAB_GAP = 12
const VIEW_OPTIONS = [{ value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }] as const

export default function TimetableV2Screen({ embedded = false }: { embedded?: boolean } = {}) {
  const C = useColors()
  const isMidnight = useThemeStore(state => state.themeKey === 'midnight')
  const router = useRouter()
  const { width } = useWindowDimensions()
  const { data } = useSubjects()
  const { selectedDay, setSelectedDay } = useAppStore()
  const [mode, setMode] = useState<'day' | 'week'>('week')
  const scrollX = useRef(new Animated.Value(0)).current
  const onScroll = useMemo(() => Animated.event(
    [{ nativeEvent: { contentOffset: { x: scrollX } } }],
    { useNativeDriver: true },
  ), [scrollX])

  const byDay = useMemo(() => new Map(DAYS.map(day => [
    day, layoutDayEvents(data.filter(subject => subjectOccursOnDay(subject, day))),
  ])), [data])
  const allEvents = [...byDay.values()].flat()
  const startHour = Math.floor(Math.min(SUBJECT_FIRST_MINUTE, ...allEvents.map(event => event.startMinutes)) / 60)
  const endHour = Math.ceil(Math.max(SUBJECT_LAST_MINUTE, ...allEvents.map(event => event.endMinutes)) / 60)
  const totalHeight = (endHour - startHour) * HOUR_HEIGHT
  const visibleDays: readonly Day[] = mode === 'day' ? [selectedDay] : DAYS
  const gutter = embedded ? HOME_GUTTER : PADDING
  const viewportWidth = Math.max(1, width - gutter * 2)
  const dayWidth = Math.max(mode === 'week' ? 94 : 1, (viewportWidth - TIME_WIDTH) / visibleDays.length)
  const canvasWidth = dayWidth * visibleDays.length
  const horizontal = TIME_WIDTH + canvasWidth > viewportWidth + 1
  const pinnedOffset = horizontal ? scrollX : 0
  const slots = Array.from({ length: (SUBJECT_LAST_MINUTE - SUBJECT_FIRST_MINUTE) / SUBJECT_SLOT_MINUTES },
    (_, i) => SUBJECT_FIRST_MINUTE + i * SUBJECT_SLOT_MINUTES)
  const offset = (minute: number) => minutesToOffset(minute, startHour, HOUR_HEIGHT)

  function selectMode(value: 'day' | 'week') {
    if (value === mode) return
    scrollX.setValue(0)
    setMode(value)
  }

  const now = new Date()
  const today = DAYS[(now.getDay() + 6) % 7]
  const nowTop = offset(now.getHours() * 60 + now.getMinutes())
  // Both containers are inside a StyledPage safe area. The embedded grid
  // also reserves space for Home's floating bottom navigation.
  const bottomPadding = embedded ? HOME_NAV_CLEARANCE : 8
  const gutterStyle = {
    position: 'absolute' as const, left: 0, top: 0, bottom: 0, zIndex: 2,
    width: TIME_WIDTH, backgroundColor: C.bgCard,
    borderRightColor: C.border, borderRightWidth: StyleSheet.hairlineWidth,
    transform: [{ translateX: pinnedOffset }],
  }

  const content = (
    <View style={{ flex: 1, paddingHorizontal: gutter, paddingBottom: bottomPadding }}>
      {!embedded && <ScreenHeader onBack={() => router.back()} title="Timetable" centered />}
      <View style={{ marginVertical: 6 }}>
        <SegmentedControl options={VIEW_OPTIONS} value={mode} onChange={selectMode} />
      </View>

      {mode === 'day' && (
        <View style={{ flexDirection: 'row', marginBottom: 6 }}>
          {DAYS.map(day => (
            <Pressable key={day} onPress={() => setSelectedDay(day)} accessibilityRole="tab"
              accessibilityLabel={DAY_FULL[day]} accessibilityState={{ selected: day === selectedDay }}
              style={{ flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 6, backgroundColor: day === selectedDay ? C.bgMuted : undefined }}>
              <Text variant="caption" fontWeight="700" color={day === selectedDay ? C.primary : C.textSecondary}>{DAY_LABELS[day]}</Text>
            </Pressable>
          ))}
        </View>
      )}

      <View style={{ flex: 1, borderWidth: StyleSheet.hairlineWidth, borderColor: C.border, borderRadius: 8, overflow: 'hidden', backgroundColor: C.bgCard }}>
        <Animated.ScrollView key={mode} horizontal scrollEnabled={horizontal} directionalLockEnabled
          nestedScrollEnabled bounces={false} onScroll={onScroll} scrollEventThrottle={16}>
          <View style={{ width: canvasWidth + TIME_WIDTH, flex: 1 }}>
            <View style={{ flexDirection: 'row', paddingLeft: TIME_WIDTH, backgroundColor: C.bg, borderBottomColor: C.border, borderBottomWidth: StyleSheet.hairlineWidth }}>
              <Animated.View style={[gutterStyle, { backgroundColor: C.bg, borderRightWidth: 0, alignItems: 'center', justifyContent: 'center' }]}>
                <Text variant="caption" color={C.textSecondary}>Time</Text>
              </Animated.View>
              {visibleDays.map(day => (
                <Pressable key={day} disabled={mode === 'day'} accessibilityRole={mode === 'week' ? 'button' : 'header'}
                  accessibilityLabel={DAY_FULL[day]} onPress={() => { setSelectedDay(day); selectMode('day') }}
                  style={{ width: dayWidth, minHeight: 34, alignItems: 'center', justifyContent: 'center' }}>
                  <View style={{ paddingHorizontal: 10, paddingVertical: 3, borderRadius: 50, backgroundColor: day === today ? C.primary : undefined }}>
                    <Text variant="subLabel" fontWeight="500" color={day === today ? (isMidnight ? C.bg : C.textOnDark) : C.textPrimary}>{mode === 'day' ? DAY_FULL[day] : DAY_LABELS[day]}</Text>
                  </View>
                </Pressable>
              ))}
            </View>

            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: embedded ? 0 : ADD_FAB_SIZE + FAB_GAP * 2 }} nestedScrollEnabled directionalLockEnabled>
              <View style={{ height: totalHeight, paddingLeft: TIME_WIDTH, flexDirection: 'row' }}>
                <Animated.View style={gutterStyle}>
                  {Array.from({ length: endHour - startHour }, (_, i) => (
                    <View key={i} style={{ height: HOUR_HEIGHT, alignItems: 'center', paddingTop: 2 }}>
                      <Text variant="caption" style={{ fontSize: 10, lineHeight: 13 }} color={C.textMuted}>{formatTimetableTime((startHour + i) * 60)}</Text>
                    </View>
                  ))}
                </Animated.View>
                {visibleDays.map(day => {
                  const events = byDay.get(day) ?? []
                  return (
                    <View key={day} style={{ width: dayWidth }}>
                      {/* Native press targets are siblings of the lesson blocks, never their parents. */}
                      {slots.map(minute => {
                        if (events.some(event => event.startMinutes <= minute && event.endMinutes >= minute + SUBJECT_SLOT_MINUTES)) return null
                        const time = formatTimetableTime(minute)
                        return (
                          <Pressable key={minute} accessibilityRole="button" accessibilityLabel={`Add subject, ${DAY_FULL[day]} at ${time}`}
                            onPress={() => router.push({ pathname: '/add-subject', params: { day, startTime: time } })}
                            style={({ pressed }) => ({
                              position: 'absolute', top: offset(minute), left: 0, right: 0, height: SLOT_HEIGHT,
                              backgroundColor: pressed ? C.bgMuted : undefined,
                            })}
                          />
                        )
                      })}
                      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRightColor: C.border, borderRightWidth: StyleSheet.hairlineWidth }]}>
                        {Array.from({ length: (endHour - startHour) * 2 }, (_, i) => (
                          <View key={i} style={{ position: 'absolute', top: i * HOUR_HEIGHT / 2, left: 0, right: 0, height: StyleSheet.hairlineWidth, backgroundColor: C.border, opacity: i % 2 ? 0.55 : 1 }} />
                        ))}
                      </View>
                      {events.map(({ subject, startMinutes, endMinutes, column, columnCount }) => {
                        const laneWidth = dayWidth / columnCount
                        const height = offset(endMinutes) - offset(startMinutes)
                        const time = `${formatTimetableTime(startMinutes)}–${formatTimetableTime(endMinutes)}`
                        return (
                          <Pressable key={subject.id} accessibilityRole="button"
                            accessibilityLabel={`Edit ${subject.name}, ${DAY_FULL[day]}, ${time}${subject.room ? `, ${subject.room}` : ''}`}
                            onPress={() => router.push({ pathname: '/edit-subject', params: { id: subject.id } })}
                            style={{ position: 'absolute', top: offset(startMinutes), left: column * laneWidth, width: laneWidth, height }}>
                            <View pointerEvents="none" style={{
                              flex: 1, margin: Math.min(1, height / 8), borderRadius: 5, overflow: 'hidden',
                              borderLeftWidth: Math.min(3, laneWidth / 5), borderLeftColor: subject.color,
                              backgroundColor: C.bgCard, justifyContent: height < 23 ? 'center' : 'flex-start',
                              paddingHorizontal: laneWidth < 40 ? 2 : 5, paddingTop: height < 23 ? 0 : 3,
                            }}>
                              <View style={[StyleSheet.absoluteFill, { backgroundColor: subject.color, opacity: 0.16 }]} />
                              <Text variant="caption" style={{ fontSize: height < 23 ? 9 : 11, lineHeight: height < 23 ? 10 : 13 }} fontWeight="700" color={C.textPrimary} numberOfLines={1}>{subject.name}</Text>
                              {height >= 34 && laneWidth >= 52 && subject.room && <Text variant="caption" style={{ fontSize: 10, lineHeight: 12 }} color={C.textSecondary} numberOfLines={1}>{subject.room}</Text>}
                              {height >= (subject.room ? 47 : 34) && laneWidth >= 78 && <Text variant="caption" style={{ fontSize: 9, lineHeight: 11 }} color={C.textSecondary} numberOfLines={1}>{time}</Text>}
                            </View>
                          </Pressable>
                        )
                      })}
                      {day === today && nowTop >= 0 && nowTop < totalHeight && (
                        <View pointerEvents="none" style={{ position: 'absolute', top: nowTop, left: 0, right: 0, height: 1, backgroundColor: C.error }} />
                      )}
                    </View>
                  )
                })}
              </View>
            </ScrollView>
          </View>
        </Animated.ScrollView>
      </View>

      {!embedded && <AddFab bottom={bottomPadding + FAB_GAP} accessibilityLabel="Add subject" onPress={() => router.push('/add-subject')} />}
    </View>
  )

  return embedded ? content : <StyledPage flex={1} backgroundColor={C.bg}>{content}</StyledPage>
}
