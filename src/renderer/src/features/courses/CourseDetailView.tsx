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
                  <span className="text-[11px] text-slate-400 font-mono">
                    {formatDuration(lesson.durationSeconds)}
                  </span>
                  <button
                    onClick={() => openPlayer(courseId, lesson.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-purple-600/20 hover:bg-purple-600 text-purple-300 hover:text-white text-xs font-medium transition-all"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>Play</span>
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
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-purple-500/20 text-purple-300 border border-purple-500/30">
              <span>{details.course.status}</span>
            </div>
            <h1 className="text-2xl font-extrabold text-white tracking-tight">
              {details.course.title}
            </h1>
            <p className="text-xs text-slate-400 font-mono truncate max-w-xl">
              {details.course.rootPath}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handleRescan}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition-colors"
            >
              <RotateCw className="w-3.5 h-3.5 text-purple-400" />
              <span>Rescan</span>
            </button>
            <button
              onClick={() => openPlayer(courseId)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold shadow-lg shadow-purple-600/30 transition-all"
            >
              <Play className="w-3.5 h-3.5 fill-white" />
              <span>Start Learning</span>
            </button>
          </div>
        </div>

        {/* Progress and Stats Bar */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-3 border-t border-slate-800/80">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-4 h-4 text-purple-400" />
            <div>
              <p className="text-[11px] text-slate-400">Total Lessons</p>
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
              <p className="text-[11px] text-slate-400">Completed Lessons</p>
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
    </div>
  )
}
