// Kept in its own module so stores can import it without pulling in the
// constants barrel (which imports useColors, which imports the stores).
export const STORAGE_KEYS = {
  THEME: 'kronos_theme',
} as const
