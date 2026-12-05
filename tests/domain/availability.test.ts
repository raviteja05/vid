import { describe, it, expect } from 'vitest'
import {
  calculateWeeklyCapacityHours,
  calculateWeeklyCapacityMinutes,
  getDefaultAvailabilityRules,
  isStudyDay,
  sortRulesMondayFirst,
  sortRulesSundayFirst,
  WEEKDAY_NAMES,
  WEEKDAY_SHORT_NAMES,
  MONDAY_FIRST_WEEKDAYS,
  SUNDAY_FIRST_WEEKDAYS,
} from '../../src/domain/scheduling/availability'
import type { AvailabilityRule } from '../../src/shared/types'

describe('Domain Availability Model', () => {
  describe('getDefaultAvailabilityRules', () => {
    it('returns exactly 7 rules for all weekdays in Monday-first order', () => {
      const defaults = getDefaultAvailabilityRules()
      expect(defaults).toHaveLength(7)
      expect(defaults.map((d) => d.dayOfWeek)).toEqual([1, 2, 3, 4, 5, 6, 0])
    })

    it('matches specified default capacity per weekday (prompt.txt spec)', () => {
      const defaults = getDefaultAvailabilityRules()
      const ruleMap = new Map(defaults.map((d) => [d.dayOfWeek, d.availableMinutes]))

      expect(ruleMap.get(1)).toBe(60) // Mon
      expect(ruleMap.get(2)).toBe(90) // Tue
      expect(ruleMap.get(3)).toBe(60) // Wed
      expect(ruleMap.get(4)).toBe(90) // Thu
      expect(ruleMap.get(5)).toBe(60) // Fri
      expect(ruleMap.get(6)).toBe(180) // Sat
      expect(ruleMap.get(0)).toBe(120) // Sun
    })

    it('initializes all default rules as non-rest days', () => {
      const defaults = getDefaultAvailabilityRules()
      expect(defaults.every((d) => !d.isRestDay)).toBe(true)
    })
  })

  describe('isStudyDay', () => {
    it('returns true when minutes > 0 and isRestDay is false', () => {
      const rule: AvailabilityRule = { dayOfWeek: 1, availableMinutes: 60, isRestDay: false }
      expect(isStudyDay(rule)).toBe(true)
    })

    it('returns false when isRestDay is true even if minutes > 0', () => {
      const rule: AvailabilityRule = { dayOfWeek: 1, availableMinutes: 60, isRestDay: true }
      expect(isStudyDay(rule)).toBe(false)
    })

    it('returns false when availableMinutes is 0', () => {
      const rule: AvailabilityRule = { dayOfWeek: 1, availableMinutes: 0, isRestDay: false }
      expect(isStudyDay(rule)).toBe(false)
    })

    it('returns false when availableMinutes is negative', () => {
      const rule: AvailabilityRule = { dayOfWeek: 1, availableMinutes: -15, isRestDay: false }
      expect(isStudyDay(rule)).toBe(false)
    })
  })

  describe('calculateWeeklyCapacityMinutes & calculateWeeklyCapacityHours', () => {
    it('calculates total minutes and hours for default rules (660m -> 11.0h)', () => {
      const defaults = getDefaultAvailabilityRules()
      const totalMinutes = calculateWeeklyCapacityMinutes(defaults)
      const totalHours = calculateWeeklyCapacityHours(defaults)

      expect(totalMinutes).toBe(660)
      expect(totalHours).toBe(11.0)
    })

    it('excludes rest days from capacity calculations', () => {
      const rules = getDefaultAvailabilityRules().map((r) =>
        r.dayOfWeek === 0 ? { ...r, isRestDay: true } : r
      )

      // Sunday (120m) excluded: 660 - 120 = 540m (9.0h)
      expect(calculateWeeklyCapacityMinutes(rules)).toBe(540)
      expect(calculateWeeklyCapacityHours(rules)).toBe(9.0)
    })

    it('excludes 0-minute days from capacity calculations', () => {
      const rules: AvailabilityRule[] = [
        { dayOfWeek: 1, availableMinutes: 0, isRestDay: false },
        { dayOfWeek: 2, availableMinutes: 45, isRestDay: false },
      ]

      expect(calculateWeeklyCapacityMinutes(rules)).toBe(45)
      expect(calculateWeeklyCapacityHours(rules)).toBe(0.8) // 45 / 60 = 0.75 -> rounded to 0.8
    })

    it('returns 0 for an empty array of rules', () => {
      expect(calculateWeeklyCapacityMinutes([])).toBe(0)
      expect(calculateWeeklyCapacityHours([])).toBe(0)
    })
  })

  describe('Sorting and Weekday Helpers', () => {
    it('sorts rules Monday-first correctly', () => {
      const unordered: AvailabilityRule[] = [
        { dayOfWeek: 0, availableMinutes: 120, isRestDay: false },
        { dayOfWeek: 3, availableMinutes: 60, isRestDay: false },
        { dayOfWeek: 1, availableMinutes: 60, isRestDay: false },
      ]

      const sorted = sortRulesMondayFirst(unordered)
      expect(sorted.map((r) => r.dayOfWeek)).toEqual([1, 3, 0])
    })

    it('sorts rules Sunday-first correctly', () => {
      const unordered: AvailabilityRule[] = [
        { dayOfWeek: 3, availableMinutes: 60, isRestDay: false },
        { dayOfWeek: 0, availableMinutes: 120, isRestDay: false },
        { dayOfWeek: 1, availableMinutes: 60, isRestDay: false },
      ]

      const sorted = sortRulesSundayFirst(unordered)
      expect(sorted.map((r) => r.dayOfWeek)).toEqual([0, 1, 3])
    })

    it('has weekday and short weekday name mappings for all 7 days', () => {
      for (let i = 0; i <= 6; i++) {
        expect(WEEKDAY_NAMES[i]).toBeDefined()
        expect(WEEKDAY_SHORT_NAMES[i]).toBeDefined()
      }
      expect(WEEKDAY_NAMES[1]).toBe('Monday')
      expect(WEEKDAY_SHORT_NAMES[1]).toBe('Mon')
      expect(WEEKDAY_NAMES[0]).toBe('Sunday')
      expect(WEEKDAY_SHORT_NAMES[0]).toBe('Sun')
    })

    it('exports expected weekday order constants', () => {
      expect(MONDAY_FIRST_WEEKDAYS).toEqual([1, 2, 3, 4, 5, 6, 0])
      expect(SUNDAY_FIRST_WEEKDAYS).toEqual([0, 1, 2, 3, 4, 5, 6])
    })
  })
})
