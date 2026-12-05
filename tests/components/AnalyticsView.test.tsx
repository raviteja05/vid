// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { AnalyticsView } from '../../src/renderer/src/features/analytics/AnalyticsView'
import type { AnalyticsSummary } from '../../src/shared/types'

// Mock ResponsiveContainer for jsdom testing
vi.mock('recharts', async () => {
  const actual: any = await vi.importActual('recharts')
  return {
    ...actual,
    ResponsiveContainer: ({ children }: any) => <div style={{ width: 500, height: 300 }}>{children}</div>,
  }
})

const mockSummary: AnalyticsSummary = {
  totalActiveMinutes: 180,
  totalActiveHours: 3.0,
  averageDailyMinutes: 25.7,
  consistencyScore: 85,
  learningDebtMinutes: 45,
  learningDebtHours: 0.8,
  projectedOverallFinishDate: '2026-03-25',
  timeSeries: [
    { date: '2026-03-01', dayLabel: 'Sun', actualMinutes: 30, plannedMinutes: 30 },
    { date: '2026-03-02', dayLabel: 'Mon', actualMinutes: 45, plannedMinutes: 60 },
  ],
  coursesTrend: [
    {
      courseId: 'c1',
      courseTitle: 'Fullstack Next.js',
      totalDurationMinutes: 600,
      completedMinutes: 180,
      remainingMinutes: 420,
      completionPercentage: 30,
      projectedFinishDate: '2026-03-20',
      dailyPaceMinutes: 25.7,
    },
  ],
}

describe('AnalyticsView Component', () => {
  beforeEach(() => {
    ;(window as any).api = {
      analytics: {
        getSummary: vi.fn().mockResolvedValue({ success: true, data: mockSummary }),
      },
    }
  })

  it('renders analytics metrics cards accurately', async () => {
    render(<AnalyticsView />)

    await waitFor(() => {
      expect(screen.getByText('3 hrs')).toBeInTheDocument()
      expect(screen.getByText('25.7 m/day')).toBeInTheDocument()
      expect(screen.getByText('85%')).toBeInTheDocument()
      expect(screen.getByText('0.8 hrs')).toBeInTheDocument()
      expect(screen.getByText('45 min backlog to reschedule')).toBeInTheDocument()
    })
  })

  it('renders course completion trajectory forecasts', async () => {
    render(<AnalyticsView />)

    await waitFor(() => {
      expect(screen.getByText('Fullstack Next.js')).toBeInTheDocument()
      expect(screen.getByText(/Est\. Finish: 2026-03-20/)).toBeInTheDocument()
      expect(screen.getByText(/Projected All Finish: 2026-03-25/)).toBeInTheDocument()
    })
  })
})
