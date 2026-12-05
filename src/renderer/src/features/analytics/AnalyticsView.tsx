import React, { useEffect, useState } from 'react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
  CartesianGrid,
  ReferenceLine,
} from 'recharts'
import {
  Clock,
  TrendingUp,
  Award,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  BookOpen,
} from 'lucide-react'
import type { AnalyticsSummary } from '@shared/types'

export const AnalyticsView: React.FC = () => {
  const [timeRange, setTimeRange] = useState<number>(14)
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null)
  const [loading, setLoading] = useState<boolean>(true)

  const fetchAnalytics = async (days: number) => {
    if (window.api?.analytics?.getSummary) {
      try {
        setLoading(true)
        const res = await window.api.analytics.getSummary(days)
        if (res.success && res.data) {
          setSummary(res.data)
        }
      } catch (err) {
        console.error('Failed to load analytics', err)
      } finally {
        setLoading(false)
      }
    } else {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchAnalytics(timeRange)
  }, [timeRange])

  const chartData = summary?.timeSeries ?? []

  // Transform cumulative data for AreaChart (Planned vs Actual Cumulative)
  let plannedRunning = 0
  let actualRunning = 0
  const cumulativeData = chartData.map((d) => {
    plannedRunning += d.plannedMinutes
    actualRunning += d.actualMinutes
    return {
      date: d.date,
      dayLabel: d.dayLabel,
      plannedCumulativeHours: Math.round((plannedRunning / 60) * 10) / 10,
      actualCumulativeHours: Math.round((actualRunning / 60) * 10) / 10,
    }
  })

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header and Time Range Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight">Analytics & Forecasting</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Evaluate learning consistency, daily study volume, and course completion trajectory.
          </p>
        </div>

        <div className="flex items-center gap-1.5 p-1 bg-slate-900 border border-slate-800 rounded-lg">
          {[
            { label: 'Last 7 Days', value: 7 },
            { label: 'Last 14 Days', value: 14 },
            { label: 'Last 30 Days', value: 30 },
          ].map((item) => (
            <button
              key={item.value}
              onClick={() => setTimeRange(item.value)}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                timeRange === item.value
                  ? 'bg-purple-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Active Time */}
        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-slate-400 font-medium">Total Active Time</span>
            <Clock className="w-4 h-4 text-purple-400" />
          </div>
          <p className="text-2xl font-bold text-white">{summary?.totalActiveHours ?? 0} hrs</p>
          <span className="text-[10px] text-purple-400">
            {summary?.totalActiveMinutes ?? 0} total minutes in window
          </span>
        </div>

        {/* Average Daily Pace */}
        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-slate-400 font-medium">Average Daily Pace</span>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-bold text-white">{summary?.averageDailyMinutes ?? 0} m/day</p>
          <span className="text-[10px] text-emerald-400">
            Across {timeRange}-day observation window
          </span>
        </div>

        {/* Study Consistency Score */}
        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-slate-400 font-medium">Study Consistency</span>
            <Award className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-2xl font-bold text-white">{summary?.consistencyScore ?? 100}%</p>
          <span className="text-[10px] text-amber-400">
            Ratio of active days to planned study days
          </span>
        </div>

        {/* Learning Debt */}
        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-slate-400 font-medium">Accumulated Debt</span>
            <AlertTriangle className="w-4 h-4 text-rose-400" />
          </div>
          <p className="text-2xl font-bold text-white">{summary?.learningDebtHours ?? 0} hrs</p>
          <span className={`text-[10px] ${(summary?.learningDebtMinutes ?? 0) > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
            {(summary?.learningDebtMinutes ?? 0) > 0
              ? `${summary?.learningDebtMinutes} min backlog to reschedule`
              : 'Zero backlog (On Track)'}
          </span>
        </div>
      </div>

      {/* Primary Visualizations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Daily Study Time BarChart */}
        <div className="p-5 rounded-xl bg-slate-900/60 border border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-200">Daily Study Time (Minutes)</h3>
              <p className="text-xs text-slate-400">Actual daily study time compared against daily average</p>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded bg-slate-800 text-purple-300 border border-slate-700">
              Avg: {summary?.averageDailyMinutes ?? 0}m
            </span>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                <XAxis dataKey="dayLabel" stroke="#64748b" fontSize={11} tickLine={false} />
                <YAxis stroke="#64748b" fontSize={11} tickLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px', fontSize: '11px' }}
                  labelStyle={{ color: '#94a3b8' }}
                />
                <ReferenceLine
                  y={summary?.averageDailyMinutes ?? 0}
                  stroke="#a855f7"
                  strokeDasharray="4 4"
                  label={{ value: 'Avg Pace', fill: '#c084fc', fontSize: 10, position: 'top' }}
                />
                <Bar dataKey="actualMinutes" fill="#8b5cf6" radius={[4, 4, 0, 0]} name="Actual Minutes" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Planned vs Actual Cumulative Study Hours AreaChart */}
        <div className="p-5 rounded-xl bg-slate-900/60 border border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-200">Planned vs Actual Cumulative Hours</h3>
              <p className="text-xs text-slate-400">Accumulated study time versus planned schedule budget</p>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={cumulativeData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="actualHoursGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="plannedHoursGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                <XAxis dataKey="dayLabel" stroke="#64748b" fontSize={11} tickLine={false} />
                <YAxis stroke="#64748b" fontSize={11} tickLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px', fontSize: '11px' }}
                  labelStyle={{ color: '#94a3b8' }}
                />
                <Area
                  type="monotone"
                  dataKey="plannedCumulativeHours"
                  stroke="#818cf8"
                  fillOpacity={1}
                  fill="url(#plannedHoursGrad)"
                  name="Planned Cumulative (hrs)"
                />
                <Area
                  type="monotone"
                  dataKey="actualCumulativeHours"
                  stroke="#10b981"
                  fillOpacity={1}
                  fill="url(#actualHoursGrad)"
                  name="Actual Cumulative (hrs)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Course Completion Trajectory Forecasts */}
      <div className="p-6 rounded-xl bg-slate-900/60 border border-slate-800 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-200">Course Completion Trajectory Forecasts</h3>
            <p className="text-xs text-slate-400">
              Realistic completion estimates extrapolated from your active study pace ({summary?.averageDailyMinutes ?? 0}m/day)
            </p>
          </div>
          {summary?.projectedOverallFinishDate && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-purple-500/10 border border-purple-500/30 text-purple-300 text-xs font-semibold">
              <Calendar className="w-3.5 h-3.5" />
              <span>Projected All Finish: {summary.projectedOverallFinishDate}</span>
            </div>
          )}
        </div>

        {(!summary?.coursesTrend || summary.coursesTrend.length === 0) ? (
          <p className="text-xs text-slate-500 italic py-2">No courses found in library.</p>
        ) : (
          <div className="space-y-4">
            {summary.coursesTrend.map((c) => (
              <div key={c.courseId} className="p-4 rounded-lg bg-slate-950/50 border border-slate-800/80 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                  <div className="flex items-center gap-2 font-semibold text-slate-200">
                    <BookOpen className="w-4 h-4 text-purple-400" />
                    <span>{c.courseTitle}</span>
                  </div>
                  <div className="flex items-center gap-3 text-slate-400">
                    <span>
                      {c.completedMinutes}m / {c.totalDurationMinutes}m ({c.completionPercentage}%)
                    </span>
                    <span className="font-medium text-emerald-400">
                      {c.projectedFinishDate ? `Est. Finish: ${c.projectedFinishDate}` : 'Pace too low to forecast'}
                    </span>
                  </div>
                </div>

                <div className="h-2 w-full bg-slate-900 rounded-full overflow-hidden border border-slate-800">
                  <div
                    className="h-full bg-gradient-to-r from-purple-500 to-emerald-500 rounded-full transition-all duration-300"
                    style={{ width: `${c.completionPercentage}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
