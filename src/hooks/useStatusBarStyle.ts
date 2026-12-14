import { useThemeStore } from '../stores'

export type StatusBarContentStyle = 'light-content' | 'dark-content'

/** Status-bar content colour for the active theme: light icons on Midnight, dark icons otherwise. */
export const useStatusBarStyle = (): StatusBarContentStyle =>
  useThemeStore((s) => (s.themeKey === 'midnight' ? 'light-content' : 'dark-content'))
