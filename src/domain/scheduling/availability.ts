import type { AvailabilityRule } from '../../shared/types'

export const WEEKDAY_NAMES: Record<number, string> = {
  0: 'Sunday',
  1: 'Monday',
  2: 'Tuesday',
  3: 'Wednesday',
  4: 'Thursday',
  5: 'Friday',
  6: 'Saturday',
}

export const WEEKDAY_SHORT_NAMES: Record<number, string> = {
  0: 'Sun',
  1: 'Mon',
  2: 'Tue',
  3: 'Wed',
  4: 'Thu',
  5: 'Fri',
  6: 'Sat',
}

export const MONDAY_FIRST_WEEKDAYS = [1, 2, 3, 4, 5, 6, 0] as const
export const SUNDAY_FIRST_WEEKDAYS = [0, 1, 2, 3, 4, 5, 6] as const

/**
 * Returns default weekly availability rules matching the specification:
 * Mon 60m, Tue 90m, Wed 60m, Thu 90m, Fri 60m, Sat 180m, Sun 120m.
 * Total: 660 minutes = 11.0 hours / week.
 */
export function getDefaultAvailabilityRules(): AvailabilityRule[] {
  return [
    { dayOfWeek: 1, availableMinutes: 60, isRestDay: false },
    { dayOfWeek: 2, availableMinutes: 90, isRestDay: false },
    { dayOfWeek: 3, availableMinutes: 60, isRestDay: false },
    { dayOfWeek: 4, availableMinutes: 90, isRestDay: false },
    { dayOfWeek: 5, availableMinutes: 60, isRestDay: false },
    { dayOfWeek: 6, availableMinutes: 180, isRestDay: false },
    { dayOfWeek: 0, availableMinutes: 120, isRestDay: false },
  ]
}

/**
 * Checks whether a given availability rule qualifies as an active study day.
 */
export function isStudyDay(rule: AvailabilityRule): boolean {
  return !rule.isRestDay && rule.availableMinutes > 0
}

/**
 * Calculates total weekly study capacity in minutes, excluding rest days and zero-minute days.
 */
export function calculateWeeklyCapacityMinutes(rules: AvailabilityRule[]): number {
  return rules.reduce((total, rule) => {
    if (isStudyDay(rule)) {
      return total + rule.availableMinutes
    }
    return total
  }, 0)
}

/**
 * Calculates total weekly study capacity in hours, rounded to 1 decimal place.
 */
export function calculateWeeklyCapacityHours(rules: AvailabilityRule[]): number {
  const minutes = calculateWeeklyCapacityMinutes(rules)
  return Math.round((minutes / 60) * 10) / 10
}

/**
 * Sorts availability rules starting with Monday (1, 2, 3, 4, 5, 6, 0).
 */
export function sortRulesMondayFirst(rules: AvailabilityRule[]): AvailabilityRule[] {
  const orderMap: Record<number, number> = { 1: 0, 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 0: 6 }
  return [...rules].sort((a, b) => (orderMap[a.dayOfWeek] ?? 0) - (orderMap[b.dayOfWeek] ?? 0))
}

/**
 * Sorts availability rules starting with Sunday (0, 1, 2, 3, 4, 5, 6).
 */
export function sortRulesSundayFirst(rules: AvailabilityRule[]): AvailabilityRule[] {
  return [...rules].sort((a, b) => a.dayOfWeek - b.dayOfWeek)
}
