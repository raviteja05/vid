import React, { useEffect, useState } from 'react'
import {
  PlayCircle,
  FolderPlus,
  Clock,
  BookOpen,
  CheckCircle2,
  ArrowUpRight,
  TrendingUp,
  RotateCcw,
  Sparkles,
  AlertTriangle,
  Calendar,
} from 'lucide-react'
import { useNavigationStore } from '../../stores/navigationStore'
import type { DashboardOverview, SchedulePlanStatus } from '../../../../shared/types'

function formatSecondsToHrsMins(seconds: number): string {
  if (!seconds || seconds <= 0) return '0h 0m'
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  if (hours > 0) {
    return `${hours}h ${minutes}m`
  }
  return `${minutes}m`
}

function formatDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return '00:00'
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

function formatRelativeTime(dateString: string): string {
  try {
    const date = new Date(dateString)
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffMins = Math.floor(diffMs / 60000)
    const diffHours = Math.floor(diffMins / 60)
    const diffDays = Math.floor(diffHours / 24)

    if (diffMins < 1) return 'Just now'
    if (diffMins < 60) return `${diffMins}m ago`
    if (diffHours < 24) return `${diffHours}h ago`
    if (diffDays === 1) return 'Yesterday'
    if (diffDays < 7) return `${diffDays}d ago`
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  } catch {
    return dateString
  }
}

export const DashboardView: React.FC = () => {
  const setCurrentTab = useNavigationStore((s) => s.setCurrentTab)
  const openPlayer = useNavigationStore((s) => s.openPlayer)

  const [overview, setOverview] = useState<DashboardOverview | null>(null)
  const [planStatus, setPlanStatus] = useState<SchedulePlanStatus | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let mounted = true

    async function loadDashboard() {
      try {
        const promises: Promise<any>[] = []
        if (window.api && window.api.stats) {
          promises.push(window.api.stats.getDashboard())
        }
        if (window.api && window.api.calendar) {
          promises.push(window.api.calendar.getPlanStatus())
        }

        const [statsRes, planRes] = await Promise.all(promises)
        if (mounted) {
          if (statsRes?.success && statsRes.data) {
            setOverview(statsRes.data)
          }
          if (planRes?.success && planRes.data) {
            setPlanStatus(planRes.data)
          }
        }
      } catch (err) {
        console.error('Failed to load dashboard stats:', err)
      } finally {
        if (mounted) setLoading(false)
      }
    }

    loadDashboard()

    return () => {
      mounted = false
    }
  }, [])

  const metrics = overview?.metrics ?? {
    activeCourses: 0,
    totalWatchedSeconds: 0,
    completedLessons: 0,
    totalLessons: 0,
    overallCompletionPercentage: 0,
  }

  const continueItem = overview?.continueLearning
  const recentActivity = overview?.recentActivity ?? []

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-purple-900/60 via-indigo-900/40 to-slate-900 border border-purple-500/20 p-8 shadow-xl">
        <div className="relative z-10 max-w-2xl space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-500/20 text-purple-300 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Learning Dashboard</span>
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
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold shadow-lg shadow-purple-600/30 transition-all cursor-pointer"
            >
              <FolderPlus className="w-4 h-4" />
              <span>Import Course</span>
            </button>
            <button
              onClick={() => setCurrentTab('settings')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition-all cursor-pointer"
            >
              <span>View System Settings</span>
            </button>
          </div>
        </div>
      </div>

      {/* Learning Debt / Behind Alert Banner */}
      {planStatus && planStatus.status === 'BEHIND' && planStatus.learningDebtMinutes > 0 && (
        <div
          data-testid="dashboard-debt-alert"
          className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg"
        >
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-rose-500/20 flex items-center justify-center text-rose-400 shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-rose-300">
                You have {planStatus.learningDebtMinutes} minutes ({planStatus.learningDebtHours} hrs) of Learning Debt
              </h4>
              <p className="text-[11px] text-slate-400">
                Missed sessions detected in active plan &quot;{planStatus.planTitle}&quot;. Use the auto-rescheduler to recover without overloading.
              </p>
            </div>
          </div>
          <button
            onClick={() => setCurrentTab('calendar')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold shadow-md transition-all self-start sm:self-center cursor-pointer shrink-0"
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Open Calendar Rescheduler</span>
          </button>
        </div>
      )}

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {/* Active Courses */}
        <div className="p-5 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-400 font-medium">Active Courses</p>
            <h3 className="text-2xl font-bold text-white mt-1">
              {loading ? '...' : metrics.activeCourses}
            </h3>
          </div>
          <div className="w-10 h-10 rounded-lg bg-indigo-500/10 text-indigo-400 flex items-center justify-center">
            <BookOpen className="w-5 h-5" />
          </div>
        </div>

        {/* Learning Time */}
        <div className="p-5 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-400 font-medium">Learning Time</p>
            <h3 className="text-2xl font-bold text-white mt-1">
              {loading ? '...' : formatSecondsToHrsMins(metrics.totalWatchedSeconds)}
            </h3>
          </div>
          <div className="w-10 h-10 rounded-lg bg-purple-500/10 text-purple-400 flex items-center justify-center">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        {/* Completed Lessons */}
        <div className="p-5 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-400 font-medium">Completed Lessons</p>
            <h3 className="text-2xl font-bold text-white mt-1">
              {loading ? '...' : `${metrics.completedLessons} / ${metrics.totalLessons}`}
            </h3>
          </div>
          <div className="w-10 h-10 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        {/* Overall Progress */}
        <div className="p-5 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-400 font-medium">Overall Progress</p>
            <h3 className="text-2xl font-bold text-white mt-1">
              {loading ? '...' : `${metrics.overallCompletionPercentage}%`}
            </h3>
          </div>
          <div className="w-10 h-10 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center">
            <TrendingUp className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Continue Learning Banner */}
      <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <RotateCcw className="w-4 h-4 text-purple-400" />
            <h2 className="text-sm font-semibold text-slate-200">Continue Learning</h2>
          </div>
          <button
            onClick={() => setCurrentTab('courses')}
            className="text-xs text-purple-400 hover:text-purple-300 inline-flex items-center gap-1 font-medium"
          >
            <span>View all courses</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {continueItem ? (
          <div className="p-5 rounded-xl bg-slate-950/60 border border-purple-500/20 flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
            <div className="space-y-2 flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-purple-500/20 text-purple-300 border border-purple-500/30">
                  {continueItem.course.title}
                </span>
                {continueItem.progress.completed && (
                  <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                    Completed
                  </span>
                )}
              </div>
              <h3 className="text-base font-bold text-white truncate">
                {continueItem.lesson.title}
              </h3>
              <div className="flex items-center gap-3 text-xs text-slate-400">
                <span>
                  Position: {formatDuration(continueItem.progress.lastPositionSeconds)} /{' '}
                  {formatDuration(continueItem.lesson.durationSeconds)}
                </span>
                <span>•</span>
                <span>{continueItem.progress.completionPercentage}% watched</span>
              </div>
              {/* Progress bar */}
              <div className="w-full max-w-md h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-purple-500 to-indigo-500 rounded-full transition-all"
                  style={{ width: `${Math.min(100, Math.max(0, continueItem.progress.completionPercentage))}%` }}
                />
              </div>
            </div>

            <button
              onClick={() => openPlayer(continueItem.course.id, continueItem.lesson.id)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold shadow-lg shadow-purple-600/30 transition-all whitespace-nowrap self-stretch md:self-auto justify-center"
            >
              <PlayCircle className="w-4 h-4" />
              <span>Resume Learning</span>
            </button>
          </div>
        ) : (
          <div className="py-10 flex flex-col items-center justify-center text-center space-y-3 border border-dashed border-slate-800 rounded-lg bg-slate-950/40">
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
        )}
      </div>

      {/* Bottom Section: Recent Activity & Today's Schedule */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Activity Timeline */}
        <div className="lg:col-span-2 rounded-xl bg-slate-900/70 border border-slate-800 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-200">Recent Activity</h2>
            <span className="text-[11px] text-slate-400">
              {recentActivity.length} recent {recentActivity.length === 1 ? 'lesson' : 'lessons'}
            </span>
          </div>

          {recentActivity.length > 0 ? (
            <div className="space-y-2.5">
              {recentActivity.map((activity) => (
                <div
                  key={`${activity.courseId}-${activity.lessonId}`}
                  className="flex items-center justify-between p-3 rounded-lg bg-slate-950/40 border border-slate-800/80 hover:border-purple-500/30 transition-all group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-purple-500/10 text-purple-400 flex items-center justify-center shrink-0">
                      {activity.completed ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <PlayCircle className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-slate-200 truncate group-hover:text-purple-300 transition-colors">
                        {activity.lessonTitle}
                      </p>
                      <p className="text-[11px] text-slate-400 truncate">
                        {activity.courseTitle} • {formatDuration(activity.durationSeconds)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right">
                      <span className="text-xs font-medium text-slate-300">
                        {activity.completionPercentage}%
                      </span>
                      <p className="text-[10px] text-slate-500">
                        {formatRelativeTime(activity.lastWatchedAt)}
                      </p>
                    </div>
                    <button
                      onClick={() => openPlayer(activity.courseId, activity.lessonId)}
                      aria-label={`Play ${activity.lessonTitle}`}
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-purple-600 text-slate-300 hover:text-white transition-colors"
                    >
                      <PlayCircle className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-10 flex flex-col items-center justify-center text-center space-y-2 border border-dashed border-slate-800 rounded-lg bg-slate-950/40">
              <Clock className="w-8 h-8 text-slate-600" />
              <p className="text-xs text-slate-400">No recent learning activity</p>
              <p className="text-[11px] text-slate-500">
                Start watching lessons to track your learning journey here.
              </p>
            </div>
          )}
        </div>

        {/* Today's Schedule Card */}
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
