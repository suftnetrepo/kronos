import React from 'react'
import TestRenderer, { act, type ReactTestInstance } from 'react-test-renderer'
import { useAppStore, useSettingsStore } from '../../stores'
import { FloatingTabBar } from '../FloatingTabBar'

const mockPush = jest.fn()

jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }))
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(), selectionAsync: jest.fn(), ImpactFeedbackStyle: { Medium: 'm', Heavy: 'h' },
}))
jest.mock('react-native-safe-area-context', () => ({ ...jest.requireActual('react-native-safe-area-context'), useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../db', () => ({ db: {} }))

const routes = ['index', 'tasks', 'exams', 'settings'].map(name => ({ key: `${name}-k`, name }))
const navigate = jest.fn()

function render(activeIndex = 0) {
  let renderer!: TestRenderer.ReactTestRenderer
  act(() => { renderer = TestRenderer.create(<FloatingTabBar state={{ routes, index: activeIndex }} navigation={{ navigate }} />) })
  return renderer.root
}
const byLabel = (root: ReactTestInstance, label: string) =>
  root.findAll(n => n.props.accessibilityLabel === label || (n.props.children === label && typeof n.props.onPress === 'function'))
const fab = (root: ReactTestInstance, label: string) => byLabel(root, label).find(n => typeof n.props.onPress === 'function')!
const homeTab = (root: ReactTestInstance) =>
  root.findAll(n => typeof n.props.onPress === 'function' && n.findAll(c => c.props.children === 'Home').length > 0)[0]

beforeEach(() => {
  jest.clearAllMocks()
  act(() => {
    useSettingsStore.setState({ defaultTab: 'timetable' })
    useAppStore.setState({ homePane: null })
  })
})

describe('bottom navigation', () => {
  test('keeps Home | Tasks | FAB | Exams | Settings with a single FAB', () => {
    const root = render()
    ;['Home', 'Tasks', 'Exams', 'Settings'].forEach(label => expect(homeTab(root) && root.findAll(n => n.props.children === label).length).toBeGreaterThan(0))
    const fabs = root.findAll(n => typeof n.props.onPress === 'function' && /^(Add subject|Add task|Add exam|Quick Add)$/.test(n.props.accessibilityLabel ?? ''))
    expect(new Set(fabs.map(n => n.props.onPress)).size).toBe(1)
  })

  test('on the Timetable the FAB adds a subject; long press opens Quick Add', () => {
    const root = render()
    act(() => { fab(root, 'Add subject').props.onPress() })
    expect(mockPush).toHaveBeenLastCalledWith('/add-subject')
    act(() => { fab(root, 'Add subject').props.onLongPress() })
    expect(mockPush).toHaveBeenLastCalledWith('/quick-add')
  })

  test.each(['today', 'calendar'] as const)('on %s the FAB opens Quick Add', pane => {
    act(() => { useSettingsStore.setState({ defaultTab: pane }) })
    const root = render()
    act(() => { fab(root, 'Quick Add').props.onPress() })
    expect(mockPush).toHaveBeenLastCalledWith('/quick-add')
  })

  test('the FAB follows a temporary Home screen choice', () => {
    act(() => { useAppStore.setState({ homePane: 'calendar' }) })
    const root = render()
    expect(byLabel(root, 'Add subject').length).toBe(0)
    expect(byLabel(root, 'Quick Add').length).toBeGreaterThan(0)
  })

  test('on Tasks the FAB adds a task; long press opens Quick Add', () => {
    const root = render(1)
    expect(byLabel(root, 'Add subject').length).toBe(0)
    act(() => { fab(root, 'Add task').props.onPress() })
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/new-task', params: { type: 'task' } })
    act(() => { fab(root, 'Add task').props.onLongPress() })
    expect(mockPush).toHaveBeenLastCalledWith('/quick-add')
  })

  test('on Exams the FAB adds an exam; long press opens Quick Add', () => {
    const root = render(2)
    act(() => { fab(root, 'Add exam').props.onPress() })
    expect(mockPush).toHaveBeenLastCalledWith('/add-exam')
    act(() => { fab(root, 'Add exam').props.onLongPress() })
    expect(mockPush).toHaveBeenLastCalledWith('/quick-add')
  })

  test('on Settings the FAB opens Quick Add', () => {
    const root = render(3)
    act(() => { fab(root, 'Quick Add').props.onPress() })
    expect(mockPush).toHaveBeenLastCalledWith('/quick-add')
  })

  test('selecting Home returns to the saved preference', () => {
    act(() => { useAppStore.setState({ homePane: 'calendar' }) })
    const root = render()
    act(() => { homeTab(root).props.onPress() })
    expect(useAppStore.getState().homePane).toBeNull()
    expect(navigate).toHaveBeenCalledWith('index')
    expect(useSettingsStore.getState().defaultTab).toBe('timetable')
  })
})
