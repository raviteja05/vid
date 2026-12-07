import React, { useEffect, useState, useRef } from 'react'
import {
  ArrowLeft,
  BookOpen,
  Clock,
  Play,
  RotateCw,
  Folder,
  FileText,
  Code2,
  FileArchive,
  File,
  ChevronDown,
  ChevronRight,
  CheckCircle2,
  Circle,
  ExternalLink,
  Search,
  RotateCcw,
  Trash2,
  AlertTriangle,
  X,
} from 'lucide-react'
import type { CourseDetails, CourseSectionDetail, CourseFile, Lesson } from '@shared/types'
import { useNavigationStore } from '../../stores/navigationStore'

interface CourseDetailViewProps {
  courseId: string
  onBack: () => void
}

export const CourseDetailView: React.FC<CourseDetailViewProps> = ({ courseId, onBack }) => {
  const [details, setDetails] = useState<CourseDetails | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [activeTab, setActiveTab] = useState<'curriculum' | 'resources'>('curriculum')
  const [resourceCategory, setResourceCategory] = useState<string>('ALL')
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({})
  const [actionNotification, setActionNotification] = useState<string | null>(null)
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false)
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false)
  const [isResetting, setIsResetting] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  const openPlayer = useNavigationStore((s) => s.openPlayer)

  const loadDetails = async () => {
    setIsLoading(true)
    try {
      const res = await window.api.course.getCourseDetails(courseId)
      if (res.success && res.data) {
        setDetails(res.data)
        // Expand all top-level sections by default
        const initExpanded: Record<string, boolean> = {}
        for (const s of res.data.sections) {
          initExpanded[s.id] = true
        }
        setExpandedSections(initExpanded)
      }
    } catch (err: unknown) {
      console.error('Failed to load course details:', err)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadDetails()
  }, [courseId])

  const toggleSection = (sectionId: string) => {
    setExpandedSections((prev) => ({
      ...prev,
      [sectionId]: !prev[sectionId],
    }))
  }

  const timeoutRef = useRef<NodeJS.Timeout | null>(null)

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current)
    }
  }, [])

  const handleOpenExternal = async (fileRelPath: string) => {
    if (!details) return
    const sep = details.course.rootPath.includes('\\') ? '\\' : '/'
    const fullPath = `${details.course.rootPath}${sep}${fileRelPath.replace(/[\\/]/g, sep)}`

    try {
      const res = await window.api.app.openExternal(fullPath)
      if (res.success) {
        setActionNotification(`Opened "${fileRelPath}" in system default viewer`)
        if (timeoutRef.current) clearTimeout(timeoutRef.current)
        timeoutRef.current = setTimeout(() => setActionNotification(null), 3000)
      } else {
        setActionNotification(`Failed to open file: ${res.error?.message}`)
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      setActionNotification(`Error: ${msg}`)
    }
  }

  const handleRescan = async () => {
    setActionNotification('Rescanning course folder...')
    try {
      const res = await window.api.course.rescanCourse({ courseId })
      if (res.success) {
        setActionNotification('Course rescan completed successfully!')
        await loadDetails()
        setTimeout(() => setActionNotification(null), 3000)
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      setActionNotification(`Rescan error: ${msg}`)
    }
  }

  const handleResetCourse = async () => {
    setIsResetting(true)
    try {
      const res = await window.api.course.resetCourse({ courseId })
      if (res.success) {
        setActionNotification('Course progress, practice tasks, and calendar schedule have been reset.')
        setIsResetConfirmOpen(false)
        await loadDetails()
        setTimeout(() => setActionNotification(null), 4000)
      } else {
        setActionNotification(`Reset failed: ${res.error?.message}`)
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      setActionNotification(`Reset error: ${msg}`)
    } finally {
      setIsResetting(false)
    }
  }

  const handleDeleteCourse = async () => {
    setIsDeleting(true)
    try {
      const res = await window.api.course.deleteCourse(courseId)
      if (res.success) {
        setIsDeleteConfirmOpen(false)
        onBack()
      } else {
        setActionNotification(`Remove failed: ${res.error?.message}`)
        setIsDeleting(false)
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      setActionNotification(`Remove error: ${msg}`)
      setIsDeleting(false)
    }
  }

  const formatDuration = (seconds: number) => {
    const hours = Math.floor(seconds / 3600)
    const mins = Math.floor((seconds % 3600) / 60)
    const secs = Math.floor(seconds % 60)
    if (hours > 0) return `${hours}h ${mins}m`
    if (mins > 0) return `${mins}m ${secs}s`
    return `${secs}s`
  }

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  const getFileIcon = (fileType: string) => {
    switch (fileType) {
      case 'DOCUMENT':
        return <FileText className="w-4 h-4 text-sky-400" />
      case 'CODE':
        return <Code2 className="w-4 h-4 text-emerald-400" />
      case 'OTHER':
        return <FileArchive className="w-4 h-4 text-amber-400" />
      default:
        return <File className="w-4 h-4 text-slate-400" />
    }
  }

  if (isLoading) {
    return <div className="p-12 text-center text-xs text-slate-500">Loading course curriculum...</div>
  }

  if (!details) {
    return (
      <div className="p-12 text-center space-y-3">
        <p className="text-sm text-slate-400">Course could not be loaded.</p>
        <button
          onClick={onBack}
          className="px-3.5 py-1.5 rounded-lg bg-slate-800 text-xs font-semibold text-slate-200"
        >
          Return to Courses
        </button>
      </div>
    )
  }

  // Filter lessons and resources by search query
  const matchesSearch = (text: string) =>
    !searchQuery || text.toLowerCase().includes(searchQuery.toLowerCase())

  // Collect all non-video resource files across root and sections
  const allResources: Array<{ file: CourseFile; sectionName?: string }> = []
  for (const f of details.rootFiles) {
    if (f.fileType !== 'VIDEO') {
      allResources.push({ file: f, sectionName: 'Root Folder' })
    }
  }

  const collectSectionResources = (sec: CourseSectionDetail) => {
    for (const f of sec.files) {
      if (f.fileType !== 'VIDEO') {
        allResources.push({ file: f, sectionName: sec.name })
      }
    }
    for (const sub of sec.subsections) {
      collectSectionResources(sub)
    }
  }

  for (const s of details.sections) {
    collectSectionResources(s)
  }

  const filteredResources = allResources.filter(({ file }) => {
    if (resourceCategory !== 'ALL' && file.fileType !== resourceCategory) return false
    return matchesSearch(file.fileName) || matchesSearch(file.relativePath)
  })

  // Recursive renderer for section accordion
  const renderSectionNode = (section: CourseSectionDetail, depth = 0) => {
    const isExpanded = expandedSections[section.id] ?? false
    const filteredLessons = section.lessons.filter((l) => matchesSearch(l.title))

    return (
      <div
        key={section.id}
        className={`rounded-xl border border-slate-800/80 bg-slate-900/60 overflow-hidden transition-all ${
          depth > 0 ? 'ml-6 mt-3 border-l-2 border-l-purple-500/40' : 'mt-3'
        }`}
      >
        {/* Section Header */}
        <button
          onClick={() => toggleSection(section.id)}
          className="w-full flex items-center justify-between p-4 bg-slate-900/90 hover:bg-slate-800/60 transition-colors text-left"
        >
          <div className="flex items-center gap-3">
            {isExpanded ? (
              <ChevronDown className="w-4 h-4 text-purple-400 shrink-0" />
            ) : (
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            )}
            <Folder className="w-4 h-4 text-indigo-400 shrink-0" />
            <div>
              <h4 className="text-xs font-bold text-white tracking-wide">{section.name}</h4>
              <p className="text-[11px] text-slate-500 font-mono mt-0.5">{section.relativePath}</p>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs text-slate-400">
            <span>{section.lessons.length} lessons</span>
            <span className="text-slate-600">•</span>
            <span>{formatDuration(section.totalDurationSeconds)}</span>
          </div>
        </button>

        {/* Section Content */}
        {isExpanded && (
          <div className="p-3 divide-y divide-slate-800/60 bg-slate-950/40">
            {/* Lessons List */}
            {filteredLessons.map((lesson) => (
              <div
                key={lesson.id}
                className="py-2.5 px-3 flex items-center justify-between rounded-lg hover:bg-slate-900/80 transition-colors group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {lesson.completed ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <Circle className="w-4 h-4 text-slate-600 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-200 group-hover:text-purple-300 truncate transition-colors">
                      {lesson.title}
                    </p>
                    <span className="text-[10px] text-slate-500 font-mono">
                      {lesson.relativePath}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {lesson.startPage && lesson.endPage ? (
                    <span className="px-2 py-0.5 rounded text-[10px] bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 font-mono">
                      p. {lesson.startPage} - {lesson.endPage}
                    </span>
                  ) : null}
                  <span className="text-[11px] text-slate-400 font-mono">
                    {formatDuration(lesson.durationSeconds)}
                  </span>
                  <button
                    onClick={() => openPlayer(courseId, lesson.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-purple-600/20 hover:bg-purple-600 text-purple-300 hover:text-white text-xs font-medium transition-all"
                  >
                    {details.course.courseType === 'BOOK' ? (
                      <>
                        <BookOpen className="w-3 h-3" />
                        <span>Read</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3 h-3 fill-current" />
                        <span>Play</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            ))}

            {/* Subsections recursively */}
            {section.subsections.map((sub) => renderSectionNode(sub, depth + 1))}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Back Button & Top Navigation */}
      <button
        onClick={onBack}
        className="inline-flex items-center gap-2 text-xs font-semibold text-slate-400 hover:text-white transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to All Courses</span>
      </button>

      {/* Course Hero Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-purple-950/60 via-slate-900 to-slate-900 border border-slate-800 p-6 shadow-xl space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-purple-500/20 text-purple-300 border border-purple-500/30">
                {details.course.status}
              </span>
              {details.course.courseType === 'BOOK' && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  <BookOpen className="w-2.5 h-2.5" />
                  Book
                </span>
              )}
            </div>
            <h1 className="text-2xl font-extrabold text-white tracking-tight">
              {details.course.title}
            </h1>
            <p className="text-xs text-slate-400 font-mono truncate max-w-xl">
              {details.course.rootPath}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={handleRescan}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition-colors"
              data-testid="rescan-course-button"
            >
              <RotateCw className="w-3.5 h-3.5 text-purple-400" />
              <span>Rescan</span>
            </button>
            <button
              onClick={() => setIsResetConfirmOpen(true)}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-amber-950/40 text-amber-300 text-xs font-semibold border border-amber-500/30 transition-colors"
              data-testid="reset-course-button"
            >
              <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
              <span>Restart Course</span>
            </button>
            <button
              onClick={() => setIsDeleteConfirmOpen(true)}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-rose-950/40 text-rose-300 text-xs font-semibold border border-rose-500/30 transition-colors"
              data-testid="delete-course-button"
            >
              <Trash2 className="w-3.5 h-3.5 text-rose-400" />
              <span>Remove Course</span>
            </button>
            <button
              onClick={() => openPlayer(courseId)}
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold shadow-lg shadow-purple-600/30 transition-all"
            >
              {details.course.courseType === 'BOOK' ? (
                <>
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Start Reading</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-white" />
                  <span>Start Learning</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Progress and Stats Bar */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-3 border-t border-slate-800/80">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-4 h-4 text-purple-400" />
            <div>
              <p className="text-[11px] text-slate-400">
                {details.course.courseType === 'BOOK' ? 'Total Chapters' : 'Total Lessons'}
              </p>
              <p className="text-sm font-bold text-white">{details.progressSummary.totalLessons}</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Clock className="w-4 h-4 text-indigo-400" />
            <div>
              <p className="text-[11px] text-slate-400">Total Duration</p>
              <p className="text-sm font-bold text-white">
                {formatDuration(details.course.totalDurationSeconds)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <div>
              <p className="text-[11px] text-slate-400">
                {details.course.courseType === 'BOOK' ? 'Completed Chapters' : 'Completed Lessons'}
              </p>
              <p className="text-sm font-bold text-white">
                {details.progressSummary.completedLessons} / {details.progressSummary.totalLessons}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <File className="w-4 h-4 text-sky-400" />
            <div>
              <p className="text-[11px] text-slate-400">Resource Files</p>
              <p className="text-sm font-bold text-white">{allResources.length}</p>
            </div>
          </div>
        </div>
      </div>

      {actionNotification && (
        <div className="p-3.5 rounded-xl text-xs bg-indigo-950/60 border border-indigo-800/60 text-indigo-200">
          {actionNotification}
        </div>
      )}

      {/* Tabs & Search Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-3">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setActiveTab('curriculum')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'curriculum'
                ? 'bg-purple-600 text-white shadow'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            Curriculum ({details.progressSummary.totalLessons})
          </button>
          <button
            onClick={() => setActiveTab('resources')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'resources'
                ? 'bg-purple-600 text-white shadow'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            Resources & Attachments ({allResources.length})
          </button>
        </div>

        {/* Real-time search */}
        <div className="relative w-64">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search lessons or files..."
            className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-purple-500"
          />
        </div>
      </div>

      {/* Main Tab Content */}
      {activeTab === 'curriculum' ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Course Sections</span>
            <button
              onClick={() => {
                const allExpanded = Object.values(expandedSections).every(Boolean)
                const nextState: Record<string, boolean> = {}
                for (const s of details.sections) {
                  nextState[s.id] = !allExpanded
                }
                setExpandedSections(nextState)
              }}
              className="text-purple-400 hover:text-purple-300 font-medium"
            >
              Toggle All Sections
            </button>
          </div>

          {details.sections.map((sec) => renderSectionNode(sec))}
        </div>
      ) : (
        /* Resources & Attachments Tab */
        <div className="space-y-4">
          {/* Category filter pills */}
          <div className="flex items-center gap-2 text-xs">
            {['ALL', 'DOCUMENT', 'CODE', 'OTHER'].map((cat) => (
              <button
                key={cat}
                onClick={() => setResourceCategory(cat)}
                className={`px-3 py-1 rounded-full text-[11px] font-medium transition-colors ${
                  resourceCategory === cat
                    ? 'bg-purple-600 text-white'
                    : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'
                }`}
              >
                {cat === 'ALL' ? 'All Files' : cat}
              </button>
            ))}
          </div>

          {filteredResources.length > 0 ? (
            <div className="rounded-xl border border-slate-800 divide-y divide-slate-800/80 bg-slate-900/60 overflow-hidden">
              {filteredResources.map(({ file, sectionName }) => (
                <div
                  key={file.id}
                  className="p-3.5 flex items-center justify-between hover:bg-slate-900/90 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="p-2 rounded-lg bg-slate-800/80 shrink-0">
                      {getFileIcon(file.fileType)}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-200 truncate">{file.fileName}</p>
                      <p className="text-[10px] text-slate-500 font-mono truncate">
                        {sectionName} • {file.relativePath}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <span className="text-[11px] text-slate-400 font-mono">
                      {formatFileSize(file.fileSize)}
                    </span>
                    <button
                      onClick={() => handleOpenExternal(file.relativePath)}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 transition-colors"
                      title="Open in operating system default application"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-purple-400" />
                      <span>Open in OS</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-12 text-center text-xs text-slate-500">
              No resource attachments matching filter.
            </div>
          )}
        </div>
      )}

      {/* Reset Progress Confirmation Modal */}
      {isResetConfirmOpen && (
        <div
          data-testid="reset-course-modal"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
        >
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl relative">
            <button
              onClick={() => setIsResetConfirmOpen(false)}
              className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
                <RotateCcw className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white tracking-tight">Restart Course</h3>
                <p className="text-xs text-slate-400">Reset progress and learning schedule</p>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              This will reset all lesson completion progress, active learning sessions, practice tasks, assignments, and remove any active or scheduled learning plans for <strong className="text-white">&quot;{details.course.title}&quot;</strong> so you can restart from scratch.
            </p>

            <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-[11px] text-amber-300 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
              <span>Your downloaded video files and resources on disk will NOT be affected.</span>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setIsResetConfirmOpen(false)}
                disabled={isResetting}
                className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-300 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleResetCourse}
                disabled={isResetting}
                data-testid="confirm-reset-button"
                className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-xs font-semibold text-white shadow-lg shadow-amber-600/30 transition-all flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isResetting ? 'Resetting...' : 'Confirm Restart'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Course Confirmation Modal */}
      {isDeleteConfirmOpen && (
        <div
          data-testid="delete-course-modal"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
        >
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl relative">
            <button
              onClick={() => setIsDeleteConfirmOpen(false)}
              className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400 shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white tracking-tight">Remove Course</h3>
                <p className="text-xs text-slate-400">Remove from library and hub</p>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Are you sure you want to remove <strong className="text-white">&quot;{details.course.title}&quot;</strong> from your library? All associated hub progress, practice tasks, assignments, notes, and study schedules will be permanently deleted.
            </p>

            <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl text-[11px] text-rose-300 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              <span>Original course files on your computer will NOT be deleted from disk.</span>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setIsDeleteConfirmOpen(false)}
                disabled={isDeleting}
                className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-300 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteCourse}
                disabled={isDeleting}
                data-testid="confirm-delete-button"
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-xs font-semibold text-white shadow-lg shadow-rose-600/30 transition-all flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isDeleting ? 'Removing...' : 'Remove Course'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
