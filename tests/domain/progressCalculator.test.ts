import { describe, it, expect } from 'vitest'
import {
  calculateDurationWeightedProgress,
  calculateLessonCountProgress,
  calculateRemainingDuration,
  calculateProgressSummary,
} from '../../src/domain/progress/progressCalculator'

describe('progressCalculator', () => {
  describe('calculateDurationWeightedProgress', () => {
    it('returns 0 for empty array', () => {
      expect(calculateDurationWeightedProgress([])).toBe(0)
    })

    it('calculates accurate duration-weighted completion percentage', () => {
      // Lesson 1: 100s, watched 100s
      // Lesson 2: 200s, watched 100s
      // Lesson 3: 100s, watched 0s
      // Total duration = 400s. Total watched = 200s. Weighted = 50%
      const items = [
        { durationSeconds: 100, watchedSeconds: 100 },
        { durationSeconds: 200, watchedSeconds: 100 },
        { durationSeconds: 100, watchedSeconds: 0 },
      ]
      expect(calculateDurationWeightedProgress(items)).toBe(50)
    })

    it('caps watchedSeconds at durationSeconds for each item', () => {
      // Watched 150s of a 100s lesson -> capped at 100s
      // Total duration = 100s, total watched capped = 100s -> 100%
      const items = [{ durationSeconds: 100, watchedSeconds: 150 }]
      expect(calculateDurationWeightedProgress(items)).toBe(100)
    })

    it('falls back to lesson count when all lessons have 0 duration', () => {
      const items = [
        { durationSeconds: 0, watchedSeconds: 0, completed: true },
        { durationSeconds: 0, watchedSeconds: 0, completed: false },
      ]
      expect(calculateDurationWeightedProgress(items)).toBe(50)
    })

    it('handles floating point percentages with 1 decimal precision', () => {
      // 10s watched out of 30s = 33.333...% -> 33.3%
      const items = [{ durationSeconds: 30, watchedSeconds: 10 }]
      expect(calculateDurationWeightedProgress(items)).toBe(33.3)
    })
  })

  describe('calculateLessonCountProgress', () => {
    it('returns 0 for empty array', () => {
      expect(calculateLessonCountProgress([])).toBe(0)
    })

    it('calculates correct percentage of completed lessons', () => {
      const items = [
        { completed: true },
        { completed: false },
        { completed: true },
        { completed: false },
      ]
      expect(calculateLessonCountProgress(items)).toBe(50)
    })

    it('returns 100 when all lessons completed', () => {
      const items = [{ completed: true }, { completed: true }]
      expect(calculateLessonCountProgress(items)).toBe(100)
    })
  })

  describe('calculateRemainingDuration', () => {
    it('returns 0 when items array is empty', () => {
      expect(calculateRemainingDuration([])).toBe(0)
    })

    it('calculates sum of remaining seconds across lessons', () => {
      const items = [
        { durationSeconds: 120, watchedSeconds: 60, completed: false }, // 60s remaining
        { durationSeconds: 300, watchedSeconds: 100, completed: false }, // 200s remaining
        { durationSeconds: 180, watchedSeconds: 200, completed: false }, // 0s remaining (capped)
      ]
      expect(calculateRemainingDuration(items)).toBe(260)
    })

    it('treats completed lessons as 0 remaining duration even if watchedSeconds < durationSeconds', () => {
      const items = [
        { durationSeconds: 100, watchedSeconds: 90, completed: true }, // marked completed -> 0 remaining
        { durationSeconds: 100, watchedSeconds: 50, completed: false }, // 50s remaining
      ]
      expect(calculateRemainingDuration(items)).toBe(50)
    })
  })

  describe('calculateProgressSummary', () => {
    it('returns zeroes for empty input', () => {
      const summary = calculateProgressSummary([])
      expect(summary).toEqual({
        totalDurationSeconds: 0,
        totalWatchedSeconds: 0,
        totalLessons: 0,
        completedLessons: 0,
        completionPercentage: 0,
        remainingDurationSeconds: 0,
      })
    })

    it('aggregates all metrics correctly for mixed items', () => {
      const items = [
        { durationSeconds: 100, watchedSeconds: 100, completed: true },
        { durationSeconds: 200, watchedSeconds: 100, completed: false },
        { durationSeconds: 100, watchedSeconds: 0, completed: false },
      ]
      const summary = calculateProgressSummary(items)
      expect(summary.totalDurationSeconds).toBe(400)
      expect(summary.totalWatchedSeconds).toBe(200)
      expect(summary.totalLessons).toBe(3)
      expect(summary.completedLessons).toBe(1)
      expect(summary.completionPercentage).toBe(50)
      expect(summary.remainingDurationSeconds).toBe(200)
    })
  })
})
