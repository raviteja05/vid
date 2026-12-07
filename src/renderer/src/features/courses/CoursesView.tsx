import React, { useEffect, useState } from 'react'
import {
  FolderPlus,
  BookOpen,
  AlertCircle,
  CheckCircle2,
  Clock,
  Play,
  RotateCw,
  RotateCcw,
  Trash2,
  ListTree,
} from 'lucide-react'
import type { Course } from '@shared/types'
import { useNavigationStore } from '../../stores/navigationStore'
import { CourseDetailView } from './CourseDetailView'

export const CoursesView: React.FC = () => {
  const [courses, setCourses] = useState<Course[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isImporting, setIsImporting] = useState(false)
  const [statusMessage, setStatusMessage] = useState<{
    type: 'info' | 'error' | 'success'
    message: string
  } | null>(null)

  const selectedCourseId = useNavigationStore((s) => s.selectedCourseId)
  const openPlayer = useNavigationStore((s) => s.openPlayer)
  const viewCourseDetail = useNavigationStore((s) => s.viewCourseDetail)
  const clearSelectedCourse = useNavigationStore((s) => s.clearSelectedCourse)

  const loadCourses = async () => {
    setIsLoading(true)
    try {
      const res = await window.api.course.listCourses()
      if (res.success && res.data) {
        setCourses(res.data)
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      setStatusMessage({ type: 'error', message: `Failed to load courses: ${msg}` })
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadCourses()
  }, [])

  // If a specific course is selected for curriculum view, render CourseDetailView
  if (selectedCourseId) {
    return <CourseDetailView courseId={selectedCourseId} onBack={clearSelectedCourse} />
  }

  const handleSelectFolder = async () => {
    setStatusMessage(null)
    setIsImporting(true)
    try {
      const dirRes = await window.api.app.selectDirectory()
      if (!dirRes.success || !dirRes.data) {
        setIsImporting(false)
        return
      }

      const selectedPath = dirRes.data
      setStatusMessage({
        type: 'info',
        message: `Scanning and indexing course folder: ${selectedPath}...`,
      })

      const importRes = await window.api.course.importCourse({ folderPath: selectedPath })
      if (importRes.success && importRes.data) {
        setStatusMessage({
          type: 'success',
          message: `Successfully imported "${importRes.data.title}" with ${importRes.data.totalLessons} lessons!`,
        })
        await loadCourses()
      } else {
        setStatusMessage({
          type: 'error',
          message: `Import failed: ${importRes.error?.message || 'Unknown error'}`,
        })
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      setStatusMessage({ type: 'error', message: `Import error: ${msg}` })
    } finally {
      setIsImporting(false)
    }
  }

  const handleSelectBook = async () => {
    setStatusMessage(null)
    setIsImporting(true)
    try {
      const fileRes = await window.api.app.selectFile({
        title: 'Select PDF Book to Import',
        extensions: ['pdf'],
      })
      if (!fileRes.success || !fileRes.data) {
        setIsImporting(false)
        return
      }

      const selectedPath = fileRes.data
      setStatusMessage({
        type: 'info',
        message: `Parsing and indexing book: ${selectedPath}...`,
      })

      const importRes = await window.api.book.importBook({ filePath: selectedPath })
      if (importRes.success && importRes.data) {
        setStatusMessage({
          type: 'success',
          message: `Successfully imported book "${importRes.data.title}" with ${importRes.data.totalLessons} chapters!`,
        })
        await loadCourses()
      } else {
        setStatusMessage({
          type: 'error',
          message: `Book import failed: ${importRes.error?.message || 'Unknown error'}`,
        })
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      setStatusMessage({ type: 'error', message: `Book import error: ${msg}` })
    } finally {
      setIsImporting(false)
    }
  }

  const handleRescan = async (courseId: string) => {
    setStatusMessage({ type: 'info', message: 'Rescanning course...' })
    try {
      const res = await window.api.course.rescanCourse({ courseId })
      if (res.success && res.data) {
        setStatusMessage({
          type: 'success',
          message: `Rescan complete: ${res.data.title} now has ${res.data.totalLessons} lessons.`,
        })
        await loadCourses()
      } else {
        setStatusMessage({
          type: 'error',
          message: `Rescan failed: ${res.error?.message || 'Unknown error'}`,
        })
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      setStatusMessage({ type: 'error', message: `Rescan error: ${msg}` })
    }
  }

  const handleReset = async (courseId: string, title: string) => {
    if (
      !confirm(
        `Are you sure you want to restart "${title}"? This will reset all watch progress, practice tasks, assignments, and clear the learning calendar for this course.`
      )
    ) {
      return
    }

    try {
      const res = await window.api.course.resetCourse({ courseId })
      if (res.success) {
        setStatusMessage({ type: 'success', message: `Reset progress and calendar for "${title}".` })
        await loadCourses()
      } else {
        setStatusMessage({ type: 'error', message: `Reset failed: ${res.error?.message}` })
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      setStatusMessage({ type: 'error', message: `Reset error: ${msg}` })
    }
  }

  const handleDelete = async (courseId: string, title: string) => {
    if (!confirm(`Are you sure you want to remove "${title}" from your library? Original course files on your computer will NOT be deleted.`)) {
      return
    }

    try {
      const res = await window.api.course.deleteCourse(courseId)
      if (res.success) {
        setStatusMessage({ type: 'info', message: `Removed "${title}" from library.` })
        await loadCourses()
      } else {
        setStatusMessage({ type: 'error', message: `Deletion failed: ${res.error?.message}` })
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      setStatusMessage({ type: 'error', message: `Delete error: ${msg}` })
    }
  }

  const formatDuration = (seconds: number) => {
    const hours = Math.floor(seconds / 3600)
    const mins = Math.floor((seconds % 3600) / 60)
    if (hours > 0) {
      return `${hours}h ${mins}m`
    }
    return `${mins}m`
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Title & Action Bar */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight">My Courses</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Manage your imported offline course libraries. Each root folder represents one course.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleSelectBook}
            disabled={isImporting}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold shadow-lg shadow-indigo-600/30 transition-all"
            data-testid="import-book-button"
          >
            <BookOpen className="w-4 h-4" />
            <span>{isImporting ? 'Importing...' : 'Import Book (PDF)'}</span>
          </button>
          <button
            onClick={handleSelectFolder}
            disabled={isImporting}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white text-xs font-semibold shadow-lg shadow-purple-600/30 transition-all"
          >
            <FolderPlus className="w-4 h-4" />
            <span>{isImporting ? 'Scanning...' : 'Import Course Folder'}</span>
          </button>
        </div>
      </div>

      {statusMessage && (
        <div
          className={`p-4 rounded-xl text-xs flex items-center justify-between border ${
            statusMessage.type === 'error'
              ? 'bg-rose-950/40 border-rose-800/60 text-rose-300'
              : statusMessage.type === 'success'
              ? 'bg-emerald-950/40 border-emerald-800/60 text-emerald-300'
              : 'bg-indigo-950/40 border-indigo-800/60 text-indigo-300'
          }`}
        >
          <div className="flex items-center gap-3">
            {statusMessage.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>{statusMessage.message}</span>
          </div>
          <button
            onClick={() => setStatusMessage(null)}
            className="text-slate-400 hover:text-white text-xs"
          >
            ✕
          </button>
        </div>
      )}

      {/* Courses Grid or Empty State */}
      {courses.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {courses.map((course) => (
            <div
              key={course.id}
              className="rounded-2xl bg-slate-900/80 border border-slate-800 p-5 flex flex-col justify-between hover:border-purple-500/40 transition-all space-y-4 shadow-lg group"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-purple-500/10 text-purple-400 border border-purple-500/20">
                      {course.status}
                    </span>
                    {course.courseType === 'BOOK' && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 flex items-center gap-1">
                        <BookOpen className="w-2.5 h-2.5" />
                        Book
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => handleRescan(course.id)}
                      title="Rescan Course Folder"
                      className="p-1.5 text-slate-400 hover:text-slate-200 rounded-lg hover:bg-slate-800 transition-colors"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleReset(course.id, course.title)}
                      title="Restart Course & Reset Calendar"
                      className="p-1.5 text-slate-400 hover:text-amber-400 rounded-lg hover:bg-slate-800 transition-colors"
                      data-testid={`reset-course-${course.id}`}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(course.id, course.title)}
                      title="Remove Course from Library"
                      className="p-1.5 text-slate-400 hover:text-rose-400 rounded-lg hover:bg-slate-800 transition-colors"
                      data-testid={`delete-course-${course.id}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <h3
                  onClick={() => viewCourseDetail(course.id)}
                  className="text-base font-bold text-white group-hover:text-purple-300 transition-colors line-clamp-1 cursor-pointer"
                >
                  {course.title}
                </h3>
                <p className="text-[11px] text-slate-500 font-mono truncate" title={course.rootPath}>
                  {course.rootPath}
                </p>
              </div>

              <div className="space-y-3 pt-2 border-t border-slate-800/80">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <div className="flex items-center gap-1">
                    <BookOpen className="w-3.5 h-3.5 text-purple-400" />
                    <span>
                      {course.totalLessons} {course.courseType === 'BOOK' ? 'chapters' : 'lessons'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-slate-500" />
                    <span>{formatDuration(course.totalDurationSeconds)}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => viewCourseDetail(course.id)}
                    className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition-all"
                  >
                    <ListTree className="w-3.5 h-3.5 text-purple-400" />
                    <span>Curriculum</span>
                  </button>
                  <button
                    onClick={() => openPlayer(course.id)}
                    className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold shadow-md shadow-purple-600/20 transition-all"
                  >
                    {course.courseType === 'BOOK' ? (
                      <>
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>Read</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5 fill-white" />
                        <span>Play</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : !isLoading ? (
        <div className="p-16 rounded-2xl bg-slate-900/60 border border-slate-800 flex flex-col items-center justify-center text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-purple-500/10 border border-purple-500/20 text-purple-400 flex items-center justify-center">
            <BookOpen className="w-8 h-8" />
          </div>
          <div className="space-y-1.5 max-w-md">
            <h3 className="text-base font-semibold text-slate-200">No courses imported yet</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Click <strong>Import Course Folder</strong> to pick any folder on your computer. All
              nested videos will be indexed into sections and lessons with progress tracking.
            </p>
          </div>
          <button
            onClick={handleSelectFolder}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 transition-colors"
          >
            <FolderPlus className="w-3.5 h-3.5 text-purple-400" />
            <span>Select Course Folder</span>
          </button>
        </div>
      ) : (
        <div className="p-12 text-center text-xs text-slate-500">Loading courses...</div>
      )}
    </div>
  )
}
