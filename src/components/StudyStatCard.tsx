import React from 'react'
import { StyleSheet, View } from 'react-native'
import { useColors, type StudyStatKind } from '../constants'
import { PremiumIcon, type PremiumIconName } from './PremiumIcon'
import { Text } from './text'

const ICONS: Record<StudyStatKind, PremiumIconName> = {
  classes: 'book-open',
  tasks: 'tasks',
  dueToday: 'clock',
}

export function StudyStatCard({ kind, label, value }: { kind: StudyStatKind; label: string; value: number }) {
  const C = useColors()
  const colors = C.studyStats[kind]

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, shadowColor: C.homeCardShadow }]}>
      <View style={[styles.inner, { borderColor: colors.border }]}>
        <View pointerEvents="none" style={[styles.circle, { backgroundColor: colors.decoration }]} />
        <PremiumIcon name={ICONS[kind]} color={colors.icon} size={16} />
        <Text variant="subtitle" style={styles.count} color={C.textPrimary}>{value}</Text>
        <Text variant="caption" color={C.textSecondary}>{label}</Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  card: { flex: 1, borderRadius: 16, shadowOpacity: 0.06, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  inner: { flex: 1, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  circle: { position: 'absolute', width: 66, height: 66, borderRadius: 33, top: -35, right: -28 },
  count: { marginTop: 3 },
})
