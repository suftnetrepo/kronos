import * as Notifications from 'expo-notifications'
import { exams, subjects, tasks } from '../../db/schema'
import { forceResyncAllReminders, rescheduleAllReminders } from '../notificationService'

const day = 24 * 3600 * 1000
const future = () => new Date(Date.now() + 3 * day)
const past = () => new Date(Date.now() - 3 * day)

let mockTableRows: Map<unknown, unknown[]>
const mockUpdates: Array<{ table: unknown; values: Record<string, unknown> }> = []

jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  getPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  scheduleNotificationAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(async () => undefined),
  cancelAllScheduledNotificationsAsync: jest.fn(async () => undefined),
  getAllScheduledNotificationsAsync: jest.fn(async () => []),
  AndroidImportance: { HIGH: 4 },
  SchedulableTriggerInputTypes: { WEEKLY: 'weekly', DATE: 'date' },
}))
jest.mock('../settings.service', () => ({ getSetting: jest.fn(async () => true) }))
jest.mock('drizzle-orm', () => ({ ...jest.requireActual('drizzle-orm'), eq: (_c: unknown, v: unknown) => v }))
jest.mock('../../db', () => ({
  db: {
    select: () => ({
      from: (table: unknown) => {
        const rows = mockTableRows.get(table) ?? []
        return Object.assign(Promise.resolve(rows), { where: async () => rows })
      },
    }),
    update: (table: unknown) => ({
      set: (values: Record<string, unknown>) => ({ where: async () => { mockUpdates.push({ table, values }) } }),
    }),
  },
}))

const schedule = Notifications.scheduleNotificationAsync as jest.Mock
const cancelAll = Notifications.cancelAllScheduledNotificationsAsync as jest.Mock
let n = 0

beforeEach(() => {
  jest.clearAllMocks()
  mockUpdates.length = 0
  n = 0
  schedule.mockImplementation(async () => `id-${++n}`)
  mockTableRows = new Map<unknown, unknown[]>([
    [subjects, [{ id: 's1', name: 'Maths', teacher: null, room: null, days: 'SUN', startTime: '09:00', reminder: 15, reminderIds: null }]],
    [tasks, [
      { id: 't-future', title: 'Essay', isCompleted: false, reminderAt: future(), notificationId: 'old-t' },
      { id: 't-done', title: 'Done', isCompleted: true, reminderAt: future(), notificationId: null },
      { id: 't-past', title: 'Old', isCompleted: false, reminderAt: past(), notificationId: null },
    ]],
    [exams, [
      { id: 'e-future', title: 'Midterm', date: future(), reminder: 60, reminderId: 'old-e' },
      { id: 'e-none', title: 'No reminder', date: future(), reminder: null, reminderId: null },
    ]],
  ])
})

describe('forceResyncAllReminders', () => {
  test('rebuilds class reminders and restores task and exam reminders that the full clear removed', async () => {
    const count = await forceResyncAllReminders()

    expect(cancelAll).toHaveBeenCalledTimes(1)
    expect(count).toBe(1)
    const scheduled = schedule.mock.calls.map(([arg]) => arg.content.title as string)
    expect(scheduled.some(t => t.includes('Maths'))).toBe(true)
    expect(scheduled.some(t => t.includes('Essay'))).toBe(true)
    expect(scheduled.some(t => t.includes('Midterm'))).toBe(true)
    // completed, past-due and reminder-less items are not scheduled
    expect(scheduled.some(t => t.includes('Done') || t.includes('Old') || t.includes('No reminder'))).toBe(false)
    // and the new ids are stored back on the rows
    expect(mockUpdates.some(u => u.table === tasks && typeof u.values.notificationId === 'string')).toBe(true)
    expect(mockUpdates.some(u => u.table === exams && typeof u.values.reminderId === 'string')).toBe(true)
  })

  test('does nothing when reminders are switched off', async () => {
    const { getSetting } = jest.requireMock('../settings.service')
    getSetting.mockResolvedValueOnce(false)
    expect(await forceResyncAllReminders()).toBe(0)
    expect(cancelAll).not.toHaveBeenCalled()
  })
})

describe('rescheduleAllReminders (startup)', () => {
  test('still reschedules one-time reminders that are missing from the OS', async () => {
    await rescheduleAllReminders()
    const scheduled = schedule.mock.calls.map(([arg]) => arg.content.title as string)
    expect(scheduled.some(t => t.includes('Essay'))).toBe(true)
    expect(scheduled.some(t => t.includes('Midterm'))).toBe(true)
    expect(cancelAll).not.toHaveBeenCalled()
  })
})
