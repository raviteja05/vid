import React, { useState } from 'react'
import { FolderPlus, BookOpen, AlertCircle, CheckCircle2 } from 'lucide-react'

export const CoursesView: React.FC = () => {
  const [statusMessage, setStatusMessage] = useState<{
    type: 'info' | 'error' | 'success'
    message: string
  } | null>(null)
  const [isImporting, setIsImporting] = useState(false)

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
        message: `Selected path: ${selectedPath}. Ready for Phase 3 indexing engine.`,
      })

      const importRes = await window.api.course.importCourse({ folderPath: selectedPath })
      if (!importRes.success) {
        setStatusMessage({
          type: 'info',
          message: `Folder selected: ${selectedPath}. (Notice: ${importRes.error?.message || 'Indexing scheduled for Phase 3.'})`,
        })
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      setStatusMessage({ type: 'error', message: `Selection failed: ${msg}` })
    } finally {
      setIsImporting(false)
    }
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
        <button
          onClick={handleSelectFolder}
          disabled={isImporting}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white text-xs font-semibold shadow-lg shadow-purple-600/30 transition-all"
        >
          <FolderPlus className="w-4 h-4" />
          <span>{isImporting ? 'Selecting...' : 'Import Course Folder'}</span>
        </button>
      </div>

      {statusMessage && (
        <div
          className={`p-4 rounded-xl text-xs flex items-center gap-3 border ${
            statusMessage.type === 'error'
              ? 'bg-rose-950/40 border-rose-800/60 text-rose-300'
              : statusMessage.type === 'success'
              ? 'bg-emerald-950/40 border-emerald-800/60 text-emerald-300'
              : 'bg-indigo-950/40 border-indigo-800/60 text-indigo-300'
          }`}
        >
          {statusMessage.type === 'error' ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span>{statusMessage.message}</span>
        </div>
      )}

      {/* Empty State */}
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
    </div>
  )
}
