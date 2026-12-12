import React, { useMemo } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { Stack, StyledPressable, StyledPage, StyledDivider } from 'fluent-styles'
import { useRouter } from 'expo-router'
import { Text, PremiumIcon } from '../../components'
import { StudyStatCard } from '../../components/StudyStatCard'
import { useColors } from '../../constants'
import { HOME_GUTTER, HOME_NAV_CLEARANCE } from '../../constants/homeLayout'
import { useSubjects } from '../../hooks/useSubjects'
import { useTasks } from '../../hooks/useTasks'
import { useExams } from '../../hooks/useExams'
import { DAYS, type Day, type Subject } from '../../db/schema'
import { isSameLocalDay, getCalendarDateState } from '../../utils/dateState'

const toMinutes = (value: string) => { const [h, m] = value.split(':').map(Number); return h * 60 + m }
const greetingFor = (hour: number) => (hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening')
const formatTime = (date: Date) => date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
const roomLabel = (room?: string | null) => {
  const value = room?.trim() ?? ''
  return /^(?:room\s+)+/i.test(value)
    ? value.replace(/^(?:room\s+)+/i, 'Room ')
    : /^\d/.test(value) ? `Room ${value}` : value
}
const CARD_RADIUS = 16
const BORDER_WIDTH = StyleSheet.hairlineWidth

// ── Countdown formatting ────────────────────────────────────────────────────
// Human-readable label for a class that's still today (minutes-based, since
// this is the existing same-day `minsTo` value — no date math needed here).
const formatSameDayCountdown = (minutes: number): string => {
  if (minutes <= 0) return 'Now'
  if (minutes < 60) return `In ${minutes} min`
  if (minutes < 360) {
    const hours = Math.floor(minutes / 60)
    const mins = minutes % 60
    return mins === 0 ? `In ${hours}h` : `In ${hours}h ${mins}m`
  }
  return 'Today'
}

// Human-readable label for a class on a future day — reuses the existing
// getCalendarDateState util rather than duplicating day-difference math.
const formatFutureCountdown = (target: Date, now: Date): string => {
  const state = getCalendarDateState(target, now)
  if (state.kind !== 'future') return 'Today'
  if (state.days === 1) return 'Tomorrow'
  if (state.days <= 6) return `In ${state.days} days`
  return target.toLocaleDateString(undefined, { weekday: 'long' })
}

// Earliest upcoming class across the rest of the week. Only consulted when
// nothing remains on today's schedule (`current`/`next` below are both
// null) — today's own current/next calculation is untouched. Walks each
// subject's active days the same way SubjectDetailScreen's own "next
// lesson" helper does, starting at tomorrow since today is already covered.
const nextOccurrenceAcrossWeek = (allSubjects: Subject[], now: Date): { subject: Subject; date: Date } | null => {
  const todayIndex = (now.getDay() + 6) % 7
  let best: { subject: Subject; date: Date } | null = null
  for (const subject of allSubjects) {
    const activeDays = subject.days.split(',').filter(Boolean) as Day[]
    if (!activeDays.length) continue
    const [h, m] = subject.startTime.split(':').map(Number)
    for (let offset = 1; offset <= 7; offset++) {
      const code = DAYS[(todayIndex + offset) % 7]
      if (!activeDays.includes(code)) continue
      const candidate = new Date(now)
      candidate.setDate(candidate.getDate() + offset)
      candidate.setHours(h || 0, m || 0, 0, 0)
      if (!best || candidate < best.date) best = { subject, date: candidate }
      break
    }
  }
  return best
}

type Props = {
  // When embedded inside the Home planning hub, the hub's own compact header
  // already covers the greeting/date — Today renders just its dashboard
  // content, without its own page wrapper or heading block.
  embedded?: boolean
  // Lets the hub switch straight to its Timetable pane instead of pushing the
  // standalone /timetable route, avoiding a second disconnected navigation.
  onViewTimetable?: () => void
}

export default function TodayScreen({ embedded = false, onViewTimetable }: Props = {}) {
  const C = useColors()
  const router = useRouter()
  const now = new Date()
  const todayCode = DAYS[(now.getDay() + 6) % 7] as Day

  // Same hooks every other screen uses — Today is a derived dashboard, not a
  // separate data source, and stays on the shared dataVersion invalidation
  // bus automatically (see useAppStore.dataVersion).
  const { data: classes } = useSubjects(todayCode)
  const { data: subjects } = useSubjects()
  const { active } = useTasks()
  const { upcoming } = useExams()

  const nowMinutes = now.getHours() * 60 + now.getMinutes()
  const sortedClasses = useMemo(() => [...classes].sort((a, b) => a.startTime.localeCompare(b.startTime)), [classes])
  const current = useMemo(() => sortedClasses.find(s => toMinutes(s.startTime) <= nowMinutes && toMinutes(s.endTime) > nowMinutes), [sortedClasses, nowMinutes])
  const next = useMemo(() => sortedClasses.find(s => toMinutes(s.startTime) > nowMinutes), [sortedClasses, nowMinutes])
  const heroClass = current ?? next
  const minsTo = next && !current ? Math.max(0, toMinutes(next.startTime) - nowMinutes) : 0

  // Falls back to the next occurrence on a later day only when today's
  // schedule is exhausted — the same-day current/next logic above is
  // unchanged, this just fills the gap it deliberately doesn't cover.
  const fallbackNext = useMemo(() => (heroClass ? null : nextOccurrenceAcrossWeek(subjects, now)), [heroClass, subjects, now])
  const displayClass = heroClass ?? fallbackNext?.subject ?? null
  const countdownLabel = current ? 'Now' : heroClass ? formatSameDayCountdown(minsTo) : fallbackNext ? formatFutureCountdown(fallbackNext.date, now) : ''

  const due = useMemo(() => active.filter(t => t.dueAt && isSameLocalDay(new Date(t.dueAt), now)), [active])
  const todayTasks = useMemo(() => active.filter(t => !t.dueAt || isSameLocalDay(new Date(t.dueAt), now)).slice(0, 4), [active])
  const subjectName = (id: string | null) => subjects.find(s => s.id === id)?.name ?? 'General'

  const nextExam = upcoming[0]
  const examState = nextExam ? getCalendarDateState(new Date(nextExam.date), now) : null

  const priorityColor = (p: string) => (p === 'high' ? C.error : p === 'medium' ? C.warning : C.success)
  const surfaceShadow = {
    shadowColor: C.homeCardShadow,
    shadowOpacity: 0.05,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  }
  const listSurface = { ...surfaceShadow, backgroundColor: C.bgCard, borderRadius: CARD_RADIUS, marginBottom: 14 }

  const STATS = [
    ['classes', 'Classes', classes.length],
    ['tasks', 'Tasks', todayTasks.length],
    ['dueToday', 'Due today', due.length],
  ] as const

  const goTimetable = () => (onViewTimetable ? onViewTimetable() : router.push('/timetable' as any))

  const content = (
    <>
      {/* ── Root header — omitted when embedded; Home's header covers it ── */}
      {!embedded ? (
        <Stack marginBottom={20}>
          <Text variant="body" color={C.textSecondary}>{greetingFor(now.getHours())}</Text>
          <Text variant="display" fontSize={30} lineHeight={37} color={C.textPrimary}>Today</Text>
          <Text variant="bodySmall" color={C.textMuted} marginTop={2}>
            {now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
          </Text>
        </Stack>
      ) : null}

      {/* ── Daily summary ─────────────────────────────────────────────── */}
      <Stack flexDirection="row" gap={8} marginBottom={14}>
        {STATS.map(([kind, label, value]) => (
          <StudyStatCard key={kind} kind={kind} label={label} value={value} />
        ))}
      </Stack>

      {/* ── Next class hero ────────────────────────────────────────────── */}
      {displayClass ? (
        <StyledPressable onPress={() => router.push({ pathname: '/subject/[id]', params: { id: displayClass.id } } as any)}>
          <Stack padding={12} borderRadius={CARD_RADIUS} backgroundColor={C.bgCard} borderWidth={BORDER_WIDTH} borderColor={C.border} marginBottom={10} style={surfaceShadow}>
            <Stack flexDirection="row" alignItems="center" justifyContent="space-between" marginBottom={7}>
              <Text variant="subLabel" color={C.textSecondary}>{current ? 'In class now' : 'Up next'}</Text>
              <Text variant="caption" color={C.textSecondary}>{countdownLabel}</Text>
            </Stack>
            <Stack flexDirection="row" alignItems="center">
              <Stack width={34} height={34} borderRadius={10} alignItems="center" justifyContent="center" backgroundColor={C.bgInput}>
                <PremiumIcon name="book" size={17} color={C.textSecondary} />
              </Stack>
              <Stack flex={1} marginLeft={10} marginRight={8}>
                <Text variant="subtitle" fontWeight="500" color={C.textPrimary} numberOfLines={1}>{displayClass.name}</Text>
                <Text variant="caption" color={C.textSecondary} numberOfLines={1}>
                  {displayClass.startTime}–{displayClass.endTime}{roomLabel(displayClass.room) ? ` · ${roomLabel(displayClass.room)}` : ''}
                </Text>
              </Stack>
              <PremiumIcon name="chevron" size={15} color={C.textMuted} />
            </Stack>
          </Stack>
        </StyledPressable>
      ) : (
        <Stack padding={12} borderRadius={CARD_RADIUS} backgroundColor={C.bgCard} borderWidth={BORDER_WIDTH} borderColor={C.border} marginBottom={10} style={surfaceShadow}>
          <Text variant="section" color={C.textSection}>Your day</Text>
          <Text variant="subtitle" color={C.textPrimary} marginTop={5}>{classes.length ? 'Classes complete' : 'No classes today'}</Text>
          <Text variant="caption" color={C.textSecondary} marginTop={2}>
            {classes.length ? 'Use the rest of the day to get ahead.' : 'Your timetable is clear today.'}
          </Text>
        </Stack>
      )}

      {/* ── Today's schedule — one cohesive agenda, not separate cards ──── */}
      <Stack flexDirection="row" justifyContent="space-between" alignItems="center" marginBottom={7}>
        <Text variant="section" color={C.textSection}>Today's schedule</Text>
        <StyledPressable hitSlop={8} onPress={goTimetable}>
          <Text variant="section" color={C.textSection}>View timetable</Text>
        </StyledPressable>
      </Stack>
      {classes.length ? (
        <View style={listSurface}>
        <Stack borderRadius={CARD_RADIUS} backgroundColor={C.bgCard} borderWidth={BORDER_WIDTH} borderColor={C.border} overflow="hidden">
          {sortedClasses.slice(0, 4).map((s, i) => (
            <Stack key={s.id}>
              <StyledPressable onPress={() => router.push({ pathname: '/subject/[id]', params: { id: s.id } } as any)}>
                <Stack flexDirection="row" alignItems="center" paddingHorizontal={14} paddingVertical={12}>
                  <Text variant="caption" fontWeight="500" color={C.textSecondary} width={44}>{s.startTime}</Text>
                  <Stack width={5} height={5} borderRadius={3} backgroundColor={s.color} marginRight={11} />
                  <Stack flex={1} marginRight={8}>
                    <Text variant="body" fontWeight="500" color={C.textPrimary} numberOfLines={1}>{s.name}</Text>
                    <Text variant="caption" color={C.textSecondary} numberOfLines={1}>
                      {roomLabel(s.room) ? `${roomLabel(s.room)} · ` : ''}{s.startTime} – {s.endTime}
                    </Text>
                  </Stack>
                  <PremiumIcon name="chevron" size={15} color={C.textMuted} />
                </Stack>
              </StyledPressable>
              {i < Math.min(sortedClasses.length, 4) - 1 ? <StyledDivider borderBottomColor={C.border} marginLeft={62} /> : null}
            </Stack>
          ))}
        </Stack>
        </View>
      ) : (
        <Stack flexDirection="row" alignItems="center" padding={12} borderRadius={CARD_RADIUS} backgroundColor={C.bgCard} borderWidth={BORDER_WIDTH} borderColor={C.border} marginBottom={14} style={surfaceShadow}>
          <Stack width={34} height={34} borderRadius={10} backgroundColor={C.bgInput} alignItems="center" justifyContent="center">
            <PremiumIcon name="calendar" size={17} color={C.textSecondary} />
          </Stack>
          <Stack marginLeft={11}>
            <Text variant="label" color={C.textPrimary}>Free day, no classes</Text>
            <Text variant="caption" color={C.textSecondary}>Enjoy the break, or check your timetable.</Text>
          </Stack>
        </Stack>
      )}

      {/* ── Things to do ──────────────────────────────────────────────── */}
      <Stack flexDirection="row" justifyContent="space-between" alignItems="center" marginBottom={7}>
        <Text variant="section" color={C.textSection}>Things to do</Text>
        <StyledPressable hitSlop={8} onPress={() => router.push('/(tabs)/tasks' as any)}>
          <Text variant="section" color={C.textSection}>See all</Text>
        </StyledPressable>
      </Stack>
      {todayTasks.length ? (
        <View style={listSurface}>
        <Stack borderRadius={CARD_RADIUS} backgroundColor={C.bgCard} borderWidth={BORDER_WIDTH} borderColor={C.border} overflow="hidden">
          {todayTasks.map((t, i) => {
            const details = `${t.dueAt ? `Due ${formatTime(new Date(t.dueAt))}` : 'Anytime'} · ${subjectName(t.subjectId)}`
            return (
            <Stack key={t.id}>
              <StyledPressable accessibilityRole="button" accessibilityLabel={`${t.title}, ${details}, ${t.priority} priority`} onPress={() => router.push({ pathname: '/task/[id]', params: { id: t.id } } as any)}>
                <Stack flexDirection="row" alignItems="center" paddingHorizontal={14} paddingVertical={12}>
                  <Stack width={14} height={14} borderRadius={7} borderWidth={1} borderColor={C.textMuted} marginRight={11} />
                  <Stack flex={1} marginRight={8}>
                    <Text variant="body" fontWeight="500" color={C.textPrimary} numberOfLines={1}>{t.title}</Text>
                    <Text variant="caption" color={C.textSecondary} numberOfLines={1}>
                      {details}
                    </Text>
                  </Stack>
                  {t.priority !== 'normal' ? (
                    <Stack width={6} height={6} borderRadius={3} backgroundColor={priorityColor(t.priority)} marginRight={8} />
                  ) : null}
                  <PremiumIcon name="chevron" size={15} color={C.textMuted} />
                </Stack>
              </StyledPressable>
              {i < todayTasks.length - 1 ? <StyledDivider borderBottomColor={C.border} marginLeft={39} /> : null}
            </Stack>
            )
          })}
        </Stack>
        </View>
      ) : (
        <Stack flexDirection="row" alignItems="center" padding={12} borderRadius={CARD_RADIUS} backgroundColor={C.bgCard} borderWidth={BORDER_WIDTH} borderColor={C.border} marginBottom={14} style={surfaceShadow}>
          <Stack width={34} height={34} borderRadius={10} backgroundColor={C.bgInput} alignItems="center" justifyContent="center">
            <PremiumIcon name="check" size={17} color={C.textSecondary} />
          </Stack>
          <Stack marginLeft={11}>
            <Text variant="label" color={C.textPrimary}>You're clear for now</Text>
            <Text variant="caption" color={C.textSecondary}>Tap + when something comes up.</Text>
          </Stack>
        </Stack>
      )}

      {/* ── Upcoming exam ─────────────────────────────────────────────── */}
      {nextExam ? (
        <Stack>
          <Stack flexDirection="row" justifyContent="space-between" alignItems="center" marginBottom={7}>
            <Text variant="section" color={C.textSection}>Upcoming exam</Text>
            <StyledPressable hitSlop={8} onPress={() => router.push('/(tabs)/exams' as any)}>
              <Text variant="section" color={C.textSection}>See all</Text>
            </StyledPressable>
          </Stack>
          <StyledPressable onPress={() => router.push({ pathname: '/exam/[id]', params: { id: nextExam.id } } as any)}>
            <Stack flexDirection="row" alignItems="center" padding={12} borderRadius={CARD_RADIUS} backgroundColor={C.bgCard} borderWidth={BORDER_WIDTH} borderColor={C.border} style={surfaceShadow}>
              <Stack width={34} height={34} borderRadius={10} backgroundColor={C.bgInput} alignItems="center" justifyContent="center">
                <PremiumIcon name="exam" size={17} color={C.textSecondary} />
              </Stack>
              <Stack flex={1} marginLeft={12} marginRight={8}>
                <Text variant="body" fontWeight="500" color={C.textPrimary} numberOfLines={1}>{nextExam.title}</Text>
                <Text variant="caption" color={C.textSecondary} numberOfLines={1}>
                  {new Date(nextExam.date).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })} · {formatTime(new Date(nextExam.date))}
                </Text>
              </Stack>
              {examState && examState.kind === 'future' ? (
                <Stack alignItems="center">
                  <Text variant="label" fontWeight="500" color={C.textSecondary}>{examState.days}</Text>
                  <Text variant="caption" color={C.textSecondary}>days</Text>
                </Stack>
              ) : examState && examState.kind === 'today' ? (
                <Text variant="caption" fontWeight="500" color={C.textSecondary}>Today</Text>
              ) : null}
            </Stack>
          </StyledPressable>
        </Stack>
      ) : null}
    </>
  )

  if (embedded) {
    return (
      <ScrollView contentContainerStyle={{ paddingHorizontal: HOME_GUTTER, paddingTop: 4, paddingBottom: HOME_NAV_CLEARANCE }} showsVerticalScrollIndicator={false}>
        {content}
      </ScrollView>
    )
  }

  return (
    <StyledPage flex={1} backgroundColor={C.homeBg}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 20, paddingBottom: 140 }} showsVerticalScrollIndicator={false}>
        {content}
      </ScrollView>
    </StyledPage>
  )
}
