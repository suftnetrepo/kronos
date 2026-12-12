import * as Notifications from 'expo-notifications'
import type { Subject } from '../../db/schema'
import { getSetting } from '../settings.service'
import {
  scheduleSubjectReminders,
  cancelSubjectReminders,
  cancelStoredSubjectReminders,
  storeReminderIds,
  getStoredReminderIds,
} from '../notificationService'

// In-memory stand-in for the subjects.reminder_ids column, keyed by subject id.
const mockStore = new Map<string, string | null>()

jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  getPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  requestPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  scheduleNotificationAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(async () => undefined),
  cancelAllScheduledNotificationsAsync: jest.fn(),
  getAllScheduledNotificationsAsync: jest.fn(async () => []),
  AndroidImportance: { HIGH: 4 },
  SchedulableTriggerInputTypes: { WEEKLY: 'weekly', DATE: 'date' },
}))
jest.mock('../settings.service', () => ({ getSetting: jest.fn() }))
jest.mock('drizzle-orm', () => ({ ...jest.requireActual('drizzle-orm'), eq: (_col: unknown, value: unknown) => value }))
jest.mock('../../db', () => ({
  db: {
    select: () => ({
      from: () => ({
        where: async (id: string) => (mockStore.has(id) ? [{ id, reminderIds: mockStore.get(id) }] : []),
      }),
    }),
    update: () => ({
      set: (values: { reminderIds: string }) => ({
        where: async (id: string) => { mockStore.set(id, values.reminderIds) },
      }),
    }),
  },
}))

const schedule = Notifications.scheduleNotificationAsync as jest.Mock
const cancel = Notifications.cancelScheduledNotificationAsync as jest.Mock

function subject(overrides: Partial<Subject>): Subject {
  return {
    id: 's1', name: 'Maths', teacher: null, room: null, color: '#6366F1',
    days: 'MON', startTime: '09:00', endTime: '10:00', reminder: 15, reminderIds: null,
    createdAt: new Date(0), updatedAt: new Date(0),
    ...overrides,
  } as Subject
}

/** Trigger of every notification scheduled so far, in order. */
const triggers = () => schedule.mock.calls.map(([arg]) => {
  const { weekday, hour, minute } = arg.trigger
  return { weekday, hour, minute }
})

beforeEach(() => {
  jest.clearAllMocks()
  mockStore.clear()
  let n = 0
  schedule.mockImplementation(async () => `notif-${++n}`)
  ;(getSetting as jest.Mock).mockResolvedValue(true)
})

// Expo weekday numbers: 1 = Sunday … 7 = Saturday.
describe('scheduleSubjectReminders', () => {
  test('same-day reminder fires before the class on the same weekday', async () => {
    const ids = await scheduleSubjectReminders(subject({ days: 'WED', startTime: '09:30', reminder: 15 }))
    expect(ids).toEqual(['notif-1'])
    expect(triggers()).toEqual([{ weekday: 4, hour: 9, minute: 15 }])
  })

  test('borrows an hour when the reminder crosses the hour boundary', async () => {
    await scheduleSubjectReminders(subject({ days: 'TUE', startTime: '09:10', reminder: 30 }))
    expect(triggers()).toEqual([{ weekday: 3, hour: 8, minute: 40 }])
  })

  test('Saturday and Sunday map to Expo weekdays 7 and 1', async () => {
    await scheduleSubjectReminders(subject({ days: 'SAT,SUN', startTime: '10:00', reminder: 10 }))
    expect(triggers()).toEqual([
      { weekday: 7, hour: 9, minute: 50 },
      { weekday: 1, hour: 9, minute: 50 },
    ])
  })

  test('Monday class just after midnight reminds on Sunday evening', async () => {
    await scheduleSubjectReminders(subject({ days: 'MON', startTime: '00:10', reminder: 30 }))
    expect(triggers()).toEqual([{ weekday: 1, hour: 23, minute: 40 }])
  })

  test('Monday early-morning reminder that stays on Monday is not shifted', async () => {
    await scheduleSubjectReminders(subject({ days: 'MON', startTime: '06:00', reminder: 30 }))
    expect(triggers()).toEqual([{ weekday: 2, hour: 5, minute: 30 }])
  })

  test('Sunday class just after midnight reminds on Saturday evening', async () => {
    await scheduleSubjectReminders(subject({ days: 'SUN', startTime: '00:05', reminder: 15 }))
    expect(triggers()).toEqual([{ weekday: 7, hour: 23, minute: 50 }])
  })

  test('reminders longer than 60 minutes subtract the full duration', async () => {
    await scheduleSubjectReminders(subject({ days: 'THU', startTime: '09:30', reminder: 90 }))
    expect(triggers()).toEqual([{ weekday: 5, hour: 8, minute: 0 }])
  })

  test('a reminder over 60 minutes can cross midnight into the previous day', async () => {
    await scheduleSubjectReminders(subject({ days: 'MON', startTime: '00:30', reminder: 120 }))
    expect(triggers()).toEqual([{ weekday: 1, hour: 22, minute: 30 }])
  })

  test('a reminder exactly at midnight stays on the class day', async () => {
    await scheduleSubjectReminders(subject({ days: 'FRI', startTime: '01:00', reminder: 60 }))
    expect(triggers()).toEqual([{ weekday: 6, hour: 0, minute: 0 }])
  })

  test('normalizes whitespace and lower-case day codes', async () => {
    const ids = await scheduleSubjectReminders(subject({ days: ' mon , sat,  sun ', startTime: '12:00', reminder: 15 }))
    expect(ids).toHaveLength(3)
    expect(triggers().map(t => t.weekday)).toEqual([2, 7, 1])
  })

  test('ignores empty entries from stray commas', async () => {
    const ids = await scheduleSubjectReminders(subject({ days: 'MON,,FRI,', startTime: '12:00', reminder: 15 }))
    expect(ids).toHaveLength(2)
    expect(triggers().map(t => t.weekday)).toEqual([2, 6])
  })

  test('schedules nothing without a reminder, when disabled, or without permission', async () => {
    expect(await scheduleSubjectReminders(subject({ reminder: null }))).toEqual([])
    ;(getSetting as jest.Mock).mockResolvedValueOnce(false)
    expect(await scheduleSubjectReminders(subject({}))).toEqual([])
    ;(Notifications.getPermissionsAsync as jest.Mock).mockResolvedValueOnce({ status: 'denied' })
    expect(await scheduleSubjectReminders(subject({}))).toEqual([])
    expect(schedule).not.toHaveBeenCalled()
  })
})

describe('editing and deleting subjects with scheduled reminders', () => {
  test('stored reminder ids round-trip through the subject row', async () => {
    mockStore.set('s1', null)
    await storeReminderIds('s1', ['a', 'b'])
    expect(await getStoredReminderIds('s1')).toEqual(['a', 'b'])
  })

  test('editing cancels the old reminders then stores the newly scheduled ones', async () => {
    const original = subject({ days: 'SAT', startTime: '10:00', reminder: 15 })
    mockStore.set('s1', null)
    await storeReminderIds('s1', await scheduleSubjectReminders(original))
    expect(await getStoredReminderIds('s1')).toEqual(['notif-1'])

    // Edit flow: cancel stored ids, save, reschedule, store the new ids.
    await cancelStoredSubjectReminders('s1')
    expect(cancel).toHaveBeenCalledTimes(1)
    expect(cancel).toHaveBeenCalledWith('notif-1')

    const edited = subject({ days: 'SAT,SUN', startTime: '11:00', reminder: 30 })
    await storeReminderIds('s1', await scheduleSubjectReminders(edited))
    expect(await getStoredReminderIds('s1')).toEqual(['notif-2', 'notif-3'])
    expect(triggers().slice(1)).toEqual([
      { weekday: 7, hour: 10, minute: 30 },
      { weekday: 1, hour: 10, minute: 30 },
    ])
  })

  test('turning the reminder off clears the stored ids', async () => {
    mockStore.set('s1', JSON.stringify(['notif-1']))
    await cancelStoredSubjectReminders('s1')
    await storeReminderIds('s1', [])
    expect(cancel).toHaveBeenCalledWith('notif-1')
    expect(await getStoredReminderIds('s1')).toEqual([])
  })

  test('deleting cancels every stored reminder, including weekend ones', async () => {
    mockStore.set('s1', JSON.stringify(['n-sat', 'n-sun', 'n-mon']))
    await cancelStoredSubjectReminders('s1')
    expect(cancel.mock.calls.map(c => c[0]).sort()).toEqual(['n-mon', 'n-sat', 'n-sun'])
  })

  test('deleting a subject with no reminders cancels nothing', async () => {
    mockStore.set('s1', null)
    await cancelStoredSubjectReminders('s1')
    await cancelStoredSubjectReminders('missing')
    expect(cancel).not.toHaveBeenCalled()
  })

  test('one failed cancellation does not stop the others', async () => {
    cancel.mockRejectedValueOnce(new Error('gone'))
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined)
    await cancelSubjectReminders(['a', 'b'])
    expect(cancel).toHaveBeenCalledTimes(2)
    warn.mockRestore()
  })
})
