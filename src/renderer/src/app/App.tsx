import React from 'react'
import { AppLayout } from '../components/layout/AppLayout'
import { useNavigationStore } from '../stores/navigationStore'
import { DashboardView } from '../features/dashboard/DashboardView'
import { CoursesView } from '../features/courses/CoursesView'
import { PlayerView } from '../features/player/PlayerView'
import { CalendarView } from '../features/calendar/CalendarView'
import { PracticeView } from '../features/practice/PracticeView'
import { AnalyticsView } from '../features/analytics/AnalyticsView'
import { RewardsView } from '../features/rewards/RewardsView'
import { SettingsView } from '../features/settings/SettingsView'

export const App: React.FC = () => {
  const currentTab = useNavigationStore((s) => s.currentTab)

  const renderContent = () => {
    switch (currentTab) {
      case 'dashboard':
        return <DashboardView />
      case 'courses':
        return <CoursesView />
      case 'player':
        return <PlayerView />
      case 'calendar':
        return <CalendarView />
      case 'practice':
        return <PracticeView />
      case 'analytics':
        return <AnalyticsView />
      case 'rewards':
        return <RewardsView />
      case 'settings':
        return <SettingsView />
      default:
        return <DashboardView />
    }
  }

  return <AppLayout>{renderContent()}</AppLayout>
}
