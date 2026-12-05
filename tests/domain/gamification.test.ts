import { describe, it, expect } from 'vitest'
import {
  calculateLevelInfo,
  calculateStreakWithRestDays,
  evaluateAchievements,
  XP_AWARDS,
  ACHIEVEMENTS_CATALOG,
} from '../../src/domain/rewards'

describe('Gamification Domain Logic', () => {
  describe('XP Awards Constants', () => {
    it('defines standard XP values for learning milestones', () => {
      expect(XP_AWARDS.LESSON_COMPLETE).toBe(10)
      expect(XP_AWARDS.SECTION_COMPLETE).toBe(50)
      expect(XP_AWARDS.ASSIGNMENT_COMPLETE).toBe(30)
      expect(XP_AWARDS.DAILY_GOAL).toBe(20)
      expect(XP_AWARDS.STREAK_7_DAYS).toBe(100)
      expect(XP_AWARDS.COURSE_COMPLETE).toBe(500)
    })
  })

  describe('Level Info Calculation', () => {
    it('calculates Level 1 for 0 XP with correct progress', () => {
      const lvl = calculateLevelInfo(0)
      expect(lvl.level).toBe(1)
      expect(lvl.title).toBe('Novice Scholar')
      expect(lvl.currentLevelXp).toBe(0)
      expect(lvl.xpForNextLevel).toBe(100)
      expect(lvl.progressPercentage).toBe(0)
    })

    it('calculates Level 1 with 50 XP (50% progress)', () => {
      const lvl = calculateLevelInfo(50)
      expect(lvl.level).toBe(1)
      expect(lvl.currentLevelXp).toBe(50)
      expect(lvl.xpForNextLevel).toBe(100)
      expect(lvl.progressPercentage).toBe(50)
    })

    it('reaches Level 2 at exactly 100 XP', () => {
      const lvl = calculateLevelInfo(100)
      expect(lvl.level).toBe(2)
      expect(lvl.title).toBe('Apprentice Learner')
      expect(lvl.currentLevelXp).toBe(0)
      // Level 2 base = 100, Level 3 base = 400 => span is 300
      expect(lvl.xpForNextLevel).toBe(300)
      expect(lvl.progressPercentage).toBe(0)
    })

    it('calculates higher levels according to quadratic formula', () => {
      // Level 4 requires (4-1)^2 * 100 = 900 XP
      const lvl = calculateLevelInfo(900)
      expect(lvl.level).toBe(4)
      expect(lvl.currentLevelXp).toBe(0)
      // Next level 5 requires 1600 XP (span = 700)
      expect(lvl.xpForNextLevel).toBe(700)
    })
  })

  describe('Rest Day Aware Streak Calculation', () => {
    it('initializes streak to 1 on first activity ever', () => {
      const res = calculateStreakWithRestDays({
        currentStreakDays: 0,
        longestStreakDays: 0,
        lastActivityDate: null,
        todayDate: '2026-03-01',
        restDayOfWeeks: [0, 6],
      })
      expect(res.currentStreakDays).toBe(1)
      expect(res.longestStreakDays).toBe(1)
      expect(res.lastActivityDate).toBe('2026-03-01')
      expect(res.isNewDay).toBe(true)
    })

    it('keeps existing streak when active on same day', () => {
      const res = calculateStreakWithRestDays({
        currentStreakDays: 3,
        longestStreakDays: 5,
        lastActivityDate: '2026-03-01',
        todayDate: '2026-03-01',
        restDayOfWeeks: [0, 6],
      })
      expect(res.currentStreakDays).toBe(3)
      expect(res.longestStreakDays).toBe(5)
      expect(res.isNewDay).toBe(false)
    })

    it('increments streak on consecutive day', () => {
      const res = calculateStreakWithRestDays({
        currentStreakDays: 3,
        longestStreakDays: 3,
        lastActivityDate: '2026-03-01',
        todayDate: '2026-03-02',
        restDayOfWeeks: [0, 6],
      })
      expect(res.currentStreakDays).toBe(4)
      expect(res.longestStreakDays).toBe(4)
      expect(res.isNewDay).toBe(true)
    })

    it('preserves streak across weekend rest days (Saturday & Sunday)', () => {
      // Friday: 2026-03-06 (day 5)
      // Saturday: 2026-03-07 (day 6, rest)
      // Sunday: 2026-03-08 (day 0, rest)
      // Monday: 2026-03-09 (day 1, active)
      const res = calculateStreakWithRestDays({
        currentStreakDays: 5,
        longestStreakDays: 5,
        lastActivityDate: '2026-03-06',
        todayDate: '2026-03-09',
        restDayOfWeeks: [0, 6], // Sunday and Saturday
      })
      expect(res.currentStreakDays).toBe(6) // Preserved & incremented for Monday
      expect(res.longestStreakDays).toBe(6)
      expect(res.streakMaintained).toBe(true)
    })

    it('resets streak to 1 if a non-rest study day was missed', () => {
      // Thursday: 2026-03-05 (day 4)
      // Friday: 2026-03-06 (day 5 - missed study day)
      // Saturday: 2026-03-07 (day 6, rest)
      // Sunday: 2026-03-08 (day 0, rest)
      // Monday: 2026-03-09 (day 1)
      const res = calculateStreakWithRestDays({
        currentStreakDays: 10,
        longestStreakDays: 15,
        lastActivityDate: '2026-03-05',
        todayDate: '2026-03-09',
        restDayOfWeeks: [0, 6], // Friday was NOT a rest day
      })
      expect(res.currentStreakDays).toBe(1)
      expect(res.longestStreakDays).toBe(15) // Does not erase historical record
      expect(res.streakMaintained).toBe(false)
    })
  })

  describe('Achievements Evaluation Engine', () => {
    it('evaluates unlocked achievements idempotently', () => {
      const stats = {
        totalCoursesImported: 1,
        completedLessonsCount: 1,
        completedCoursesCount: 0,
        completedAssignmentsCount: 0,
        currentStreakDays: 1,
        longestStreakDays: 1,
        lessonsCompletedToday: 1,
        totalWatchedSeconds: 600,
      }

      // Neither unlocked yet
      const newly = evaluateAchievements(stats, [])
      const ids = newly.map((a) => a.id)
      expect(ids).toContain('first-step')
      expect(ids).toContain('first-lesson')
      expect(ids).not.toContain('streak-7')

      // If 'first-step' is already unlocked, only return 'first-lesson'
      const secondCheck = evaluateAchievements(stats, ['first-step'])
      expect(secondCheck.map((a) => a.id)).toEqual(['first-lesson'])
    })

    it('triggers streak, course completion, and dedicated learner milestones', () => {
      const advancedStats = {
        totalCoursesImported: 2,
        completedLessonsCount: 25,
        completedCoursesCount: 1,
        completedAssignmentsCount: 3,
        currentStreakDays: 7,
        longestStreakDays: 7,
        lessonsCompletedToday: 6,
        totalWatchedSeconds: 40000, // > 10 hours
      }

      const unlocked = evaluateAchievements(advancedStats, [])
      const ids = unlocked.map((a) => a.id)
      expect(ids).toContain('first-step')
      expect(ids).toContain('first-lesson')
      expect(ids).toContain('streak-3')
      expect(ids).toContain('streak-7')
      expect(ids).toContain('course-finisher')
      expect(ids).toContain('assignment-ace')
      expect(ids).toContain('speed-demon')
      expect(ids).toContain('dedicated-learner')
    })
  })
})
