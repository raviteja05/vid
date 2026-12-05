import { describe, it, expect } from 'vitest'
import {
  calculateAverageDailyPace,
  calculateConsistencyScore,
  projectCompletionDate,
  generateTimeSeriesSlots,
} from '../../src/domain/analytics'

describe('Analytics Domain Algorithms', () => {
  describe('calculateAverageDailyPace', () => {
    it('returns 0 when total days <= 0 or empty records', () => {
      expect(calculateAverageDailyPace([], 7)).toBe(0)
      expect(calculateAverageDailyPace([{ actualMinutes: 60 }], 0)).toBe(0)
    })

    it('calculates average daily minutes accurately across window', () => {
      const records = [
        { actualMinutes: 30 },
        { actualMinutes: 60 },
        { actualMinutes: 0 },
        { actualMinutes: 45 },
      ]
      // total = 135 minutes over 7 days = 19.3 m/day
      expect(calculateAverageDailyPace(records, 7)).toBe(19.3)
    })
  })

  describe('calculateConsistencyScore', () => {
    it('returns 100% when no scheduled study days exist', () => {
      expect(calculateConsistencyScore([])).toBe(100)
    })

    it('evaluates consistency as percentage of scheduled days where study occurred', () => {
      const records = [
        { actualMinutes: 45, isScheduledStudyDay: true },
        { actualMinutes: 0, isScheduledStudyDay: true },
        { actualMinutes: 20, isScheduledStudyDay: true },
        { actualMinutes: 0, isScheduledStudyDay: false }, // rest day, excluded
      ]
      // 2 active days out of 3 scheduled days = 67%
      expect(calculateConsistencyScore(records)).toBe(67)
    })

    it('reaches 100% when all expected study days have active study', () => {
      const records = [
        { actualMinutes: 10, isScheduledStudyDay: true },
        { actualMinutes: 30, isScheduledStudyDay: true },
      ]
      expect(calculateConsistencyScore(records)).toBe(100)
    })
  })

  describe('projectCompletionDate', () => {
    it('returns reference date if remaining minutes is 0', () => {
      const ref = new Date('2026-03-01T12:00:00Z')
      expect(projectCompletionDate(0, 30, ref)).toBe('2026-03-01')
    })

    it('returns null if average daily pace is 0 and course is unfinished', () => {
      expect(projectCompletionDate(120, 0)).toBeNull()
    })

    it('projects future completion date given daily study velocity', () => {
      const ref = new Date('2026-03-01T00:00:00Z')
      // 180 remaining minutes / 60 min/day = 3 days => 2026-03-04
      expect(projectCompletionDate(180, 60, ref)).toBe('2026-03-04')
    })
  })

  describe('generateTimeSeriesSlots', () => {
    it('generates contiguous date array ending on reference date', () => {
      const ref = new Date('2026-03-07T00:00:00Z')
      const slots = generateTimeSeriesSlots(3, ref)
      expect(slots).toEqual(['2026-03-05', '2026-03-06', '2026-03-07'])
    })
  })
})
