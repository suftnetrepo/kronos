import * as SecureStore from 'expo-secure-store'
import { dialogueService } from 'fluent-styles'
import { forceResyncAllReminders } from '../notificationService'
import * as alarms from '../exactAlarms'
import { syncReminderAlarmMode, exactAlarmsNeedPermission, requestExactAlarmAccess } from '../exactAlarmService'

const mockSecure = new Map<string, string>()

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async (k: string) => mockSecure.get(k) ?? null),
  setItemAsync: jest.fn(async (k: string, v: string) => { mockSecure.set(k, v) }),
}))
jest.mock('fluent-styles', () => ({ dialogueService: { confirm: jest.fn() } }))
jest.mock('../notificationService', () => ({ forceResyncAllReminders: jest.fn(async () => 3) }))
jest.mock('../exactAlarms', () => ({
  canScheduleExactAlarms: jest.fn(),
  exactAlarmPermissionApplies: jest.fn(),
  openExactAlarmSettings: jest.fn(() => true),
}))

const can = alarms.canScheduleExactAlarms as jest.Mock
const applies = alarms.exactAlarmPermissionApplies as jest.Mock
const open = alarms.openExactAlarmSettings as jest.Mock
const resync = forceResyncAllReminders as jest.Mock
const confirm = dialogueService.confirm as jest.Mock

beforeEach(() => {
  mockSecure.clear()
  jest.clearAllMocks()
  applies.mockReturnValue(true)
  can.mockReturnValue(false)
})

describe('syncReminderAlarmMode', () => {
  test('does nothing where exact-alarm access does not apply (iOS / no native module)', async () => {
    applies.mockReturnValue(false)
    expect(await syncReminderAlarmMode()).toBe('skipped')
    expect(resync).not.toHaveBeenCalled()
  })

  test('first run after an upgrade rebuilds reminders once and records the mode', async () => {
    expect(await syncReminderAlarmMode()).toBe('resynced')
    expect(resync).toHaveBeenCalledTimes(1)
    expect(await syncReminderAlarmMode()).toBe('unchanged')
    expect(resync).toHaveBeenCalledTimes(1)
  })

  test('allowing exact alarms converts existing inexact reminders', async () => {
    await syncReminderAlarmMode() // recorded as inexact
    can.mockReturnValue(true)
    expect(await syncReminderAlarmMode()).toBe('resynced')
    expect(resync).toHaveBeenCalledTimes(2)
    expect(await syncReminderAlarmMode()).toBe('unchanged')
  })

  test('revoking exact alarms rebuilds reminders so they fall back to inexact delivery', async () => {
    can.mockReturnValue(true)
    await syncReminderAlarmMode()
    can.mockReturnValue(false)
    expect(await syncReminderAlarmMode()).toBe('resynced')
    expect(resync).toHaveBeenCalledTimes(2)
  })

  test('an unreadable secure store still resyncs instead of throwing', async () => {
    ;(SecureStore.getItemAsync as jest.Mock).mockRejectedValueOnce(new Error('keychain'))
    await expect(syncReminderAlarmMode()).resolves.toBe('resynced')
  })
})

describe('requestExactAlarmAccess', () => {
  test('needs permission only when it applies and has not been granted', () => {
    expect(exactAlarmsNeedPermission()).toBe(true)
    can.mockReturnValue(true)
    expect(exactAlarmsNeedPermission()).toBe(false)
    can.mockReturnValue(false)
    applies.mockReturnValue(false)
    expect(exactAlarmsNeedPermission()).toBe(false)
  })

  test('never asks when exact alarms are already allowed', async () => {
    can.mockReturnValue(true)
    expect(await requestExactAlarmAccess()).toBe(false)
    expect(confirm).not.toHaveBeenCalled()
  })

  test('opens system settings when the user accepts', async () => {
    confirm.mockResolvedValue(true)
    expect(await requestExactAlarmAccess()).toBe(true)
    expect(open).toHaveBeenCalledTimes(1)
  })

  test('declining keeps reminders working (inexact) and does not open settings', async () => {
    confirm.mockResolvedValue(false)
    expect(await requestExactAlarmAccess()).toBe(false)
    expect(open).not.toHaveBeenCalled()
  })

  test('the automatic prompt appears only once, an explicit tap always works', async () => {
    confirm.mockResolvedValue(false)
    await requestExactAlarmAccess()
    await requestExactAlarmAccess()
    expect(confirm).toHaveBeenCalledTimes(1)
    await requestExactAlarmAccess(true)
    expect(confirm).toHaveBeenCalledTimes(2)
  })
})
