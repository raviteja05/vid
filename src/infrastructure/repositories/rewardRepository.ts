import { eq, sum } from 'drizzle-orm'
import { rewards, learningStreaks } from './schema'
import type { AppDatabase } from '../../main/database/connection'
import type { Reward, LearningStreak } from '../../shared/types'
import { randomUUID } from 'crypto'

export class RewardRepository {
  constructor(private readonly db: AppDatabase) {}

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
      // Catch unique constraint violation on source_event_id for idempotency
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

  updateStreak(todayDate: string): LearningStreak {
    const current = this.getStreak()

    if (!current.lastActivityDate) {
      // First activity ever
      const streakId = randomUUID()
      this.db
        .insert(learningStreaks)
        .values({
          id: streakId,
          currentStreakDays: 1,
          longestStreakDays: 1,
          lastActivityDate: todayDate,
        })
        .run()
      return { currentStreakDays: 1, longestStreakDays: 1, lastActivityDate: todayDate }
    }

    if (current.lastActivityDate === todayDate) {
      return current // Already counted for today
    }

    const last = new Date(current.lastActivityDate)
    const today = new Date(todayDate)
    const diffTime = today.getTime() - last.getTime()
    const diffDays = Math.round(diffTime / (1000 * 3600 * 24))

    let newCurrent = current.currentStreakDays
    if (diffDays === 1) {
      newCurrent += 1
    } else {
      newCurrent = 1 // Streak broken, restart
    }

    const newLongest = Math.max(newCurrent, current.longestStreakDays)

    this.db
      .update(learningStreaks)
      .set({
        currentStreakDays: newCurrent,
        longestStreakDays: newLongest,
        lastActivityDate: todayDate,
      })
      .run()

    return {
      currentStreakDays: newCurrent,
      longestStreakDays: newLongest,
      lastActivityDate: todayDate,
    }
  }
}
