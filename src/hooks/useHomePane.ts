import { useAppStore, useSettingsStore, type HomePane } from '../stores'

/**
 * The screen Home currently shows: a temporary choice from the Home header
 * menu if there is one, otherwise the persisted Home screen preference.
 */
export function useHomePane(): HomePane {
  const temporary = useAppStore(s => s.homePane)
  const preferred = useSettingsStore(s => s.defaultTab)
  return temporary ?? preferred
}
