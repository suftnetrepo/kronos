import React from 'react'
import { StyledPressable, StyledText } from 'fluent-styles'
import { useColors } from '../constants'

export const ADD_FAB_SIZE = 58

type Props = {
  bottom: number
  accessibilityLabel: string
  onPress: () => void
}

export function AddFab({ bottom, accessibilityLabel, onPress }: Props) {
  const colors = useColors()

  return (
    <StyledPressable
      position="absolute"
      right={20}
      bottom={bottom}
      width={ADD_FAB_SIZE}
      height={ADD_FAB_SIZE}
      borderRadius={ADD_FAB_SIZE / 2}
      backgroundColor={colors.primary}
      alignItems="center"
      justifyContent="center"
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={{
        shadowColor: colors.primaryDark,
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.35,
        shadowRadius: 10,
        elevation: 8,
      }}
    >
      <StyledText fontSize={28} color={colors.white} style={{ lineHeight: 32 }}>+</StyledText>
    </StyledPressable>
  )
}
