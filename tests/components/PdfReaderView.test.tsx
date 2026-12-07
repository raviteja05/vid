// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { PdfReaderView } from '../../src/renderer/src/features/player/PdfReaderView'
import type { CourseDetails } from '../../src/shared/types'

// Mock pdfjs-dist
const fakeDoc = {
  numPages: 120,
  getPage: vi.fn().mockResolvedValue({
    getViewport: vi.fn().mockReturnValue({ width: 600, height: 800 }),
    render: vi.fn().mockReturnValue({ promise: Promise.resolve() }),
  }),
}

const getDocumentMock = vi.fn().mockImplementation(() => ({
  promise: Promise.resolve(fakeDoc),
}))

vi.mock('pdfjs-dist', () => {
  return {
    __esModule: true,
    default: {
      getDocument: (...args: any[]) => getDocumentMock(...args),
      GlobalWorkerOptions: { workerSrc: '' },
    },
    getDocument: (...args: any[]) => getDocumentMock(...args),
    GlobalWorkerOptions: { workerSrc: '' },
  }
})

const mockBookDetails: CourseDetails = {
  course: {
    id: 'book-1',
    title: 'Clean Architecture Guide',
    rootPath: 'C:\\Books\\CleanArchitecture.pdf',
    courseType: 'BOOK',
    totalDurationSeconds: 7200,
    totalLessons: 3,
    completedLessons: 1,
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
    lastScannedAt: '2026-01-01',
    status: 'READY',
  },
  sections: [
    {
      id: 'sec-chapters',
      courseId: 'book-1',
      parentSectionId: null,
      name: 'Chapters',
      relativePath: '',
      sortOrder: 1,
      totalDurationSeconds: 7200,
      lessons: [
        {
          id: 'chap-1',
          courseId: 'book-1',
          fileId: 'f-pdf',
          title: 'Chapter 1: What is Architecture?',
          durationSeconds: 2400,
          sortOrder: 1,
          isPlayable: true,
          relativePath: 'CleanArchitecture.pdf',
          startPage: 1,
          endPage: 20,
          pageCount: 20,
          completed: true,
          progressPercentage: 100,
        },
        {
          id: 'chap-2',
          courseId: 'book-1',
          fileId: 'f-pdf',
          title: 'Chapter 2: Starting with the Bricks',
          durationSeconds: 2400,
          sortOrder: 2,
          isPlayable: true,
          relativePath: 'CleanArchitecture.pdf',
          startPage: 21,
          endPage: 40,
          pageCount: 20,
          completed: false,
          progressPercentage: 0,
        },
        {
          id: 'chap-3',
          courseId: 'book-1',
          fileId: 'f-pdf',
          title: 'Chapter 3: Component Principles',
          durationSeconds: 2400,
          sortOrder: 3,
          isPlayable: true,
          relativePath: 'CleanArchitecture.pdf',
          startPage: 41,
          endPage: 120,
          pageCount: 80,
          completed: false,
          progressPercentage: 0,
        },
      ],
      files: [],
      subsections: [],
    },
  ],
  rootFiles: [
    {
      id: 'f-pdf',
      courseId: 'book-1',
      sectionId: 'sec-chapters',
      relativePath: 'CleanArchitecture.pdf',
      fileName: 'CleanArchitecture.pdf',
      fileType: 'DOCUMENT',
      fileSize: 1048576,
      modifiedAt: '2026-01-01',
      availabilityStatus: 'AVAILABLE',
    },
  ],
  progressSummary: {
    totalLessons: 3,
    completedLessons: 1,
    completionPercentage: 33,
  },
}

describe('PdfReaderView Component', () => {
  let saveProgressMock: ReturnType<typeof vi.fn>
  let getProgressMock: ReturnType<typeof vi.fn>
  let onBackMock: ReturnType<typeof vi.fn>
  let onLessonCompletedMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    vi.clearAllMocks()

    fakeDoc.getPage = vi.fn().mockResolvedValue({
      getViewport: vi.fn().mockReturnValue({ width: 600, height: 800 }),
      render: vi.fn().mockReturnValue({ promise: Promise.resolve() }),
    })

    getDocumentMock.mockImplementation(() => ({
      promise: Promise.resolve(fakeDoc),
    }))

    saveProgressMock = vi.fn().mockResolvedValue({
      success: true,
      data: {
        lessonId: 'chap-1',
        courseId: 'book-1',
        lastPositionSeconds: 1,
        watchedSeconds: 120,
        completionPercentage: 100,
        completed: true,
        lastWatchedAt: '2026-01-01',
      },
    })

    getProgressMock = vi.fn().mockResolvedValue({
      success: true,
      data: {
        lessonId: 'chap-1',
        courseId: 'book-1',
        lastPositionSeconds: 1,
        watchedSeconds: 120,
        completionPercentage: 0,
        completed: false,
        lastWatchedAt: '2026-01-01',
      },
    })

    onBackMock = vi.fn()
    onLessonCompletedMock = vi.fn()

    window.api = {
      ...window.api,
      lesson: {
        saveProgress: saveProgressMock,
        getProgress: getProgressMock,
      },
      app: {
        openExternal: vi.fn().mockResolvedValue({ success: true }),
      },
    } as any

    // Mock HTMLCanvasElement getContext
    HTMLCanvasElement.prototype.getContext = vi.fn().mockReturnValue({
      fillRect: vi.fn(),
      clearRect: vi.fn(),
      drawImage: vi.fn(),
      scale: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
    }) as any

    // Mock fetch for media protocol
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      arrayBuffer: vi.fn().mockResolvedValue(new ArrayBuffer(100)),
    } as any)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders book title, chapters table of contents, and page counter', async () => {
    render(
      <PdfReaderView
        courseDetails={mockBookDetails}
        onBack={onBackMock}
        onLessonCompleted={onLessonCompletedMock}
      />
    )

    await waitFor(() => {
      expect(screen.getByText('Clean Architecture Guide')).toBeInTheDocument()
      expect(
        screen.getAllByText('Chapter 1: What is Architecture?').length
      ).toBeGreaterThanOrEqual(1)
      expect(screen.getByText('Chapter 2: Starting with the Bricks')).toBeInTheDocument()
      expect(screen.getByText('Chapter 3: Component Principles')).toBeInTheDocument()
    })

    expect(screen.getByTestId('page-number-input')).toHaveValue('1')
    expect(screen.getByText('/ 120')).toBeInTheDocument()
  })

  it('navigates pages forward and backward when clicking next/prev buttons', async () => {
    render(
      <PdfReaderView
        courseDetails={mockBookDetails}
        onBack={onBackMock}
        onLessonCompleted={onLessonCompletedMock}
      />
    )

    await waitFor(() => {
      expect(screen.getByText('/ 120')).toBeInTheDocument()
      expect(screen.getByTestId('next-page-button')).not.toBeDisabled()
    })

    const nextBtn = screen.getByTestId('next-page-button')
    fireEvent.click(nextBtn)

    await waitFor(() => {
      expect(screen.getByTestId('page-number-input')).toHaveValue('2')
    })

    const prevBtn = screen.getByTestId('prev-page-button')
    expect(prevBtn).not.toBeDisabled()
    fireEvent.click(prevBtn)

    await waitFor(() => {
      expect(screen.getByTestId('page-number-input')).toHaveValue('1')
    })
  })

  it('jumps directly to chapter start page when selecting chapter in sidebar', async () => {
    render(
      <PdfReaderView
        courseDetails={mockBookDetails}
        onBack={onBackMock}
        onLessonCompleted={onLessonCompletedMock}
      />
    )

    await waitFor(() => {
      expect(screen.getByTestId('chapter-item-chap-2')).toBeInTheDocument()
    })

    const chapter2Item = screen.getByTestId('chapter-item-chap-2')
    fireEvent.click(chapter2Item)

    await waitFor(() => {
      expect(screen.getByTestId('page-number-input')).toHaveValue('21')
    })
  })

  it('marks chapter as read when clicking mark read button', async () => {
    render(
      <PdfReaderView
        courseDetails={mockBookDetails}
        initialLessonId="chap-2"
        onBack={onBackMock}
        onLessonCompleted={onLessonCompletedMock}
      />
    )

    await waitFor(() => {
      expect(screen.getByTestId('complete-chapter-button')).toBeInTheDocument()
    })

    const completeBtn = screen.getByTestId('complete-chapter-button')
    fireEvent.click(completeBtn)

    await waitFor(() => {
      expect(saveProgressMock).toHaveBeenCalledWith(
        expect.objectContaining({
          courseId: 'book-1',
          lessonId: 'chap-2',
          completed: true,
        })
      )
      expect(onLessonCompletedMock).toHaveBeenCalledWith('chap-2')
    })
  })

  it('toggles sidebar visibility when clicking panel button', async () => {
    render(
      <PdfReaderView
        courseDetails={mockBookDetails}
        onBack={onBackMock}
        onLessonCompleted={onLessonCompletedMock}
      />
    )

    await waitFor(() => {
      expect(screen.getByTestId('reader-sidebar')).toBeInTheDocument()
    })

    const toggleBtn = screen.getByTestId('toggle-sidebar-button')
    fireEvent.click(toggleBtn)

    expect(screen.queryByTestId('reader-sidebar')).not.toBeInTheDocument()

    fireEvent.click(toggleBtn)
    expect(screen.getByTestId('reader-sidebar')).toBeInTheDocument()
  })

  it('triggers onBack callback when clicking back button', async () => {
    render(
      <PdfReaderView
        courseDetails={mockBookDetails}
        onBack={onBackMock}
        onLessonCompleted={onLessonCompletedMock}
      />
    )

    await waitFor(() => {
      expect(screen.getByTestId('reader-back-button')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByTestId('reader-back-button'))
    expect(onBackMock).toHaveBeenCalled()
  })
})
