import React from 'react'
import { Animated, Dimensions } from 'react-native'
import TestRenderer, { act, type ReactTestInstance } from 'react-test-renderer'
import type { Subject } from '../../../db/schema'
import { DAYS, DAY_FULL, DAY_LABELS } from '../../../db/schema'
import { useAppStore } from '../../../stores'
import TimetableV2Screen from '../TimetableV2Screen'
import HomeTimetableView from '../../home/HomeTimetableView'

const mockPush = jest.fn()
let mockSubjects: Subject[] = []

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
  useLocalSearchParams: () => ({}),
}))
// On device the scroll event is native-driven; Jest has no native module, so run it on the JS driver.
jest.mock('react-native/src/private/animated/NativeAnimatedHelper', () => {
  const actual = jest.requireActual<{ default: object }>('react-native/src/private/animated/NativeAnimatedHelper')
  return { __esModule: true, default: { ...actual.default, shouldUseNativeDriver: () => false } }
})
jest.mock('../../../db', () => ({ db: {} }))
jest.mock('../../../hooks/useSubjects', () => ({
  useSubjects: () => ({ data: mockSubjects }),
}))

const TIME_WIDTH = 46
const MIN_DAY_WIDTH = 94
const PHONE_WIDTH = 390

function subject(id: string, name: string, days: string, startTime = '09:00', endTime = '10:00'): Subject {
  return {
    id, name, days, startTime, endTime, teacher: null, room: null, color: '#6366F1',
    reminder: null, reminderIds: null, createdAt: new Date(0), updatedAt: new Date(0),
  } as Subject
}

function render(element: React.ReactElement) {
  let renderer!: TestRenderer.ReactTestRenderer
  act(() => { renderer = TestRenderer.create(element) })
  return renderer
}

// A Pressable renders as nested wrappers that all carry the same props; count each control once.
const byLabel = (root: ReactTestInstance, label: string) =>
  root.findAll(node => node.props.accessibilityLabel === label && typeof node.props.onPress === 'function'
    && !(node.parent && node.parent.props.accessibilityLabel === label && node.parent.props.onPress === node.props.onPress))
const labelsMatching = (root: ReactTestInstance, pattern: RegExp) => [...new Set(
  root.findAll(node => typeof node.props.accessibilityLabel === 'string' && pattern.test(node.props.accessibilityLabel))
    .map(node => node.props.accessibilityLabel as string),
)]
const press = (node: ReactTestInstance) => act(() => { node.props.onPress() })
const valueOf = (value: Animated.Value) => { let current = NaN; value.stopAnimation(v => { current = v }); return current }
const flat = (style: unknown): Record<string, any> => Object.assign({}, ...[style].flat(Infinity).filter(Boolean))
const headerButtons = (root: ReactTestInstance) =>
  DAYS.map(day => byLabel(root, DAY_FULL[day])[0]).filter(Boolean)
const horizontalScroller = (root: ReactTestInstance) =>
  root.findAll(node => node.props.horizontal === true && typeof node.props.onScroll === 'function')[0]

beforeEach(() => {
  mockPush.mockClear()
  mockSubjects = []
  jest.spyOn(Dimensions, 'get').mockReturnValue({ width: PHONE_WIDTH, height: 844, scale: 3, fontScale: 1 })
  act(() => { useAppStore.setState({ selectedDay: 'MON' }) })
})
afterEach(() => jest.restoreAllMocks())

// Both entry points must render an identical grid: Home embeds the same screen.
const screens = [
  ['standalone timetable', () => <TimetableV2Screen />],
  ['Home timetable', () => <HomeTimetableView />],
] as const

describe.each(screens)('%s – week view', (_name, element) => {
  test('renders all seven weekday headers with no subjects at all', () => {
    const { root } = render(element())
    DAYS.forEach(day => expect(byLabel(root, DAY_FULL[day])).toHaveLength(1))
    expect(DAYS.map(day => DAY_LABELS[day])).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'])
  })

  test('empty Saturday and Sunday columns are tappable, other days included', () => {
    const { root } = render(element())
    DAYS.forEach(day => expect(byLabel(root, `Add subject, ${DAY_FULL[day]} at 06:00`)).toHaveLength(1))
  })

  test('tapping an empty weekend cell passes the correct day and time', () => {
    const { root } = render(element())
    press(byLabel(root, 'Add subject, Saturday at 06:00')[0])
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/add-subject', params: { day: 'SAT', startTime: '06:00' } })
    press(byLabel(root, 'Add subject, Sunday at 14:15')[0])
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/add-subject', params: { day: 'SUN', startTime: '14:15' } })
    press(byLabel(root, 'Add subject, Monday at 09:00')[0])
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/add-subject', params: { day: 'MON', startTime: '09:00' } })
  })

  test('existing weekend entries render and open the edit screen', () => {
    mockSubjects = [subject('sat1', 'Chess club', 'SAT', '10:00', '11:00'), subject('sun1', 'Choir', 'SUN', '15:00', '16:30')]
    const { root } = render(element())
    const [sat] = byLabel(root, 'Edit Chess club, Saturday, 10:00–11:00')
    const [sun] = byLabel(root, 'Edit Choir, Sunday, 15:00–16:30')
    press(sat)
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/edit-subject', params: { id: 'sat1' } })
    press(sun)
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/edit-subject', params: { id: 'sun1' } })
  })

  test('a recurring subject appears in every selected day, weekend included', () => {
    mockSubjects = [subject('r1', 'Revision', 'MON, sat ,SUN')]
    const { root } = render(element())
    const edits = labelsMatching(root, /^Edit Revision,/)
    expect(edits.map(label => label.split(', ')[1])).toEqual(['Monday', 'Saturday', 'Sunday'])
  })

  test('a slot covered by a weekend entry is not offered for adding, but stays free on other days', () => {
    mockSubjects = [subject('sat1', 'Chess club', 'SAT', '10:00', '11:00')]
    const { root } = render(element())
    expect(byLabel(root, 'Add subject, Saturday at 10:00')).toHaveLength(0)
    expect(byLabel(root, 'Add subject, Saturday at 09:45')).toHaveLength(1)
    expect(byLabel(root, 'Add subject, Sunday at 10:00')).toHaveLength(1)
  })

  test('deleting the only weekend entry (data update) leaves the empty column tappable', () => {
    mockSubjects = [subject('sun1', 'Choir', 'SUN', '15:00', '16:00')]
    const view = render(element())
    expect(byLabel(view.root, 'Add subject, Sunday at 15:00')).toHaveLength(0)
    mockSubjects = []
    act(() => { view.update(element()) })
    expect(byLabel(view.root, 'Add subject, Sunday at 15:00')).toHaveLength(1)
  })

  test('columns keep their 94px width and the grid scrolls horizontally instead of squeezing', () => {
    const { root } = render(element())
    const scroller = horizontalScroller(root)
    expect(scroller.props.scrollEnabled).toBe(true)
    const canvas = flat(scroller.findAll(node => flat(node.props.style).width === TIME_WIDTH + MIN_DAY_WIDTH * 7)[0]?.props.style)
    expect(canvas.width).toBe(TIME_WIDTH + MIN_DAY_WIDTH * 7)
    headerButtons(root).forEach(button => expect(flat(button.props.style).width).toBe(MIN_DAY_WIDTH))
    expect(headerButtons(root)).toHaveLength(7)
  })

  test('weekday headers and body columns share the same width and order, so they stay aligned', () => {
    const { root } = render(element())
    const headerWidths = headerButtons(root).map(button => flat(button.props.style).width)
    // A body column is the parent of that day's first add-cell.
    const bodyWidths = DAYS.map(day => flat(byLabel(root, `Add subject, ${DAY_FULL[day]} at 06:00`)[0].parent!.props.style).width)
    expect(bodyWidths).toEqual(headerWidths)
    const order = (nodes: ReactTestInstance[]) => nodes.map(node => node.parent!.children.indexOf(node))
    expect(order(headerButtons(root))).toEqual([0, 1, 2, 3, 4, 5, 6].map(i => i + 1)) // after the pinned "Time" cell
  })

  test('the time column is pinned: header and body gutters follow the horizontal scroll offset', () => {
    const { root } = render(element())
    const gutters = root.findAll(node => {
      const transform = flat(node.props.style).transform
      return Array.isArray(transform) && transform[0]?.translateX instanceof Animated.Value && flat(node.props.style).width === TIME_WIDTH
    })
    // Header "Time" cell + hour labels column; host and composite nodes both match, so dedupe by style object.
    const translateXs = new Set(gutters.map(node => flat(node.props.style).transform[0].translateX))
    expect(gutters.length).toBeGreaterThanOrEqual(2)
    expect(translateXs.size).toBe(1)
    const [pinned] = [...translateXs] as Animated.Value[]
    expect(valueOf(pinned)).toBe(0)

    // Scroll from Monday to Sunday: the gutter is pushed by exactly the scroll offset.
    const scroller = horizontalScroller(root)
    const maxOffset = TIME_WIDTH + MIN_DAY_WIDTH * 7 - (PHONE_WIDTH - 24)
    act(() => { scroller.props.onScroll({ nativeEvent: { contentOffset: { x: maxOffset } } }) })
    expect(valueOf(pinned)).toBe(maxOffset)
    expect(flat(gutters[0].props.style).left).toBe(0)
    expect(flat(gutters[0].props.style).position).toBe('absolute')
  })
})

describe.each(screens)('%s – day view', (_name, element) => {
  const dayTabs = (root: ReactTestInstance) =>
    DAYS.flatMap(day => byLabel(root, DAY_FULL[day]).filter(node => node.props.accessibilityRole === 'tab'))
  const openDayView = (root: ReactTestInstance) => press(byLabel(root, 'Day')[0])

  test('the day selector lists all seven days including Saturday and Sunday', () => {
    const { root } = render(element())
    openDayView(root)
    expect(dayTabs(root).map(tab => tab.props.accessibilityLabel)).toEqual(DAYS.map(day => DAY_FULL[day]))
  })

  test('selecting Saturday or Sunday shows only that weekend column and passes it on add', () => {
    mockSubjects = [subject('sun1', 'Choir', 'SUN', '15:00', '16:00')]
    const { root } = render(element())
    openDayView(root)

    press(dayTabs(root).find(tab => tab.props.accessibilityLabel === 'Saturday')!)
    expect(useAppStore.getState().selectedDay).toBe('SAT')
    expect(byLabel(root, 'Add subject, Saturday at 08:00')).toHaveLength(1)
    expect(byLabel(root, 'Add subject, Sunday at 08:00')).toHaveLength(0)
    press(byLabel(root, 'Add subject, Saturday at 08:00')[0])
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/add-subject', params: { day: 'SAT', startTime: '08:00' } })

    press(dayTabs(root).find(tab => tab.props.accessibilityLabel === 'Sunday')!)
    expect(useAppStore.getState().selectedDay).toBe('SUN')
    expect(labelsMatching(root, /^Edit Choir,/)).toEqual(['Edit Choir, Sunday, 15:00–16:00'])
  })

  test('tapping a weekday header in week view jumps to that day', () => {
    const { root } = render(element())
    press(byLabel(root, 'Saturday')[0])
    expect(useAppStore.getState().selectedDay).toBe('SAT')
    expect(dayTabs(root)).toHaveLength(7)
  })
})

describe('Home and standalone screens behave consistently', () => {
  test('both render the same grid controls for the same data', () => {
    mockSubjects = [subject('sat1', 'Chess club', 'SAT', '10:00', '11:00'), subject('sun1', 'Choir', 'SUN')]
    const standalone = render(<TimetableV2Screen />).root
    const home = render(<HomeTimetableView />).root
    const gridLabels = (root: ReactTestInstance) => labelsMatching(root, /^(Add subject, |Edit )/)
    expect(gridLabels(home)).toEqual(gridLabels(standalone))
    expect(DAYS.map(day => byLabel(home, DAY_FULL[day]).length)).toEqual(DAYS.map(day => byLabel(standalone, DAY_FULL[day]).length))
  })

  test('only the standalone screen has the page title and floating add button', () => {
    const standalone = render(<TimetableV2Screen />).root
    const home = render(<HomeTimetableView />).root
    expect(byLabel(standalone, 'Add subject')).toHaveLength(1)
    expect(byLabel(home, 'Add subject')).toHaveLength(0)
    press(byLabel(standalone, 'Add subject')[0])
    expect(mockPush).toHaveBeenLastCalledWith('/add-subject')
  })
})
