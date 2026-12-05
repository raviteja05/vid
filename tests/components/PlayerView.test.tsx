// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { PlayerView } from '../../src/renderer/src/features/player/PlayerView'
import { useNavigationStore } from '../../src/renderer/src/stores/navigationStore'
import type { CourseDetails } from '../../src/shared/types'

const mockDetails: CourseDetails = {
  course: {
    id: 'course-p5',
    title: 'Advanced TypeScript Patterns',
    rootPath: 'C:\\Courses\\TypeScript',
    totalDurationSeconds: 1800,
    totalLessons: 2,
    completedLessons: 0,
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
    lastScannedAt: '2026-01-01',
    status: 'READY',
  },
  sections: [
    {
      id: 'sec-1',
      courseId: 'course-p5',
      parentSectionId: null,
      name: '01 Generics',
      relativePath: '01-generics',
      sortOrder: 1,
      totalDurationSeconds: 1800,
      lessons: [
        {
          id: 'l-1',
          courseId: 'course-p5',
          fileId: 'f-1',
          title: 'Generic Constraints',
          durationSeconds: 900,
          sortOrder: 1,
          isPlayable: true,
          relativePath: '01-generics/constraints.mp4',
        },
        {
          id: 'l-2',
          courseId: 'course-p5',
          fileId: 'f-2',
          title: 'Conditional Types',
          durationSeconds: 900,
          sortOrder: 2,
          isPlayable: true,
          relativePath: '01-generics/conditional.mp4',
        },
      ],
      files: [],
      subsections: [],
    },
  ],
  rootFiles: [],
  progressSummary: {
    totalLessons: 2,
    completedLessons: 0,
    completionPercentage: 0,
  },
}

describe('PlayerView Component', () => {
  beforeEach(() => {
    vi.clearAllMocks()

    useNavigationStore.setState({
      currentTab: 'player',
      selectedCourseId: 'course-p5',
      selectedLessonId: 'l-1',
    })

    window.api = {
      ...window.api,
      course: {
        ...window.api?.course,
        getCourseDetails: vi.fn().mockResolvedValue({
          success: true,
          data: mockDetails,
        }),
        listCourses: vi.fn().mockResolvedValue({
          success: true,
          data: [mockDetails.course],
        }),
      },
      lesson: {
        ...window.api?.lesson,
        getProgress: vi.fn().mockResolvedValue({
          success: true,
          data: {
            lessonId: 'l-1',
            courseId: 'course-p5',
            lastPositionSeconds: 45,
            watchedSeconds: 45,
            completionPercentage: 5,
            completed: false,
            lastWatchedAt: '2026-01-01',
          },
        }),
        saveProgress: vi.fn().mockResolvedValue({
          success: true,
          data: null,
        }),
      },
      app: {
        ...window.api?.app,
        openExternal: vi.fn().mockResolvedValue({ success: true }),
      },
    } as any
  })

  it('renders video player stage and lesson details', async () => {
    render(<PlayerView />)

    await waitFor(() => {
      expect(screen.getByText('Advanced TypeScript Patterns')).toBeInTheDocument()
    })

    expect(screen.getAllByText('Generic Constraints').length).toBeGreaterThan(0)
    expect(screen.getByText('Course Content')).toBeInTheDocument()
    expect(screen.getByText('01 Generics')).toBeInTheDocument()
  })

  it('navigates to next lesson when next button clicked', async () => {
    render(<PlayerView />)

    await waitFor(() => {
      expect(screen.getAllByText('Generic Constraints').length).toBeGreaterThan(0)
    })

    const nextBtn = screen.getByTitle(/next lesson/i)
    fireEvent.click(nextBtn)

    await waitFor(() => {
      expect(screen.getAllByText('Conditional Types').length).toBeGreaterThan(0)
    })
  })

  it('allows changing playback speed', async () => {
    render(<PlayerView />)

    await waitFor(() => {
      expect(screen.getAllByText('Generic Constraints').length).toBeGreaterThan(0)
    })

    const speedSelect = screen.getByLabelText(/playback speed/i)
    fireEvent.change(speedSelect, { target: { value: '1.5' } })

    expect(speedSelect).toHaveValue('1.5')
  })
})
