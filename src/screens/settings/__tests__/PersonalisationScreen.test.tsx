import React from 'react'
import TestRenderer, { act, type ReactTestInstance } from 'react-test-renderer'
import { useAppStore, useSettingsStore } from '../../../stores'
import PersonalisationScreen from '../PersonalisationScreen'

const mockSetSetting = jest.fn(async (_key: string, _value: unknown) => undefined)

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn(), back: jest.fn() }) }))
jest.mock('../../../db', () => ({ db: {} }))
jest.mock('../../../services/settings.service', () => ({
  ...jest.requireActual('../../../services/settings.service'),
  setSetting: (key: string, value: unknown) => mockSetSetting(key, value),
}))

function render() {
  let renderer!: TestRenderer.ReactTestRenderer
  act(() => { renderer = TestRenderer.create(<PersonalisationScreen />) })
  return renderer.root
}
const option = (root: ReactTestInstance, label: string) =>
  root.findAll(n => n.props.accessibilityRole === 'radio' && n.props.accessibilityLabel === label && typeof n.props.onPress === 'function')[0]
const checked = (root: ReactTestInstance) =>
  ['Timetable', 'Today', 'Calendar'].filter(label => option(root, label).props.accessibilityState.checked)

beforeEach(() => {
  jest.clearAllMocks()
  act(() => {
    useSettingsStore.setState({ defaultTab: 'timetable' })
    useAppStore.setState({ homePane: null })
  })
})

describe('Personalisation → Home screen', () => {
  test('lists Timetable, Today and Calendar with descriptions; Timetable is selected by default', () => {
    const root = render()
    expect(['Timetable', 'Today', 'Calendar'].map(label => option(root, label).props.accessibilityHint)).toEqual([
      'Your weekly study schedule', 'Classes, tasks and upcoming exams', 'Your monthly academic calendar',
    ])
    expect(checked(root)).toEqual(['Timetable'])
  })

  test('options are mutually exclusive and apply immediately', () => {
    const root = render()
    act(() => { option(root, 'Today').props.onPress() })
    expect(useSettingsStore.getState().defaultTab).toBe('today')
    expect(checked(root)).toEqual(['Today'])
    act(() => { option(root, 'Calendar').props.onPress() })
    expect(checked(root)).toEqual(['Calendar'])
  })

  test('the choice is persisted through the existing settings storage', () => {
    const root = render()
    act(() => { option(root, 'Calendar').props.onPress() })
    expect(mockSetSetting).toHaveBeenCalledWith('defaultTab', 'calendar')
  })

  test('re-selecting the current option does not write again', () => {
    const root = render()
    act(() => { option(root, 'Timetable').props.onPress() })
    expect(mockSetSetting).not.toHaveBeenCalled()
  })

  test('a new preference replaces any temporary Home screen choice', () => {
    act(() => { useAppStore.setState({ homePane: 'calendar' }) })
    const root = render()
    act(() => { option(root, 'Today').props.onPress() })
    expect(useAppStore.getState().homePane).toBeNull()
  })
})
