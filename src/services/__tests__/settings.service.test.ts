import { getAllSettings, normalizeDefaultTab } from '../settings.service'

let mockRow: Record<string, unknown> | undefined

jest.mock('../../db', () => ({
  db: {
    select: () => ({ from: () => ({ where: () => ({ limit: async () => (mockRow ? [mockRow] : []) }) }) }),
    insert: () => ({ values: async () => undefined }),
  },
}))

const row = (defaultTab: unknown) => ({
  id: 'singleton', lockEnabled: false, biometricEnabled: false, remindersEnabled: true, defaultTab, downloadedExportPath: null,
})

describe('Home screen preference defaults', () => {
  test.each([
    ['index', 'timetable'], // column default: the user never chose
    ['homework', 'timetable'], // legacy value from older builds
    ['exams', 'timetable'],
    ['', 'timetable'],
    [null, 'timetable'],
    [undefined, 'timetable'],
    ['garbage', 'timetable'],
  ])('%p falls back to the Timetable default', (stored, expected) => {
    expect(normalizeDefaultTab(stored)).toBe(expected)
  })

  test.each(['timetable', 'today', 'calendar'] as const)('an explicit %s choice is kept', choice => {
    expect(normalizeDefaultTab(choice)).toBe(choice)
  })

  test('existing user who never chose gets Timetable; one who chose Today keeps Today', async () => {
    mockRow = row('index')
    expect((await getAllSettings()).defaultTab).toBe('timetable')
    mockRow = row('today')
    expect((await getAllSettings()).defaultTab).toBe('today')
    mockRow = row('calendar')
    expect((await getAllSettings()).defaultTab).toBe('calendar')
  })

  test('a brand new install defaults to Timetable', async () => {
    mockRow = undefined
    expect((await getAllSettings()).defaultTab).toBe('timetable')
  })
})
