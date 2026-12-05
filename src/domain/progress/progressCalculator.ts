export interface ProgressItem {
  durationSeconds: number
  watchedSeconds: number
  completed: boolean
}

export interface ProgressSummary {
  totalDurationSeconds: number
  totalWatchedSeconds: number
  totalLessons: number
  completedLessons: number
  completionPercentage: number
  remainingDurationSeconds: number
}

/**
 * Calculates duration-weighted progress percentage across a set of items (e.g. video lessons).
 * Formula: (sum of min(watchedSeconds, durationSeconds)) / (sum of durationSeconds) * 100.
 * If total duration is 0, falls back to lesson-count completion percentage.
 */
export function calculateDurationWeightedProgress(
  items: Array<{ durationSeconds: number; watchedSeconds: number; completed?: boolean }>
): number {
  if (items.length === 0) return 0

  let totalDuration = 0
  let totalWatched = 0

  for (const item of items) {
    const duration = Math.max(0, item.durationSeconds)
    // Cap watched seconds at duration for weighting purposes
    const watched = Math.max(0, Math.min(item.watchedSeconds, duration))
    totalDuration += duration
    totalWatched += watched
  }

  if (totalDuration === 0) {
    return calculateLessonCountProgress(items)
  }

  const rawPercent = (totalWatched / totalDuration) * 100
  return Math.min(100, Math.round(rawPercent * 10) / 10)
}

/**
 * Calculates simple lesson-count completion percentage.
 * Formula: (completed count / total count) * 100.
 */
export function calculateLessonCountProgress(
  items: Array<{ completed?: boolean }>
): number {
  if (items.length === 0) return 0
  const completed = items.filter((i) => Boolean(i.completed)).length
  return Math.min(100, Math.round((completed / items.length) * 100))
}

/**
 * Calculates remaining learning duration in seconds.
 * Formula: sum of max(0, durationSeconds - watchedSeconds) for each item.
 * If an item is marked completed, its remaining duration is 0.
 */
export function calculateRemainingDuration(
  items: Array<{ durationSeconds: number; watchedSeconds: number; completed?: boolean }>
): number {
  let remaining = 0

  for (const item of items) {
    if (item.completed) continue
    const duration = Math.max(0, item.durationSeconds)
    const watched = Math.max(0, item.watchedSeconds)
    remaining += Math.max(0, duration - watched)
  }

  return remaining
}

/**
 * Calculates a comprehensive progress summary for a course or section.
 */
export function calculateProgressSummary(items: ProgressItem[]): ProgressSummary {
  if (items.length === 0) {
    return {
      totalDurationSeconds: 0,
      totalWatchedSeconds: 0,
      totalLessons: 0,
      completedLessons: 0,
      completionPercentage: 0,
      remainingDurationSeconds: 0,
    }
  }

  let totalDuration = 0
  let totalWatched = 0
  let completedCount = 0

  for (const item of items) {
    const duration = Math.max(0, item.durationSeconds)
    const watched = Math.max(0, item.watchedSeconds)
    totalDuration += duration
    totalWatched += watched
    if (item.completed) {
      completedCount++
    }
  }

  const completionPercentage = calculateDurationWeightedProgress(items)
  const remainingDurationSeconds = calculateRemainingDuration(items)

  return {
    totalDurationSeconds: totalDuration,
    totalWatchedSeconds: totalWatched,
    totalLessons: items.length,
    completedLessons: completedCount,
    completionPercentage,
    remainingDurationSeconds,
  }
}
