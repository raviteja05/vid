// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { DashboardView } from '../../src/renderer/src/features/dashboard/DashboardView'
import { useNavigationStore } from '../../src/renderer/src/stores/navigationStore'
import type { DashboardOverview } from '../../src/shared/types'

const mockOverview: DashboardOverview = {
  continueLearning: {
    course: {
      id: 'c-101',
      title: 'Modern Fullstack Architecture',
      rootPath: 'C:\\Courses\\Fullstack',
      totalDurationSeconds: 7200,
      totalLessons: 10,
      completedLessons: 4,
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
      lastScannedAt: '2026-01-01',
      status: 'READY',
    },
    lesson: {
      id: 'l-202',
      courseId: 'c-101',
      fileId: 'f-202',
      title: 'Microfrontends with Module Federation',
      durationSeconds: 1200,
      sortOrder: 3,
      isPlayable: true,
      relativePath: '03-microfrontends.mp4',
    },
    progress: {
      lessonId: 'l-202',
      courseId: 'c-101',
      lastPositionSeconds: 600,
      watchedSeconds: 600,
      completionPercentage: 50,
      completed: false,
      lastWatchedAt: '2026-01-02T10:00:00Z',
    },
  },
  metrics: {
    activeCourses: 3,
    totalWatchedSeconds: 5400, // 1h 30m
    completedLessons: 7,
    totalLessons: 25,
    overallCompletionPercentage: 28,
  },
  recentActivity: [
    {
      courseId: 'c-101',
      courseTitle: 'Modern Fullstack Architecture',
      lessonId: 'l-202',
      lessonTitle: 'Microfrontends with Module Federation',
      durationSeconds: 1200,
      watchedSeconds: 600,
      completionPercentage: 50,
      completed: false,
      lastWatchedAt: '2026-01-02T10:00:00Z',
    },
  ],
}

describe('DashboardView Component', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useNavigationStore.setState({
      currentTab: 'dashboard',
      selectedCourseId: null,
      selectedLessonId: null,
    })

    // Mock window.api
    window.api = {
      ...window.api,
      stats: {
        getDashboard: vi.fn().mockResolvedValue({
          success: true,
          data: mockOverview,
        }),
      },
    } as any
  })

  it('renders dashboard metrics correctly', async () => {
    render(<DashboardView />)

    await waitFor(() => {
      // Check active courses
      expect(screen.getByText('3')).toBeDefined()
      // Check learning time
      expect(screen.getByText('1h 30m')).toBeDefined()
      // Check completed lessons count
      expect(screen.getByText('7 / 25')).toBeDefined()
      // Check overall progress
      expect(screen.getByText('28%')).toBeDefined()
    })
  })

  it('renders continue learning banner and launches player on resume click', async () => {
    render(<DashboardView />)

    await waitFor(() => {
      expect(screen.getByText('Modern Fullstack Architecture')).toBeDefined()
      expect(screen.getAllByText('Microfrontends with Module Federation').length).toBeGreaterThan(0)
      expect(screen.getByText(/50% watched/)).toBeDefined()
    })

    const resumeBtn = screen.getByRole('button', { name: /Resume Learning/i })
    expect(resumeBtn).toBeDefined()

    fireEvent.click(resumeBtn)

    const nav = useNavigationStore.getState()
    expect(nav.currentTab).toBe('player')
    expect(nav.selectedCourseId).toBe('c-101')
    expect(nav.selectedLessonId).toBe('l-202')
  })

  it('renders empty state when no courses or activity exist', async () => {
    window.api.stats.getDashboard = vi.fn().mockResolvedValue({
      success: true,
      data: {
        continueLearning: null,
        metrics: {
          activeCourses: 0,
          totalWatchedSeconds: 0,
          completedLessons: 0,
          totalLessons: 0,
          overallCompletionPercentage: 0,
        },
        recentActivity: [],
      },
    })

    render(<DashboardView />)

    await waitFor(() => {
      expect(screen.getByText('No active course in progress')).toBeDefined()
      expect(screen.getByText('No recent learning activity')).toBeDefined()
    })
  })
})
