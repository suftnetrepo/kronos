import { Platform } from 'react-native'
import { requireOptionalNativeModule } from 'expo'

interface KronosAlarmsNative {
  canScheduleExactAlarms(): boolean
  openExactAlarmSettings(): void
}

// Android-only local module (modules/kronos-alarms). Optional so that iOS and
// any build without the module keep working.
const native: KronosAlarmsNative | null =
  Platform.OS === 'android' ? requireOptionalNativeModule<KronosAlarmsNative>('KronosAlarms') : null

/** True when reminders can be delivered at the exact minute (always true off Android / below Android 12). */
export const canScheduleExactAlarms = (): boolean => {
  if (Platform.OS !== 'android') return true
  if (!native) return false
  try {
    return native.canScheduleExactAlarms()
  } catch {
    return false
  }
}

/** Whether the exact-alarm permission is something the user can be asked to grant on this device. */
export const exactAlarmPermissionApplies = (): boolean => Platform.OS === 'android' && native !== null

/** Opens the system "Alarms & reminders" screen for this app. Returns false if it could not be opened. */
export const openExactAlarmSettings = (): boolean => {
  if (!native) return false
  try {
    native.openExactAlarmSettings()
    return true
  } catch {
    return false
  }
}
