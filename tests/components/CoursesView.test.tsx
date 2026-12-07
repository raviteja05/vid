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
      book: {
        importBook: vi.fn().mockResolvedValue({
          success: true,
          data: {
            id: 'book-1',
            title: 'Clean Code',
            rootPath: 'C:\\Books\\CleanCode.pdf',
            courseType: 'BOOK',
            totalLessons: 17,
            totalDurationSeconds: 7200,
            completedLessons: 0,
            status: 'READY',
          },
        }),
      },
      app: {
        ...window.api?.app,
        selectDirectory: vi.fn().mockResolvedValue({ success: true, data: 'C:\\NewCourse' }),
        selectFile: vi.fn().mockResolvedValue({ success: true, data: 'C:\\Books\\CleanCode.pdf' }),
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

  it('triggers book import when clicking import book button', async () => {
    render(<CoursesView />)

    const importBookBtn = screen.getByTestId('import-book-button')
    expect(importBookBtn).toBeInTheDocument()

    fireEvent.click(importBookBtn)

    await waitFor(() => {
      expect(window.api.app.selectFile).toHaveBeenCalledWith({
        title: 'Select PDF Book to Import',
        extensions: ['pdf'],
      })
      expect(window.api.book.importBook).toHaveBeenCalledWith({
        filePath: 'C:\\Books\\CleanCode.pdf',
      })
    })
  })

  it('renders book badge and chapters label when courseType is BOOK', async () => {
    const bookCourse: Course = {
      id: 'book-1',
      title: 'Designing Data-Intensive Applications',
      rootPath: 'C:\\Books\\DDIA.pdf',
      courseType: 'BOOK',
      totalLessons: 12,
      completedLessons: 2,
      totalDurationSeconds: 14400,
      createdAt: '2026-12-01T00:00:00Z',
      updatedAt: '2026-12-01T00:00:00Z',
      lastScannedAt: '2026-12-01T00:00:00Z',
      status: 'READY',
    }

    vi.mocked(window.api.course.listCourses).mockResolvedValue({
      success: true,
      data: [bookCourse],
    })

    render(<CoursesView />)

    await waitFor(() => {
      expect(screen.getByText('Designing Data-Intensive Applications')).toBeInTheDocument()
    })

    expect(screen.getByText('Book')).toBeInTheDocument()
    expect(screen.getByText(/12 chapters/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /read/i })).toBeInTheDocument()
  })
})
