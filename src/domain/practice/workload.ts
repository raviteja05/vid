export interface WorkloadFormulaInput {
  videoMinutes: number
  playbackSpeed?: number
  notesMinutes?: number
  revisionMinutes?: number
  practiceMinutes?: number
}

export interface WorkloadEstimate {
  videoMinutes: number
  playbackSpeed: number
  viewingMinutes: number
  notesMinutes: number
  revisionMinutes: number
  practiceMinutes: number
  totalWorkloadMinutes: number
  totalWorkloadHours: number
}

export type AssignmentStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED' | 'OVERDUE'
export type PracticeTaskStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED'

/**
 * Calculates accurate workload accounting for video duration, playback speed,
 * note taking, revision buffers, and practice exercises.
 * viewingEstimate = videoMinutes / playbackSpeed
 * totalWorkload = viewingEstimate + notesMinutes + revisionMinutes + practiceMinutes
 */
export function calculateWorkload(input: WorkloadFormulaInput): WorkloadEstimate {
  const videoMinutes = Math.max(0, input.videoMinutes)
  const playbackSpeed = input.playbackSpeed && input.playbackSpeed > 0 ? input.playbackSpeed : 1.0
  const viewingMinutes = Math.round((videoMinutes / playbackSpeed) * 10) / 10
  const notesMinutes = Math.max(0, input.notesMinutes ?? 0)
  const revisionMinutes = Math.max(0, input.revisionMinutes ?? 0)
  const practiceMinutes = Math.max(0, input.practiceMinutes ?? 0)

  const totalMinutesRaw = viewingMinutes + notesMinutes + revisionMinutes + practiceMinutes
  const totalWorkloadMinutes = Math.round(totalMinutesRaw)
  const totalWorkloadHours = Math.round((totalWorkloadMinutes / 60) * 10) / 10

  return {
    videoMinutes,
    playbackSpeed,
    viewingMinutes,
    notesMinutes,
    revisionMinutes,
    practiceMinutes,
    totalWorkloadMinutes,
    totalWorkloadHours,
  }
}

/**
 * Evaluates whether an assignment is overdue based on dueDate and current status.
 * If status is 'COMPLETED', it remains 'COMPLETED'.
 * If dueDate is provided and before today (00:00:00 local time) and status !== 'COMPLETED',
 * it evaluates to 'OVERDUE'.
 */
export function resolveAssignmentStatus(
  status: AssignmentStatus,
  dueDate?: string | null,
  referenceDate: Date = new Date()
): AssignmentStatus {
  if (status === 'COMPLETED') {
    return 'COMPLETED'
  }

  if (!dueDate) {
    return status
  }

  // Format today's YYYY-MM-DD
  const refYear = referenceDate.getFullYear()
  const refMonth = String(referenceDate.getMonth() + 1).padStart(2, '0')
  const refDay = String(referenceDate.getDate()).padStart(2, '0')
  const todayStr = `${refYear}-${refMonth}-${refDay}`

  const cleanDue = dueDate.slice(0, 10)
  if (cleanDue < todayStr) {
    return 'OVERDUE'
  }

  return status
}

export interface PracticeAllocationRule {
  triggerType: 'LESSON_COUNT' | 'HOURS_INTERVAL' | 'WEEKLY_SLOT'
  intervalValue: number // e.g. every 5 lessons, or every 4 hours
  defaultPracticeMinutes: number
}

/**
 * Suggests practice task checkpoints after N lessons or N hours of material.
 */
export function shouldInsertPracticeCheckpoint(
  accumulatedCountOrMinutes: number,
  interval: number
): boolean {
  if (interval <= 0) return false
  return accumulatedCountOrMinutes > 0 && accumulatedCountOrMinutes % interval === 0
}
