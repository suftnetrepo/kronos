// Kept in its own module so stores can import it without pulling in the
// constants barrel (which imports useColors, which imports the stores).
export const STORAGE_KEYS = {
  THEME: 'kronos_theme',
  EXACT_ALARM_MODE: 'kronos_exact_alarm_mode',
  EXACT_ALARM_PROMPTED: 'kronos_exact_alarm_prompted',
} as const
