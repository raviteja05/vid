import React, { useState, useEffect, useMemo } from 'react'
import {
  Calendar as CalendarIcon,
  Clock,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Check,
  Save,
  Coffee,
  BookOpen,
  CheckCircle2,
  CalendarDays,
  Sparkles,
  Layers,
} from 'lucide-react'
import type { AvailabilityRule, CalendarScheduleData, ScheduleEntry } from '../../../../shared/types'
import {
  calculateWeeklyCapacityHours,
  calculateWeeklyCapacityMinutes,
  getDefaultAvailabilityRules,
  sortRulesMondayFirst,
  WEEKDAY_NAMES,
  WEEKDAY_SHORT_NAMES,
} from '../../../../domain/scheduling/availability'

type ViewMode = 'day' | 'week' | 'month'

// Date helper utilities
function getStartOfWeek(date: Date): Date {
  const d = new Date(date)
  const day = d.getDay()
  const diff = d.getDate() - day + (day === 0 ? -6 : 1)
  d.setDate(diff)
  d.setHours(0, 0, 0, 0)
  return d
}

function isSameDay(d1: Date, d2: Date): boolean {
  return (
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate()
  )
}

function formatDateKey(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export const CalendarView: React.FC = () => {
  const [currentDate, setCurrentDate] = useState<Date>(new Date())
  const [viewMode, setViewMode] = useState<ViewMode>('week')
  const [rules, setRules] = useState<AvailabilityRule[]>(getDefaultAvailabilityRules())
  const [scheduleData, setScheduleData] = useState<CalendarScheduleData | null>(null)
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [isSaving, setIsSaving] = useState<boolean>(false)
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false)
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState<boolean>(false)
  const saveTimeoutRef = React.useRef<NodeJS.Timeout | null>(null)

  useEffect(() => {
    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current)
      }
    }
  }, [])

  // Fetch initial data
  useEffect(() => {
    let isMounted = true

    async function loadCalendarData() {
      setIsLoading(true)
      try {
        if (window.api?.calendar) {
          const [availRes, schedRes] = await Promise.all([
            window.api.calendar.getAvailability(),
            window.api.calendar.getSchedule(),
          ])

          if (isMounted) {
            if (availRes?.success && availRes.data && availRes.data.length > 0) {
              setRules(sortRulesMondayFirst(availRes.data))
            } else {
              setRules(getDefaultAvailabilityRules())
            }

            if (schedRes?.success && schedRes.data) {
              setScheduleData(schedRes.data)
            }
          }
        }
      } catch (err) {
        console.error('Failed to load calendar data:', err)
      } finally {
        if (isMounted) {
          setIsLoading(false)
        }
      }
    }

    loadCalendarData()

    return () => {
      isMounted = false
    }
  }, [])

  // Live weekly capacity
  const weeklyHours = useMemo(() => calculateWeeklyCapacityHours(rules), [rules])
  const weeklyMinutes = useMemo(() => calculateWeeklyCapacityMinutes(rules), [rules])

  // Map of rules by dayOfWeek for quick lookup
  const rulesByDay = useMemo(() => {
    const map = new Map<number, AvailabilityRule>()
    for (const r of rules) {
      map.set(r.dayOfWeek, r)
    }
    return map
  }, [rules])

  // Navigation handlers
  const handlePrev = () => {
    const next = new Date(currentDate)
    if (viewMode === 'day') {
      next.setDate(next.getDate() - 1)
    } else if (viewMode === 'week') {
      next.setDate(next.getDate() - 7)
    } else if (viewMode === 'month') {
      next.setMonth(next.getMonth() - 1)
    }
    setCurrentDate(next)
  }

  const handleNext = () => {
    const next = new Date(currentDate)
    if (viewMode === 'day') {
      next.setDate(next.getDate() + 1)
    } else if (viewMode === 'week') {
      next.setDate(next.getDate() + 7)
    } else if (viewMode === 'month') {
      next.setMonth(next.getMonth() + 1)
    }
    setCurrentDate(next)
  }

  const handleToday = () => {
    setCurrentDate(new Date())
  }

  // Budget card handlers
  const handleMinutesChange = (dayOfWeek: number, value: number) => {
    const clamped = Math.max(0, Math.min(1440, isNaN(value) ? 0 : value))
    setRules((prev) =>
      prev.map((r) => (r.dayOfWeek === dayOfWeek ? { ...r, availableMinutes: clamped } : r))
    )
    setHasUnsavedChanges(true)
    setSaveSuccess(false)
  }

  const handleRestDayToggle = (dayOfWeek: number) => {
    setRules((prev) =>
      prev.map((r) => (r.dayOfWeek === dayOfWeek ? { ...r, isRestDay: !r.isRestDay } : r))
    )
    setHasUnsavedChanges(true)
    setSaveSuccess(false)
  }

  const handleSaveBudget = async () => {
    setIsSaving(true)
    try {
      if (window.api?.calendar) {
        const res = await window.api.calendar.setAvailability(rules)
        if (res.success && res.data) {
          setRules(sortRulesMondayFirst(res.data))
          setHasUnsavedChanges(false)
          setSaveSuccess(true)
          if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current)
          saveTimeoutRef.current = setTimeout(() => setSaveSuccess(false), 2500)
        }
      } else {
        // Fallback for standalone/mocked environments
        setHasUnsavedChanges(false)
        setSaveSuccess(true)
        if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current)
        saveTimeoutRef.current = setTimeout(() => setSaveSuccess(false), 2500)
      }
    } catch (err) {
      console.error('Failed to save availability rules:', err)
    } finally {
      setIsSaving(false)
    }
  }

  // Days for the active week (Mon - Sun)
  const weekDays = useMemo(() => {
    const start = getStartOfWeek(currentDate)
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start)
      d.setDate(start.getDate() + i)
      return d
    })
  }, [currentDate])

  // Days for month view grid
  const monthDays = useMemo(() => {
    const year = currentDate.getFullYear()
    const month = currentDate.getMonth()
    const firstDay = new Date(year, month, 1)
    const lastDay = new Date(year, month + 1, 0)

    // Monday-based offset for the first day
    let startOffset = firstDay.getDay() - 1
    if (startOffset < 0) startOffset = 6

    const days: Array<{ date: Date; isCurrentMonth: boolean }> = []

    // Previous month padding
    for (let i = startOffset; i > 0; i--) {
      const d = new Date(year, month, 1 - i)
      days.push({ date: d, isCurrentMonth: false })
    }

    // Current month days
    for (let i = 1; i <= lastDay.getDate(); i++) {
      days.push({ date: new Date(year, month, i), isCurrentMonth: true })
    }

    // Next month padding to fill grid to multiple of 7
    const remaining = (7 - (days.length % 7)) % 7
    for (let i = 1; i <= remaining; i++) {
      days.push({ date: new Date(year, month + 1, i), isCurrentMonth: false })
    }

    return days
  }, [currentDate])

  // Date range label
  const headerDateLabel = useMemo(() => {
    if (viewMode === 'day') {
      return currentDate.toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    }
    if (viewMode === 'week') {
      const start = weekDays[0]
      const end = weekDays[6]
      const startStr = start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
      const endStr = end.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
      return `${startStr} – ${endStr}`
    }
    return currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  }, [viewMode, currentDate, weekDays])

  // Filter scheduled entries for a given date
  const getEntriesForDate = (date: Date): ScheduleEntry[] => {
    if (!scheduleData?.entries) return []
    const key = formatDateKey(date)
    return scheduleData.entries.filter((entry: ScheduleEntry) => entry.scheduledStart.startsWith(key))
  }

  const today = new Date()

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Top Header & Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight">Learning Calendar</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Deadline-aware study planning and weekly capacity management.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* View mode switcher */}
          <div className="inline-flex items-center bg-slate-900 border border-slate-800 rounded-lg p-1">
            {(['day', 'week', 'month'] as ViewMode[]).map((mode) => (
              <button
                key={mode}
                onClick={() => setViewMode(mode)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize transition-all ${
                  viewMode === mode
                    ? 'bg-purple-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          {/* Navigation Controls */}
          <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-800 rounded-lg p-1">
            <button
              onClick={handleToday}
              className="px-2.5 py-1 text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800 rounded transition-colors"
            >
              Today
            </button>
            <div className="w-[1px] h-4 bg-slate-800 mx-0.5" />
            <button
              onClick={handlePrev}
              aria-label="Previous"
              className="p-1 text-slate-400 hover:text-white hover:bg-slate-800 rounded transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs font-semibold text-slate-200 px-2 min-w-[130px] text-center">
              {headerDateLabel}
            </span>
            <button
              onClick={handleNext}
              aria-label="Next"
              className="p-1 text-slate-400 hover:text-white hover:bg-slate-800 rounded transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Weekly Capacity Budget Card */}
      <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-200">Weekly Study Capacity Budget</h3>
              <p className="text-[11px] text-slate-400">
                Configure daily available study minutes or designate rest days.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <span className="text-xs font-bold text-purple-400 block" data-testid="weekly-hours">
                {weeklyHours.toFixed(1)} hrs / week
              </span>
              <span className="text-[10px] text-slate-500">
                {weeklyMinutes} total available minutes
              </span>
            </div>

            <button
              onClick={handleSaveBudget}
              disabled={isSaving}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                saveSuccess
                  ? 'bg-emerald-600 text-white'
                  : hasUnsavedChanges
                    ? 'bg-purple-600 hover:bg-purple-500 text-white shadow-md shadow-purple-600/30'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
              }`}
            >
              {saveSuccess ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Saved!</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>{isSaving ? 'Saving...' : 'Save Budget'}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* 7-Day Capacity Columns */}
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2.5 pt-1">
          {rules.map((rule) => {
            const shortName = WEEKDAY_SHORT_NAMES[rule.dayOfWeek] ?? 'Day'
            const fullName = WEEKDAY_NAMES[rule.dayOfWeek] ?? 'Day'

            return (
              <div
                key={rule.dayOfWeek}
                className={`p-3 rounded-lg border transition-all ${
                  rule.isRestDay
                    ? 'bg-slate-950/40 border-slate-800/60 opacity-80'
                    : 'bg-slate-950/80 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span
                    className={`text-xs font-bold ${
                      rule.isRestDay ? 'text-slate-500' : 'text-slate-300'
                    }`}
                    title={fullName}
                  >
                    {shortName}
                  </span>
                  <label className="flex items-center gap-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rule.isRestDay}
                      onChange={() => handleRestDayToggle(rule.dayOfWeek)}
                      aria-label={`${shortName} rest day`}
                      className="w-3.5 h-3.5 rounded bg-slate-900 border-slate-700 text-purple-600 focus:ring-0 cursor-pointer"
                    />
                    <span className="text-[10px] text-slate-500">Rest</span>
                  </label>
                </div>

                {rule.isRestDay ? (
                  <div className="py-2 text-center">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-slate-800/60 text-slate-400">
                      <Coffee className="w-3 h-3 text-amber-400/80" />
                      <span>Rest Day</span>
                    </span>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        min="0"
                        max="1440"
                        step="15"
                        value={rule.availableMinutes}
                        onChange={(e) =>
                          handleMinutesChange(rule.dayOfWeek, parseInt(e.target.value, 10))
                        }
                        aria-label={`${shortName} available minutes`}
                        className="w-full px-2 py-1 text-center font-bold text-xs bg-slate-900 border border-slate-800 rounded focus:border-purple-500 focus:outline-none text-slate-200"
                      />
                      <span className="text-[10px] text-slate-500 font-medium">m</span>
                    </div>

                    <div className="flex justify-between items-center text-[10px] text-slate-500 px-0.5">
                      <span>{(rule.availableMinutes / 60).toFixed(1)}h</span>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            handleMinutesChange(
                              rule.dayOfWeek,
                              Math.max(0, rule.availableMinutes - 15)
                            )
                          }
                          className="hover:text-slate-300 font-bold px-1"
                        >
                          -
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleMinutesChange(rule.dayOfWeek, rule.availableMinutes + 15)
                          }
                          className="hover:text-slate-300 font-bold px-1"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* Main Timetable Area */}
      <div className="rounded-xl bg-slate-900/60 border border-slate-800 overflow-hidden">
        {/* Week View */}
        {viewMode === 'week' && (
          <div className="divide-y divide-slate-800">
            {/* Week Header */}
            <div className="grid grid-cols-7 border-b border-slate-800 bg-slate-950/40">
              {weekDays.map((d) => {
                const dayOfWeek = d.getDay()
                const rule = rulesByDay.get(dayOfWeek)
                const isCurrent = isSameDay(d, today)
                const isRest = rule?.isRestDay ?? false

                return (
                  <div
                    key={d.toISOString()}
                    onClick={() => {
                      setCurrentDate(d)
                      setViewMode('day')
                    }}
                    className={`p-3 text-center border-r border-slate-800/80 last:border-r-0 cursor-pointer transition-colors ${
                      isCurrent ? 'bg-purple-950/20' : 'hover:bg-slate-800/20'
                    }`}
                  >
                    <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                      {WEEKDAY_SHORT_NAMES[dayOfWeek]}
                    </span>
                    <span
                      className={`inline-flex items-center justify-center w-7 h-7 mt-1 rounded-full text-xs font-bold ${
                        isCurrent
                          ? 'bg-purple-600 text-white shadow-sm shadow-purple-600/50'
                          : 'text-slate-200'
                      }`}
                    >
                      {d.getDate()}
                    </span>

                    <div className="mt-1">
                      {isRest ? (
                        <span className="text-[10px] text-amber-400/80 font-medium">Rest</span>
                      ) : (
                        <span className="text-[10px] text-slate-400">
                          {rule?.availableMinutes ?? 0}m
                        </span>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Week Timetable Slots */}
            <div className="grid grid-cols-7 min-h-[280px]">
              {weekDays.map((d) => {
                const dayOfWeek = d.getDay()
                const rule = rulesByDay.get(dayOfWeek)
                const isCurrent = isSameDay(d, today)
                const entries = getEntriesForDate(d)
                const isRest = rule?.isRestDay ?? false

                return (
                  <div
                    key={`slot-${d.toISOString()}`}
                    className={`p-2.5 border-r border-slate-800/80 last:border-r-0 flex flex-col justify-start space-y-2 ${
                      isCurrent ? 'bg-purple-950/10' : ''
                    } ${isRest ? 'bg-slate-950/30' : ''}`}
                  >
                    {isRest ? (
                      <div className="p-3 rounded-lg border border-dashed border-slate-800 text-center space-y-1 my-auto">
                        <Coffee className="w-4 h-4 text-amber-400/60 mx-auto" />
                        <span className="text-[10px] font-medium text-slate-500 block">
                          Rest Day
                        </span>
                      </div>
                    ) : entries.length > 0 ? (
                      entries.map((entry) => (
                        <div
                          key={entry.id}
                          className="p-2 rounded-lg bg-slate-900 border border-slate-800 space-y-1 shadow-sm"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-purple-500/10 text-purple-400">
                              {entry.entryType}
                            </span>
                            <span className="text-[10px] font-semibold text-slate-400">
                              {entry.estimatedMinutes}m
                            </span>
                          </div>
                          <p className="text-xs font-semibold text-slate-200 truncate">
                            {entry.lessonTitle ?? entry.courseTitle ?? 'Scheduled Session'}
                          </p>
                          <div className="flex items-center justify-between text-[9px] text-slate-500">
                            <span>
                              {entry.scheduledStart.slice(11, 16)} -{' '}
                              {entry.scheduledEnd.slice(11, 16)}
                            </span>
                            <span
                              className={`font-semibold ${
                                entry.status === 'COMPLETED'
                                  ? 'text-emerald-400'
                                  : 'text-amber-400'
                              }`}
                            >
                              {entry.status}
                            </span>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="p-2.5 rounded-lg border border-dashed border-slate-800/80 text-center my-auto">
                        <span className="text-[10px] text-slate-600 block">No sessions</span>
                        <span className="text-[9px] text-slate-600 block">
                          {rule?.availableMinutes ?? 0}m capacity
                        </span>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Day View */}
        {viewMode === 'day' && (
          <div className="p-6 space-y-6">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div>
                <h2 className="text-base font-bold text-white">
                  {WEEKDAY_NAMES[currentDate.getDay()]},{' '}
                  {currentDate.toLocaleDateString('en-US', {
                    month: 'long',
                    day: 'numeric',
                    year: 'numeric',
                  })}
                </h2>
                <div className="flex items-center gap-2 mt-1">
                  {rulesByDay.get(currentDate.getDay())?.isRestDay ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                      <Coffee className="w-3.5 h-3.5" />
                      <span>Designated Rest Day</span>
                    </span>
                  ) : (
                    <span className="text-xs text-slate-400">
                      Configured Study Capacity:{' '}
                      <strong className="text-slate-200">
                        {rulesByDay.get(currentDate.getDay())?.availableMinutes ?? 0} minutes
                      </strong>
                    </span>
                  )}
                </div>
              </div>

              <span className="text-xs px-2.5 py-1 rounded bg-slate-800 text-slate-300 font-medium">
                {getEntriesForDate(currentDate).length} Scheduled Sessions
              </span>
            </div>

            {getEntriesForDate(currentDate).length > 0 ? (
              <div className="space-y-3">
                {getEntriesForDate(currentDate).map((entry) => (
                  <div
                    key={entry.id}
                    className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-purple-500/10 text-purple-400">
                          {entry.entryType}
                        </span>
                        <span className="text-xs text-slate-400">
                          {entry.scheduledStart.slice(11, 16)} – {entry.scheduledEnd.slice(11, 16)}
                        </span>
                      </div>
                      <h4 className="text-sm font-semibold text-white">
                        {entry.lessonTitle ?? entry.courseTitle ?? 'Session'}
                      </h4>
                      {entry.courseTitle && entry.lessonTitle && (
                        <p className="text-xs text-slate-400">{entry.courseTitle}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="text-xs font-bold text-slate-300">
                        {entry.estimatedMinutes}m
                      </span>
                      <span
                        className={`text-xs px-2 py-0.5 rounded font-semibold ${
                          entry.status === 'COMPLETED'
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                        }`}
                      >
                        {entry.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-12 text-center space-y-2">
                <CalendarDays className="w-10 h-10 text-slate-600 mx-auto" />
                <h4 className="text-sm font-semibold text-slate-300">
                  No sessions scheduled for this day
                </h4>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  {rulesByDay.get(currentDate.getDay())?.isRestDay
                    ? 'This is designated as a rest day. Take a break and recharge!'
                    : `You have ${rulesByDay.get(currentDate.getDay())?.availableMinutes ?? 0}m of capacity available for study.`}
                </p>
              </div>
            )}
          </div>
        )}

        {/* Month View */}
        {viewMode === 'month' && (
          <div className="divide-y divide-slate-800">
            {/* Weekday Labels Header */}
            <div className="grid grid-cols-7 bg-slate-950/40 text-center py-2 border-b border-slate-800">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => (
                <span
                  key={day}
                  className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider"
                >
                  {day}
                </span>
              ))}
            </div>

            {/* Grid of Days */}
            <div className="grid grid-cols-7 auto-rows-fr">
              {monthDays.map(({ date, isCurrentMonth }) => {
                const dayOfWeek = date.getDay()
                const rule = rulesByDay.get(dayOfWeek)
                const isCurrent = isSameDay(date, today)
                const isRest = rule?.isRestDay ?? false
                const entries = getEntriesForDate(date)

                return (
                  <div
                    key={date.toISOString()}
                    onClick={() => {
                      setCurrentDate(date)
                      setViewMode('day')
                    }}
                    className={`min-h-[85px] p-2 border-r border-b border-slate-800/70 last:border-r-0 cursor-pointer transition-colors ${
                      isCurrentMonth ? 'bg-slate-900/30' : 'bg-slate-950/60 opacity-40'
                    } ${isCurrent ? 'ring-1 ring-inset ring-purple-500 bg-purple-950/20' : 'hover:bg-slate-800/30'}`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span
                        className={`text-xs font-bold ${
                          isCurrent
                            ? 'text-purple-400'
                            : isCurrentMonth
                              ? 'text-slate-300'
                              : 'text-slate-600'
                        }`}
                      >
                        {date.getDate()}
                      </span>

                      {isRest ? (
                        <span className="text-[9px] text-amber-400/80 font-medium">Rest</span>
                      ) : (
                        <span className="text-[9px] text-slate-500">
                          {rule?.availableMinutes ?? 0}m
                        </span>
                      )}
                    </div>

                    {entries.length > 0 && (
                      <div className="mt-1">
                        <span className="inline-block px-1.5 py-0.5 rounded text-[9px] font-semibold bg-purple-500/20 text-purple-300">
                          {entries.length} {entries.length === 1 ? 'task' : 'tasks'}
                        </span>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>

      {/* Empty State / Phase 8 Scheduler Notice */}
      {(!scheduleData?.entries || scheduleData.entries.length === 0) && (
        <div className="p-8 rounded-2xl bg-slate-900/40 border border-slate-800/80 flex flex-col sm:flex-row items-center gap-5 text-center sm:text-left">
          <div className="w-12 h-12 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400 shrink-0">
            <Sparkles className="w-6 h-6" />
          </div>
          <div className="space-y-1 flex-1">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <h3 className="text-sm font-semibold text-slate-200">
                Deterministic Study Scheduler
              </h3>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 text-[10px] font-medium border border-amber-500/20">
                <AlertTriangle className="w-3 h-3" />
                <span>Phase 8 activation</span>
              </span>
            </div>
            <p className="text-xs text-slate-400 max-w-2xl">
              Once you set a target date and generate a learning plan in Phase 8, course lessons,
              practice tasks, and review sessions will be automatically scheduled into these
              available capacity windows without exceeding your configured limits.
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
