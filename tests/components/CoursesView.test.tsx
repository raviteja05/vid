// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { CoursesView } from '../../src/renderer/src/features/courses/CoursesView'
import type { Course } from '../../src/shared/types'

const mockCourses: Course[] = [
  {
    id: 'course-1',
    title: 'Modern React Architecture',
    rootPath: 'C:\\Courses\\React',
    description: 'React masterclass',
    totalDurationSeconds: 3600,
    totalLessons: 10,
    completedLessons: 4,
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
    lastScannedAt: '2026-12-01T00:00:00Z',
    status: 'READY',
  },
]

describe('CoursesView Component', () => {
  beforeEach(() => {
    vi.clearAllMocks()

    window.api = {
      ...window.api,
      course: {
        ...window.api?.course,
        listCourses: vi.fn().mockResolvedValue({
          success: true,
          data: mockCourses,
        }),
        rescanCourse: vi.fn().mockResolvedValue({
          success: true,
          data: mockCourses[0],
        }),
        resetCourse: vi.fn().mockResolvedValue({
          success: true,
          data: true,
        }),
        deleteCourse: vi.fn().mockResolvedValue({
          success: true,
          data: true,
        }),
      },
      app: {
        ...window.api?.app,
        selectDirectory: vi.fn().mockResolvedValue({ success: true, data: 'C:\\NewCourse' }),
      },
    } as any
  })

  it('renders imported courses list with title and lesson count', async () => {
    render(<CoursesView />)

    await waitFor(() => {
      expect(screen.getByText('Modern React Architecture')).toBeInTheDocument()
    })

    expect(screen.getByText(/10 lessons/i)).toBeInTheDocument()
  })

  it('triggers course reset when clicking reset button and confirming', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)

    render(<CoursesView />)

    await waitFor(() => {
      expect(screen.getByText('Modern React Architecture')).toBeInTheDocument()
    })

    const resetBtn = screen.getByTestId('reset-course-course-1')
    fireEvent.click(resetBtn)

    await waitFor(() => {
      expect(window.api.course.resetCourse).toHaveBeenCalledWith({ courseId: 'course-1' })
    })
  })

  it('triggers course delete when clicking delete button and confirming', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)

    render(<CoursesView />)

    await waitFor(() => {
      expect(screen.getByText('Modern React Architecture')).toBeInTheDocument()
    })

    const deleteBtn = screen.getByTestId('delete-course-course-1')
    fireEvent.click(deleteBtn)

    await waitFor(() => {
      expect(window.api.course.deleteCourse).toHaveBeenCalledWith('course-1')
    })
  })
})
