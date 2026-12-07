// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { PdfReaderView } from '../../src/renderer/src/features/player/PdfReaderView'
import type { CourseDetails, BookHighlight, NoteWithLesson } from '../../src/shared/types'

// Mock pdfjs-dist
const fakeDoc = {
  numPages: 50,
  getPage: vi.fn().mockResolvedValue({
    getViewport: vi.fn().mockReturnValue({ width: 600, height: 800 }),
    render: vi.fn().mockReturnValue({ promise: Promise.resolve() }),
    getTextContent: vi.fn().mockResolvedValue({
      items: [
        { str: 'First sentence of the page.', transform: [1, 0, 0, 1, 50, 750] },
        { str: 'Important architectural heuristic.', transform: [1, 0, 0, 1, 50, 700] },
      ],
    }),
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
      renderTextLayer: vi.fn().mockReturnValue({ promise: Promise.resolve() }),
      GlobalWorkerOptions: { workerSrc: '' },
    },
    getDocument: (...args: any[]) => getDocumentMock(...args),
    renderTextLayer: vi.fn().mockReturnValue({ promise: Promise.resolve() }),
    GlobalWorkerOptions: { workerSrc: '' },
  }
})

const mockBookDetails: CourseDetails = {
  course: {
    id: 'book-42',
    title: 'Designing Data-Intensive Applications',
    rootPath: 'C:\\Books\\DDIA.pdf',
    courseType: 'BOOK',
    totalDurationSeconds: 7200,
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
      courseId: 'book-42',
      parentSectionId: null,
      name: 'Chapters',
      relativePath: '',
      sortOrder: 1,
      totalDurationSeconds: 7200,
      lessons: [
        {
          id: 'chap-1',
          courseId: 'book-42',
          fileId: 'f-pdf',
          title: 'Chapter 1: Reliable, Scalable, and Maintainable Systems',
          durationSeconds: 3600,
          sortOrder: 1,
          isPlayable: true,
          relativePath: 'DDIA.pdf',
          startPage: 1,
          endPage: 25,
          pageCount: 25,
          completed: false,
          progressPercentage: 0,
        },
        {
          id: 'chap-2',
          courseId: 'book-42',
          fileId: 'f-pdf',
          title: 'Chapter 2: Data Models and Query Languages',
          durationSeconds: 3600,
          sortOrder: 2,
          isPlayable: true,
          relativePath: 'DDIA.pdf',
          startPage: 26,
          endPage: 50,
          pageCount: 25,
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
      courseId: 'book-42',
      sectionId: 'sec-1',
      relativePath: 'DDIA.pdf',
      fileName: 'DDIA.pdf',
      fileType: 'DOCUMENT',
      fileSize: 10485760,
      modifiedAt: '2026-01-01',
      availabilityStatus: 'AVAILABLE',
    },
  ],
  progressSummary: {
    totalLessons: 2,
    completedLessons: 0,
    completionPercentage: 0,
  },
}

describe('Book Highlights & Notes in PdfReaderView', () => {
  let mockHighlights: BookHighlight[]
  let mockNotes: NoteWithLesson[]
  let listHighlightsMock: ReturnType<typeof vi.fn>
  let createHighlightMock: ReturnType<typeof vi.fn>
  let deleteHighlightMock: ReturnType<typeof vi.fn>
  let listNotesMock: ReturnType<typeof vi.fn>
  let createNoteMock: ReturnType<typeof vi.fn>
  let updateNoteMock: ReturnType<typeof vi.fn>
  let deleteNoteMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    vi.clearAllMocks()

    fakeDoc.getPage = vi.fn().mockResolvedValue({
      getViewport: vi.fn().mockReturnValue({ width: 600, height: 800 }),
      render: vi.fn().mockReturnValue({ promise: Promise.resolve() }),
      getTextContent: vi.fn().mockResolvedValue({
        items: [
          { str: 'First sentence of the page.', transform: [1, 0, 0, 1, 50, 750] },
          { str: 'Important architectural heuristic.', transform: [1, 0, 0, 1, 50, 700] },
        ],
      }),
    })

    getDocumentMock.mockImplementation(() => ({
      promise: Promise.resolve(fakeDoc),
    }))

    mockHighlights = [
      {
        id: 'hl-1',
        courseId: 'book-42',
        lessonId: 'chap-1',
        pageNumber: 1,
        selectedText: 'Reliability means continuing to work correctly even when things go wrong.',
        color: 'yellow',
        rectsJson: JSON.stringify([{ x: 0.1, y: 0.2, width: 0.8, height: 0.05 }]),
        noteText: null,
        createdAt: '2026-01-01T10:00:00Z',
        updatedAt: '2026-01-01T10:00:00Z',
      },
    ]

    mockNotes = [
      {
        id: 'note-1',
        lessonId: 'chap-1',
        lessonTitle: 'Chapter 1: Reliable, Scalable, and Maintainable Systems',
        pageNumber: 1,
        timestampSeconds: 1,
        content: 'Reliability means continuing to work correctly even when things go wrong.',
        createdAt: '2026-01-01T10:00:00Z',
        updatedAt: '2026-01-01T10:00:00Z',
      },
      {
        id: 'note-2',
        lessonId: 'chap-2',
        lessonTitle: 'Chapter 2: Data Models and Query Languages',
        pageNumber: 30,
        timestampSeconds: 30,
        content: 'Relational vs Document model trade-offs.',
        createdAt: '2026-01-01T11:00:00Z',
        updatedAt: '2026-01-01T11:00:00Z',
      },
    ]

    listHighlightsMock = vi.fn().mockImplementation(() => Promise.resolve({ success: true, data: [...mockHighlights] }))
    createHighlightMock = vi.fn().mockImplementation((input) => {
      const newHl: BookHighlight = {
        id: 'hl-new',
        courseId: input.courseId,
        lessonId: input.lessonId,
        pageNumber: input.pageNumber,
        selectedText: input.selectedText,
        color: input.color,
        rectsJson: input.rectsJson,
        noteText: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }
      mockHighlights.push(newHl)
      // also auto-create note
      mockNotes.unshift({
        id: 'note-auto',
        lessonId: input.lessonId || 'chap-1',
        lessonTitle: 'Chapter 1: Reliable, Scalable, and Maintainable Systems',
        pageNumber: input.pageNumber,
        timestampSeconds: input.pageNumber,
        content: input.selectedText,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })
      return Promise.resolve({ success: true, data: newHl })
    })
    deleteHighlightMock = vi.fn().mockImplementation(({ id }) => {
      mockHighlights = mockHighlights.filter((h) => h.id !== id)
      return Promise.resolve({ success: true, data: true })
    })

    listNotesMock = vi.fn().mockImplementation(() => Promise.resolve({ success: true, data: [...mockNotes] }))
    createNoteMock = vi.fn().mockImplementation((input) => {
      const newNote: NoteWithLesson = {
        id: 'note-manual-new',
        lessonId: input.lessonId,
        lessonTitle: 'Chapter 1: Reliable, Scalable, and Maintainable Systems',
        pageNumber: input.timestampSeconds,
        timestampSeconds: input.timestampSeconds,
        content: input.content,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }
      mockNotes.unshift(newNote)
      return Promise.resolve({ success: true, data: newNote })
    })
    updateNoteMock = vi.fn().mockImplementation((input) => {
      const existing = mockNotes.find((n) => n.id === input.id)
      if (existing) existing.content = input.content
      return Promise.resolve({ success: true, data: existing })
    })
    deleteNoteMock = vi.fn().mockImplementation(({ id }) => {
      mockNotes = mockNotes.filter((n) => n.id !== id)
      return Promise.resolve({ success: true, data: true })
    })

    window.api = {
      ...window.api,
      highlight: {
        listByCourse: listHighlightsMock,
        createHighlight: createHighlightMock,
        deleteHighlight: deleteHighlightMock,
      },
      note: {
        listByCourse: listNotesMock,
        createNote: createNoteMock,
        updateNote: updateNoteMock,
        deleteNote: deleteNoteMock,
      },
      lesson: {
        saveProgress: vi.fn().mockResolvedValue({ success: true }),
        getProgress: vi.fn().mockResolvedValue({ success: true, data: null }),
      },
      app: {
        openExternal: vi.fn().mockResolvedValue({ success: true }),
      },
    } as any

    HTMLCanvasElement.prototype.getContext = vi.fn().mockReturnValue({
      fillRect: vi.fn(),
      clearRect: vi.fn(),
      drawImage: vi.fn(),
      scale: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
    }) as any

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      arrayBuffer: vi.fn().mockResolvedValue(new ArrayBuffer(100)),
    } as any)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders sidebar tabs and switches between Chapters and Notes', async () => {
    render(<PdfReaderView courseDetails={mockBookDetails} />)

    await waitFor(() => {
      expect(screen.getByTestId('tab-chapters')).toBeInTheDocument()
      expect(screen.getByTestId('tab-notes')).toBeInTheDocument()
    })

    // Notes tab shows initial count from mockNotes (2)
    await waitFor(() => {
      expect(screen.getByText('Notes (2)')).toBeInTheDocument()
    })

    // Click Notes tab
    fireEvent.click(screen.getByTestId('tab-notes'))

    await waitFor(() => {
      expect(screen.getByTestId('notes-search-input')).toBeInTheDocument()
      expect(screen.getByTestId('add-note-button')).toBeInTheDocument()
      expect(
        screen.getByText('Reliability means continuing to work correctly even when things go wrong.')
      ).toBeInTheDocument()
      expect(screen.getByText('Relational vs Document model trade-offs.')).toBeInTheDocument()
    })
  })

  it('filters notes by search query and chapter dropdown', async () => {
    render(<PdfReaderView courseDetails={mockBookDetails} />)

    await waitFor(() => {
      expect(screen.getByTestId('tab-notes')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByTestId('tab-notes'))

    // Search query
    const searchInput = screen.getByTestId('notes-search-input')
    fireEvent.change(searchInput, { target: { value: 'Document model' } })

    expect(screen.queryByText('Reliability means continuing to work correctly even when things go wrong.')).not.toBeInTheDocument()
    expect(screen.getByText('Relational vs Document model trade-offs.')).toBeInTheDocument()

    // Clear search
    fireEvent.change(searchInput, { target: { value: '' } })

    // Filter by chapter
    const chapterFilter = screen.getByTestId('notes-chapter-filter')
    fireEvent.change(chapterFilter, { target: { value: 'chap-1' } })

    expect(screen.getByText('Reliability means continuing to work correctly even when things go wrong.')).toBeInTheDocument()
    expect(screen.queryByText('Relational vs Document model trade-offs.')).not.toBeInTheDocument()
  })

  it('jumps to page when clicking page badge on a note card', async () => {
    render(<PdfReaderView courseDetails={mockBookDetails} />)

    await waitFor(() => {
      expect(screen.getByText('/ 50')).toBeInTheDocument()
      expect(screen.getByTestId('tab-notes')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByTestId('tab-notes'))

    // Click on page 30 badge for note-2
    const pageBadge = screen.getByTestId('jump-to-page-30')
    fireEvent.click(pageBadge)

    expect(screen.getByTestId('page-number-input')).toHaveValue('30')
  })

  it('allows adding a manual note through modal and persists to note repository', async () => {
    render(<PdfReaderView courseDetails={mockBookDetails} />)

    await waitFor(() => {
      expect(screen.getByTestId('tab-notes')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByTestId('tab-notes'))
    fireEvent.click(screen.getByTestId('add-note-button'))

    // Modal opens
    expect(screen.getByTestId('new-note-textarea')).toBeInTheDocument()

    fireEvent.change(screen.getByTestId('new-note-textarea'), {
      target: { value: 'SLO vs SLA key distinctions notes.' },
    })
    fireEvent.click(screen.getByTestId('save-new-note-button'))

    await waitFor(() => {
      expect(createNoteMock).toHaveBeenCalledWith(
        expect.objectContaining({
          content: 'SLO vs SLA key distinctions notes.',
          timestampSeconds: 1,
        })
      )
    })
  })

  it('allows inline editing and deleting notes', async () => {
    render(<PdfReaderView courseDetails={mockBookDetails} />)

    await waitFor(() => {
      expect(screen.getByTestId('tab-notes')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByTestId('tab-notes'))

    // Edit note
    const editBtn = screen.getByTestId('edit-note-note-1')
    fireEvent.click(editBtn)

    const textarea = screen.getByTestId('edit-note-textarea')
    fireEvent.change(textarea, {
      target: { value: 'Updated reliability definitions.' },
    })

    fireEvent.click(screen.getByTestId('save-edit-note-button'))

    await waitFor(() => {
      expect(updateNoteMock).toHaveBeenCalledWith({
        id: 'note-1',
        content: 'Updated reliability definitions.',
      })
    })

    // Delete note
    const deleteBtn = screen.getByTestId('delete-note-note-2')
    fireEvent.click(deleteBtn)

    await waitFor(() => {
      expect(deleteNoteMock).toHaveBeenCalledWith({ id: 'note-2' })
    })
  })

  it('renders highlights on canvas and allows deleting a highlight', async () => {
    render(<PdfReaderView courseDetails={mockBookDetails} />)

    await waitFor(() => {
      expect(screen.getByTestId('highlight-rect-hl-1')).toBeInTheDocument()
    })

    // Click highlight to inspect popup
    fireEvent.click(screen.getByTestId('highlight-rect-hl-1'))

    expect(screen.getByTestId('highlight-detail-popup')).toBeInTheDocument()
    expect(
      screen.getByText('“Reliability means continuing to work correctly even when things go wrong.”')
    ).toBeInTheDocument()

    // Delete highlight
    fireEvent.click(screen.getByTestId('delete-highlight-button'))

    await waitFor(() => {
      expect(deleteHighlightMock).toHaveBeenCalledWith({ id: 'hl-1' })
    })
  })

  it('displays highlight toolbar on text selection and creates highlight with color picker', async () => {
    render(<PdfReaderView courseDetails={mockBookDetails} />)

    await waitFor(() => {
      expect(screen.getByText('/ 50')).toBeInTheDocument()
    })

    const textLayer = screen.getByTestId('pdf-text-layer')

    const mockRange = {
      isCollapsed: false,
      getClientRects: () => [
        { left: 100, top: 100, width: 200, height: 20, right: 300, bottom: 120 },
      ],
      getBoundingClientRect: () => ({
        left: 100,
        top: 100,
        width: 200,
        height: 20,
        right: 300,
        bottom: 120,
      }),
    }

    vi.spyOn(textLayer, 'getBoundingClientRect').mockReturnValue({
      left: 50,
      top: 50,
      width: 600,
      height: 800,
      right: 650,
      bottom: 850,
      x: 50,
      y: 50,
      toJSON: () => {},
    })

    const mockSelection = {
      isCollapsed: false,
      toString: () => 'Important architectural heuristic.',
      getRangeAt: () => mockRange,
      removeAllRanges: vi.fn(),
    }

    vi.spyOn(window, 'getSelection').mockReturnValue(mockSelection as any)

    fireEvent.mouseUp(textLayer)

    await waitFor(() => {
      expect(screen.getByTestId('highlight-toolbar')).toBeInTheDocument()
      expect(screen.getByTestId('color-btn-yellow')).toBeInTheDocument()
      expect(screen.getByTestId('color-btn-green')).toBeInTheDocument()
      expect(screen.getByTestId('color-btn-coral')).toBeInTheDocument()
    })

    // Click Green color button
    fireEvent.click(screen.getByTestId('color-btn-green'))

    await waitFor(() => {
      expect(createHighlightMock).toHaveBeenCalledWith(
        expect.objectContaining({
          courseId: 'book-42',
          pageNumber: 1,
          selectedText: 'Important architectural heuristic.',
          color: 'green',
        })
      )
    })
  })
})
