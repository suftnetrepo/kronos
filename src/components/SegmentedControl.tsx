import React from 'react'
import { Pressable, StyleSheet, View, type DimensionValue } from 'react-native'
import Animated, { ReduceMotion, useAnimatedStyle, useDerivedValue, withSpring } from 'react-native-reanimated'
import { useColors } from '../constants'
import { useThemeStore } from '../stores'
import { Text } from './text'
import { PremiumIcon, type PremiumIconName } from './PremiumIcon'

type Segment<Value extends string> = { value: Value; label: string; icon?: PremiumIconName }

type Props<Value extends string> = {
  options: readonly [Segment<Value>, ...Segment<Value>[]]
  value: Value
  onChange: (value: Value) => void
}

export function SegmentedControl<Value extends string>({ options, value, onChange }: Props<Value>) {
  const colors = useColors()
  const isMidnight = useThemeStore(state => state.themeKey === 'midnight')
  const index = Math.max(0, options.findIndex(option => option.value === value))
  const segmentPercent = 100 / options.length
  const position = useDerivedValue(() =>
    withSpring(index * segmentPercent, {
      stiffness: 320,
      damping: 30,
      overshootClamping: true,
      reduceMotion: ReduceMotion.System,
    }),
  )
  const indicatorStyle = useAnimatedStyle(() => ({
    left: `${position.value}%` as DimensionValue,
  }))

  return (
    <View style={[styles.track, { backgroundColor: colors.accent }]}>
      <View accessibilityRole="tablist" style={styles.row}>
        <Animated.View pointerEvents="none" accessible={false} style={[
          styles.indicator,
          { width: `${segmentPercent}%`, backgroundColor: colors.primary },
          indicatorStyle,
        ]} />
        {options.map(option => {
          const selected = option.value === value
          const color = selected ? (isMidnight ? colors.bg : colors.textOnDark) : colors.primary
          return (
            <Pressable key={option.value} accessibilityRole="tab" accessibilityState={{ selected }}
              accessibilityLabel={option.label} onPress={() => { if (!selected) onChange(option.value) }} style={styles.segment}>
              {option.icon && <PremiumIcon name={option.icon} size={14} color={color} />}
              <Text variant={option.icon ? 'subLabel' : 'label'} color={color} numberOfLines={1} style={styles.label}>
                {option.label}
              </Text>
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  track: { height: 44, borderRadius: 50, padding: 4 },
  row: { flex: 1, flexDirection: 'row' },
  indicator: { position: 'absolute', top: 0, bottom: 0, borderRadius: 50 },
  segment: { flex: 1, flexDirection: 'row', gap: 5, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  label: { flexShrink: 1 },
})
