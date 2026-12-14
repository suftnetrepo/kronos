import React from 'react'
import { actionSheetService } from 'fluent-styles'
import TestRenderer, { act, type ReactTestInstance } from 'react-test-renderer'
import { useAppStore, useSettingsStore } from '../../../stores'
import HomePlanningScreen from '../HomePlanningScreen'

const mockSetSetting = jest.fn(async () => undefined)

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
  useLocalSearchParams: () => ({}),
}))
jest.mock('../../../db', () => ({ db: {} }))
jest.mock('../../../services/settings.service', () => ({
  ...jest.requireActual('../../../services/settings.service'),
  setSetting: (...args: unknown[]) => mockSetSetting(...(args as [])),
}))
jest.mock('../../../hooks/useSubjects', () => ({ useSubjects: () => ({ data: [] }) }))
jest.mock('../TodayScreen', () => {
  const { Text } = jest.requireActual('react-native')
  return { __esModule: true, default: () => <Text>TODAY_SCREEN</Text> }
})
jest.mock('../../calendar/CalendarScreen', () => {
  const { Text } = jest.requireActual('react-native')
  return { __esModule: true, default: () => <Text>CALENDAR_SCREEN</Text> }
})
jest.mock('fluent-styles', () => ({
  ...jest.requireActual('fluent-styles'),
  actionSheetService: { present: jest.fn(() => 7), dismiss: jest.fn() },
}))

const present = actionSheetService.present as jest.Mock

function render() {
  let renderer!: TestRenderer.ReactTestRenderer
  act(() => { renderer = TestRenderer.create(<HomePlanningScreen />) })
  return renderer
}
const texts = (root: ReactTestInstance) => root.findAll(n => String(n.type) === 'Text')
  .flatMap(n => n.children.filter((c): c is string => typeof c === 'string'))
const control = (root: ReactTestInstance, label: string) => root.findAll(n => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function')[0]
const setPreference = (defaultTab: 'today' | 'timetable' | 'calendar') => act(() => { useSettingsStore.setState({ defaultTab }) })

beforeEach(() => {
  jest.clearAllMocks()
  act(() => { useAppStore.setState({ homePane: null }) })
  setPreference('timetable')
})

describe('Home screen', () => {
  test('Timetable is the default and shows a compact header with all seven days', () => {
    const { root } = render()
    const all = texts(root)
    expect(all).toContain('Timetable')
    expect(all).not.toContain('TODAY_SCREEN')
    expect(all).not.toContain('CALENDAR_SCREEN')
    ;['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
      .forEach(day => expect(control(root, day)).toBeDefined())
  })

  test('the Today / Timetable / Calendar selector and Quick Add text action are gone', () => {
    const { root } = render()
    const tabs = root.findAll(n => n.props.accessibilityRole === 'tab').map(n => n.props.accessibilityLabel)
    expect(tabs).not.toContain('Today')
    expect(tabs).not.toContain('Calendar')
    expect(texts(root)).not.toContain('Quick Add')
    expect(texts(root).join(' ')).not.toMatch(/Good (morning|afternoon|evening)|Stay focused/)
    // The Day / Week selector of the timetable is retained.
    expect(control(root, 'Day')).toBeDefined()
    expect(control(root, 'Week')).toBeDefined()
  })

  test('only the Home screen from the preference is shown: Today keeps its greeting', () => {
    setPreference('today')
    const { root } = render()
    expect(texts(root)).toContain('TODAY_SCREEN')
    expect(texts(root)).toContain("Stay focused. You've got this!")
    expect(control(root, 'Week')).toBeUndefined()
  })

  test('Calendar preference shows the Calendar with a compact header', () => {
    setPreference('calendar')
    const { root } = render()
    expect(texts(root)).toEqual(expect.arrayContaining(['Calendar', 'CALENDAR_SCREEN']))
    expect(texts(root)).not.toContain('TODAY_SCREEN')
  })

  test('changing the preference applies immediately', () => {
    const view = render()
    expect(texts(view.root)).not.toContain('CALENDAR_SCREEN')
    setPreference('calendar')
    expect(texts(view.root)).toContain('CALENDAR_SCREEN')
  })
})

describe('temporary screen switching', () => {
  const openMenu = (root: ReactTestInstance) => {
    act(() => { control(root, 'Switch Home screen').props.onPress() })
    expect(present).toHaveBeenCalledTimes(1)
    let menu!: TestRenderer.ReactTestRenderer
    act(() => { menu = TestRenderer.create(present.mock.calls[0][0]) })
    return menu.root
  }

  test('the menu offers Timetable, Today and Calendar', () => {
    const { root } = render()
    const menu = openMenu(root)
    ;['Timetable', 'Today', 'Calendar'].forEach(label => expect(control(menu, label)).toBeDefined())
    expect(control(menu, 'Timetable').props.accessibilityState.selected).toBe(true)
  })

  test('picking a screen opens it without changing the saved preference', () => {
    const { root } = render()
    const menu = openMenu(root)
    act(() => { control(menu, 'Calendar').props.onPress() })
    expect(actionSheetService.dismiss).toHaveBeenCalledWith(7)
    expect(texts(root)).toContain('CALENDAR_SCREEN')
    expect(useSettingsStore.getState().defaultTab).toBe('timetable')
    expect(mockSetSetting).not.toHaveBeenCalled()
  })

  test('Today can be opened temporarily from the Timetable', () => {
    const { root } = render()
    const menu = openMenu(root)
    act(() => { control(menu, 'Today').props.onPress() })
    expect(texts(root)).toContain('TODAY_SCREEN')
    expect(useSettingsStore.getState().defaultTab).toBe('timetable')
  })
})
