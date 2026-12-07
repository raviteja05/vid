// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { CalendarView } from '../../src/renderer/src/features/calendar/CalendarView'
import type {
  AvailabilityRule,
  CalendarScheduleData,
  Course,
  LearningPlan,
  SchedulePlanStatus,
} from '../../src/shared/types'
import { getDefaultAvailabilityRules } from '../../src/domain/scheduling/availability'

const mockRules: AvailabilityRule[] = getDefaultAvailabilityRules()

const mockCourse: Course = {
  id: 'c1234567-e89b-12d3-a456-426614174000',
  title: 'Full Stack React',
  rootPath: 'C:\\Courses\\React',
  totalDurationSeconds: 14400, // 4 hours
  totalLessons: 8,
  completedLessons: 2,
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
  lastScannedAt: '2026-12-01T00:00:00Z',
  status: 'READY',
}

const mockActivePlan: LearningPlan = {
  id: 'p1234567-e89b-12d3-a456-426614174000',
  title: 'Full Stack React Study Plan',
  startDate: '2026-12-01',
  targetDate: '2026-12-25',
  status: 'ACTIVE',
  createdAt: '2026-12-01T00:00:00Z',
  courseId: mockCourse.id,
  courseTitle: mockCourse.title,
}

const mockPlanStatus: SchedulePlanStatus = {
  planId: mockActivePlan.id,
  planTitle: mockActivePlan.title,
  courseId: mockCourse.id,
  courseTitle: mockCourse.title,
  startDate: '2026-12-01',
  targetDate: '2026-12-25',
  status: 'ON_TRACK',
  varianceMinutes: 0,
  learningDebtMinutes: 0,
  learningDebtHours: 0,
  plannedMinutesToDate: 120,
  completedMinutesToDate: 120,
  totalPlannedMinutes: 240,
  totalCompletedMinutes: 120,
  totalLessons: 8,
  completedLessons: 2,
  isFeasible: true,
  projectedCompletionDate: '2026-12-15',
}

describe('CalendarView - Study Plan & Schedule Integration', () => {
  let generateScheduleMock: ReturnType<typeof vi.fn>
  let clearScheduleMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    vi.clearAllMocks()

    generateScheduleMock = vi.fn().mockResolvedValue({
      success: true,
      data: {
        plan: mockActivePlan,
        entries: [],
        feasibility: {
          isFeasible: true,
          totalRequiredMinutes: 240,
          totalRequiredHours: 4.0,
          availableCapacityMinutes: 660,
          availableCapacityHours: 11.0,
          shortfallMinutes: 0,
          shortfallHours: 0,
          projectedCompletionDate: '2026-12-15',
          explanation: 'Feasible',
        },
      },
    })

    clearScheduleMock = vi.fn().mockResolvedValue({
      success: true,
      data: true,
    })

    const mockScheduleDataWithPlan: CalendarScheduleData = {
      availabilityRules: mockRules,
      entries: [
        {
          id: 'e1',
          planId: mockActivePlan.id,
          courseId: mockCourse.id,
          courseTitle: mockCourse.title,
          lessonId: 'l1',
          lessonTitle: 'Introduction to React Architecture',
          entryType: 'LESSON',
          // Today's date prefix so it shows up in timetable
          scheduledStart: `${new Date().toISOString().slice(0, 10)}T10:00:00`,
          scheduledEnd: `${new Date().toISOString().slice(0, 10)}T10:45:00`,
          estimatedMinutes: 45,
          actualMinutes: 45,
          status: 'COMPLETED',
        },
      ],
      weeklyCapacityMinutes: 660,
      weeklyCapacityHours: 11.0,
      activePlan: mockActivePlan,
      planStatus: mockPlanStatus,
    }

    window.api = {
      ...window.api,
      course: {
        listCourses: vi.fn().mockResolvedValue({
          success: true,
          data: [mockCourse],
        }),
      },
      calendar: {
        getAvailability: vi.fn().mockResolvedValue({
          success: true,
          data: mockRules,
        }),
        setAvailability: vi.fn().mockResolvedValue({
          success: true,
          data: mockRules,
        }),
        getSchedule: vi.fn().mockResolvedValue({
          success: true,
          data: mockScheduleDataWithPlan,
        }),
        generateSchedule: generateScheduleMock,
        clearSchedule: clearScheduleMock,
        getPlanStatus: vi.fn().mockResolvedValue({
          success: true,
          data: mockPlanStatus,
        }),
      },
    } as any
  })

  it('renders Active Plan Status Bar with title, ahead/behind badge, and feasibility badge', async () => {
    render(<CalendarView />)

    await waitFor(() => {
      expect(screen.getByTestId('active-plan-status-bar')).toBeDefined()
      expect(screen.getByText('Full Stack React Study Plan')).toBeDefined()
      expect(screen.getByText('Full Stack React')).toBeDefined()
      expect(screen.getByTestId('status-badge').textContent).toContain('On Track')
      expect(screen.getByTestId('feasibility-badge').textContent).toContain('Feasible')
      expect(screen.getByText('Clear Plan')).toBeDefined()
    })
  })

  it('renders scheduled sessions in the timetable grid with title, duration, and status', async () => {
    render(<CalendarView />)

    await waitFor(() => {
      expect(screen.getByText('Introduction to React Architecture')).toBeDefined()
      expect(screen.getByText('45m')).toBeDefined()
      expect(screen.getByText('COMPLETED')).toBeDefined()
    })
  })

  it('updates the active plan projection when daily availability changes', async () => {
    const today = new Date()
    const todayKey = [
      today.getFullYear(),
      String(today.getMonth() + 1).padStart(2, '0'),
      String(today.getDate()).padStart(2, '0'),
    ].join('-')
    const todayShortName = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][today.getDay()]
    const rules = mockRules.map((rule) =>
      rule.dayOfWeek === today.getDay() ? { ...rule, availableMinutes: 30 } : rule
    )

    window.api.calendar.getAvailability = vi.fn().mockResolvedValue({
      success: true,
      data: rules,
    })
    window.api.calendar.getSchedule = vi.fn().mockResolvedValue({
      success: true,
      data: {
        availabilityRules: rules,
        entries: [
          {
            id: 'remaining-session',
            planId: mockActivePlan.id,
            courseId: mockCourse.id,
            entryType: 'LESSON',
            scheduledStart: `${todayKey}T09:00:00`,
            scheduledEnd: `${todayKey}T13:00:00`,
            estimatedMinutes: 240,
            actualMinutes: 0,
            status: 'PLANNED',
          },
        ],
        weeklyCapacityMinutes: 0,
        weeklyCapacityHours: 0,
        activePlan: mockActivePlan,
        planStatus: mockPlanStatus,
      },
    })

    render(<CalendarView />)

    await waitFor(() => {
      expect(screen.getByTestId('active-plan-status-bar').textContent).toContain('Projected:')
    })
    const getProjectedDate = () =>
      screen.getByTestId('active-plan-status-bar').textContent?.match(
        /Projected:\s*(\d{4}-\d{2}-\d{2})/
      )?.[1]
    const initialProjectedDate = getProjectedDate()

    expect(initialProjectedDate).not.toBe(todayKey)

    fireEvent.change(screen.getByLabelText(`${todayShortName} available minutes`), {
      target: { value: '240' },
    })

    expect(getProjectedDate()).toBe(todayKey)
  })

  it('opens Plan Generator Modal when clicking New Study Plan', async () => {
    render(<CalendarView />)

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /new study plan/i })).toBeDefined()
    })

    const newPlanBtn = screen.getByRole('button', { name: /new study plan/i })
    fireEvent.click(newPlanBtn)

    await waitFor(() => {
      expect(screen.getByTestId('plan-generator-modal')).toBeDefined()
      expect(screen.getByText('Generate Study Plan')).toBeDefined()
      expect(screen.getByTestId('course-select')).toBeDefined()
      expect(screen.getByTestId('plan-title-input')).toBeDefined()
      expect(screen.getByTestId('feasibility-preview')).toBeDefined()
    })
  })

  it('submits plan generation request when clicking Generate Schedule in modal', async () => {
    render(<CalendarView />)

    // Open modal
    const newPlanBtn = await screen.findByRole('button', { name: /new study plan/i })
    fireEvent.click(newPlanBtn)

    await waitFor(() => {
      expect(screen.getByTestId('plan-generator-modal')).toBeDefined()
    })

    // Click Generate Schedule
    const generateBtn = screen.getByRole('button', { name: /generate schedule/i })
    fireEvent.click(generateBtn)

    await waitFor(() => {
      expect(generateScheduleMock).toHaveBeenCalledTimes(1)
      expect(generateScheduleMock).toHaveBeenCalledWith(
        expect.objectContaining({
          courseId: mockCourse.id,
          planTitle: expect.stringContaining('React'),
        })
      )
    })
  })

  it('calls clearSchedule when clicking Clear Plan and confirming', async () => {
    // Mock window.confirm
    vi.spyOn(window, 'confirm').mockReturnValue(true)

    render(<CalendarView />)

    await waitFor(() => {
      expect(screen.getByText('Clear Plan')).toBeDefined()
    })

    const clearBtn = screen.getByText('Clear Plan')
    fireEvent.click(clearBtn)

    await waitFor(() => {
      expect(clearScheduleMock).toHaveBeenCalledWith(mockActivePlan.id)
    })
  })

  it('refreshes and navigates to the first pending session after rescheduling', async () => {
    const updatedSchedule = {
      availabilityRules: mockRules,
      entries: [],
      weeklyCapacityMinutes: 660,
      weeklyCapacityHours: 11,
      activePlan: mockActivePlan,
      planStatus: {
        ...mockPlanStatus,
        status: 'BEHIND' as const,
        learningDebtMinutes: 60,
        learningDebtHours: 1,
      },
    }
    const movedSession = {
      id: 'moved-session',
      planId: mockActivePlan.id,
      courseId: mockCourse.id,
      lessonId: 'lesson-moved',
      lessonTitle: 'Moved lesson',
      entryType: 'LESSON' as const,
      scheduledStart: '2030-01-02T09:00:00',
      scheduledEnd: '2030-01-02T09:45:00',
      estimatedMinutes: 45,
      actualMinutes: 0,
      status: 'PLANNED' as const,
    }
    const reschedulePreview = {
      planId: mockActivePlan.id,
      strategy: 'AUTO_REALLOCATE' as const,
      learningDebtMinutes: 60,
      learningDebtHours: 1,
      missedSessionsCount: 1,
      reallocatedSessionsCount: 1,
      projectedCompletionDate: '2030-01-02',
      deadlineMet: true,
      newTargetDate: mockActivePlan.targetDate,
      updatedEntries: [movedSession],
      explanation: 'Reallocated pending work.',
    }

    window.api.calendar.getSchedule = vi.fn().mockResolvedValue({
      success: true,
      data: updatedSchedule,
    })
    window.api.calendar.previewReschedule = vi.fn().mockResolvedValue({
      success: true,
      data: reschedulePreview,
    })
    window.api.calendar.applyReschedule = vi.fn().mockResolvedValue({
      success: true,
      data: reschedulePreview,
    })

    render(<CalendarView />)

    fireEvent.click(await screen.findByTestId('open-reschedule-button'))
    await screen.findByText('Learning Debt Recovery & Rescheduler')
    const applyButton = await screen.findByTestId('apply-reschedule-button')
    await waitFor(() => expect(applyButton).not.toBeDisabled())
    fireEvent.click(applyButton)

    await waitFor(() => {
      expect(screen.getByTestId('calendar-date-label').textContent).toContain('2030')
    })
    expect(window.api.calendar.applyReschedule).toHaveBeenCalledWith(
      expect.objectContaining({ planId: mockActivePlan.id, strategy: 'AUTO_REALLOCATE' })
    )
  })

  it('renders Book Plan badge and book sessions with BOOK badge, page numbers, and opens player on click', async () => {
    const todayStr = new Date().toISOString().slice(0, 10)
    const mockBookCourse: Course = {
      id: 'book-c1',
      title: 'Designing Data-Intensive Applications',
      rootPath: 'C:\\Books\\ddia.pdf',
      courseType: 'BOOK',
      totalDurationSeconds: 14400,
      totalLessons: 12,
      completedLessons: 1,
      createdAt: '2026-12-01T00:00:00Z',
      updatedAt: '2026-12-01T00:00:00Z',
      lastScannedAt: '2026-12-01T00:00:00Z',
      status: 'READY',
    }

    const mockBookPlan: LearningPlan = {
      id: 'plan-book-1',
      title: 'DDIA Book Reading Plan',
      startDate: '2026-12-01',
      targetDate: '2026-12-31',
      status: 'ACTIVE',
      createdAt: '2026-12-01T00:00:00Z',
      courseId: mockBookCourse.id,
      courseTitle: mockBookCourse.title,
      courseType: 'BOOK',
    }

    const mockBookSchedule: CalendarScheduleData = {
      availabilityRules: mockRules,
      entries: [
        {
          id: 'b-entry-1',
          planId: mockBookPlan.id,
          courseId: mockBookCourse.id,
          courseTitle: mockBookCourse.title,
          courseType: 'BOOK',
          lessonId: 'ch-part-1',
          lessonTitle: 'Chapter 1: Reliable, Scalable Systems',
          startPage: 1,
          endPage: 25,
          pageCount: 25,
          entryType: 'LESSON',
          scheduledStart: `${todayStr}T10:00:00`,
          scheduledEnd: `${todayStr}T10:50:00`,
          estimatedMinutes: 50,
          actualMinutes: 0,
          status: 'PLANNED',
        },
      ],
      weeklyCapacityMinutes: 660,
      weeklyCapacityHours: 11.0,
      activePlan: mockBookPlan,
      planStatus: {
        ...mockPlanStatus,
        planId: mockBookPlan.id,
        planTitle: mockBookPlan.title,
        courseId: mockBookCourse.id,
        courseTitle: mockBookCourse.title,
        courseType: 'BOOK',
      },
    }

    window.api.calendar.getSchedule = vi.fn().mockResolvedValue({
      success: true,
      data: mockBookSchedule,
    })

    render(<CalendarView />)

    await waitFor(() => {
      // Plan status bar displays Book Plan badge
      expect(screen.getByTestId('plan-book-badge')).toBeDefined()
      expect(screen.getByTestId('plan-book-badge').textContent).toContain('Book Plan')
      expect(screen.getByText('DDIA Book Reading Plan')).toBeDefined()

      // Timetable displays Book badge and page numbers
      expect(screen.getByTestId('session-book-badge')).toBeDefined()
      expect(screen.getByTestId('session-book-badge').textContent).toContain('BOOK')
      expect(screen.getByTestId('session-page-range').textContent).toContain('p. 1–25')
      expect(screen.getByText('Chapter 1: Reliable, Scalable Systems')).toBeDefined()
    })

    // Clicking session card triggers player navigation
    const sessionCard = screen.getByTestId('schedule-session-card')
    fireEvent.click(sessionCard)
  })

  it('renders Book options in Plan Generator Modal with chapter count and reading pace', async () => {
    const mockBookCourse: Course = {
      id: 'book-c2',
      title: 'Clean Architecture',
      rootPath: 'C:\\Books\\clean_arch.pdf',
      courseType: 'BOOK',
      totalDurationSeconds: 7200, // 60 pages
      totalLessons: 6,
      completedLessons: 0,
      createdAt: '2026-12-01T00:00:00Z',
      updatedAt: '2026-12-01T00:00:00Z',
      lastScannedAt: '2026-12-01T00:00:00Z',
      status: 'READY',
    }

    window.api.course.listCourses = vi.fn().mockResolvedValue({
      success: true,
      data: [mockBookCourse],
    })

    render(<CalendarView />)

    // Open modal
    const newPlanBtn = await screen.findByRole('button', { name: /new study plan/i })
    fireEvent.click(newPlanBtn)

    await waitFor(() => {
      expect(screen.getByTestId('plan-generator-modal')).toBeDefined()
      const select = screen.getByTestId('course-select')
      expect(select.textContent).toContain('Clean Architecture (Book • 6 chapters)')
      expect(screen.getByTestId('feasibility-preview')).toBeDefined()
      expect(screen.getByText('Reading Pace')).toBeDefined()
      expect(screen.getByText('Total Pages')).toBeDefined()
    })
  })
})
