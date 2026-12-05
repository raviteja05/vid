import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import * as schema from '../../src/infrastructure/repositories/schema'
import { runMigrations } from '../../src/main/database/migrator'
import { RewardRepository } from '../../src/infrastructure/repositories/rewardRepository'
import { CourseRepository } from '../../src/infrastructure/repositories/courseRepository'
import { ProgressRepository } from '../../src/infrastructure/repositories/progressRepository'

describe('RewardRepository Gamification SQLite Integration', () => {
  let sqlite: InstanceType<typeof Database>
  let db: ReturnType<typeof drizzle>
  let rewardRepo: RewardRepository
  let courseRepo: CourseRepository
  let progressRepo: ProgressRepository

  beforeEach(() => {
    sqlite = new Database(':memory:')
    sqlite.pragma('foreign_keys = ON')
    runMigrations(sqlite)
    db = drizzle(sqlite, { schema })
    rewardRepo = new RewardRepository(db as any)
    courseRepo = new CourseRepository(db as any)
    progressRepo = new ProgressRepository(db as any)
  })

  afterEach(() => {
    sqlite.close()
  })

  it('generates profile with level, streaks, and unlocked achievements', () => {
    const profile = rewardRepo.getGamificationProfile('2026-03-01')
    expect(profile.totalXp).toBe(0)
    expect(profile.levelInfo.level).toBe(1)
    expect(profile.streak.currentStreakDays).toBe(0)
    expect(profile.achievements.length).toBeGreaterThan(0)
    // Initially not unlocked
    const firstStep = profile.achievements.find((a) => a.id === 'first-step')
    expect(firstStep?.unlocked).toBe(false)
  })

  it('awards XP idempotently and updates level calculation', () => {
    const firstAttempt = rewardRepo.recordReward({
      rewardType: 'LESSON_COMPLETE',
      points: 50,
      sourceEventId: 'test-event-1',
    })
    expect(firstAttempt).toBe(true)
    expect(rewardRepo.getTotalXp()).toBe(50)

    // Duplicate call with identical sourceEventId
    const secondAttempt = rewardRepo.recordReward({
      rewardType: 'LESSON_COMPLETE',
      points: 50,
      sourceEventId: 'test-event-1',
    })
    expect(secondAttempt).toBe(false)
    expect(rewardRepo.getTotalXp()).toBe(50) // No double-crediting
  })

  it('detects course import and unlocks first-step achievement', () => {
    // Import course
    courseRepo.createCourse({
      id: 'course-ts-101',
      title: 'TypeScript Masterclass',
      rootPath: 'C:/fake/path/ts',
    })

    const profile = rewardRepo.getGamificationProfile('2026-03-01')
    const firstStep = profile.achievements.find((a) => a.id === 'first-step')
    expect(firstStep?.unlocked).toBe(true)
    // Bonus achievement XP awarded
    expect(profile.totalXp).toBeGreaterThanOrEqual(50)
  })
})
