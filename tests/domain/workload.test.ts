import { describe, it, expect } from 'vitest'
import {
  calculateWorkload,
  resolveAssignmentStatus,
  shouldInsertPracticeCheckpoint,
} from '../../src/domain/practice/workload'

describe('Domain: Practice & Workload Engine', () => {
  describe('calculateWorkload', () => {
    it('computes basic workload at 1.0x playback speed', () => {
      const estimate = calculateWorkload({
        videoMinutes: 60,
        playbackSpeed: 1.0,
        notesMinutes: 15,
        revisionMinutes: 10,
        practiceMinutes: 30,
      })

      expect(estimate.videoMinutes).toBe(60)
      expect(estimate.viewingMinutes).toBe(60)
      expect(estimate.notesMinutes).toBe(15)
      expect(estimate.revisionMinutes).toBe(10)
      expect(estimate.practiceMinutes).toBe(30)
      expect(estimate.totalWorkloadMinutes).toBe(115) // 60 + 15 + 10 + 30
      expect(estimate.totalWorkloadHours).toBe(1.9)
    })

    it('accounts for accelerated playback speed (1.5x)', () => {
      const estimate = calculateWorkload({
        videoMinutes: 60,
        playbackSpeed: 1.5,
        notesMinutes: 10,
        revisionMinutes: 5,
        practiceMinutes: 20,
      })

      expect(estimate.viewingMinutes).toBe(40) // 60 / 1.5 = 40
      expect(estimate.totalWorkloadMinutes).toBe(75) // 40 + 10 + 5 + 20
      expect(estimate.totalWorkloadHours).toBe(1.3)
    })

    it('handles zero video duration and default fallback speed', () => {
      const estimate = calculateWorkload({
        videoMinutes: 0,
        playbackSpeed: 0,
        practiceMinutes: 45,
      })

      expect(estimate.viewingMinutes).toBe(0)
      expect(estimate.totalWorkloadMinutes).toBe(45)
      expect(estimate.totalWorkloadHours).toBe(0.8)
    })
  })

  describe('resolveAssignmentStatus', () => {
    const today = new Date('2026-12-05T12:00:00Z')

    it('keeps COMPLETED status regardless of due date', () => {
      const status = resolveAssignmentStatus('COMPLETED', '2026-12-01', today)
      expect(status).toBe('COMPLETED')
    })

    it('identifies overdue assignment if dueDate is in the past', () => {
      const status = resolveAssignmentStatus('NOT_STARTED', '2026-12-04', today)
      expect(status).toBe('OVERDUE')
    })

    it('retains IN_PROGRESS if due date is today or in future', () => {
      const statusToday = resolveAssignmentStatus('IN_PROGRESS', '2026-12-05', today)
      expect(statusToday).toBe('IN_PROGRESS')

      const statusFuture = resolveAssignmentStatus('IN_PROGRESS', '2026-12-10', today)
      expect(statusFuture).toBe('IN_PROGRESS')
    })

    it('returns current status if no dueDate is set', () => {
      const status = resolveAssignmentStatus('NOT_STARTED', null, today)
      expect(status).toBe('NOT_STARTED')
    })
  })

  describe('shouldInsertPracticeCheckpoint', () => {
    it('returns true when lesson count hits interval', () => {
      expect(shouldInsertPracticeCheckpoint(5, 5)).toBe(true)
      expect(shouldInsertPracticeCheckpoint(10, 5)).toBe(true)
      expect(shouldInsertPracticeCheckpoint(4, 5)).toBe(false)
      expect(shouldInsertPracticeCheckpoint(0, 5)).toBe(false)
    })

    it('returns false for non-positive intervals', () => {
      expect(shouldInsertPracticeCheckpoint(5, 0)).toBe(false)
      expect(shouldInsertPracticeCheckpoint(5, -1)).toBe(false)
    })
  })
})
