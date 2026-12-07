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
  Trash2,
  X,
  Target,
  AlertCircle,
} from 'lucide-react'
import type {
  AvailabilityRule,
  CalendarScheduleData,
  Course,
  ScheduleEntry,
  SchedulePlanStatus,
} from '../../../../shared/types'
import {
  calculateWeeklyCapacityHours,
  calculateWeeklyCapacityMinutes,
  getDefaultAvailabilityRules,
  sortRulesMondayFirst,
  WEEKDAY_NAMES,
  WEEKDAY_SHORT_NAMES,
} from '../../../../domain/scheduling/availability'
import {
  analyzeFeasibility,
  formatIsoDate,
  addDays,
  parseIsoDate,
} from '../../../../domain/scheduling/scheduler'
import { useNavigationStore } from '../../stores/navigationStore'

type ViewMode = 'day' | 'week' | 'month'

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

import { RescheduleDialog } from './RescheduleDialog'

export const CalendarView: React.FC = () => {
  const openPlayer = useNavigationStore((s) => s.openPlayer)
  const [currentDate, setCurrentDate] = useState<Date>(new Date())
  const [viewMode, setViewMode] = useState<ViewMode>('week')
  const [rules, setRules] = useState<AvailabilityRule[]>(getDefaultAvailabilityRules())
  const [scheduleData, setScheduleData] = useState<CalendarScheduleData | null>(null)
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [isSaving, setIsSaving] = useState<boolean>(false)
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false)
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState<boolean>(false)
  const saveTimeoutRef = React.useRef<NodeJS.Timeout | null>(null)

  // Plan Generator Modal State
  const [isPlanModalOpen, setIsPlanModalOpen] = useState<boolean>(false)
  const [isRescheduleOpen, setIsRescheduleOpen] = useState<boolean>(false)
  const [courses, setCourses] = useState<Course[]>([])
  const [selectedCourseId, setSelectedCourseId] = useState<string>('')
  const [planTitle, setPlanTitle] = useState<string>('')
  const [targetDate, setTargetDate] = useState<string>('')
  const [maxSessionMinutes, setMaxSessionMinutes] = useState<number>(90)
  const [bufferPercentage, setBufferPercentage] = useState<number>(10)
  const [isGenerating, setIsGenerating] = useState<boolean>(false)
  const [generateError, setGenerateError] = useState<string | null>(null)

  useEffect(() => {
    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current)
      }
    }
  }, [])

  // Load calendar schedule and availability rules
  const refreshCalendarData = async () => {
    try {
      if (window.api?.calendar) {
        const [availRes, schedRes] = await Promise.all([
          window.api.calendar.getAvailability(),
          window.api.calendar.getSchedule(),
        ])

        if (availRes?.success && availRes.data && availRes.data.length > 0) {
          setRules(sortRulesMondayFirst(availRes.data))
        } else {
          setRules(getDefaultAvailabilityRules())
        }

        if (schedRes?.success && schedRes.data) {
          setScheduleData(schedRes.data)
        }
      }
    } catch (err) {
      console.error('Failed to load calendar data:', err)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    setIsLoading(true)
    refreshCalendarData()
  }, [])

  // Load courses when opening plan generator modal
  useEffect(() => {
    if (isPlanModalOpen) {
      async function loadCourses() {
        if (window.api?.course?.listCourses) {
          try {
            const res = await window.api.course.listCourses()
            if (res.success && res.data) {
              setCourses(res.data)
              if (res.data.length > 0 && !selectedCourseId) {
                const first = res.data[0]
                setSelectedCourseId(first.id)
                setPlanTitle(`${first.title} Study Plan`)
                // Default target date 14 days out
                const defaultTarget = addDays(new Date(), 14)
                setTargetDate(formatDateKey(defaultTarget))
              }
            }
          } catch (err) {
            console.error('Failed to load courses for plan modal:', err)
          }
        }
      }
      loadCourses()
    }
  }, [isPlanModalOpen])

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

    let startOffset = firstDay.getDay() - 1
    if (startOffset < 0) startOffset = 6

    const days: Array<{ date: Date; isCurrentMonth: boolean }> = []

    for (let i = startOffset; i > 0; i--) {
      const d = new Date(year, month, 1 - i)
      days.push({ date: d, isCurrentMonth: false })
    }

    for (let i = 1; i <= lastDay.getDate(); i++) {
      days.push({ date: new Date(year, month, i), isCurrentMonth: true })
    }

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

  // Selected course for feasibility calculation in modal
  const selectedCourse = useMemo(() => {
    return courses.find((c) => c.id === selectedCourseId)
  }, [courses, selectedCourseId])

  // Live feasibility preview in modal
  const feasibilityPreview = useMemo(() => {
    if (!selectedCourse) return null
    const duration = selectedCourse.totalDurationSeconds || 3600
    const isBook = selectedCourse.courseType === 'BOOK'
    const mockLesson = {
      id: 'preview',
      courseId: selectedCourse.id,
      title: selectedCourse.title,
      durationSeconds: duration,
      sortOrder: 0,
      courseType: selectedCourse.courseType,
      pageCount: isBook ? Math.max(1, Math.round(duration / 120)) : undefined,
    }
    return analyzeFeasibility({
      lessons: [mockLesson],
      rules,
      startDate: formatDateKey(new Date()),
      targetDate: targetDate || undefined,
      bufferPercentage,
    })
  }, [selectedCourse, rules, targetDate, bufferPercentage])

  const planStatusForDisplay = useMemo(() => {
    const planStatus = scheduleData?.planStatus
    const activePlan = scheduleData?.activePlan
    if (!planStatus || !activePlan) return planStatus

    const planEntries = scheduleData.entries.filter((entry) => entry.planId === activePlan.id)
    if (planEntries.length === 0) return planStatus

    const remainingMinutes = planEntries.reduce((total, entry) => {
      if (entry.status === 'COMPLETED') return total
      return total + Math.max(0, entry.estimatedMinutes - (entry.actualMinutes ?? 0))
    }, 0)
    if (remainingMinutes === 0) return planStatus

    const projection = analyzeFeasibility({
      lessons: [{
        id: 'remaining-plan-work',
        courseId: activePlan.courseId ?? planEntries[0].courseId,
        title: activePlan.title,
        durationSeconds: remainingMinutes * 60,
        sortOrder: 0,
      }],
      rules,
      startDate: formatDateKey(new Date()),
      targetDate: activePlan.targetDate ?? undefined,
    })

    return {
      ...planStatus,
      projectedCompletionDate: projection.projectedCompletionDate,
      isFeasible: !activePlan.targetDate || projection.projectedCompletionDate <= activePlan.targetDate,
    }
  }, [scheduleData, rules])

  // Generate schedule action
  const handleGenerateSchedule = async () => {
    if (!selectedCourseId) {
      setGenerateError('Please select a course.')
      return
    }
    if (!planTitle.trim()) {
      setGenerateError('Please enter a plan title.')
      return
    }

    setIsGenerating(true)
    setGenerateError(null)

    try {
      if (window.api?.calendar?.generateSchedule) {
        const res = await window.api.calendar.generateSchedule({
          courseId: selectedCourseId,
          planTitle: planTitle.trim(),
          targetDate: targetDate || undefined,
          startDate: formatDateKey(new Date()),
          maxSessionMinutes,
          bufferPercentage,
        })

        if (res.success) {
          setIsPlanModalOpen(false)
          await refreshCalendarData()
        } else {
          setGenerateError(res.error?.message || 'Failed to generate schedule')
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      setGenerateError(msg)
    } finally {
      setIsGenerating(false)
    }
  }

  // Clear active schedule action
  const handleClearPlan = async (planId: string) => {
    if (!confirm('Are you sure you want to clear this study plan and its scheduled sessions?')) {
      return
    }
    try {
      if (window.api?.calendar?.clearSchedule) {
        const res = await window.api.calendar.clearSchedule(planId)
        if (res.success) {
          await refreshCalendarData()
        }
      }
    } catch (err) {
      console.error('Failed to clear plan:', err)
    }
  }

  const today = new Date()
  const activePlan = scheduleData?.activePlan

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

        <div className="flex flex-wrap items-center gap-2.5">
          {/* New Plan Button */}
          <button
            onClick={() => setIsPlanModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-purple-600 hover:bg-purple-500 text-white shadow-sm shadow-purple-600/30 transition-all"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>New Study Plan</span>
          </button>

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
            <span
              data-testid="calendar-date-label"
              className="text-xs font-semibold text-slate-200 px-2 min-w-[130px] text-center"
            >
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

      {/* Active Plan Status Bar */}
      {activePlan && (
        <div
          data-testid="active-plan-status-bar"
          className="rounded-xl bg-slate-900/90 border border-purple-900/40 p-4 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4"
        >
          <div className="flex items-start md:items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400 shrink-0 mt-0.5 md:mt-0">
              <Target className="w-4 h-4" />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold text-white tracking-tight">
                  {activePlan.title}
                </h3>
                {activePlan.courseType === 'BOOK' && (
                  <span
                    data-testid="plan-book-badge"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20"
                  >
                    <BookOpen className="w-3 h-3" />
                    <span>Book Plan</span>
                  </span>
                )}
                {activePlan.courseTitle && (
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                    {activePlan.courseTitle}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
                <span>Start: <strong className="text-slate-300">{activePlan.startDate}</strong></span>
                {activePlan.targetDate && (
                  <span>Deadline: <strong className="text-slate-300">{activePlan.targetDate}</strong></span>
                )}
                {planStatusForDisplay?.projectedCompletionDate && (
                  <span>Projected: <strong className="text-slate-300">{planStatusForDisplay.projectedCompletionDate}</strong></span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Ahead/Behind Status Badge */}
            {planStatusForDisplay && (
              <>
                {planStatusForDisplay.status === 'ON_TRACK' && (
                  <span
                    data-testid="status-badge"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>On Track</span>
                  </span>
                )}
                {planStatusForDisplay.status === 'AHEAD' && (
                  <span
                    data-testid="status-badge"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-purple-500/10 text-purple-300 border border-purple-500/20"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Ahead by {planStatusForDisplay.varianceMinutes}m</span>
                  </span>
                )}
                {planStatusForDisplay.status === 'BEHIND' && (
                  <div className="flex items-center gap-2">
                    <span
                      data-testid="status-badge"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-500/10 text-rose-400 border border-rose-500/20"
                    >
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>Behind: {planStatusForDisplay.learningDebtMinutes}m Debt</span>
                    </span>
                    <button
                      onClick={() => setIsRescheduleOpen(true)}
                      data-testid="open-reschedule-button"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/30 transition-all cursor-pointer"
                    >
                      <span>Reschedule</span>
                    </button>
                  </div>
                )}

                {/* Feasibility Badge */}
                {planStatusForDisplay.isFeasible ? (
                  <span
                    data-testid="feasibility-badge"
                    className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                  >
                    Feasible
                  </span>
                ) : (
                  <span
                    data-testid="feasibility-badge"
                    className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20"
                  >
                    Deadline Warning
                  </span>
                )}
              </>
            )}

            <button
              onClick={() => handleClearPlan(activePlan.id)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/20 transition-all"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear Plan</span>
            </button>
          </div>
        </div>
      )}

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
                      entries.map((entry) => {
                        const isBook = entry.courseType === 'BOOK' || entry.startPage != null
                        return (
                          <div
                            key={entry.id}
                            data-testid="schedule-session-card"
                            onClick={() => openPlayer(entry.courseId, entry.lessonId || undefined)}
                            className="p-2 rounded-lg bg-slate-900 border border-slate-800 space-y-1 shadow-sm cursor-pointer hover:border-purple-500/50 transition-colors"
                            title="Click to open session in player"
                          >
                            <div className="flex items-center justify-between">
                              {isBook ? (
                                <span
                                  data-testid="session-book-badge"
                                  className="inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20"
                                >
                                  <BookOpen className="w-2.5 h-2.5" />
                                  <span>BOOK</span>
                                </span>
                              ) : (
                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-purple-500/10 text-purple-400">
                                  {entry.entryType}
                                </span>
                              )}
                              <span className="text-[10px] font-semibold text-slate-400">
                                {entry.estimatedMinutes}m
                              </span>
                            </div>
                            <p className="text-xs font-semibold text-slate-200 truncate">
                              {entry.lessonTitle ?? entry.courseTitle ?? 'Scheduled Session'}
                            </p>
                            {isBook && entry.startPage != null && (
                              <div className="flex items-center gap-1 text-[10px] text-amber-300/90 font-medium">
                                <span data-testid="session-page-range">
                                  p. {entry.startPage}
                                  {entry.endPage && entry.endPage !== entry.startPage
                                    ? `–${entry.endPage}`
                                    : ''}
                                </span>
                              </div>
                            )}
                            <div className="flex items-center justify-between text-[9px] text-slate-500">
                              <span>
                                {entry.scheduledStart.slice(11, 16)} -{' '}
                                {entry.scheduledEnd.slice(11, 16)}
                              </span>
                              <span
                                className={`font-semibold ${
                                  entry.status === 'COMPLETED'
                                    ? 'text-emerald-400'
                                    : entry.status === 'MISSED'
                                      ? 'text-rose-400'
                                      : 'text-purple-400'
                                }`}
                              >
                                {entry.status}
                              </span>
                            </div>
                          </div>
                        )
                      })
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
                {getEntriesForDate(currentDate).map((entry) => {
                  const isBook = entry.courseType === 'BOOK' || entry.startPage != null
                  return (
                    <div
                      key={entry.id}
                      data-testid="schedule-day-session-card"
                      onClick={() => openPlayer(entry.courseId, entry.lessonId || undefined)}
                      className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between cursor-pointer hover:border-purple-500/50 transition-colors"
                      title="Click to open session in player"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          {isBook ? (
                            <span
                              data-testid="session-book-badge"
                              className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20"
                            >
                              <BookOpen className="w-3 h-3" />
                              <span>BOOK</span>
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-purple-500/10 text-purple-400">
                              {entry.entryType}
                            </span>
                          )}
                          {isBook && entry.startPage != null && (
                            <span
                              data-testid="session-page-range"
                              className="text-xs font-semibold px-2 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/20"
                            >
                              p. {entry.startPage}
                              {entry.endPage && entry.endPage !== entry.startPage
                                ? ` – ${entry.endPage}`
                                : ''}
                            </span>
                          )}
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
                              : entry.status === 'MISSED'
                                ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                                : 'bg-purple-500/10 text-purple-400 border border-purple-500/20'
                          }`}
                        >
                          {entry.status}
                        </span>
                      </div>
                    </div>
                  )
                })}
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
          <button
            onClick={() => setIsPlanModalOpen(true)}
            className="px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold shrink-0 shadow-lg shadow-purple-600/30 transition-all flex items-center gap-2"
          >
            <Sparkles className="w-4 h-4" />
            <span>New Study Plan</span>
          </button>
        </div>
      )}

      {/* Plan Generator Modal */}
      {isPlanModalOpen && (
        <div
          data-testid="plan-generator-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-in fade-in duration-200"
        >
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-lg w-full p-6 space-y-5 shadow-2xl relative">
            <button
              onClick={() => setIsPlanModalOpen(false)}
              className="absolute top-4 right-4 p-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="space-y-1">
              <div className="flex items-center gap-2 text-purple-400">
                <Sparkles className="w-5 h-5" />
                <h2 className="text-base font-bold text-white tracking-tight">
                  Generate Study Plan
                </h2>
              </div>
              <p className="text-xs text-slate-400">
                Select a course and target completion date to calculate deterministic scheduling.
              </p>
            </div>

            {generateError && (
              <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 flex items-center gap-2 text-xs text-rose-400">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{generateError}</span>
              </div>
            )}

            <div className="space-y-4">
              {/* Select Course */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">Target Course</label>
                <select
                  data-testid="course-select"
                  value={selectedCourseId}
                  onChange={(e) => {
                    const id = e.target.value
                    setSelectedCourseId(id)
                    const found = courses.find((c) => c.id === id)
                    if (found) {
                      setPlanTitle(`${found.title} Study Plan`)
                    }
                  }}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-200 focus:border-purple-500 focus:outline-none"
                >
                  {courses.length === 0 && (
                    <option value="">No imported courses available</option>
                  )}
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title} ({c.courseType === 'BOOK' ? `Book • ${c.totalLessons} chapters` : `${c.totalLessons} lessons`})
                    </option>
                  ))}
                </select>
              </div>

              {/* Plan Title */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">Plan Title</label>
                <input
                  type="text"
                  data-testid="plan-title-input"
                  value={planTitle}
                  onChange={(e) => setPlanTitle(e.target.value)}
                  placeholder="e.g. Full Stack Web Mastery"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-200 focus:border-purple-500 focus:outline-none"
                />
              </div>

              {/* Target Date */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300">Target Date</label>
                  <input
                    type="date"
                    data-testid="target-date-input"
                    value={targetDate}
                    min={formatDateKey(new Date())}
                    onChange={(e) => setTargetDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-200 focus:border-purple-500 focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300">Max Session Time</label>
                  <select
                    value={maxSessionMinutes}
                    onChange={(e) => setMaxSessionMinutes(parseInt(e.target.value, 10))}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-200 focus:border-purple-500 focus:outline-none"
                  >
                    <option value={45}>45 minutes</option>
                    <option value={60}>60 minutes</option>
                    <option value={90}>90 minutes</option>
                    <option value={120}>120 minutes</option>
                    <option value={180}>180 minutes</option>
                  </select>
                </div>
              </div>

              {/* Live Feasibility Preview */}
              {feasibilityPreview && (
                <div
                  data-testid="feasibility-preview"
                  className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-300">Feasibility Preview</span>
                    {feasibilityPreview.isFeasible ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Feasible</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                        <AlertTriangle className="w-3 h-3" />
                        <span>Deadline Warning</span>
                      </span>
                    )}
                  </div>

                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    {feasibilityPreview.explanation}
                  </p>

                  <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-800/80 text-[10px]">
                    <div>
                      <span className="text-slate-500 block">Required Time</span>
                      <strong className="text-slate-200">
                        {feasibilityPreview.totalRequiredHours} hrs
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">
                        {selectedCourse?.courseType === 'BOOK' ? 'Reading Pace' : 'Pace Needed'}
                      </span>
                      <strong className="text-slate-200">
                        {selectedCourse?.courseType === 'BOOK' && feasibilityPreview.dailyPacePagesNeeded
                          ? `${feasibilityPreview.dailyPacePagesNeeded} p. / study day`
                          : `${feasibilityPreview.dailyPaceMinutesNeeded ?? 0} m / study day`}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">
                        {selectedCourse?.courseType === 'BOOK' && feasibilityPreview.totalPages
                          ? 'Total Pages'
                          : 'Projected Finish'}
                      </span>
                      <strong className="text-slate-200">
                        {selectedCourse?.courseType === 'BOOK' && feasibilityPreview.totalPages
                          ? `${feasibilityPreview.totalPages} pages`
                          : feasibilityPreview.projectedCompletionDate}
                      </strong>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setIsPlanModalOpen(false)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleGenerateSchedule}
                disabled={isGenerating || !selectedCourseId}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold bg-purple-600 hover:bg-purple-500 text-white shadow-md shadow-purple-600/30 transition-all disabled:opacity-50"
              >
                {isGenerating ? (
                  <span>Generating Plan...</span>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Generate Schedule</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reschedule Dialog Modal */}
      {isRescheduleOpen && planStatusForDisplay && (
        <RescheduleDialog
          isOpen={isRescheduleOpen}
          onClose={() => setIsRescheduleOpen(false)}
          planStatus={planStatusForDisplay}
          onRescheduleApplied={async (preview) => {
            await refreshCalendarData()
            const firstPendingEntry = preview.updatedEntries.find(
              (entry) => entry.status === 'PLANNED'
            )
            if (firstPendingEntry) {
              setCurrentDate(parseIsoDate(firstPendingEntry.scheduledStart.slice(0, 10)))
            }
          }}
        />
      )}
    </div>
  )
}
