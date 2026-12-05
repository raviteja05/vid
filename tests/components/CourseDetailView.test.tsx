// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { CourseDetailView } from '../../src/renderer/src/features/courses/CourseDetailView'
import type { CourseDetails } from '../../src/shared/types'

const mockDetails: CourseDetails = {
  course: {
    id: 'course-1',
    title: 'Modern React Architecture',
    rootPath: 'C:\\Courses\\React',
    totalDurationSeconds: 3600,
    totalLessons: 2,
    completedLessons: 1,
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
    lastScannedAt: '2026-01-01',
    status: 'READY',
  },
  sections: [
    {
      id: 'sec-1',
      courseId: 'course-1',
      parentSectionId: null,
      name: '01 Introduction',
      relativePath: '01-intro',
      sortOrder: 1,
      totalDurationSeconds: 1800,
      lessons: [
        {
          id: 'l-1',
          courseId: 'course-1',
          fileId: 'f-1',
          title: 'Welcome to React',
          durationSeconds: 1800,
          sortOrder: 1,
          isPlayable: true,
          relativePath: '01-intro/welcome.mp4',
          completed: true,
          progressPercentage: 100,
        },
      ],
      files: [],
      subsections: [],
    },
    {
      id: 'sec-2',
      courseId: 'course-1',
      parentSectionId: null,
      name: '02 Deep Dive',
      relativePath: '02-deep-dive',
      sortOrder: 2,
      totalDurationSeconds: 1800,
      lessons: [
        {
          id: 'l-2',
          courseId: 'course-1',
          fileId: 'f-2',
          title: 'Hooks and State',
          durationSeconds: 1800,
          sortOrder: 1,
          isPlayable: true,
          relativePath: '02-deep-dive/hooks.mp4',
          completed: false,
          progressPercentage: 0,
        },
      ],
      files: [
        {
          id: 'f-cheatsheet',
          courseId: 'course-1',
          sectionId: 'sec-2',
          relativePath: '02-deep-dive/cheatsheet.pdf',
          fileName: 'cheatsheet.pdf',
          fileType: 'DOCUMENT',
          fileSize: 2048,
          modifiedAt: '2026-01-01',
          availabilityStatus: 'AVAILABLE',
        },
      ],
      subsections: [],
    },
  ],
  rootFiles: [],
  progressSummary: {
    totalLessons: 2,
    completedLessons: 1,
    completionPercentage: 50,
  },
}

describe('CourseDetailView Component', () => {
  const onBackMock = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()

    // Mock window.api
    window.api = {
      ...window.api,
      course: {
        ...window.api?.course,
        getCourseDetails: vi.fn().mockResolvedValue({
          success: true,
          data: mockDetails,
        }),
        rescanCourse: vi.fn().mockResolvedValue({
          success: true,
          data: mockDetails.course,
        }),
      },
      app: {
        ...window.api?.app,
        openExternal: vi.fn().mockResolvedValue({ success: true }),
      },
    } as any
  })

  it('renders course title, lesson count, and section names', async () => {
    render(<CourseDetailView courseId="course-1" onBack={onBackMock} />)

    await waitFor(() => {
      expect(screen.getByText('Modern React Architecture')).toBeInTheDocument()
    })

    expect(screen.getByText('01 Introduction')).toBeInTheDocument()
    expect(screen.getByText('02 Deep Dive')).toBeInTheDocument()
    expect(screen.getByText('Welcome to React')).toBeInTheDocument()
  })

  it('filters lessons based on search query', async () => {
    render(<CourseDetailView courseId="course-1" onBack={onBackMock} />)

    await waitFor(() => {
      expect(screen.getByText('Welcome to React')).toBeInTheDocument()
    })

    const searchInput = screen.getByPlaceholderText(/search lessons or files/i)
    fireEvent.change(searchInput, { target: { value: 'Hooks' } })

    // "Welcome to React" should no longer be visible under filtered results
    expect(screen.queryByText('Welcome to React')).not.toBeInTheDocument()
    // "Hooks and State" should remain
    expect(screen.getByText('Hooks and State')).toBeInTheDocument()
  })

  it('switches to resources tab and shows attachments with open button', async () => {
    render(<CourseDetailView courseId="course-1" onBack={onBackMock} />)

    await waitFor(() => {
      expect(screen.getByText('Modern React Architecture')).toBeInTheDocument()
    })

    const resourcesTab = screen.getByRole('button', { name: /resources & attachments/i })
    fireEvent.click(resourcesTab)

    expect(screen.getByText('cheatsheet.pdf')).toBeInTheDocument()

    const openBtn = screen.getByRole('button', { name: /open in os/i })
    fireEvent.click(openBtn)

    expect(window.api.app.openExternal).toHaveBeenCalled()
  })
})
