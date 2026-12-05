// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { RescheduleDialog } from '../../src/renderer/src/features/calendar/RescheduleDialog'
import type { SchedulePlanStatus } from '../../src/shared/types'
import type { WindowApi } from '../../src/shared/contracts'

describe('RescheduleDialog Component', () => {
  const mockPlanStatus: SchedulePlanStatus = {
    planId: 'plan-123',
    planTitle: 'Fullstack Rust Mastery',
    startDate: '2026-12-01',
    targetDate: '2026-12-10',
    status: 'BEHIND',
    varianceMinutes: -60,
    learningDebtMinutes: 60,
    learningDebtHours: 1.0,
    plannedMinutesToDate: 120,
    completedMinutesToDate: 60,
    totalPlannedMinutes: 300,
    totalCompletedMinutes: 60,
    totalLessons: 10,
    completedLessons: 2,
    isFeasible: false,
    projectedCompletionDate: '2026-12-12',
  }

  const mockPreview = {
    planId: 'plan-123',
    strategy: 'AUTO_REALLOCATE' as const,
    learningDebtMinutes: 60,
    learningDebtHours: 1.0,
    missedSessionsCount: 1,
    reallocatedSessionsCount: 3,
    projectedCompletionDate: '2026-12-12',
    deadlineMet: false,
    originalTargetDate: '2026-12-10',
    newTargetDate: '2026-12-12',
    updatedEntries: [],
    explanation: 'Recovered 60 mins of missed study across future study days starting from today.',
  }

  let mockApi: Partial<WindowApi>
  const mockOnClose = vi.fn()
  const mockOnRescheduleApplied = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    mockApi = {
      calendar: {
        getAvailability: vi.fn(),
        setAvailability: vi.fn(),
        getSchedule: vi.fn(),
        generateSchedule: vi.fn(),
        clearSchedule: vi.fn(),
        getPlanStatus: vi.fn(),
        previewReschedule: vi.fn().mockResolvedValue({ success: true, data: mockPreview }),
        applyReschedule: vi.fn().mockResolvedValue({ success: true, data: mockPreview }),
      } as any,
    }
    window.api = mockApi as any
  })

  it('renders learning debt callout, recovery strategies, and impact preview', async () => {
    render(
      <RescheduleDialog
        isOpen={true}
        onClose={mockOnClose}
        planStatus={mockPlanStatus}
        onRescheduleApplied={mockOnRescheduleApplied}
      />
    )

    expect(screen.getByText('Learning Debt Recovery & Rescheduler')).toBeInTheDocument()
    expect(screen.getByText(/60 mins/)).toBeInTheDocument()
    expect(screen.getByText('Auto Reallocate without Overload')).toBeInTheDocument()
    expect(screen.getByText('Extend Target Deadline')).toBeInTheDocument()
    expect(screen.getByText('Increase Daily Study Capacity')).toBeInTheDocument()

    await waitFor(() => {
      expect(screen.getByText(/Recovered 60 mins of missed study/)).toBeInTheDocument()
      expect(screen.getAllByText('2026-12-12')).toHaveLength(2)
      expect(screen.getByText('Projected Finish:')).toBeInTheDocument()
      expect(screen.getByText('Deadline will be missed')).toBeInTheDocument()
    })
  })

  it('switches strategy and applies reschedule', async () => {
    render(
      <RescheduleDialog
        isOpen={true}
        onClose={mockOnClose}
        planStatus={mockPlanStatus}
        onRescheduleApplied={mockOnRescheduleApplied}
      />
    )

    await waitFor(() => {
      expect(screen.getByText('Apply Reschedule')).toBeInTheDocument()
      expect(screen.getAllByText('2026-12-12')).toHaveLength(2)
    })

    const extendRadio = screen.getByLabelText(/Extend Target Deadline/)
    fireEvent.click(extendRadio)

    await waitFor(() => {
      expect(screen.getByTestId('apply-reschedule-button')).not.toBeDisabled()
    })

    const applyButton = screen.getByTestId('apply-reschedule-button')
    fireEvent.click(applyButton)

    await waitFor(() => {
      expect(mockApi.calendar?.applyReschedule).toHaveBeenCalledWith(
        expect.objectContaining({
          planId: 'plan-123',
          strategy: 'EXTEND_DEADLINE',
        })
      )
      expect(mockOnRescheduleApplied).toHaveBeenCalled()
      expect(mockOnRescheduleApplied).toHaveBeenCalledWith(mockPreview)
      expect(mockOnClose).toHaveBeenCalled()
    })
  })
})
