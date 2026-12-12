import React from 'react'
import TestRenderer, { act, type ReactTestInstance } from 'react-test-renderer'
import { EditSubjectSheet } from '../EditSubjectSheet'

const mockRemove = jest.fn()
const mockConfirm = jest.fn()
const mockCancelStored = jest.fn()
const mockBack = jest.fn()
const order: string[] = []

jest.mock('fluent-styles', () => ({
  ...jest.requireActual('fluent-styles'),
  dialogueService: { confirm: (...a: unknown[]) => mockConfirm(...a) },
  loaderService: { show: jest.fn(() => 'loader'), hide: jest.fn() },
  toastService: { success: jest.fn(), error: jest.fn() },
}))
jest.mock('expo-router', () => ({ router: { back: () => mockBack() } }))
jest.mock('../../../db', () => ({ db: {} }))
jest.mock('../../../hooks', () => ({ useSubjects: () => ({ update: jest.fn(), remove: mockRemove }) }))
jest.mock('../../../services/subjectService', () => ({
  subjectService: {
    getById: jest.fn(async () => ({
      id: 's1', name: 'Chem', teacher: null, room: null, color: '#4F46E5', days: 'SUN',
      startTime: '09:00', endTime: '10:00', reminder: 15,
    })),
  },
}))
jest.mock('../../../services/notificationService', () => ({
  scheduleSubjectReminders: jest.fn(async () => []),
  cancelStoredSubjectReminders: (...a: unknown[]) => mockCancelStored(...a),
  requestNotificationPermission: jest.fn(async () => true),
  storeReminderIds: jest.fn(),
}))

async function renderLoaded() {
  let r!: TestRenderer.ReactTestRenderer
  await act(async () => { r = TestRenderer.create(<EditSubjectSheet subjectId="s1" />) })
  return r.root
}
const deleteButton = (root: ReactTestInstance) =>
  root.findAll(n => n.props.accessibilityLabel === 'Delete subject' && typeof n.props.onPress === 'function')[0]

beforeEach(() => {
  order.length = 0
  mockRemove.mockReset().mockImplementation(async () => { order.push('remove') })
  mockCancelStored.mockReset().mockImplementation(async () => { order.push('cancel') })
  mockConfirm.mockReset()
  mockBack.mockReset()
})

describe('deleting a subject', () => {
  test('asks for confirmation, cancels its reminders, then deletes and leaves the screen', async () => {
    mockConfirm.mockResolvedValue(true)
    const root = await renderLoaded()
    await act(async () => { await deleteButton(root).props.onPress() })
    expect(mockConfirm).toHaveBeenCalledWith(expect.objectContaining({ destructive: true }))
    expect(mockCancelStored).toHaveBeenCalledWith('s1')
    expect(mockRemove).toHaveBeenCalledWith('s1')
    expect(order).toEqual(['cancel', 'remove'])
    expect(mockBack).toHaveBeenCalled()
  })

  test('declining the confirmation leaves the subject and its reminders untouched', async () => {
    mockConfirm.mockResolvedValue(false)
    const root = await renderLoaded()
    await act(async () => { await deleteButton(root).props.onPress() })
    expect(mockCancelStored).not.toHaveBeenCalled()
    expect(mockRemove).not.toHaveBeenCalled()
    expect(mockBack).not.toHaveBeenCalled()
  })
})
