export const XP_AWARDS = {
  LESSON_COMPLETE: 10,
  SECTION_COMPLETE: 50,
  ASSIGNMENT_COMPLETE: 30,
  DAILY_GOAL: 20,
  STREAK_7_DAYS: 100,
  COURSE_COMPLETE: 500,
} as const

export type XpRewardType = keyof typeof XP_AWARDS

export interface LevelInfo {
  level: number
  title: string
  currentLevelXp: number
  xpForNextLevel: number
  progressPercentage: number
}

const LEVEL_TITLES = [
  'Novice Scholar',
  'Apprentice Learner',
  'Curious Seeker',
  'Disciplined Student',
  'Knowledge Builder',
  'Skill Craftsman',
  'Dedicated Scholar',
  'Proficient Thinker',
  'Master Student',
  'Grand Polymath',
]

/**
 * Level = floor(sqrt(totalXP / 100)) + 1
 * Level L requires totalXP >= (L - 1)^2 * 100
 * Next Level L+1 requires totalXP = L^2 * 100
 */
export function calculateLevelInfo(totalXp: number): LevelInfo {
  const safeXp = Math.max(0, Math.floor(totalXp))
  const level = Math.floor(Math.sqrt(safeXp / 100)) + 1

  const currentLevelBaseXp = Math.pow(level - 1, 2) * 100
  const nextLevelBaseXp = Math.pow(level, 2) * 100

  const xpWithinLevel = safeXp - currentLevelBaseXp
  const xpNeededForLevel = nextLevelBaseXp - currentLevelBaseXp

  const progressPercentage =
    xpNeededForLevel > 0
      ? Math.min(100, Math.round((xpWithinLevel / xpNeededForLevel) * 100))
      : 100

  const titleIndex = Math.min(level - 1, LEVEL_TITLES.length - 1)
  const title = LEVEL_TITLES[titleIndex]

  return {
    level,
    title,
    currentLevelXp: xpWithinLevel,
    xpForNextLevel: xpNeededForLevel,
    progressPercentage,
  }
}

export interface RestDayAwareStreakParams {
  currentStreakDays: number
  longestStreakDays: number
  lastActivityDate: string | null
  todayDate: string
  restDayOfWeeks: number[] // 0 = Sun, 1 = Mon, ..., 6 = Sat
}

export interface StreakUpdateResult {
  currentStreakDays: number
  longestStreakDays: number
  lastActivityDate: string
  streakMaintained: boolean
  isNewDay: boolean
}

/**
 * Calculate streak progression with rest-day allowance.
 * - Same day activity: keep streak, no change.
 * - Consecutive day (diffDays == 1): increment streak.
 * - Skipped days: if ALL skipped days between lastActivityDate and todayDate were designated rest days,
 *   streak is preserved and incremented for today.
 * - Otherwise streak breaks and resets to 1.
 */
export function calculateStreakWithRestDays(params: RestDayAwareStreakParams): StreakUpdateResult {
  const { currentStreakDays, longestStreakDays, lastActivityDate, todayDate, restDayOfWeeks } = params

  if (!lastActivityDate) {
    return {
      currentStreakDays: 1,
      longestStreakDays: Math.max(1, longestStreakDays),
      lastActivityDate: todayDate,
      streakMaintained: true,
      isNewDay: true,
    }
  }

  if (lastActivityDate === todayDate) {
    return {
      currentStreakDays,
      longestStreakDays,
      lastActivityDate,
      streakMaintained: true,
      isNewDay: false,
    }
  }

  const last = new Date(`${lastActivityDate}T00:00:00Z`)
  const today = new Date(`${todayDate}T00:00:00Z`)
  const diffTime = today.getTime() - last.getTime()
  const diffDays = Math.round(diffTime / (1000 * 3600 * 24))

  if (diffDays <= 0) {
    // Activity dated in the past compared to lastActivityDate; don't break existing streak
    return {
      currentStreakDays,
      longestStreakDays,
      lastActivityDate,
      streakMaintained: true,
      isNewDay: false,
    }
  }

  if (diffDays === 1) {
    const newStreak = currentStreakDays + 1
    return {
      currentStreakDays: newStreak,
      longestStreakDays: Math.max(newStreak, longestStreakDays),
      lastActivityDate: todayDate,
      streakMaintained: true,
      isNewDay: true,
    }
  }

  // Check if every day strictly between lastActivityDate and todayDate is a designated rest day
  let allSkippedAreRestDays = true
  const checkDate = new Date(last)
  for (let d = 1; d < diffDays; d++) {
    checkDate.setUTCDate(checkDate.getUTCDate() + 1)
    const dayOfWeek = checkDate.getUTCDay()
    if (!restDayOfWeeks.includes(dayOfWeek)) {
      allSkippedAreRestDays = false
      break
    }
  }

  if (allSkippedAreRestDays) {
    const newStreak = currentStreakDays + 1
    return {
      currentStreakDays: newStreak,
      longestStreakDays: Math.max(newStreak, longestStreakDays),
      lastActivityDate: todayDate,
      streakMaintained: true,
      isNewDay: true,
    }
  }

  // Streak broken
  return {
    currentStreakDays: 1,
    longestStreakDays,
    lastActivityDate: todayDate,
    streakMaintained: false,
    isNewDay: true,
  }
}

export interface AchievementCatalogItem {
  id: string
  title: string
  description: string
  points: number
  badgeIcon: string
}

export const ACHIEVEMENTS_CATALOG: AchievementCatalogItem[] = [
  {
    id: 'first-step',
    title: 'First Step',
    description: 'Import your first course into Personal Learning Hub',
    points: 50,
    badgeIcon: 'Compass',
  },
  {
    id: 'first-lesson',
    title: 'Quick Learner',
    description: 'Complete your first video lesson',
    points: 10,
    badgeIcon: 'CheckCircle2',
  },
  {
    id: 'streak-3',
    title: 'Habit Former',
    description: 'Maintain a 3-day learning streak',
    points: 30,
    badgeIcon: 'Zap',
  },
  {
    id: 'streak-7',
    title: 'Consistency Master',
    description: 'Maintain a 7-day learning streak',
    points: 100,
    badgeIcon: 'Flame',
  },
  {
    id: 'course-finisher',
    title: 'Course Finisher',
    description: 'Complete an entire course 100%',
    points: 500,
    badgeIcon: 'Trophy',
  },
  {
    id: 'assignment-ace',
    title: 'Assignment Ace',
    description: 'Complete your first assignment',
    points: 30,
    badgeIcon: 'Award',
  },
  {
    id: 'speed-demon',
    title: 'Speed Demon',
    description: 'Complete 5 lessons in a single day',
    points: 50,
    badgeIcon: 'Sparkles',
  },
  {
    id: 'dedicated-learner',
    title: 'Dedicated Learner',
    description: 'Accumulate 10 hours of active watch time',
    points: 100,
    badgeIcon: 'Clock',
  },
]

export interface LearnerStats {
  totalCoursesImported: number
  completedLessonsCount: number
  completedCoursesCount: number
  completedAssignmentsCount: number
  currentStreakDays: number
  longestStreakDays: number
  lessonsCompletedToday: number
  totalWatchedSeconds: number
}

/**
 * Pure evaluation function checking which catalog achievements should be unlocked.
 * Returns only newly qualifying achievements that have not already been unlocked.
 */
export function evaluateAchievements(
  stats: LearnerStats,
  alreadyUnlockedIds: Set<string> | string[]
): AchievementCatalogItem[] {
  const unlockedSet = new Set(alreadyUnlockedIds)
  const newlyUnlocked: AchievementCatalogItem[] = []

  const check = (id: string, condition: boolean) => {
    if (condition && !unlockedSet.has(id)) {
      const item = ACHIEVEMENTS_CATALOG.find((a) => a.id === id)
      if (item) newlyUnlocked.push(item)
    }
  }

  check('first-step', stats.totalCoursesImported >= 1)
  check('first-lesson', stats.completedLessonsCount >= 1)
  check('streak-3', Math.max(stats.currentStreakDays, stats.longestStreakDays) >= 3)
  check('streak-7', Math.max(stats.currentStreakDays, stats.longestStreakDays) >= 7)
  check('course-finisher', stats.completedCoursesCount >= 1)
  check('assignment-ace', stats.completedAssignmentsCount >= 1)
  check('speed-demon', stats.lessonsCompletedToday >= 5)
  check('dedicated-learner', stats.totalWatchedSeconds >= 36000) // 10 hours = 36,000s

  return newlyUnlocked
}
