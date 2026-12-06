// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { PracticeView } from '../../src/renderer/src/features/practice/PracticeView'
import type { WindowApi } from '../../src/shared/contracts'

describe('PracticeView Component', () => {
  const mockCourses = [
    {
      id: 'course-123',
      title: 'Mastering Node.js',
      rootPath: '/courses/node',
      totalDurationSeconds: 3600,
      totalLessons: 10,
      completedLessons: 2,
      createdAt: '2026-12-01',
      updatedAt: '2026-12-01',
      lastScannedAt: '2026-12-01',
      status: 'READY' as const,
    },
  ]

  const mockAssignments = [
    {
      id: 'assign-1',
      courseId: 'course-123',
      courseTitle: 'Mastering Node.js',
      title: 'Build HTTP Server',
      description: 'Zero dependency server',
      dueDate: '2026-12-10',
      estimatedMinutes: 60,
      status: 'NOT_STARTED' as const,
      createdAt: '2026-12-01',
      progress: {
        id: 'p-1',
        assignmentId: 'assign-1',
        spentMinutes: 0,
        notes: null,
      },
    },
  ]

  const mockTasks = [
    {
      id: 'task-1',
      courseId: 'course-123',
      courseTitle: 'Mastering Node.js',
      title: 'Stream Piping Exercise',
      description: 'Pipe gzip stream',
      estimatedMinutes: 30,
      status: 'PENDING' as const,
      createdAt: '2026-12-01',
    },
  ]

  let mockApi: Partial<WindowApi>

  beforeEach(() => {
    mockApi = {
      course: {
        listCourses: vi.fn().mockResolvedValue({ success: true, data: mockCourses }),
        importCourse: vi.fn(),
        getCourse: vi.fn(),
        getCourseDetails: vi.fn(),
        rescanCourse: vi.fn(),
        deleteCourse: vi.fn(),
        resetCourse: vi.fn(),
        relocateCourse: vi.fn(),
      },
      practice: {
        listAssignments: vi.fn().mockResolvedValue({ success: true, data: mockAssignments }),
        listTasks: vi.fn().mockResolvedValue({ success: true, data: mockTasks }),
        createAssignment: vi.fn().mockImplementation(async (input) => ({
          success: true,
          data: {
            id: 'assign-new',
            courseId: input.courseId,
            courseTitle: 'Mastering Node.js',
            title: input.title,
            description: input.description,
            dueDate: input.dueDate,
            estimatedMinutes: input.estimatedMinutes,
            status: 'NOT_STARTED',
            createdAt: new Date().toISOString(),
          },
        })),
        createTask: vi.fn().mockImplementation(async (input) => ({
          success: true,
          data: {
            id: 'task-new',
            courseId: input.courseId,
            courseTitle: 'Mastering Node.js',
            title: input.title,
            description: input.description,
            estimatedMinutes: input.estimatedMinutes,
            status: 'PENDING',
            createdAt: new Date().toISOString(),
          },
        })),
        updateAssignment: vi.fn().mockImplementation(async (input) => ({
          success: true,
          data: {
            ...mockAssignments[0],
            status: input.status ?? mockAssignments[0].status,
          },
        })),
        updateTask: vi.fn().mockImplementation(async (input) => ({
          success: true,
          data: {
            ...mockTasks[0],
            status: input.status ?? mockTasks[0].status,
          },
        })),
        deleteAssignment: vi.fn().mockResolvedValue({ success: true, data: true }),
        deleteTask: vi.fn().mockResolvedValue({ success: true, data: true }),
        calculateWorkload: vi.fn(),
      },
    }

    // Attach to global window
    window.api = mockApi as any
  })

  it('renders summary metrics, workload widget, and loaded assignments', async () => {
    render(<PracticeView />)

    expect(screen.getByText('Practice & Assignments')).toBeInTheDocument()
    expect(screen.getByText('Workload Calculator & Speed Adjuster')).toBeInTheDocument()

    await waitFor(() => {
      expect(screen.getByText('Build HTTP Server')).toBeInTheDocument()
      expect(screen.getAllByText('Mastering Node.js').length).toBeGreaterThanOrEqual(1)
    })
  })

  it('switches between Assignments and Practice Tasks tabs', async () => {
    render(<PracticeView />)

    await waitFor(() => {
      expect(screen.getByText('Build HTTP Server')).toBeInTheDocument()
    })

    const tasksTab = screen.getByTestId('tab-tasks')
    fireEvent.click(tasksTab)

    await waitFor(() => {
      expect(screen.getByText('Stream Piping Exercise')).toBeInTheDocument()
    })
  })

  it('opens creation modal and creates a new assignment', async () => {
    render(<PracticeView />)

    await waitFor(() => {
      expect(screen.getByTestId('create-item-button')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByTestId('create-item-button'))

    expect(screen.getByPlaceholderText('e.g. Build REST API controller')).toBeInTheDocument()

    fireEvent.change(screen.getByPlaceholderText('e.g. Build REST API controller'), {
      target: { value: 'New Test Challenge' },
    })

    fireEvent.click(screen.getByRole('button', { name: 'Create' }))

    await waitFor(() => {
      expect(mockApi.practice?.createAssignment).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'New Test Challenge',
          courseId: 'course-123',
        })
      )
    })
  })

  it('completes an assignment on Complete button click', async () => {
    render(<PracticeView />)

    await waitFor(() => {
      expect(screen.getByText('Build HTTP Server')).toBeInTheDocument()
    })

    const completeBtn = screen.getByRole('button', { name: 'Complete' })
    fireEvent.click(completeBtn)

    await waitFor(() => {
      expect(mockApi.practice?.updateAssignment).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'assign-1',
          status: 'COMPLETED',
        })
      )
    })
  })
})
