import React, { useState, useEffect, useMemo } from 'react'
import {
  CheckSquare,
  Plus,
  Clock,
  Calendar,
  AlertCircle,
  CheckCircle2,
  Trash2,
  Calculator,
  BookOpen,
  Filter,
} from 'lucide-react'
import type { Assignment, PracticeTask, Course, WorkloadEstimate } from '../../../../shared/types'
import { calculateWorkload } from '../../../../domain/practice/workload'

export const PracticeView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'assignments' | 'tasks'>('assignments')
  const [courses, setCourses] = useState<Course[]>([])
  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [tasks, setTasks] = useState<PracticeTask[]>([])
  const [selectedCourseId, setSelectedCourseId] = useState<string>('ALL')
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false)
  const [modalCourseId, setModalCourseId] = useState<string>('')
  const [modalTitle, setModalTitle] = useState<string>('')
  const [modalDescription, setModalDescription] = useState<string>('')
  const [modalEstimatedMinutes, setModalEstimatedMinutes] = useState<number>(45)
  const [modalDueDate, setModalDueDate] = useState<string>('')

  // Calculator Widget State
  const [calcVideoMinutes, setCalcVideoMinutes] = useState<number>(60)
  const [calcSpeed, setCalcSpeed] = useState<number>(1.25)
  const [calcNotes, setCalcNotes] = useState<number>(15)
  const [calcRevision, setCalcRevision] = useState<number>(10)
  const [calcPractice, setCalcPractice] = useState<number>(30)

  const workloadPreview: WorkloadEstimate = useMemo(() => {
    return calculateWorkload({
      videoMinutes: calcVideoMinutes,
      playbackSpeed: calcSpeed,
      notesMinutes: calcNotes,
      revisionMinutes: calcRevision,
      practiceMinutes: calcPractice,
    })
  }, [calcVideoMinutes, calcSpeed, calcNotes, calcRevision, calcPractice])

  const loadData = async (): Promise<void> => {
    try {
      setLoading(true)
      const [coursesRes, assignRes, tasksRes] = await Promise.all([
        window.api.course.listCourses(),
        window.api.practice.listAssignments(),
        window.api.practice.listTasks(),
      ])

      if (coursesRes.success && coursesRes.data) {
        setCourses(coursesRes.data)
        if (coursesRes.data.length > 0 && !modalCourseId) {
          setModalCourseId(coursesRes.data[0].id)
        }
      }
      if (assignRes.success && assignRes.data) {
        setAssignments(assignRes.data)
      }
      if (tasksRes.success && tasksRes.data) {
        setTasks(tasksRes.data)
      }
      setError(null)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load practice data')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  // Filtered Items
  const filteredAssignments = useMemo(() => {
    if (selectedCourseId === 'ALL') return assignments
    return assignments.filter((a) => a.courseId === selectedCourseId)
  }, [assignments, selectedCourseId])

  const filteredTasks = useMemo(() => {
    if (selectedCourseId === 'ALL') return tasks
    return tasks.filter((t) => t.courseId === selectedCourseId)
  }, [tasks, selectedCourseId])

  // Summary Metrics
  const summaryMetrics = useMemo(() => {
    const totalAssignments = filteredAssignments.length
    const totalTasks = filteredTasks.length

    const pendingTasks =
      filteredTasks.filter((t) => t.status === 'PENDING').length +
      filteredAssignments.filter((a) => a.status === 'NOT_STARTED').length

    const inProgress =
      filteredTasks.filter((t) => t.status === 'IN_PROGRESS').length +
      filteredAssignments.filter((a) => a.status === 'IN_PROGRESS').length

    const completed =
      filteredTasks.filter((t) => t.status === 'COMPLETED').length +
      filteredAssignments.filter((a) => a.status === 'COMPLETED').length

    const overdue = filteredAssignments.filter((a) => a.status === 'OVERDUE').length

    return { totalAssignments, totalTasks, pendingTasks, inProgress, completed, overdue }
  }, [filteredAssignments, filteredTasks])

  // Handle Create Submit
  const handleCreateSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    if (!modalTitle.trim()) return

    const targetCourseId = modalCourseId || (courses.length > 0 ? courses[0].id : '')
    if (!targetCourseId) {
      setError('Please import or select a course first.')
      return
    }

    try {
      if (activeTab === 'assignments') {
        const res = await window.api.practice.createAssignment({
          courseId: targetCourseId,
          title: modalTitle.trim(),
          description: modalDescription.trim() || undefined,
          estimatedMinutes: modalEstimatedMinutes,
          dueDate: modalDueDate ? modalDueDate : undefined,
        })
        if (res.success && res.data) {
          setAssignments((prev) => [res.data!, ...prev])
        }
      } else {
        const res = await window.api.practice.createTask({
          courseId: targetCourseId,
          title: modalTitle.trim(),
          description: modalDescription.trim() || undefined,
          estimatedMinutes: modalEstimatedMinutes,
        })
        if (res.success && res.data) {
          setTasks((prev) => [res.data!, ...prev])
        }
      }

      setIsModalOpen(false)
      setModalTitle('')
      setModalDescription('')
      setModalDueDate('')
      setModalEstimatedMinutes(45)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create item')
    }
  }

  // Handle Status Update
  const handleUpdateAssignmentStatus = async (
    id: string,
    newStatus: Assignment['status']
  ): Promise<void> => {
    try {
      const res = await window.api.practice.updateAssignment({
        id,
        status: newStatus,
      })
      if (res.success && res.data) {
        setAssignments((prev) => prev.map((a) => (a.id === id ? res.data! : a)))
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update assignment')
    }
  }

  const handleUpdateTaskStatus = async (
    id: string,
    newStatus: PracticeTask['status']
  ): Promise<void> => {
    try {
      const res = await window.api.practice.updateTask({
        id,
        status: newStatus,
      })
      if (res.success && res.data) {
        setTasks((prev) => prev.map((t) => (t.id === id ? res.data! : t)))
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update task')
    }
  }

  // Handle Delete
  const handleDeleteAssignment = async (id: string): Promise<void> => {
    try {
      const res = await window.api.practice.deleteAssignment(id)
      if (res.success) {
        setAssignments((prev) => prev.filter((a) => a.id !== id))
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete assignment')
    }
  }

  const handleDeleteTask = async (id: string): Promise<void> => {
    try {
      const res = await window.api.practice.deleteTask(id)
      if (res.success) {
        setTasks((prev) => prev.filter((t) => t.id !== id))
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete task')
    }
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight">Practice & Assignments</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Reinforce course material with hands-on practice tasks, assignments, and realistic workload planning.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {courses.length > 0 && (
            <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-300">
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <select
                aria-label="Filter by course"
                value={selectedCourseId}
                onChange={(e) => setSelectedCourseId(e.target.value)}
                className="bg-transparent text-xs text-slate-200 outline-none cursor-pointer"
              >
                <option value="ALL" className="bg-slate-900 text-slate-200">
                  All Courses
                </option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id} className="bg-slate-900 text-slate-200">
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
          )}
          <button
            onClick={() => setIsModalOpen(true)}
            data-testid="create-item-button"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold shadow-lg shadow-purple-600/30 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{activeTab === 'assignments' ? 'New Assignment' : 'New Practice Task'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl flex items-center gap-2 text-rose-300 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Summary Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-1">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
            Pending
          </span>
          <p className="text-2xl font-bold text-white">{summaryMetrics.pendingTasks}</p>
        </div>
        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-1">
          <span className="text-[11px] font-semibold text-amber-400 uppercase tracking-wider">
            In Progress
          </span>
          <p className="text-2xl font-bold text-amber-400">{summaryMetrics.inProgress}</p>
        </div>
        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-1">
          <span className="text-[11px] font-semibold text-emerald-400 uppercase tracking-wider">
            Completed
          </span>
          <p className="text-2xl font-bold text-emerald-400">{summaryMetrics.completed}</p>
        </div>
        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-1">
          <span className="text-[11px] font-semibold text-rose-400 uppercase tracking-wider">
            Overdue
          </span>
          <p className="text-2xl font-bold text-rose-400">{summaryMetrics.overdue}</p>
        </div>
      </div>

      {/* Workload Calculator Widget */}
      <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
            <Calculator className="w-4 h-4 text-purple-400" />
            <span>Workload Calculator & Speed Adjuster</span>
          </div>
          <span className="text-[11px] text-purple-300 font-medium">
            Realistic Total: {workloadPreview.totalWorkloadHours} hrs ({workloadPreview.totalWorkloadMinutes} mins)
          </span>
        </div>
        <p className="text-[11px] text-slate-400">
          Account for video playback speed, note taking, revision buffers, and hands-on exercises to compute honest study load.
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-1">
          <div>
            <label className="text-[10px] text-slate-400 uppercase font-semibold block mb-1">
              Video (mins)
            </label>
            <input
              type="number"
              min="0"
              value={calcVideoMinutes}
              onChange={(e) => setCalcVideoMinutes(Math.max(0, parseInt(e.target.value) || 0))}
              className="w-full bg-slate-800/80 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
            />
          </div>
          <div>
            <label className="text-[10px] text-slate-400 uppercase font-semibold block mb-1">
              Speed
            </label>
            <select
              value={calcSpeed}
              onChange={(e) => setCalcSpeed(parseFloat(e.target.value))}
              className="w-full bg-slate-800/80 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white"
            >
              <option value="1.0">1.0x (Normal)</option>
              <option value="1.25">1.25x (+25%)</option>
              <option value="1.5">1.5x (+50%)</option>
              <option value="1.75">1.75x (+75%)</option>
              <option value="2.0">2.0x (Double)</option>
            </select>
          </div>
          <div>
            <label className="text-[10px] text-slate-400 uppercase font-semibold block mb-1">
              Notes (mins)
            </label>
            <input
              type="number"
              min="0"
              value={calcNotes}
              onChange={(e) => setCalcNotes(Math.max(0, parseInt(e.target.value) || 0))}
              className="w-full bg-slate-800/80 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
            />
          </div>
          <div>
            <label className="text-[10px] text-slate-400 uppercase font-semibold block mb-1">
              Revision (mins)
            </label>
            <input
              type="number"
              min="0"
              value={calcRevision}
              onChange={(e) => setCalcRevision(Math.max(0, parseInt(e.target.value) || 0))}
              className="w-full bg-slate-800/80 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
            />
          </div>
          <div>
            <label className="text-[10px] text-slate-400 uppercase font-semibold block mb-1">
              Practice (mins)
            </label>
            <input
              type="number"
              min="0"
              value={calcPractice}
              onChange={(e) => setCalcPractice(Math.max(0, parseInt(e.target.value) || 0))}
              className="w-full bg-slate-800/80 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
            />
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
        <button
          onClick={() => setActiveTab('assignments')}
          data-testid="tab-assignments"
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
            activeTab === 'assignments'
              ? 'bg-purple-600/20 text-purple-300 border border-purple-500/30'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Assignments ({filteredAssignments.length})
        </button>
        <button
          onClick={() => setActiveTab('tasks')}
          data-testid="tab-tasks"
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
            activeTab === 'tasks'
              ? 'bg-purple-600/20 text-purple-300 border border-purple-500/30'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Practice Tasks ({filteredTasks.length})
        </button>
      </div>

      {/* List Container */}
      {loading ? (
        <div className="p-12 text-center text-xs text-slate-500">Loading practice items...</div>
      ) : activeTab === 'assignments' ? (
        filteredAssignments.length === 0 ? (
          <div className="p-16 rounded-2xl bg-slate-900/60 border border-slate-800 flex flex-col items-center justify-center text-center space-y-3">
            <CheckSquare className="w-12 h-12 text-slate-600" />
            <h3 className="text-sm font-semibold text-slate-200">No assignments created yet</h3>
            <p className="text-xs text-slate-400 max-w-md">
              Create homework assignments, coding challenges, or project milestones with target due dates.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredAssignments.map((a) => (
              <div
                key={a.id}
                data-testid={`assignment-item-${a.id}`}
                className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 hover:border-slate-700/80 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                        a.status === 'COMPLETED'
                          ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                          : a.status === 'OVERDUE'
                          ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                          : a.status === 'IN_PROGRESS'
                          ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                          : 'bg-slate-800 text-slate-400 border border-slate-700'
                      }`}
                    >
                      {a.status.replace('_', ' ')}
                    </span>
                    {a.courseTitle && (
                      <span className="text-[11px] text-purple-300 font-medium truncate max-w-[200px]">
                        {a.courseTitle}
                      </span>
                    )}
                  </div>
                  <h4 className="text-sm font-semibold text-white">{a.title}</h4>
                  {a.description && <p className="text-xs text-slate-400">{a.description}</p>}
                  <div className="flex items-center gap-4 text-[11px] text-slate-500 pt-1">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {a.estimatedMinutes} mins
                    </span>
                    {a.dueDate && (
                      <span className="flex items-center gap-1 text-slate-400">
                        <Calendar className="w-3.5 h-3.5" />
                        Due: {a.dueDate}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center">
                  {a.status !== 'COMPLETED' ? (
                    <button
                      onClick={() => handleUpdateAssignmentStatus(a.id, 'COMPLETED')}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Complete</span>
                    </button>
                  ) : (
                    <button
                      onClick={() => handleUpdateAssignmentStatus(a.id, 'NOT_STARTED')}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium transition-all cursor-pointer"
                    >
                      Reopen
                    </button>
                  )}
                  <button
                    onClick={() => handleDeleteAssignment(a.id)}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-all cursor-pointer"
                    title="Delete Assignment"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : filteredTasks.length === 0 ? (
        <div className="p-16 rounded-2xl bg-slate-900/60 border border-slate-800 flex flex-col items-center justify-center text-center space-y-3">
          <BookOpen className="w-12 h-12 text-slate-600" />
          <h3 className="text-sm font-semibold text-slate-200">No practice tasks created yet</h3>
          <p className="text-xs text-slate-400 max-w-md">
            Add hands-on exercises, coding drills, and revision tasks to solidify lecture takeaways.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredTasks.map((t) => (
            <div
              key={t.id}
              data-testid={`task-item-${t.id}`}
              className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 hover:border-slate-700/80 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                      t.status === 'COMPLETED'
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                        : t.status === 'IN_PROGRESS'
                        ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                        : 'bg-slate-800 text-slate-400 border border-slate-700'
                    }`}
                  >
                    {t.status.replace('_', ' ')}
                  </span>
                  {t.courseTitle && (
                    <span className="text-[11px] text-purple-300 font-medium truncate max-w-[200px]">
                      {t.courseTitle}
                    </span>
                  )}
                </div>
                <h4 className="text-sm font-semibold text-white">{t.title}</h4>
                {t.description && <p className="text-xs text-slate-400">{t.description}</p>}
                <div className="flex items-center gap-4 text-[11px] text-slate-500 pt-1">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    {t.estimatedMinutes} mins
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 self-end sm:self-center">
                {t.status !== 'COMPLETED' ? (
                  <button
                    onClick={() => handleUpdateTaskStatus(t.id, 'COMPLETED')}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Complete</span>
                  </button>
                ) : (
                  <button
                    onClick={() => handleUpdateTaskStatus(t.id, 'PENDING')}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium transition-all cursor-pointer"
                  >
                    Reopen
                  </button>
                )}
                <button
                  onClick={() => handleDeleteTask(t.id)}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-all cursor-pointer"
                  title="Delete Task"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Creation Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl">
            <h3 className="text-base font-bold text-white">
              {activeTab === 'assignments' ? 'New Assignment' : 'New Practice Task'}
            </h3>

            <form onSubmit={handleCreateSubmit} className="space-y-4">
              <div>
                <label className="text-xs font-medium text-slate-300 block mb-1">Course</label>
                <select
                  value={modalCourseId}
                  onChange={(e) => setModalCourseId(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
                  required
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-medium text-slate-300 block mb-1">Title</label>
                <input
                  type="text"
                  placeholder="e.g. Build REST API controller"
                  value={modalTitle}
                  onChange={(e) => setModalTitle(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white outline-none focus:border-purple-500"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-medium text-slate-300 block mb-1">
                  Description (Optional)
                </label>
                <textarea
                  rows={2}
                  placeholder="Task details and instructions..."
                  value={modalDescription}
                  onChange={(e) => setModalDescription(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white outline-none focus:border-purple-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-300 block mb-1">
                    Estimated Mins
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="1440"
                    value={modalEstimatedMinutes}
                    onChange={(e) => setModalEstimatedMinutes(parseInt(e.target.value) || 30)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
                  />
                </div>
                {activeTab === 'assignments' && (
                  <div>
                    <label className="text-xs font-medium text-slate-300 block mb-1">
                      Due Date (Optional)
                    </label>
                    <input
                      type="date"
                      value={modalDueDate}
                      onChange={(e) => setModalDueDate(e.target.value)}
                      className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
                    />
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-300 transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-xs font-semibold text-white transition-all shadow-lg shadow-purple-600/30 cursor-pointer"
                >
                  Create
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
