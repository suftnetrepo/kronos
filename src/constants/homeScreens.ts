import type { PremiumIconName } from '../components/PremiumIcon'
import type { HomePane } from '../stores'

export const HOME_SCREENS: readonly {
  value: HomePane
  label: string
  description: string
  icon: PremiumIconName
}[] = [
  { value: 'timetable', label: 'Timetable', description: 'Your weekly study schedule', icon: 'clock' },
  { value: 'today', label: 'Today', description: 'Classes, tasks and upcoming exams', icon: 'home' },
  { value: 'calendar', label: 'Calendar', description: 'Your monthly academic calendar', icon: 'calendar' },
]
