import React from 'react'
import TestRenderer, { act, type ReactTestInstance } from 'react-test-renderer'
import { AddSubjectSheet } from '../AddSubjectSheet'

const mockCreate = jest.fn()
let mockParams: { day?: string; startTime?: string } = {}

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn() },
  useLocalSearchParams: () => mockParams,
}))
jest.mock('../../../db', () => ({ db: {} }))
jest.mock('../../../hooks', () => ({
  useSubjects: () => ({ data: [], create: mockCreate }),
}))
jest.mock('../../../hooks/usePremium', () => ({
  usePremium: () => ({ canAddSubject: () => true, limits: { SUBJECTS: 99 } }),
}))
jest.mock('../../../services/notificationService', () => ({
  scheduleSubjectReminders: jest.fn(async () => []),
  requestNotificationPermission: jest.fn(async () => true),
  storeReminderIds: jest.fn(),
}))

function render() {
  let renderer!: TestRenderer.ReactTestRenderer
  act(() => { renderer = TestRenderer.create(<AddSubjectSheet />) })
  return renderer.root
}

/** Outermost pressable whose visible text is exactly `label`. */
function pressableLabelled(root: ReactTestInstance, label: string) {
  const matches = root.findAll(node => typeof node.props.onPress === 'function'
    && node.findAll(child => child.children.length === 1 && child.children[0] === label).length > 0)
  return matches[0]
}

async function fillNameAndSave(root: ReactTestInstance) {
  const input = root.findAll(node => node.props.placeholder === 'e.g. Mathematics' && typeof node.props.onChangeText === 'function')[0]
  act(() => { input.props.onChangeText('Weekend lab') })
  await act(async () => { await pressableLabelled(root, 'Save').props.onPress() })
}

beforeEach(() => {
  jest.useFakeTimers()
  mockCreate.mockReset()
  mockCreate.mockResolvedValue({ id: 'new', days: '', startTime: '' })
  mockParams = {}
})

afterEach(() => { act(() => { jest.runOnlyPendingTimers() }); jest.useRealTimers() })

describe('creating weekend entries from the timetable', () => {
  test('an empty Saturday cell opens the form with Saturday and that time preselected', async () => {
    mockParams = { day: 'SAT', startTime: '08:00' }
    const root = render()
    await fillNameAndSave(root)
    expect(mockCreate).toHaveBeenCalledWith(expect.objectContaining({ days: 'SAT', startTime: '08:00', endTime: '09:00' }))
  })

  test('an empty Sunday cell opens the form with Sunday preselected', async () => {
    mockParams = { day: 'SUN', startTime: '14:15' }
    const root = render()
    await fillNameAndSave(root)
    expect(mockCreate).toHaveBeenCalledWith(expect.objectContaining({ days: 'SUN', startTime: '14:15', endTime: '15:15' }))
  })

  test('Saturday and Sunday can both be chosen for a recurring entry', async () => {
    mockParams = { day: 'SAT', startTime: '10:00' }
    const root = render()
    act(() => { pressableLabelled(root, 'Sun').props.onPress() })
    await fillNameAndSave(root)
    expect(mockCreate).toHaveBeenCalledWith(expect.objectContaining({ days: 'SAT,SUN' }))
  })
})
