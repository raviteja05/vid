import React from 'react'
import { PlayCircle, FolderPlus, Clock, BookOpen, Award, ArrowUpRight } from 'lucide-react'
import { useNavigationStore } from '../../stores/navigationStore'

export const DashboardView: React.FC = () => {
  const setCurrentTab = useNavigationStore((s) => s.setCurrentTab)

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-purple-900/60 via-indigo-900/40 to-slate-900 border border-purple-500/20 p-8 shadow-xl">
        <div className="relative z-10 max-w-2xl space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-500/20 text-purple-300 text-xs font-semibold">
            <span>Phase 1 Initialized</span>
          </div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight">
            Personal Learning Hub
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Your self-hosted, offline-first study suite. Organize video courses, track exact watch
            progress, build adaptive study schedules, and master your learning path.
          </p>
          <div className="flex items-center gap-3 pt-2">
            <button
              onClick={() => setCurrentTab('courses')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold shadow-lg shadow-purple-600/30 transition-all"
            >
              <FolderPlus className="w-4 h-4" />
              <span>Import First Course</span>
            </button>
            <button
              onClick={() => setCurrentTab('settings')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition-all"
            >
              <span>View System Settings</span>
            </button>
          </div>
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-400 font-medium">Active Courses</p>
            <h3 className="text-2xl font-bold text-white mt-1">0</h3>
          </div>
          <div className="w-10 h-10 rounded-lg bg-indigo-500/10 text-indigo-400 flex items-center justify-center">
            <BookOpen className="w-5 h-5" />
          </div>
        </div>

        <div className="p-5 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-400 font-medium">Learning Time</p>
            <h3 className="text-2xl font-bold text-white mt-1">0.0 hrs</h3>
          </div>
          <div className="w-10 h-10 rounded-lg bg-purple-500/10 text-purple-400 flex items-center justify-center">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="p-5 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-400 font-medium">Completed Lessons</p>
            <h3 className="text-2xl font-bold text-white mt-1">0</h3>
          </div>
          <div className="w-10 h-10 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
            <PlayCircle className="w-5 h-5" />
          </div>
        </div>

        <div className="p-5 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-400 font-medium">Total XP</p>
            <h3 className="text-2xl font-bold text-white mt-1">0</h3>
          </div>
          <div className="w-10 h-10 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center">
            <Award className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Continue Learning & Next Session Placeholder */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-xl bg-slate-900/70 border border-slate-800 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-200">Continue Learning</h2>
            <button
              onClick={() => setCurrentTab('courses')}
              className="text-xs text-purple-400 hover:text-purple-300 inline-flex items-center gap-1 font-medium"
            >
              <span>View all courses</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="py-12 flex flex-col items-center justify-center text-center space-y-3 border border-dashed border-slate-800 rounded-lg bg-slate-950/40">
            <PlayCircle className="w-10 h-10 text-slate-600" />
            <div className="space-y-1">
              <p className="text-xs font-medium text-slate-300">No active course in progress</p>
              <p className="text-[11px] text-slate-500 max-w-sm">
                Import a folder containing your course videos to resume right where you left off.
              </p>
            </div>
            <button
              onClick={() => setCurrentTab('courses')}
              className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition-colors"
            >
              Go to Courses
            </button>
          </div>
        </div>

        <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-6 space-y-4">
          <h2 className="text-sm font-semibold text-slate-200">Today's Schedule</h2>
          <div className="py-12 flex flex-col items-center justify-center text-center space-y-2 border border-dashed border-slate-800 rounded-lg bg-slate-950/40">
            <Clock className="w-8 h-8 text-slate-600" />
            <p className="text-xs text-slate-400">No study sessions scheduled today</p>
            <p className="text-[11px] text-slate-500">Configure your study plan in Calendar</p>
          </div>
        </div>
      </div>
    </div>
  )
}
