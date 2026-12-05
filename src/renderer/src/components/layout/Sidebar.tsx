import React from 'react'
import {
  LayoutDashboard,
  BookOpen,
  PlayCircle,
  Calendar,
  CheckSquare,
  BarChart3,
  Trophy,
  Settings,
  GraduationCap,
} from 'lucide-react'
import { useNavigationStore, type NavTab } from '../../stores/navigationStore'

interface NavItem {
  id: NavTab
  label: string
  icon: React.ComponentType<{ className?: string }>
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'courses', label: 'My Courses', icon: BookOpen },
  { id: 'player', label: 'Learning Player', icon: PlayCircle },
  { id: 'calendar', label: 'Learning Calendar', icon: Calendar },
  { id: 'practice', label: 'Practice & Assignments', icon: CheckSquare },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'rewards', label: 'Achievements', icon: Trophy },
  { id: 'settings', label: 'Settings', icon: Settings },
]

export const Sidebar: React.FC = () => {
  const currentTab = useNavigationStore((s) => s.currentTab)
  const setCurrentTab = useNavigationStore((s) => s.setCurrentTab)

  return (
    <aside className="w-64 bg-slate-900 border-r border-slate-800 flex flex-col h-full select-none">
      {/* Brand Header */}
      <div className="h-14 px-6 border-b border-slate-800 flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-purple-600 to-indigo-500 flex items-center justify-center text-white shadow-lg shadow-purple-500/25">
          <GraduationCap className="w-5 h-5" />
        </div>
        <div className="flex flex-col">
          <span className="font-bold text-sm tracking-wide text-slate-100">Learning Hub</span>
          <span className="text-[10px] uppercase font-semibold text-purple-400 tracking-wider">
            Personal Edition
          </span>
        </div>
      </div>

      {/* Nav List */}
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const isActive = currentTab === item.id

          return (
            <button
              key={item.id}
              onClick={() => setCurrentTab(item.id)}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-xs font-medium transition-all ${
                isActive
                  ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
              <span>{item.label}</span>
            </button>
          )
        })}
      </nav>

      {/* Footer Info */}
      <div className="p-4 border-t border-slate-800/80 text-[11px] text-slate-500 text-center">
        Offline Desktop Learning
      </div>
    </aside>
  )
}
