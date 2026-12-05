// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { CalendarView } from '../../src/renderer/src/features/calendar/CalendarView'
import type { AvailabilityRule, CalendarScheduleData } from '../../src/shared/types'
import { getDefaultAvailabilityRules } from '../../src/domain/scheduling/availability'

const mockRules: AvailabilityRule[] = getDefaultAvailabilityRules()

const mockScheduleData: CalendarScheduleData = {
  availabilityRules: mockRules,
  entries: [],
  weeklyCapacityMinutes: 660,
  weeklyCapacityHours: 11.0,
}

describe('CalendarView Component', () => {
  beforeEach(() => {
    vi.clearAllMocks()

    // Mock window.api.calendar
    window.api = {
      ...window.api,
      calendar: {
        getAvailability: vi.fn().mockResolvedValue({
          success: true,
          data: mockRules,
        }),
        setAvailability: vi.fn().mockImplementation((rules: AvailabilityRule[]) =>
          Promise.resolve({
            success: true,
            data: rules,
          })
        ),
        getSchedule: vi.fn().mockResolvedValue({
          success: true,
          data: mockScheduleData,
        }),
      },
    } as any
  })

  it('renders Weekly Capacity Budget card and initial capacity (11.0 hrs / week)', async () => {
    render(<CalendarView />)

    await waitFor(() => {
      expect(screen.getByText('Weekly Study Capacity Budget')).toBeDefined()
      expect(screen.getByTestId('weekly-hours').textContent).toContain('11.0 hrs / week')
    })

    // Check weekday column headers
    expect(screen.getAllByText('Mon').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Tue').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Wed').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Thu').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Fri').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Sat').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Sun').length).toBeGreaterThan(0)
  })

  it('updates live weekly hours when modifying day minutes', async () => {
    render(<CalendarView />)

    await waitFor(() => {
      expect(screen.getByTestId('weekly-hours').textContent).toContain('11.0 hrs / week')
    })

    // Find Monday's minutes input (initially 60m)
    const monInput = screen.getByLabelText('Mon available minutes') as HTMLInputElement
    expect(monInput.value).toBe('60')

    // Change Monday to 120m (+60m -> 720m -> 12.0h)
    fireEvent.change(monInput, { target: { value: '120' } })

    expect(screen.getByTestId('weekly-hours').textContent).toContain('12.0 hrs / week')
  })

  it('excludes rest days from live weekly hours when toggling rest day', async () => {
    render(<CalendarView />)

    await waitFor(() => {
      expect(screen.getByTestId('weekly-hours').textContent).toContain('11.0 hrs / week')
    })

    // Toggle Sunday (120m) as Rest day -> 660 - 120 = 540m -> 9.0h
    const sunRestCheckbox = screen.getByLabelText('Sun rest day') as HTMLInputElement
    expect(sunRestCheckbox.checked).toBe(false)

    fireEvent.click(sunRestCheckbox)

    expect(sunRestCheckbox.checked).toBe(true)
    expect(screen.getByTestId('weekly-hours').textContent).toContain('9.0 hrs / week')
    expect(screen.getAllByText('Rest Day').length).toBeGreaterThan(0)
  })

  it('calls window.api.calendar.setAvailability when clicking Save Budget', async () => {
    render(<CalendarView />)

    await waitFor(() => {
      expect(screen.getByText('Save Budget')).toBeDefined()
    })

    const saveButton = screen.getByText('Save Budget')
    fireEvent.click(saveButton)

    await waitFor(() => {
      expect(window.api.calendar.setAvailability).toHaveBeenCalledTimes(1)
      expect(screen.getByText('Saved!')).toBeDefined()
    })
  })

  it('switches between Day, Week, and Month views', async () => {
    render(<CalendarView />)

    await waitFor(() => {
      expect(screen.getByText('Learning Calendar')).toBeDefined()
    })

    // Switch to Day view
    const dayBtn = screen.getByRole('button', { name: /^day$/i })
    fireEvent.click(dayBtn)

    expect(screen.getByText(/Scheduled Sessions/i)).toBeDefined()

    // Switch to Month view
    const monthBtn = screen.getByRole('button', { name: /^month$/i })
    fireEvent.click(monthBtn)

    // Month headers
    expect(screen.getAllByText('Mon').length).toBeGreaterThan(0)

    // Switch back to Week view
    const weekBtn = screen.getByRole('button', { name: /^week$/i })
    fireEvent.click(weekBtn)

    expect(screen.getByText('Weekly Study Capacity Budget')).toBeDefined()
  })

  it('displays Phase 8 deterministic study scheduler empty state notice', async () => {
    render(<CalendarView />)

    await waitFor(() => {
      expect(screen.getByText('Deterministic Study Scheduler')).toBeDefined()
      expect(screen.getByText(/Phase 8 activation/i)).toBeDefined()
    })
  })
})
