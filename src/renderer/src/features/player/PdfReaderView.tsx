import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react'
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  CheckCircle2,
  Circle,
  Sun,
  Moon,
  Coffee,
  Check,
  PanelLeftClose,
  PanelLeftOpen,
  ArrowLeft,
  Clock,
  ExternalLink,
  FileText,
  Search,
  Plus,
  Trash2,
  Edit2,
  Copy,
  X,
  Highlighter,
} from 'lucide-react'
import * as pdfjsLib from 'pdfjs-dist'
import { buildMediaUrl } from '@shared/contracts'
import type { CourseDetails, CourseSectionDetail, Lesson, BookHighlight, NoteWithLesson, HighlightRect } from '@shared/types'

// Setup worker source if running in browser
if (typeof window !== 'undefined' && pdfjsLib.GlobalWorkerOptions) {
  try {
    pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/build/pdf.worker.js',
      import.meta.url
    ).toString()
  } catch {
    // Fallback handled gracefully
  }
}

export type ReaderTheme = 'dark' | 'light' | 'sepia'
export type ZoomMode = 'fit-width' | 'fit-page' | number
export type SidebarTab = 'chapters' | 'notes'

export interface PdfReaderViewProps {
  courseDetails: CourseDetails
  initialLessonId?: string | null
  onBack?: () => void
  onLessonCompleted?: (lessonId: string) => void
}

type ChapterLesson = Lesson & {
  completed?: boolean
  progressPercentage?: number
  startPage?: number | null
  endPage?: number | null
  pageCount?: number | null
}

interface FloatingToolbarState {
  visible: boolean
  x: number
  y: number
  text: string
  rects: HighlightRect[]
}

export const PdfReaderView: React.FC<PdfReaderViewProps> = ({
  courseDetails,
  initialLessonId,
  onBack,
  onLessonCompleted,
}) => {
  const course = courseDetails.course
  const rootFile = courseDetails.rootFiles[0] || courseDetails.sections[0]?.files[0]

  // Flatten all chapter lessons
  const allChapters: ChapterLesson[] = []
  const collectChapters = (sections: CourseSectionDetail[]) => {
    for (const sec of sections) {
      for (const les of sec.lessons) {
        allChapters.push(les)
      }
      collectChapters(sec.subsections)
    }
  }
  collectChapters(courseDetails.sections)

  // Document & Reading State
  const [pdfDoc, setPdfDoc] = useState<any | null>(null)
  const [totalPages, setTotalPages] = useState<number>(0)
  const [currentPage, setCurrentPage] = useState<number>(1)
  const [pageInputValue, setPageInputValue] = useState<string>('1')
  const [activeChapter, setActiveChapter] = useState<ChapterLesson | null>(null)
  const [chaptersList, setChaptersList] = useState<ChapterLesson[]>(allChapters)

  // Reader Viewport Controls
  const [zoomMode, setZoomMode] = useState<ZoomMode>('fit-width')
  const [zoomScale, setZoomScale] = useState<number>(1.0)
  const [canvasDimensions, setCanvasDimensions] = useState<{ width: number; height: number }>({
    width: 0,
    height: 0,
  })
  const [theme, setTheme] = useState<ReaderTheme>('dark')
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true)
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('chapters')
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false)
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  // Highlights & Notes State
  const [highlights, setHighlights] = useState<BookHighlight[]>([])
  const [notesList, setNotesList] = useState<NoteWithLesson[]>([])
  const [notesSearchQuery, setNotesSearchQuery] = useState<string>('')
  const [notesChapterFilter, setNotesChapterFilter] = useState<string>('all')
  const [floatingToolbar, setFloatingToolbar] = useState<FloatingToolbarState | null>(null)
  const [selectedHighlight, setSelectedHighlight] = useState<BookHighlight | null>(null)
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null)
  const [editingNoteText, setEditingNoteText] = useState<string>('')
  const [copiedNoteId, setCopiedNoteId] = useState<string | null>(null)
  const [newNoteModalOpen, setNewNoteModalOpen] = useState<boolean>(false)
  const [newNoteContent, setNewNoteContent] = useState<string>('')

  // Refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const textLayerRef = useRef<HTMLDivElement | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const renderTaskRef = useRef<any | null>(null)
  const textLayerRenderTaskRef = useRef<any | null>(null)
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const activeChapterRef = useRef<ChapterLesson | null>(null)
  activeChapterRef.current = activeChapter

  // Determine initial chapter
  useEffect(() => {
    if (allChapters.length === 0) return

    let targetChapter: ChapterLesson | undefined
    if (initialLessonId) {
      targetChapter = allChapters.find((c) => c.id === initialLessonId)
    }
    if (!targetChapter) {
      targetChapter = allChapters[0]
    }

    setActiveChapter(targetChapter)
    const initialPage = targetChapter.startPage || 1
    setCurrentPage(initialPage)
    setPageInputValue(String(initialPage))
  }, [initialLessonId])

  // Load PDF document
  useEffect(() => {
    let isCancelled = false
    setIsLoading(true)
    setErrorMessage(null)

    async function loadPdf() {
      try {
        const fileName = rootFile?.fileName || 'book.pdf'
        const mediaUrl = buildMediaUrl(course.id, fileName)

        let doc: any
        const getDocFn = pdfjsLib.getDocument || (pdfjsLib as any).default?.getDocument
        if (typeof getDocFn !== 'function') {
          throw new Error('PDF engine getDocument function is not available')
        }

        try {
          const res = await fetch(mediaUrl)
          if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`)
          const buffer = await res.arrayBuffer()
          const loadingTask = getDocFn({
            data: new Uint8Array(buffer),
          })
          doc = loadingTask?.promise ? await loadingTask.promise : await loadingTask
        } catch {
          // Fallback direct url loading
          const loadingTask = getDocFn(mediaUrl)
          doc = loadingTask?.promise ? await loadingTask.promise : await loadingTask
        }

        if (isCancelled || !doc) return

        setPdfDoc(doc)
        setTotalPages(doc.numPages)
        setIsLoading(false)

        // Restore saved progress if available for active chapter
        if (activeChapter) {
          try {
            const progRes = await window.api.lesson.getProgress(activeChapter.id)
            if (progRes.success && progRes.data && progRes.data.lastPositionSeconds > 0) {
              const savedPage = Math.round(progRes.data.lastPositionSeconds)
              if (savedPage >= 1 && savedPage <= doc.numPages) {
                setCurrentPage(savedPage)
                setPageInputValue(String(savedPage))
              }
            }
          } catch {
            // Keep default start page
          }
        }
      } catch (err: unknown) {
        if (isCancelled) return
        const msg = err instanceof Error ? err.message : String(err)
        console.error('Failed to load PDF document:', err)
        setErrorMessage(`Unable to display PDF reader: ${msg}`)
        setIsLoading(false)
      }
    }

    loadPdf()

    return () => {
      isCancelled = true
    }
  }, [course.id, rootFile?.fileName])

  // Synchronize active chapter based on current page
  useEffect(() => {
    const matched = chaptersList.find((c) => {
      const s = c.startPage ?? 1
      const e = c.endPage ?? totalPages
      return currentPage >= s && currentPage <= e
    })
    if (matched && matched.id !== activeChapter?.id) {
      setActiveChapter(matched)
    }
  }, [currentPage, chaptersList, totalPages])

  // Load persisted highlights & notes
  const loadHighlights = useCallback(async () => {
    try {
      if (window.api?.highlight?.listByCourse) {
        const res = await window.api.highlight.listByCourse({ courseId: course.id })
        if (res.success && res.data) {
          setHighlights(res.data)
        }
      }
    } catch (err) {
      console.warn('Failed to load highlights:', err)
    }
  }, [course.id])

  const loadNotes = useCallback(async () => {
    try {
      if (window.api?.note?.listByCourse) {
        const res = await window.api.note.listByCourse({ courseId: course.id })
        if (res.success && res.data) {
          setNotesList(res.data)
        }
      }
    } catch (err) {
      console.warn('Failed to load notes:', err)
    }
  }, [course.id])

  useEffect(() => {
    loadHighlights()
    loadNotes()
  }, [loadHighlights, loadNotes])

  // Mark chapter as completed in state and notify parent
  const markChapterCompleted = useCallback(
    (chapterId: string) => {
      setChaptersList((prev) =>
        prev.map((c) => (c.id === chapterId ? { ...c, completed: true } : c))
      )
      if (activeChapter?.id === chapterId) {
        setActiveChapter((c) => (c ? { ...c, completed: true } : c))
      }
      if (onLessonCompleted) {
        onLessonCompleted(chapterId)
      }
    },
    [activeChapter?.id, onLessonCompleted]
  )

  // Persist reading progress
  const saveProgress = useCallback(
    async (pageToSave: number, forceComplete = false) => {
      const chapter = activeChapterRef.current
      if (!chapter) return

      const isCompleted =
        forceComplete ||
        chapter.completed ||
        (chapter.endPage !== undefined &&
          chapter.endPage !== null &&
          pageToSave >= chapter.endPage)

      try {
        const result = await window.api.lesson.saveProgress({
          courseId: course.id,
          lessonId: chapter.id,
          lastPositionSeconds: pageToSave,
          watchedDeltaSeconds: 120, // 1 page reading unit (2 minutes)
          completed: isCompleted,
        })

        if (result.success && isCompleted && !chapter.completed) {
          markChapterCompleted(chapter.id)
        }
      } catch (err) {
        console.warn('Failed to save reading progress:', err)
      }
    },
    [course.id, markChapterCompleted]
  )

  // Debounced progress save on page change
  useEffect(() => {
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current)
    }

    saveTimeoutRef.current = setTimeout(() => {
      saveProgress(currentPage)
    }, 1200)

    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current)
      }
    }
  }, [currentPage, saveProgress])

  // Calculate and render current page onto canvas & text layer
  const renderPage = useCallback(async () => {
    if (!pdfDoc || !canvasRef.current || !containerRef.current) return

    try {
      const page = await pdfDoc.getPage(currentPage)

      // Calculate scale
      let calculatedScale = 1.0
      const unscaledViewport = page.getViewport({ scale: 1.0 })
      const containerWidth = containerRef.current.clientWidth - 48
      const containerHeight = containerRef.current.clientHeight - 48

      if (zoomMode === 'fit-width') {
        calculatedScale = Math.max(0.4, Math.min(2.5, containerWidth / unscaledViewport.width))
      } else if (zoomMode === 'fit-page') {
        const scaleW = containerWidth / unscaledViewport.width
        const scaleH = containerHeight / unscaledViewport.height
        calculatedScale = Math.max(0.4, Math.min(2.5, Math.min(scaleW, scaleH)))
      } else if (typeof zoomMode === 'number') {
        calculatedScale = zoomMode
      }

      setZoomScale(Math.round(calculatedScale * 100) / 100)
      const viewport = page.getViewport({ scale: calculatedScale })

      const canvas = canvasRef.current
      const context = canvas.getContext('2d')
      if (!context) return

      // Cancel previous render tasks if active
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel()
        } catch {
          // Ignore cancellation
        }
      }
      if (textLayerRenderTaskRef.current) {
        try {
          textLayerRenderTaskRef.current.cancel()
        } catch {
          // Ignore cancellation
        }
      }

      canvas.height = viewport.height
      canvas.width = viewport.width
      setCanvasDimensions({ width: viewport.width, height: viewport.height })

      const renderContext = {
        canvasContext: context,
        viewport,
      }

      renderTaskRef.current = page.render(renderContext)
      await renderTaskRef.current.promise
      renderTaskRef.current = null

      // Render Text Layer for Native Selection
      if (textLayerRef.current && typeof page.getTextContent === 'function') {
        textLayerRef.current.innerHTML = ''
        try {
          const textContent = await page.getTextContent()
          let renderTextLayerFn: any
          try {
            renderTextLayerFn =
              (pdfjsLib as any).renderTextLayer ||
              (pdfjsLib as any).default?.renderTextLayer
          } catch {
            renderTextLayerFn = undefined
          }

          if (typeof renderTextLayerFn === 'function') {
            textLayerRenderTaskRef.current = renderTextLayerFn({
              textContentSource: textContent,
              container: textLayerRef.current,
              viewport,
              textDivs: [],
            })
            if (textLayerRenderTaskRef.current?.promise) {
              await textLayerRenderTaskRef.current.promise
            }
            textLayerRenderTaskRef.current = null
          } else if (textContent?.items) {
            // Robust DOM fallback for test and non-bundled environments
            for (const item of textContent.items as any[]) {
              if (item.str) {
                const span = document.createElement('span')
                span.textContent = item.str
                span.style.position = 'absolute'
                span.style.color = 'transparent'
                span.style.whiteSpace = 'pre'
                span.style.cursor = 'text'
                if (item.transform) {
                  const [, , , , tx, ty] = item.transform
                  span.style.left = `${(tx / unscaledViewport.width) * 100}%`
                  span.style.top = `${((unscaledViewport.height - ty) / unscaledViewport.height) * 100}%`
                  span.style.fontSize = `${Math.abs(item.height || 12) * calculatedScale}px`
                }
                textLayerRef.current.appendChild(span)
              }
            }
          }
        } catch (textErr) {
          console.debug('PDF text layer rendering note:', textErr)
        }
      }
    } catch (err: any) {
      if (err?.name === 'RenderingCancelledException') return
      console.warn('Error rendering PDF page:', err)
    }
  }, [pdfDoc, currentPage, zoomMode])

  useEffect(() => {
    renderPage()
  }, [renderPage])

  // Resize handler for responsive zoom
  useEffect(() => {
    const handleResize = () => {
      if (zoomMode === 'fit-width' || zoomMode === 'fit-page') {
        renderPage()
      }
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [renderPage, zoomMode])

  // Text selection listener on text layer
  const handleTextLayerMouseUp = () => {
    const selection = window.getSelection()
    if (!selection || selection.isCollapsed) {
      setFloatingToolbar(null)
      return
    }

    const text = selection.toString().trim()
    if (!text || text.length === 0) {
      setFloatingToolbar(null)
      return
    }

    try {
      const range = selection.getRangeAt(0)
      const clientRects = Array.from(range.getClientRects())
      const textLayerEl = textLayerRef.current
      if (!textLayerEl || clientRects.length === 0) {
        setFloatingToolbar(null)
        return
      }

      const layerRect = textLayerEl.getBoundingClientRect()
      if (layerRect.width === 0 || layerRect.height === 0) return

      const normalizedRects: HighlightRect[] = clientRects.map((r) => ({
        x: Math.max(0, Math.min(1, (r.left - layerRect.left) / layerRect.width)),
        y: Math.max(0, Math.min(1, (r.top - layerRect.top) / layerRect.height)),
        width: Math.max(0, Math.min(1, r.width / layerRect.width)),
        height: Math.max(0, Math.min(1, r.height / layerRect.height)),
      }))

      const rangeBounding = range.getBoundingClientRect()
      setFloatingToolbar({
        visible: true,
        x: rangeBounding.left + rangeBounding.width / 2,
        y: Math.max(10, rangeBounding.top - 12),
        text,
        rects: normalizedRects,
      })
    } catch (e) {
      console.debug('Selection range evaluation:', e)
    }
  }

  // Highlight creation handler
  const handleCreateHighlight = async (color: 'yellow' | 'green' | 'blue' | 'coral') => {
    if (!floatingToolbar) return
    const { text, rects } = floatingToolbar

    try {
      if (window.api?.highlight?.createHighlight) {
        const res = await window.api.highlight.createHighlight({
          courseId: course.id,
          lessonId: activeChapter?.id ?? null,
          pageNumber: currentPage,
          selectedText: text,
          color,
          rectsJson: JSON.stringify(rects),
        })

        if (res.success && res.data) {
          setHighlights((prev) => [...prev, res.data!])
          // Refresh notes since highlighted text automatically generates a note entry
          loadNotes()
        }
      }
    } catch (err) {
      console.error('Failed to create highlight:', err)
    } finally {
      setFloatingToolbar(null)
      window.getSelection()?.removeAllRanges()
    }
  }

  // Highlight deletion
  const handleDeleteHighlight = async (highlightId: string) => {
    try {
      if (window.api?.highlight?.deleteHighlight) {
        const res = await window.api.highlight.deleteHighlight({ id: highlightId })
        if (res.success) {
          setHighlights((prev) => prev.filter((h) => h.id !== highlightId))
          setSelectedHighlight(null)
        }
      }
    } catch (err) {
      console.error('Failed to delete highlight:', err)
    }
  }

  // Copy note content to clipboard
  const handleCopyNote = async (noteId: string, content: string) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(content)
      } else {
        // Fallback for environments without clipboard API
        const textarea = document.createElement('textarea')
        textarea.value = content
        document.body.appendChild(textarea)
        textarea.select()
        document.execCommand('copy')
        document.body.removeChild(textarea)
      }
      setCopiedNoteId(noteId)
      setTimeout(() => setCopiedNoteId(null), 2000)
    } catch (err) {
      console.warn('Failed to copy note to clipboard:', err)
    }
  }

  // Edit note handler
  const handleSaveEditNote = async (noteId: string) => {
    if (!editingNoteText.trim()) return
    try {
      if (window.api?.note?.updateNote) {
        const res = await window.api.note.updateNote({ id: noteId, content: editingNoteText.trim() })
        if (res.success && res.data) {
          setNotesList((prev) =>
            prev.map((n) => (n.id === noteId ? { ...n, content: res.data!.content } : n))
          )
          setEditingNoteId(null)
          setEditingNoteText('')
        }
      }
    } catch (err) {
      console.error('Failed to update note:', err)
    }
  }

  // Delete note handler
  const handleDeleteNote = async (noteId: string) => {
    try {
      if (window.api?.note?.deleteNote) {
        const res = await window.api.note.deleteNote({ id: noteId })
        if (res.success) {
          setNotesList((prev) => prev.filter((n) => n.id !== noteId))
        }
      }
    } catch (err) {
      console.error('Failed to delete note:', err)
    }
  }

  // Manual note creation
  const handleCreateManualNote = async () => {
    if (!newNoteContent.trim() || !activeChapter) return
    try {
      if (window.api?.note?.createNote) {
        const res = await window.api.note.createNote({
          lessonId: activeChapter.id,
          timestampSeconds: currentPage,
          content: newNoteContent.trim(),
        })
        if (res.success && res.data) {
          await loadNotes()
          setNewNoteContent('')
          setNewNoteModalOpen(false)
        }
      }
    } catch (err) {
      console.error('Failed to create manual note:', err)
    }
  }

  // Jump to specific page
  const handleJumpToPage = (pageNum: number) => {
    if (pageNum >= 1 && pageNum <= totalPages) {
      setCurrentPage(pageNum)
      setPageInputValue(String(pageNum))
    }
  }

  // Page navigation actions
  const goToNextPage = () => {
    if (currentPage < totalPages) {
      const nextPage = currentPage + 1
      setCurrentPage(nextPage)
      setPageInputValue(String(nextPage))
    }
  }

  const goToPrevPage = () => {
    if (currentPage > 1) {
      const prevPage = currentPage - 1
      setCurrentPage(prevPage)
      setPageInputValue(String(prevPage))
    }
  }

  const handlePageInputSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const parsed = parseInt(pageInputValue, 10)
    if (!isNaN(parsed) && parsed >= 1 && parsed <= totalPages) {
      setCurrentPage(parsed)
    } else {
      setPageInputValue(String(currentPage))
    }
  }

  const handleChapterSelect = (chapter: ChapterLesson) => {
    setActiveChapter(chapter)
    const targetPage = chapter.startPage || 1
    setCurrentPage(targetPage)
    setPageInputValue(String(targetPage))
  }

  const handleManualChapterComplete = () => {
    if (activeChapter) {
      saveProgress(currentPage, true)
      markChapterCompleted(activeChapter.id)
    }
  }

  // Keyboard navigation shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if user is typing inside an input element or textarea
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) return

      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault()
        goToNextPage()
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault()
        goToPrevPage()
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault()
        setZoomMode((curr) => (typeof curr === 'number' ? Math.min(2.5, curr + 0.15) : 1.15))
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault()
        setZoomMode((curr) => (typeof curr === 'number' ? Math.max(0.5, curr - 0.15) : 0.85))
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [currentPage, totalPages])

  // Fullscreen toggle
  const toggleFullscreen = () => {
    setIsFullscreen((prev) => !prev)
  }

  const formatDuration = (seconds?: number) => {
    if (!seconds) return '0m'
    const mins = Math.round(seconds / 60)
    return `${mins}m`
  }

  // Filtered highlights for active page
  const pageHighlights = useMemo(() => {
    return highlights.filter((h) => h.pageNumber === currentPage)
  }, [highlights, currentPage])

  // Filtered notes by search query and chapter filter
  const filteredNotes = useMemo(() => {
    return notesList.filter((note) => {
      const matchesSearch =
        !notesSearchQuery ||
        note.content.toLowerCase().includes(notesSearchQuery.toLowerCase()) ||
        (note.lessonTitle && note.lessonTitle.toLowerCase().includes(notesSearchQuery.toLowerCase()))

      const matchesChapter =
        notesChapterFilter === 'all' || note.lessonId === notesChapterFilter

      return matchesSearch && matchesChapter
    })
  }, [notesList, notesSearchQuery, notesChapterFilter])

  // Color helper functions
  const getHighlightColorClass = (color: string) => {
    switch (color) {
      case 'green':
        return 'highlight-green'
      case 'blue':
        return 'highlight-blue'
      case 'coral':
        return 'highlight-coral'
      case 'yellow':
      default:
        return 'highlight-yellow'
    }
  }

  const getDotColor = (color: string) => {
    switch (color) {
      case 'green':
        return 'bg-emerald-400'
      case 'blue':
        return 'bg-sky-400'
      case 'coral':
        return 'bg-rose-400'
      case 'yellow':
      default:
        return 'bg-amber-400'
    }
  }

  // Theme styles
  const themeStyles = {
    dark: {
      container: 'bg-slate-950 text-slate-100',
      canvasBg: 'bg-slate-900 border-slate-800 shadow-2xl shadow-black/80',
      toolbar: 'bg-slate-900/90 border-slate-800',
    },
    light: {
      container: 'bg-slate-100 text-slate-900',
      canvasBg: 'bg-white border-slate-200 shadow-2xl shadow-slate-300',
      toolbar: 'bg-white/90 border-slate-200 shadow-sm',
    },
    sepia: {
      container: 'bg-[#f4ecd8] text-[#5b4636]',
      canvasBg: 'bg-[#fdf6e2] border-[#e8dcbf] shadow-2xl shadow-[#e0d3b4]',
      toolbar: 'bg-[#ece1c6] border-[#dfd2b2]',
    },
  }[theme]

  return (
    <div
      className={`relative flex flex-col h-[calc(100vh-4.5rem)] rounded-2xl overflow-hidden border border-slate-800 select-none ${themeStyles.container}`}
      data-testid="pdf-reader-view"
    >
      {/* Top Toolbar */}
      <header
        className={`h-14 px-4 flex items-center justify-between border-b backdrop-blur-md z-20 ${themeStyles.toolbar}`}
      >
        {/* Left: Back & Title */}
        <div className="flex items-center gap-3 min-w-0">
          {onBack && (
            <button
              onClick={onBack}
              title="Back to Courses"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/60 transition-colors"
              data-testid="reader-back-button"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}

          <div className="flex items-center gap-2 min-w-0">
            <BookOpen className="w-4 h-4 text-indigo-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-xs font-bold truncate max-w-[220px] sm:max-w-xs">{course.title}</h2>
              {activeChapter && (
                <p className="text-[10px] text-slate-400 truncate max-w-[200px]">
                  {activeChapter.title}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Center: Page Navigation Controls */}
        <div className="flex items-center gap-2">
          <button
            onClick={goToPrevPage}
            disabled={currentPage <= 1}
            title="Previous Page (ArrowLeft / PageUp)"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white disabled:opacity-30 hover:bg-slate-800/60 transition-colors"
            data-testid="prev-page-button"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <form onSubmit={handlePageInputSubmit} className="flex items-center gap-1.5">
            <input
              type="text"
              value={pageInputValue}
              onChange={(e) => setPageInputValue(e.target.value)}
              onBlur={() => setPageInputValue(String(currentPage))}
              className="w-11 px-1.5 py-0.5 text-center text-xs font-bold rounded bg-slate-800/80 border border-slate-700 text-white focus:outline-none focus:border-indigo-500"
              data-testid="page-number-input"
            />
            <span className="text-xs text-slate-400">/ {totalPages || 1}</span>
          </form>

          <button
            onClick={goToNextPage}
            disabled={currentPage >= totalPages}
            title="Next Page (ArrowRight / PageDown)"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white disabled:opacity-30 hover:bg-slate-800/60 transition-colors"
            data-testid="next-page-button"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Right: Zoom, Theme, Fullscreen & Sidebar Toggle */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Zoom controls */}
          <div className="flex items-center gap-1 bg-slate-800/60 rounded-lg p-0.5 border border-slate-700/60">
            <button
              onClick={() =>
                setZoomMode((curr) =>
                  typeof curr === 'number' ? Math.max(0.5, curr - 0.15) : 0.85
                )
              }
              title="Zoom Out (-)"
              className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-700 transition-colors"
              data-testid="zoom-out-button"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] font-mono px-1 min-w-[42px] text-center text-slate-300">
              {Math.round(zoomScale * 100)}%
            </span>
            <button
              onClick={() =>
                setZoomMode((curr) =>
                  typeof curr === 'number' ? Math.min(2.5, curr + 0.15) : 1.15
                )
              }
              title="Zoom In (+)"
              className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-700 transition-colors"
              data-testid="zoom-in-button"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            onClick={() => setZoomMode('fit-width')}
            title="Fit Width"
            className={`px-2 py-1 rounded text-[11px] font-semibold border transition-colors ${
              zoomMode === 'fit-width'
                ? 'bg-indigo-600 border-indigo-500 text-white'
                : 'text-slate-400 hover:text-white border-slate-700/60 hover:bg-slate-800/60'
            }`}
            data-testid="fit-width-button"
          >
            Fit Width
          </button>

          {/* Theme Switcher */}
          <div className="flex items-center gap-0.5 bg-slate-800/60 rounded-lg p-0.5 border border-slate-700/60">
            <button
              onClick={() => setTheme('dark')}
              title="Dark Theme"
              className={`p-1 rounded transition-colors ${
                theme === 'dark' ? 'bg-slate-700 text-indigo-400' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setTheme('light')}
              title="Light Theme"
              className={`p-1 rounded transition-colors ${
                theme === 'light' ? 'bg-slate-200 text-slate-900' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setTheme('sepia')}
              title="Sepia Reading Theme"
              className={`p-1 rounded transition-colors ${
                theme === 'sepia'
                  ? 'bg-[#e2d5b8] text-[#5b4636]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Coffee className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Fullscreen Toggle */}
          <button
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/60 transition-colors"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          {/* Toggle Sidebar */}
          <button
            onClick={() => setSidebarOpen((prev) => !prev)}
            title={sidebarOpen ? 'Hide Sidebar' : 'Show Sidebar'}
            className={`p-1.5 rounded-lg border transition-colors ${
              sidebarOpen
                ? 'bg-indigo-600/20 border-indigo-500/40 text-indigo-300'
                : 'text-slate-400 border-slate-700/60 hover:bg-slate-800/60 hover:text-white'
            }`}
            data-testid="toggle-sidebar-button"
          >
            {sidebarOpen ? (
              <PanelLeftClose className="w-4 h-4" />
            ) : (
              <PanelLeftOpen className="w-4 h-4" />
            )}
          </button>
        </div>
      </header>

      {/* Main Body: Reading Canvas & Chapter/Notes Sidebar */}
      <div className="flex-1 flex overflow-hidden">
        {/* PDF Canvas Viewport */}
        <main
          ref={containerRef}
          className="flex-1 overflow-auto p-6 flex flex-col items-center justify-start relative focus:outline-none"
          tabIndex={0}
        >
          {isLoading && (
            <div className="flex flex-col items-center justify-center h-64 space-y-3">
              <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
              <p className="text-xs text-slate-400 font-medium">Loading document pages...</p>
            </div>
          )}

          {errorMessage && (
            <div className="p-6 rounded-2xl bg-rose-950/40 border border-rose-800/60 text-rose-300 max-w-lg text-center space-y-3">
              <p className="text-sm font-semibold">{errorMessage}</p>
              <p className="text-xs text-slate-400">
                You can also open this PDF document directly in your default OS reader.
              </p>
              {rootFile && (
                <button
                  onClick={() => window.api.app.openExternal(course.rootPath)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Open in Default PDF App</span>
                </button>
              )}
            </div>
          )}

          {!isLoading && !errorMessage && (
            <div
              className="relative my-auto flex flex-col items-center"
              style={{
                width: canvasDimensions.width || 'auto',
                height: canvasDimensions.height || 'auto',
              }}
            >
              <canvas
                ref={canvasRef}
                className={`rounded-lg transition-transform duration-100 ${themeStyles.canvasBg}`}
                style={{
                  filter: theme === 'sepia' ? 'sepia(0.28) contrast(0.95)' : undefined,
                }}
                data-testid="pdf-canvas"
              />

              {/* Highlights Rendering Overlay */}
              <div
                className="absolute inset-0 pointer-events-none overflow-hidden rounded-lg"
                style={{
                  width: canvasDimensions.width || '100%',
                  height: canvasDimensions.height || '100%',
                }}
              >
                {pageHighlights.map((hl) => {
                  let rects: HighlightRect[] = []
                  try {
                    if (hl.rectsJson) rects = JSON.parse(hl.rectsJson)
                  } catch {
                    rects = []
                  }
                  return rects.map((r, idx) => (
                    <div
                      key={`${hl.id}-${idx}`}
                      className={`absolute pointer-events-auto cursor-pointer rounded-[2px] transition-opacity hover:opacity-80 ${getHighlightColorClass(
                        hl.color
                      )}`}
                      style={{
                        left: `${r.x * 100}%`,
                        top: `${r.y * 100}%`,
                        width: `${r.width * 100}%`,
                        height: `${r.height * 100}%`,
                      }}
                      onClick={() => setSelectedHighlight(hl)}
                      title={`Highlight (p. ${hl.pageNumber}): "${hl.selectedText}"`}
                      data-testid={`highlight-rect-${hl.id}`}
                    />
                  ))
                })}
              </div>

              {/* Selectable PDF Text Layer */}
              <div
                ref={textLayerRef}
                className="pdf-text-layer absolute inset-0 rounded-lg"
                style={{
                  width: canvasDimensions.width || '100%',
                  height: canvasDimensions.height || '100%',
                }}
                onMouseUp={handleTextLayerMouseUp}
                data-testid="pdf-text-layer"
              />

              <div className="mt-3 text-[11px] text-slate-400 font-mono select-none">
                Page {currentPage} of {totalPages}
              </div>
            </div>
          )}

          {/* Floating Highlighting Toolbar */}
          {floatingToolbar && floatingToolbar.visible && (
            <div
              className="fixed z-50 flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 border border-slate-700 shadow-2xl rounded-xl backdrop-blur-md animate-in fade-in zoom-in-95 duration-100"
              style={{
                left: `${floatingToolbar.x}px`,
                top: `${floatingToolbar.y}px`,
                transform: 'translate(-50%, -100%)',
              }}
              data-testid="highlight-toolbar"
            >
              <div className="flex items-center gap-1 text-[11px] font-semibold text-slate-300 mr-1.5">
                <Highlighter className="w-3.5 h-3.5 text-indigo-400" />
                <span>Highlight</span>
              </div>
              <button
                onClick={() => handleCreateHighlight('yellow')}
                title="Yellow Highlight"
                className="w-5 h-5 rounded-full bg-amber-400 hover:scale-110 transition-transform shadow-sm border border-amber-300 focus:outline-none"
                data-testid="color-btn-yellow"
              />
              <button
                onClick={() => handleCreateHighlight('green')}
                title="Green Highlight"
                className="w-5 h-5 rounded-full bg-emerald-400 hover:scale-110 transition-transform shadow-sm border border-emerald-300 focus:outline-none"
                data-testid="color-btn-green"
              />
              <button
                onClick={() => handleCreateHighlight('blue')}
                title="Blue Highlight"
                className="w-5 h-5 rounded-full bg-sky-400 hover:scale-110 transition-transform shadow-sm border border-sky-300 focus:outline-none"
                data-testid="color-btn-blue"
              />
              <button
                onClick={() => handleCreateHighlight('coral')}
                title="Coral Highlight"
                className="w-5 h-5 rounded-full bg-rose-400 hover:scale-110 transition-transform shadow-sm border border-rose-300 focus:outline-none"
                data-testid="color-btn-coral"
              />
              <div className="h-4 w-px bg-slate-700 mx-0.5" />
              <button
                onClick={() => {
                  setFloatingToolbar(null)
                  window.getSelection()?.removeAllRanges()
                }}
                title="Dismiss"
                className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                data-testid="close-toolbar-btn"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Highlight Details / Actions Popover */}
          {selectedHighlight && (
            <div
              className="fixed z-50 p-3 bg-slate-900 border border-slate-700 shadow-2xl rounded-xl text-xs max-w-xs space-y-2"
              style={{
                left: '50%',
                bottom: '24px',
                transform: 'translateX(-50%)',
              }}
              data-testid="highlight-detail-popup"
            >
              <div className="flex items-center justify-between gap-4">
                <span className="font-semibold text-slate-300 capitalize flex items-center gap-1.5">
                  <span className={`w-2.5 h-2.5 rounded-full ${getDotColor(selectedHighlight.color)}`} />
                  {selectedHighlight.color} Highlight (p. {selectedHighlight.pageNumber})
                </span>
                <button
                  onClick={() => setSelectedHighlight(null)}
                  className="text-slate-400 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-slate-300 italic line-clamp-3 bg-slate-800/60 p-2 rounded-lg">
                &ldquo;{selectedHighlight.selectedText}&rdquo;
              </p>
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  onClick={() => handleDeleteHighlight(selectedHighlight.id)}
                  className="px-2.5 py-1 rounded-lg bg-rose-600/20 text-rose-300 hover:bg-rose-600 hover:text-white border border-rose-500/30 text-[11px] font-semibold transition-colors"
                  data-testid="delete-highlight-button"
                >
                  Delete Highlight
                </button>
              </div>
            </div>
          )}
        </main>

        {/* Sidebar: Table of Contents & Book Notes */}
        {sidebarOpen && (
          <aside
            className="w-80 border-l border-slate-800 bg-slate-900/95 flex flex-col shrink-0 z-10 overflow-hidden"
            data-testid="reader-sidebar"
          >
            {/* Sidebar Tab Switcher */}
            <div className="flex border-b border-slate-800 bg-slate-900/60">
              <button
                onClick={() => setSidebarTab('chapters')}
                className={`flex-1 py-3 text-xs font-semibold flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
                  sidebarTab === 'chapters'
                    ? 'border-indigo-500 text-indigo-400 bg-slate-800/30'
                    : 'border-transparent text-slate-400 hover:text-white hover:bg-slate-800/20'
                }`}
                data-testid="tab-chapters"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Chapters ({chaptersList.length})</span>
              </button>
              <button
                onClick={() => setSidebarTab('notes')}
                className={`flex-1 py-3 text-xs font-semibold flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
                  sidebarTab === 'notes'
                    ? 'border-indigo-500 text-indigo-400 bg-slate-800/30'
                    : 'border-transparent text-slate-400 hover:text-white hover:bg-slate-800/20'
                }`}
                data-testid="tab-notes"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Notes ({notesList.length})</span>
              </button>
            </div>

            {/* TAB 1: CHAPTERS (TOC) */}
            {sidebarTab === 'chapters' && (
              <>
                <div className="p-3.5 border-b border-slate-800 flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-bold text-white tracking-wide">Table of Contents</h3>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      {chaptersList.length} chapters • {totalPages} pages
                    </p>
                  </div>

                  {activeChapter && (
                    <button
                      onClick={handleManualChapterComplete}
                      disabled={activeChapter.completed}
                      title="Mark Current Chapter as Read"
                      className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all ${
                        activeChapter.completed
                          ? 'bg-emerald-950/40 border-emerald-800/60 text-emerald-300 opacity-80 cursor-default'
                          : 'bg-indigo-600 hover:bg-indigo-500 border-indigo-500 text-white shadow-sm'
                      }`}
                      data-testid="complete-chapter-button"
                    >
                      <Check className="w-3 h-3" />
                      <span>{activeChapter.completed ? 'Completed' : 'Mark Read'}</span>
                    </button>
                  )}
                </div>

                <div className="flex-1 overflow-y-auto divide-y divide-slate-800/60 p-2 space-y-1">
                  {chaptersList.map((chapter) => {
                    const isActive = activeChapter?.id === chapter.id
                    return (
                      <button
                        key={chapter.id}
                        onClick={() => handleChapterSelect(chapter)}
                        className={`w-full p-3 rounded-xl flex items-start justify-between text-left transition-all ${
                          isActive
                            ? 'bg-indigo-600/15 border border-indigo-500/40'
                            : 'hover:bg-slate-800/50 border border-transparent'
                        }`}
                        data-testid={`chapter-item-${chapter.id}`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0 pr-2">
                          <div className="mt-0.5 shrink-0">
                            {chapter.completed ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Circle
                                className={`w-3.5 h-3.5 ${
                                  isActive ? 'text-indigo-400' : 'text-slate-600'
                                }`}
                              />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p
                              className={`text-xs font-semibold line-clamp-2 ${
                                isActive ? 'text-indigo-200' : 'text-slate-200'
                              }`}
                            >
                              {chapter.title}
                            </p>
                            <div className="flex items-center gap-2 mt-1 text-[10px] text-slate-400 font-mono">
                              {chapter.startPage && chapter.endPage ? (
                                <span>
                                  p. {chapter.startPage} - {chapter.endPage} ({chapter.pageCount} pages)
                                </span>
                              ) : (
                                <span>Start p. {chapter.startPage || 1}</span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 text-[10px] text-slate-400 font-mono shrink-0 mt-0.5">
                          <Clock className="w-3 h-3 text-slate-500" />
                          <span>{formatDuration(chapter.durationSeconds)}</span>
                        </div>
                      </button>
                    )
                  })}
                </div>
              </>
            )}

            {/* TAB 2: BOOK NOTES & HIGHLIGHTS */}
            {sidebarTab === 'notes' && (
              <div className="flex-1 flex flex-col overflow-hidden">
                {/* Search & Filter Header */}
                <div className="p-3 border-b border-slate-800 space-y-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search notes & highlights..."
                      value={notesSearchQuery}
                      onChange={(e) => setNotesSearchQuery(e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-800/80 border border-slate-700 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                      data-testid="notes-search-input"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <select
                      value={notesChapterFilter}
                      onChange={(e) => setNotesChapterFilter(e.target.value)}
                      className="flex-1 px-2 py-1 rounded-lg bg-slate-800/80 border border-slate-700 text-[11px] text-slate-300 focus:outline-none focus:border-indigo-500 truncate"
                      data-testid="notes-chapter-filter"
                    >
                      <option value="all">All Chapters</option>
                      {chaptersList.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.title}
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={() => setNewNoteModalOpen(true)}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-semibold transition-colors shrink-0 shadow-sm"
                      data-testid="add-note-button"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add Note</span>
                    </button>
                  </div>
                </div>

                {/* Notes List */}
                <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
                  {filteredNotes.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-12 text-center px-4 space-y-2">
                      <FileText className="w-8 h-8 text-slate-600" />
                      <p className="text-xs font-semibold text-slate-400">No notes found</p>
                      <p className="text-[11px] text-slate-500 max-w-xs">
                        Select text in the book to highlight and automatically capture notes, or click &ldquo;Add Note&rdquo;.
                      </p>
                    </div>
                  ) : (
                    filteredNotes.map((note) => (
                      <div
                        key={note.id}
                        className="p-3 rounded-xl bg-slate-800/40 border border-slate-700/60 space-y-2 hover:border-slate-600/70 transition-colors"
                        data-testid={`note-card-${note.id}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {note.pageNumber && (
                              <button
                                onClick={() => handleJumpToPage(note.pageNumber!)}
                                title={`Jump to page ${note.pageNumber}`}
                                className="px-1.5 py-0.5 rounded bg-indigo-950/80 text-indigo-300 border border-indigo-800/60 text-[10px] font-mono font-bold hover:bg-indigo-900 transition-colors shrink-0"
                                data-testid={`jump-to-page-${note.pageNumber}`}
                              >
                                p. {note.pageNumber}
                              </button>
                            )}
                            <span className="text-[10px] text-slate-400 font-medium truncate">
                              {note.lessonTitle || activeChapter?.title || 'Chapter Note'}
                            </span>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              onClick={() => handleCopyNote(note.id, note.content)}
                              title="Copy to Clipboard"
                              className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-700/60 transition-colors"
                              data-testid={`copy-note-${note.id}`}
                            >
                              {copiedNoteId === note.id ? (
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              onClick={() => {
                                setEditingNoteId(note.id)
                                setEditingNoteText(note.content)
                              }}
                              title="Edit Note"
                              className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-700/60 transition-colors"
                              data-testid={`edit-note-${note.id}`}
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteNote(note.id)}
                              title="Delete Note"
                              className="p-1 rounded text-slate-400 hover:text-rose-400 hover:bg-rose-950/40 transition-colors"
                              data-testid={`delete-note-${note.id}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {editingNoteId === note.id ? (
                          <div className="space-y-2 pt-1">
                            <textarea
                              value={editingNoteText}
                              onChange={(e) => setEditingNoteText(e.target.value)}
                              className="w-full p-2 text-xs rounded-lg bg-slate-900 border border-indigo-500 text-slate-100 focus:outline-none resize-none h-20"
                              data-testid="edit-note-textarea"
                            />
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => setEditingNoteId(null)}
                                className="px-2 py-0.5 rounded text-[11px] text-slate-400 hover:text-white"
                              >
                                Cancel
                              </button>
                              <button
                                onClick={() => handleSaveEditNote(note.id)}
                                className="px-2.5 py-0.5 rounded bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-semibold"
                                data-testid="save-edit-note-button"
                              >
                                Save
                              </button>
                            </div>
                          </div>
                        ) : (
                          <p className="text-xs text-slate-200 whitespace-pre-wrap leading-relaxed select-text">
                            {note.content}
                          </p>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </aside>
        )}
      </div>

      {/* Add Manual Note Modal */}
      {newNoteModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl p-5 max-w-md w-full shadow-2xl space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-white flex items-center gap-2">
                <FileText className="w-4 h-4 text-indigo-400" />
                <span>Add Note (Page {currentPage})</span>
              </h4>
              <button
                onClick={() => setNewNoteModalOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <textarea
              placeholder="Write your note, summary, or thoughts here..."
              value={newNoteContent}
              onChange={(e) => setNewNoteContent(e.target.value)}
              rows={4}
              className="w-full p-3 rounded-xl bg-slate-800 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-indigo-500 resize-none"
              data-testid="new-note-textarea"
            />
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                onClick={() => setNewNoteModalOpen(false)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                onClick={handleCreateManualNote}
                disabled={!newNoteContent.trim()}
                className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs font-semibold"
                data-testid="save-new-note-button"
              >
                Save Note
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
