import { eq, sum, desc, sql, count } from 'drizzle-orm'
import {
  rewards,
  learningStreaks,
  achievements,
  userAchievements,
  availabilityRules,
  courses,
  lessons,
  lessonProgress,
  assignments,
} from './schema'
import type { AppDatabase } from '../../main/database/connection'
import type {
  Reward,
  LearningStreak,
  GamificationProfile,
  AchievementDefinition,
} from '../../shared/types'
import {
  ACHIEVEMENTS_CATALOG,
  calculateLevelInfo,
  calculateStreakWithRestDays,
  evaluateAchievements,
  XP_AWARDS,
  type LearnerStats,
} from '../../domain/rewards'
import { randomUUID } from 'crypto'

export class RewardRepository {
  constructor(private readonly db: AppDatabase) {
    this.seedAchievementCatalog()
  }

  /**
   * Ensure standard catalog achievements exist in achievements table
   */
  seedAchievementCatalog(): void {
    try {
      for (const item of ACHIEVEMENTS_CATALOG) {
        const existing = this.db
          .select({ id: achievements.id })
          .from(achievements)
          .where(eq(achievements.id, item.id))
          .get()

        if (!existing) {
          this.db
            .insert(achievements)
            .values({
              id: item.id,
              title: item.title,
              description: item.description,
              points: item.points,
              badgeIcon: item.badgeIcon,
            })
            .run()
        }
      }
    } catch {
      // Ignore if called before migration completes
    }
  }

  /**
   * Strictly idempotent XP award via UNIQUE constraint on source_event_id.
   * Returns true if newly awarded, false if duplicate/already claimed.
   */
  recordReward(reward: { rewardType: string; points: number; sourceEventId: string }): boolean {
    try {
      this.db
        .insert(rewards)
        .values({
          id: randomUUID(),
          rewardType: reward.rewardType,
          points: reward.points,
          sourceEventId: reward.sourceEventId,
        })
        .run()
      return true
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      if (message.includes('UNIQUE') || message.includes('idx_rewards_source_event')) {
        return false // Already recorded, idempotent skip
      }
      throw err
    }
  }

  getTotalXp(): number {
    const result = this.db.select({ total: sum(rewards.points) }).from(rewards).get()
    return Number(result?.total ?? 0)
  }

  getStreak(): LearningStreak {
    const row = this.db.select().from(learningStreaks).get()
    if (!row) {
      return {
        currentStreakDays: 0,
        longestStreakDays: 0,
        lastActivityDate: '',
      }
    }
    return {
      currentStreakDays: row.currentStreakDays,
      longestStreakDays: row.longestStreakDays,
      lastActivityDate: row.lastActivityDate,
    }
  }

  getRestDayOfWeeks(): number[] {
    const rules = this.db
      .select({
        dayOfWeek: availabilityRules.dayOfWeek,
        isRestDay: availabilityRules.isRestDay,
        availableMinutes: availabilityRules.availableMinutes,
      })
      .from(availabilityRules)
      .all()

    return rules
      .filter((r) => r.isRestDay || r.availableMinutes === 0)
      .map((r) => r.dayOfWeek)
  }

  /**
   * Updates streak taking configured rest-days into account.
   */
  updateStreak(todayDate: string): LearningStreak {
    const current = this.getStreak()
    const restDays = this.getRestDayOfWeeks()

    const update = calculateStreakWithRestDays({
      currentStreakDays: current.currentStreakDays,
      longestStreakDays: current.longestStreakDays,
      lastActivityDate: current.lastActivityDate || null,
      todayDate,
      restDayOfWeeks: restDays,
    })

    if (!current.lastActivityDate) {
      const streakId = randomUUID()
      this.db
        .insert(learningStreaks)
        .values({
          id: streakId,
          currentStreakDays: update.currentStreakDays,
          longestStreakDays: update.longestStreakDays,
          lastActivityDate: update.lastActivityDate,
        })
        .run()
    } else if (update.isNewDay) {
      this.db
        .update(learningStreaks)
        .set({
          currentStreakDays: update.currentStreakDays,
          longestStreakDays: update.longestStreakDays,
          lastActivityDate: update.lastActivityDate,
        })
        .run()
    }

    return {
      currentStreakDays: update.currentStreakDays,
      longestStreakDays: update.longestStreakDays,
      lastActivityDate: update.lastActivityDate,
    }
  }

  /**
   * Collect aggregate learner statistics from SQLite tables.
   */
  getLearnerStats(todayDate?: string): LearnerStats {
    const today = todayDate ?? new Date().toISOString().split('T')[0]

    // 1. Total courses
    const coursesCountRes = this.db.select({ count: count() }).from(courses).get()
    const totalCoursesImported = Number(coursesCountRes?.count ?? 0)

    // 2. Completed lessons
    const completedLessonsRes = this.db
      .select({ count: count() })
      .from(lessonProgress)
      .where(eq(lessonProgress.completed, true))
      .get()
    const completedLessonsCount = Number(completedLessonsRes?.count ?? 0)

    // 3. Lessons completed today
    const lessonsTodayRes = this.db
      .select({ count: count() })
      .from(lessonProgress)
      .where(
        sql`${lessonProgress.completed} = 1 AND DATE(${lessonProgress.completedAt}) = ${today}`
      )
      .get()
    const lessonsCompletedToday = Number(lessonsTodayRes?.count ?? 0)

    // 4. Completed courses (courses where total lessons > 0 and all are completed)
    const allCourses = this.db.select({ id: courses.id, totalLessons: courses.totalLessons }).from(courses).all()
    let completedCoursesCount = 0
    for (const c of allCourses) {
      if (c.totalLessons > 0) {
        const completedInCourseRes = this.db
          .select({ count: count() })
          .from(lessonProgress)
          .where(sql`${lessonProgress.courseId} = ${c.id} AND ${lessonProgress.completed} = 1`)
          .get()
        if (Number(completedInCourseRes?.count ?? 0) >= c.totalLessons) {
          completedCoursesCount += 1
        }
      }
    }

    // 5. Completed assignments
    const completedAssignmentsRes = this.db
      .select({ count: count() })
      .from(assignments)
      .where(eq(assignments.status, 'COMPLETED'))
      .get()
    const completedAssignmentsCount = Number(completedAssignmentsRes?.count ?? 0)

    // 6. Total watched seconds
    const watchedRes = this.db
      .select({ total: sum(lessonProgress.watchedSeconds) })
      .from(lessonProgress)
      .get()
    const totalWatchedSeconds = Number(watchedRes?.total ?? 0)

    const streak = this.getStreak()

    return {
      totalCoursesImported,
      completedLessonsCount,
      completedCoursesCount,
      completedAssignmentsCount,
      currentStreakDays: streak.currentStreakDays,
      longestStreakDays: streak.longestStreakDays,
      lessonsCompletedToday,
      totalWatchedSeconds,
    }
  }

  /**
   * Check and unlock achievements idempotently, awarding XP.
   */
  checkAndUnlockAchievements(todayDate?: string): AchievementDefinition[] {
    const stats = this.getLearnerStats(todayDate)

    const unlockedRows = this.db
      .select({
        achievementId: userAchievements.achievementId,
        unlockedAt: userAchievements.unlockedAt,
      })
      .from(userAchievements)
      .all()

    const unlockedMap = new Map<string, string>()
    for (const row of unlockedRows) {
      unlockedMap.set(row.achievementId, row.unlockedAt)
    }

    const newlyUnlocked = evaluateAchievements(stats, Array.from(unlockedMap.keys()))

    for (const ach of newlyUnlocked) {
      try {
        const now = new Date().toISOString()
        this.db
          .insert(userAchievements)
          .values({
            id: randomUUID(),
            achievementId: ach.id,
            unlockedAt: now,
          })
          .run()

        unlockedMap.set(ach.id, now)

        // Award achievement XP idempotently
        this.recordReward({
          rewardType: `ACHIEVEMENT_${ach.id.toUpperCase()}`,
          points: ach.points,
          sourceEventId: `achievement-${ach.id}`,
        })
      } catch {
        // Idempotent safeguard
      }
    }

    // Return full catalog with unlocked status
    return ACHIEVEMENTS_CATALOG.map((cat) => ({
      id: cat.id,
      title: cat.title,
      description: cat.description,
      points: cat.points,
      badgeIcon: cat.badgeIcon,
      unlocked: unlockedMap.has(cat.id),
      unlockedAt: unlockedMap.get(cat.id) ?? null,
    }))
  }

  /**
   * Builds complete gamification profile
   */
  getGamificationProfile(todayDate?: string): GamificationProfile {
    const achievementsList = this.checkAndUnlockAchievements(todayDate)
    const totalXp = this.getTotalXp()
    const levelInfo = calculateLevelInfo(totalXp)
    const streak = this.getStreak()
    const restDays = this.getRestDayOfWeeks()

    const recentRewardsRows = this.db
      .select()
      .from(rewards)
      .orderBy(desc(rewards.createdAt))
      .limit(20)
      .all()

    const recentRewards: Reward[] = recentRewardsRows.map((r) => ({
      id: r.id,
      rewardType: r.rewardType,
      points: r.points,
      createdAt: r.createdAt,
      sourceEventId: r.sourceEventId,
    }))

    return {
      totalXp,
      levelInfo,
      streak,
      restDays,
      achievements: achievementsList,
      recentRewards,
    }
  }
}
