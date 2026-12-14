import * as SecureStore from 'expo-secure-store'
import { dialogueService } from 'fluent-styles'
import { STORAGE_KEYS } from '../constants/storageKeys'
import { forceResyncAllReminders } from './notificationService'
import { canScheduleExactAlarms, exactAlarmPermissionApplies, openExactAlarmSettings } from './exactAlarms'

export type AlarmModeSync = 'skipped' | 'unchanged' | 'resynced'

/**
 * Android only. Alarms that were created while exact scheduling was not
 * allowed stay inexact (up to ~10 minutes late) even after the user later
 * allows it — and vice-versa when it is revoked — so whenever the allowed
 * state differs from the one the current alarms were created under, rebuild
 * every reminder. Also runs once after an upgrade, when nothing is recorded yet.
 */
export const syncReminderAlarmMode = async (): Promise<AlarmModeSync> => {
  if (!exactAlarmPermissionApplies()) return 'skipped'
  const current = canScheduleExactAlarms() ? 'exact' : 'inexact'
  const previous = await SecureStore.getItemAsync(STORAGE_KEYS.EXACT_ALARM_MODE).catch(() => null)
  if (previous === current) return 'unchanged'
  await forceResyncAllReminders()
  await SecureStore.setItemAsync(STORAGE_KEYS.EXACT_ALARM_MODE, current).catch(() => {})
  return 'resynced'
}

/** True when the app could deliver exact reminders but the user has not allowed it. */
export const exactAlarmsNeedPermission = (): boolean =>
  exactAlarmPermissionApplies() && !canScheduleExactAlarms()

/**
 * Explains why exact alarms are wanted and opens the system screen. Asks at
 * most once on its own (`force` is for an explicit tap in Settings); declining
 * leaves reminders working with inexact timing.
 */
export const requestExactAlarmAccess = async (force = false): Promise<boolean> => {
  if (!exactAlarmsNeedPermission()) return false
  if (!force) {
    const already = await SecureStore.getItemAsync(STORAGE_KEYS.EXACT_ALARM_PROMPTED).catch(() => null)
    if (already) return false
    await SecureStore.setItemAsync(STORAGE_KEYS.EXACT_ALARM_PROMPTED, '1').catch(() => {})
  }
  const ok = await dialogueService.confirm({
    title: 'Get reminders on time',
    message:
      'Allow "Alarms & reminders" for Kronos so class reminders arrive at the exact minute. ' +
      'Without it, Android may deliver them several minutes late.',
    icon: '⏰',
    confirmLabel: 'Open settings',
    cancelLabel: 'Not now',
  })
  if (!ok) return false
  return openExactAlarmSettings()
}
