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
})
