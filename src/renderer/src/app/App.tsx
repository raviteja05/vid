import React, { useEffect } from 'react'
import { AppLayout } from '../components/layout/AppLayout'
import { useNavigationStore } from '../stores/navigationStore'
import { applyTheme } from '../utils/theme'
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

  useEffect(() => {
    let active = true
    const loadTheme = async () => {
      try {
        if (!window.api?.app?.getSettings) return
        const result = await window.api.app.getSettings()
        if (active && result.success && result.data) {
          applyTheme(result.data.theme)
        }
      } catch (error) {
        console.error('Failed to load saved theme:', error)
      }
    }

    void loadTheme()
    return () => {
      active = false
    }
  }, [])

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
