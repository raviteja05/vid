import React, { useEffect, useState } from 'react'
import {
  Settings as SettingsIcon,
  Save,
  Database,
  ShieldCheck,
  Check,
  FolderSync,
  Download,
  Upload,
  FolderOpen,
  AlertTriangle,
  FileCode,
  HardDrive,
} from 'lucide-react'
import type { AppSettings, Course, SystemInfo, BackupInfo } from '@shared/types'

export const SettingsView: React.FC = () => {
  const [settings, setSettings] = useState<AppSettings>({
    theme: 'dark',
    defaultPlaybackSpeed: 1.0,
    completionThresholdPercentage: 90,
    dailyGoalMinutes: 60,
    autoRescanIntervalMinutes: 60,
    customMediaProtocolsEnabled: true,
  })
  const [sysInfo, setSysInfo] = useState<SystemInfo | null>(null)
  const [courses, setCourses] = useState<Course[]>([])
  const [selectedCourseId, setSelectedCourseId] = useState<string>('')
  const [saved, setSaved] = useState(false)
  const [isLoading, setIsLoading] = useState(true)

  // Status & Notification states
  const [operationStatus, setOperationStatus] = useState<{
    type: 'success' | 'error' | 'info'
    message: string
  } | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)

  // Restore confirmation modal
  const [pendingRestoreFile, setPendingRestoreFile] = useState<string | null>(null)

  const applyTheme = (theme: 'light' | 'dark' | 'system') => {
    const root = document.documentElement
    root.classList.remove('dark', 'light')
    if (theme === 'system') {
      const prefersDark =
        typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(prefers-color-scheme: dark)').matches
      root.classList.add(prefersDark ? 'dark' : 'light')
    } else {
      root.classList.add(theme)
    }
  }

  useEffect(() => {
    async function loadData() {
      if (window.api?.app?.getSettings) {
        const sRes = await window.api.app.getSettings()
        if (sRes.success && sRes.data) {
          setSettings(sRes.data)
          applyTheme(sRes.data.theme)
        }
      }
      if (window.api?.app?.getInfo) {
        const iRes = await window.api.app.getInfo()
        if (iRes.success && iRes.data) {
          setSysInfo(iRes.data)
        }
      }
      if (window.api?.course?.listCourses) {
        const cRes = await window.api.course.listCourses()
        if (cRes.success && cRes.data) {
          setCourses(cRes.data)
          if (cRes.data.length > 0) {
            setSelectedCourseId(cRes.data[0].id)
          }
        }
      }
      setIsLoading(false)
    }
    loadData()
  }, [])

  const handleSave = async () => {
    if (window.api?.app?.updateSettings) {
      const res = await window.api.app.updateSettings(settings)
      if (res.success && res.data) {
        setSettings(res.data)
        applyTheme(res.data.theme)
        setSaved(true)
        setTimeout(() => setSaved(false), 2000)
      }
    }
  }

  const handleThemeChange = (newTheme: 'light' | 'dark' | 'system') => {
    setSettings((prev) => ({ ...prev, theme: newTheme }))
    applyTheme(newTheme)
  }

  // Backup handlers
  const handleCreateBackup = async () => {
    setIsProcessing(true)
    setOperationStatus(null)
    try {
      let destPath: string | undefined
      if (window.api?.backup?.selectBackupPath) {
        const pRes = await window.api.backup.selectBackupPath()
        if (pRes.success && pRes.data) {
          destPath = pRes.data
        } else if (pRes.success && pRes.data === null) {
          setIsProcessing(false)
          return // User cancelled
        }
      }

      if (window.api?.backup?.createBackup) {
        const res = await window.api.backup.createBackup(destPath ? { destinationFilePath: destPath } : undefined)
        if (res.success && res.data) {
          const sizeKb = (res.data.sizeBytes / 1024).toFixed(1)
          setOperationStatus({
            type: 'success',
            message: `Snapshot saved successfully: ${res.data.backupPath} (${sizeKb} KB)`,
          })
        } else {
          setOperationStatus({
            type: 'error',
            message: res.error?.message || 'Failed to create backup',
          })
        }
      }
    } catch (err: unknown) {
      setOperationStatus({
        type: 'error',
        message: err instanceof Error ? err.message : String(err),
      })
    } finally {
      setIsProcessing(false)
    }
  }

  const handleSelectRestoreFile = async () => {
    setOperationStatus(null)
    if (!window.api?.backup?.selectRestoreFile) return
    const res = await window.api.backup.selectRestoreFile()
    if (res.success && res.data) {
      setPendingRestoreFile(res.data)
    }
  }

  const handleConfirmRestore = async () => {
    if (!pendingRestoreFile || !window.api?.backup?.restoreBackup) return
    setIsProcessing(true)
    try {
      if (pendingRestoreFile.endsWith('.json')) {
        const res = await window.api.backup.importJson({ jsonFilePath: pendingRestoreFile })
        if (res.success && res.data) {
          setOperationStatus({
            type: 'success',
            message: `JSON metadata imported (${res.data.courseCount} courses).`,
          })
        } else {
          setOperationStatus({
            type: 'error',
            message: res.error?.message || 'Failed to import JSON metadata',
          })
        }
      } else {
        const res = await window.api.backup.restoreBackup({ backupFilePath: pendingRestoreFile })
        if (res.success && res.data) {
          setOperationStatus({
            type: 'success',
            message: `Database restored from ${res.data.restoredFrom}. Previous state backed up safely.`,
          })
          // Reload settings and courses
          if (window.api?.course?.listCourses) {
            const cRes = await window.api.course.listCourses()
            if (cRes.success && cRes.data) setCourses(cRes.data)
          }
        } else {
          setOperationStatus({
            type: 'error',
            message: res.error?.message || 'Restore failed integrity verification',
          })
        }
      }
    } catch (err: unknown) {
      setOperationStatus({
        type: 'error',
        message: err instanceof Error ? err.message : String(err),
      })
    } finally {
      setIsProcessing(false)
      setPendingRestoreFile(null)
    }
  }

  const handleExportJson = async () => {
    setIsProcessing(true)
    setOperationStatus(null)
    try {
      if (window.api?.backup?.exportJson) {
        const res = await window.api.backup.exportJson()
        if (res.success && res.data) {
          setOperationStatus({
            type: 'success',
            message: `Exported ${res.data.count} courses and associated metadata to ${res.data.filePath}`,
          })
        } else {
          setOperationStatus({
            type: 'error',
            message: res.error?.message || 'Failed to export JSON metadata',
          })
        }
      }
    } catch (err: unknown) {
      setOperationStatus({
        type: 'error',
        message: err instanceof Error ? err.message : String(err),
      })
    } finally {
      setIsProcessing(false)
    }
  }

  // Course Relocation
  const handleRelocateCourse = async () => {
    if (!selectedCourseId) return
    setIsProcessing(true)
    setOperationStatus(null)
    try {
      if (!window.api?.app?.selectDirectory) return
      const dirRes = await window.api.app.selectDirectory()
      if (!dirRes.success || !dirRes.data) {
        setIsProcessing(false)
        return // Cancelled
      }

      const newRoot = dirRes.data
      if (window.api?.course?.relocateCourse) {
        const res = await window.api.course.relocateCourse({
          courseId: selectedCourseId,
          newRootPath: newRoot,
        })
        if (res.success && res.data) {
          setOperationStatus({
            type: 'success',
            message: `Course "${res.data.title}" successfully relocated to ${newRoot}`,
          })
          // Refresh courses
          const cRes = await window.api.course.listCourses()
          if (cRes.success && cRes.data) setCourses(cRes.data)
        } else {
          setOperationStatus({
            type: 'error',
            message: res.error?.message || 'Course relocation failed',
          })
        }
      }
    } catch (err: unknown) {
      setOperationStatus({
        type: 'error',
        message: err instanceof Error ? err.message : String(err),
      })
    } finally {
      setIsProcessing(false)
    }
  }

  const handleOpenUserData = () => {
    if (sysInfo?.userDataPath && window.api?.app?.openExternal) {
      window.api.app.openExternal(sysInfo.userDataPath)
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight">Application Settings</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Configure learning defaults, manage SQLite snapshots, and relocate course folders.
          </p>
        </div>
        <button
          onClick={handleSave}
          disabled={isLoading || isProcessing}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold shadow-lg shadow-purple-600/30 transition-all disabled:opacity-50"
        >
          {saved ? <Check className="w-4 h-4 text-emerald-300" /> : <Save className="w-4 h-4" />}
          <span>{saved ? 'Saved!' : 'Save Settings'}</span>
        </button>
      </div>

      {/* Operation Status Toast / Banner */}
      {operationStatus && (
        <div
          role="status"
          className={`p-4 rounded-xl border flex items-start gap-3 text-xs ${
            operationStatus.type === 'success'
              ? 'bg-emerald-950/40 border-emerald-800/80 text-emerald-300'
              : operationStatus.type === 'error'
              ? 'bg-rose-950/40 border-rose-800/80 text-rose-300'
              : 'bg-blue-950/40 border-blue-800/80 text-blue-300'
          }`}
        >
          {operationStatus.type === 'error' ? (
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
          ) : (
            <Check className="w-4 h-4 shrink-0 text-emerald-400 mt-0.5" />
          )}
          <div className="flex-1 font-medium">{operationStatus.message}</div>
          <button
            onClick={() => setOperationStatus(null)}
            className="text-slate-400 hover:text-white text-xs underline ml-2"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Restore Confirmation Modal */}
      {pendingRestoreFile && (
        <div className="p-4 rounded-xl bg-amber-950/40 border border-amber-800/80 text-amber-200 space-y-3">
          <div className="flex items-center gap-2 font-semibold text-xs text-amber-300">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Confirm Database Restoration</span>
          </div>
          <p className="text-xs text-amber-200/90 font-mono break-all">
            Candidate file: {pendingRestoreFile}
          </p>
          <p className="text-[11px] text-amber-300/80">
            A safety snapshot of your current database will be saved as{' '}
            <code className="bg-amber-900/60 px-1 py-0.5 rounded text-amber-100">
              learning_hub.db.pre_restore_bak
            </code>{' '}
            before restoring. Pre-flight integrity verification will run automatically.
          </p>
          <div className="flex items-center gap-3 pt-1">
            <button
              onClick={handleConfirmRestore}
              disabled={isProcessing}
              className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold shadow transition-all disabled:opacity-50"
            >
              {isProcessing ? 'Verifying & Restoring...' : 'Proceed with Restore'}
            </button>
            <button
              onClick={() => setPendingRestoreFile(null)}
              disabled={isProcessing}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium transition-all"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Playback & Study Preferences */}
      <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-6 space-y-5">
        <h2 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
          <SettingsIcon className="w-4 h-4 text-purple-400" />
          <span>Playback & Study Preferences</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
          <div className="space-y-1.5">
            <label className="text-slate-300 font-medium">Default Playback Speed</label>
            <select
              value={settings.defaultPlaybackSpeed}
              onChange={(e) =>
                setSettings({ ...settings, defaultPlaybackSpeed: parseFloat(e.target.value) })
              }
              aria-label="Default Playback Speed"
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:border-purple-500"
            >
              {[0.5, 0.75, 1.0, 1.25, 1.5, 1.75, 2.0].map((s) => (
                <option key={s} value={s}>
                  {s}x
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-slate-300 font-medium">
              Completion Threshold ({settings.completionThresholdPercentage}%)
            </label>
            <input
              type="range"
              min="50"
              max="100"
              step="5"
              value={settings.completionThresholdPercentage}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  completionThresholdPercentage: parseInt(e.target.value, 10),
                })
              }
              aria-label="Completion Threshold"
              className="w-full accent-purple-500 cursor-pointer"
            />
            <p className="text-[11px] text-slate-500">
              Lessons are marked complete once watched coverage reaches this threshold.
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="text-slate-300 font-medium">Daily Goal (Minutes)</label>
            <input
              type="number"
              min="10"
              max="600"
              value={settings.dailyGoalMinutes}
              onChange={(e) =>
                setSettings({ ...settings, dailyGoalMinutes: parseInt(e.target.value, 10) || 60 })
              }
              aria-label="Daily Goal Minutes"
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:border-purple-500"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-slate-300 font-medium">Theme</label>
            <select
              value={settings.theme}
              onChange={(e) => handleThemeChange(e.target.value as 'light' | 'dark' | 'system')}
              aria-label="Theme"
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:border-purple-500"
            >
              <option value="dark">Dark Theme (Default)</option>
              <option value="light">Light Theme</option>
              <option value="system">System Preference</option>
            </select>
          </div>
        </div>
      </div>

      {/* Backup & Restore Panel */}
      <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-6 space-y-4">
        <h2 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
          <HardDrive className="w-4 h-4 text-emerald-400" />
          <span>Database Backup & Restore</span>
        </h2>

        <div className="p-3.5 rounded-lg bg-slate-950/60 border border-slate-800/80 text-xs text-slate-300 leading-relaxed">
          <p>
            <strong className="text-emerald-400">Important:</strong> Backups store your study progress,
            notes, schedules, bookmarks, and metadata. Video files remain in their original folders on
            your disk.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <button
            onClick={handleCreateBackup}
            disabled={isProcessing}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-lg shadow-emerald-600/20 transition-all disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            <span>Create SQLite Backup</span>
          </button>

          <button
            onClick={handleSelectRestoreFile}
            disabled={isProcessing}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold transition-all disabled:opacity-50"
          >
            <Upload className="w-4 h-4 text-amber-400" />
            <span>Restore From Backup</span>
          </button>

          <button
            onClick={handleExportJson}
            disabled={isProcessing}
            className="flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-slate-800/60 hover:bg-slate-800 border border-slate-700/80 text-slate-300 text-xs font-medium transition-all disabled:opacity-50"
          >
            <FileCode className="w-4 h-4 text-blue-400" />
            <span>Export Portable JSON</span>
          </button>

          <button
            onClick={handleSelectRestoreFile}
            disabled={isProcessing}
            className="flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-slate-800/60 hover:bg-slate-800 border border-slate-700/80 text-slate-300 text-xs font-medium transition-all disabled:opacity-50"
          >
            <Upload className="w-4 h-4 text-purple-400" />
            <span>Import Portable JSON</span>
          </button>
        </div>
      </div>

      {/* Relocate Course Section */}
      <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-6 space-y-4">
        <h2 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
          <FolderSync className="w-4 h-4 text-blue-400" />
          <span>Course Relocation Engine</span>
        </h2>
        <p className="text-xs text-slate-400">
          Moved course videos to a new folder or external drive? Select the course and its new location.
          Learning progress, intervals, notes, and lesson IDs will be preserved.
        </p>

        {courses.length === 0 ? (
          <p className="text-xs text-slate-500 italic">No courses imported yet.</p>
        ) : (
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <select
              value={selectedCourseId}
              onChange={(e) => setSelectedCourseId(e.target.value)}
              aria-label="Select Course to Relocate"
              className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title} ({c.rootPath})
                </option>
              ))}
            </select>

            <button
              onClick={handleRelocateCourse}
              disabled={isProcessing || !selectedCourseId}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-lg shadow-blue-600/20 transition-all disabled:opacity-50"
            >
              <FolderOpen className="w-4 h-4" />
              <span>Relocate Folder</span>
            </button>
          </div>
        )}
      </div>

      {/* Storage and Diagnostics */}
      <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
            <Database className="w-4 h-4 text-emerald-400" />
            <span>Storage & Diagnostics</span>
          </h2>
          <button
            onClick={handleOpenUserData}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium border border-slate-700/80 transition-all"
          >
            <FolderOpen className="w-3.5 h-3.5 text-purple-400" />
            <span>Open User Data Folder</span>
          </button>
        </div>

        <div className="p-4 rounded-lg bg-slate-950/70 border border-slate-800 space-y-2 text-xs">
          <div className="flex justify-between py-1 border-b border-slate-800/80">
            <span className="text-slate-400">Application Version</span>
            <span className="font-mono text-slate-200">{sysInfo?.version || '0.1.0'}</span>
          </div>
          <div className="flex justify-between py-1 border-b border-slate-800/80">
            <span className="text-slate-400">Electron Runtime</span>
            <span className="font-mono text-slate-200">{sysInfo?.electronVersion || 'N/A'}</span>
          </div>
          <div className="flex justify-between py-1 border-b border-slate-800/80">
            <span className="text-slate-400">Node Environment</span>
            <span className="font-mono text-slate-200">{sysInfo?.nodeVersion || 'N/A'}</span>
          </div>
          <div className="flex justify-between py-1 border-b border-slate-800/80">
            <span className="text-slate-400">OS Platform</span>
            <span className="font-mono text-slate-200">{sysInfo?.platform || 'N/A'}</span>
          </div>
          <div className="flex justify-between py-1">
            <span className="text-slate-400">User Data Path</span>
            <span className="font-mono text-slate-300 text-[11px] truncate max-w-sm">
              {sysInfo?.userDataPath || 'Electron AppData'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 text-[11px] text-slate-400">
          <ShieldCheck className="w-4 h-4 text-purple-400 shrink-0" />
          <span>
            Context isolation, secure preload, and strict protocol validation are enforced.
          </span>
        </div>
      </div>
    </div>
  )
}
