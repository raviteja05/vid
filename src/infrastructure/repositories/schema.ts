import { sqliteTable, text, integer, real, index, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { sql } from 'drizzle-orm'

// 1. courses
export const courses = sqliteTable(
  'courses',
  {
    id: text('id').primaryKey(),
    title: text('title').notNull(),
    rootPath: text('root_path').notNull().unique(),
    description: text('description'),
    courseType: text('course_type').notNull().default('VIDEO'), // 'VIDEO' | 'BOOK'
    totalDurationSeconds: real('total_duration_seconds').notNull().default(0),
    totalLessons: integer('total_lessons').notNull().default(0),
    status: text('status').notNull().default('READY'), // 'READY', 'INDEXING', 'ERROR', 'MISSING'
    createdAt: text('created_at').notNull().default(sql`(CURRENT_TIMESTAMP)`),
    updatedAt: text('updated_at').notNull().default(sql`(CURRENT_TIMESTAMP)`),
    lastScannedAt: text('last_scanned_at').notNull().default(sql`(CURRENT_TIMESTAMP)`),
  },
  (table) => ({
    rootPathIdx: uniqueIndex('idx_courses_root_path').on(table.rootPath),
  })
)

// 2. course_sections
export const courseSections = sqliteTable(
  'course_sections',
  {
    id: text('id').primaryKey(),
    courseId: text('course_id')
      .notNull()
      .references(() => courses.id, { onDelete: 'cascade' }),
    parentSectionId: text('parent_section_id'),
    name: text('name').notNull(),
    relativePath: text('relative_path').notNull(),
    sortOrder: integer('sort_order').notNull().default(0),
  },
  (table) => ({
    courseIdx: index('idx_course_sections_course').on(table.courseId, table.parentSectionId),
  })
)

// 3. course_files
export const courseFiles = sqliteTable(
  'course_files',
  {
    id: text('id').primaryKey(),
    courseId: text('course_id')
      .notNull()
      .references(() => courses.id, { onDelete: 'cascade' }),
    sectionId: text('section_id').references(() => courseSections.id, { onDelete: 'set null' }),
    relativePath: text('relative_path').notNull(),
    fileName: text('file_name').notNull(),
    fileType: text('file_type').notNull(), // 'VIDEO', 'DOCUMENT', 'CODE', 'OTHER'
    fileSize: integer('file_size').notNull(),
    modifiedAt: text('modified_at').notNull(),
    fingerprint: text('fingerprint'),
    availabilityStatus: text('availability_status').notNull().default('AVAILABLE'), // 'AVAILABLE', 'MISSING'
  },
  (table) => ({
    coursePathIdx: index('idx_course_files_course').on(table.courseId, table.relativePath),
  })
)

// 4. lessons
export const lessons = sqliteTable(
  'lessons',
  {
    id: text('id').primaryKey(),
    courseId: text('course_id')
      .notNull()
      .references(() => courses.id, { onDelete: 'cascade' }),
    sectionId: text('section_id').references(() => courseSections.id, { onDelete: 'set null' }),
    fileId: text('file_id')
      .notNull()
      .references(() => courseFiles.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    durationSeconds: real('duration_seconds').notNull().default(0),
    sortOrder: integer('sort_order').notNull().default(0),
    isPlayable: integer('is_playable', { mode: 'boolean' }).notNull().default(true),
    startPage: integer('start_page'),
    endPage: integer('end_page'),
    pageCount: integer('page_count'),
  },
  (table) => ({
    courseOrderIdx: index('idx_lessons_course_order').on(table.courseId, table.sortOrder),
  })
)

// 5. lesson_progress
export const lessonProgress = sqliteTable(
  'lesson_progress',
  {
    id: text('id').primaryKey(),
    courseId: text('course_id')
      .notNull()
      .references(() => courses.id, { onDelete: 'cascade' }),
    lessonId: text('lesson_id')
      .notNull()
      .unique()
      .references(() => lessons.id, { onDelete: 'cascade' }),
    lastPositionSeconds: real('last_position_seconds').notNull().default(0),
    watchedSeconds: real('watched_seconds').notNull().default(0),
    completionPercentage: real('completion_percentage').notNull().default(0),
    completed: integer('completed', { mode: 'boolean' }).notNull().default(false),
    completedAt: text('completed_at'),
    lastWatchedAt: text('last_watched_at').notNull().default(sql`(CURRENT_TIMESTAMP)`),
  },
  (table) => ({
    lessonIdx: uniqueIndex('idx_lesson_progress_lesson').on(table.lessonId),
    courseIdx: index('idx_lesson_progress_course').on(table.courseId),
  })
)

// 6. watch_intervals
export const watchIntervals = sqliteTable(
  'watch_intervals',
  {
    id: text('id').primaryKey(),
    lessonId: text('lesson_id')
      .notNull()
      .references(() => lessons.id, { onDelete: 'cascade' }),
    startSeconds: real('start_seconds').notNull(),
    endSeconds: real('end_seconds').notNull(),
  },
  (table) => ({
    lessonIdx: index('idx_watch_intervals_lesson').on(table.lessonId),
  })
)

// 7. learning_sessions
export const learningSessions = sqliteTable(
  'learning_sessions',
  {
    id: text('id').primaryKey(),
    courseId: text('course_id')
      .notNull()
      .references(() => courses.id, { onDelete: 'cascade' }),
    lessonId: text('lesson_id').references(() => lessons.id, { onDelete: 'set null' }),
    startedAt: text('started_at').notNull(),
    endedAt: text('ended_at'),
    activeSeconds: real('active_seconds').notNull().default(0),
  },
  (table) => ({
    dateIdx: index('idx_learning_sessions_date').on(table.startedAt),
    courseIdx: index('idx_learning_sessions_course').on(table.courseId),
  })
)

// 8. learning_plans
export const learningPlans = sqliteTable('learning_plans', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  startDate: text('start_date').notNull().default(sql`(CURRENT_DATE)`),
  targetDate: text('target_date'),
  status: text('status').notNull().default('ACTIVE'), // 'ACTIVE', 'COMPLETED', 'PAUSED'
  createdAt: text('created_at').notNull().default(sql`(CURRENT_TIMESTAMP)`),
})

// 9. availability_rules
export const availabilityRules = sqliteTable('availability_rules', {
  id: text('id').primaryKey(),
  dayOfWeek: integer('day_of_week').notNull().unique(), // 0 = Sun, 1 = Mon, ..., 6 = Sat
  availableMinutes: integer('available_minutes').notNull().default(60),
  isRestDay: integer('is_rest_day', { mode: 'boolean' }).notNull().default(false),
})

// 10. schedule_entries
export const scheduleEntries = sqliteTable(
  'schedule_entries',
  {
    id: text('id').primaryKey(),
    planId: text('plan_id')
      .notNull()
      .references(() => learningPlans.id, { onDelete: 'cascade' }),
    courseId: text('course_id')
      .notNull()
      .references(() => courses.id, { onDelete: 'cascade' }),
    lessonId: text('lesson_id').references(() => lessons.id, { onDelete: 'set null' }),
    taskId: text('task_id'),
    entryType: text('entry_type').notNull(), // 'LESSON', 'PRACTICE', 'ASSIGNMENT', 'REVISION'
    scheduledStart: text('scheduled_start').notNull(),
    scheduledEnd: text('scheduled_end').notNull(),
    estimatedMinutes: integer('estimated_minutes').notNull(),
    actualMinutes: integer('actual_minutes').notNull().default(0),
    status: text('status').notNull().default('PLANNED'), // 'PLANNED', 'COMPLETED', 'MISSED', 'PARTIAL'
  },
  (table) => ({
    timeIdx: index('idx_schedule_entries_time').on(table.planId, table.scheduledStart),
  })
)

// 11. practice_tasks
export const practiceTasks = sqliteTable('practice_tasks', {
  id: text('id').primaryKey(),
  courseId: text('course_id')
    .notNull()
    .references(() => courses.id, { onDelete: 'cascade' }),
  sectionId: text('section_id').references(() => courseSections.id, { onDelete: 'set null' }),
  title: text('title').notNull(),
  description: text('description'),
  estimatedMinutes: integer('estimated_minutes').notNull().default(30),
  status: text('status').notNull().default('PENDING'), // 'PENDING', 'IN_PROGRESS', 'COMPLETED'
  createdAt: text('created_at').notNull().default(sql`(CURRENT_TIMESTAMP)`),
})

// 12. assignments
export const assignments = sqliteTable('assignments', {
  id: text('id').primaryKey(),
  courseId: text('course_id')
    .notNull()
    .references(() => courses.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  description: text('description'),
  dueDate: text('due_date'),
  estimatedMinutes: integer('estimated_minutes').notNull().default(60),
  status: text('status').notNull().default('NOT_STARTED'), // 'NOT_STARTED', 'IN_PROGRESS', 'COMPLETED', 'OVERDUE'
  completedAt: text('completed_at'),
  createdAt: text('created_at').notNull().default(sql`(CURRENT_TIMESTAMP)`),
})

// 13. assignment_progress
export const assignmentProgress = sqliteTable('assignment_progress', {
  id: text('id').primaryKey(),
  assignmentId: text('assignment_id')
    .notNull()
    .references(() => assignments.id, { onDelete: 'cascade' }),
  spentMinutes: integer('spent_minutes').notNull().default(0),
  notes: text('notes'),
  updatedAt: text('updated_at').notNull().default(sql`(CURRENT_TIMESTAMP)`),
})

// 14. rewards
export const rewards = sqliteTable(
  'rewards',
  {
    id: text('id').primaryKey(),
    rewardType: text('reward_type').notNull(), // 'LESSON_COMPLETE', 'SECTION_COMPLETE', 'DAILY_GOAL', 'STREAK_7'
    points: integer('points').notNull(),
    sourceEventId: text('source_event_id').notNull().unique(), // Enforces idempotency
    createdAt: text('created_at').notNull().default(sql`(CURRENT_TIMESTAMP)`),
  },
  (table) => ({
    sourceEventIdx: uniqueIndex('idx_rewards_source_event').on(table.sourceEventId),
  })
)

// 15. achievements
export const achievements = sqliteTable('achievements', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  points: integer('points').notNull(),
  badgeIcon: text('badge_icon'),
})

// 16. user_achievements
export const userAchievements = sqliteTable(
  'user_achievements',
  {
    id: text('id').primaryKey(),
    achievementId: text('achievement_id')
      .notNull()
      .references(() => achievements.id, { onDelete: 'cascade' }),
    unlockedAt: text('unlocked_at').notNull().default(sql`(CURRENT_TIMESTAMP)`),
  },
  (table) => ({
    achIdx: uniqueIndex('idx_user_achievements_unique').on(table.achievementId),
  })
)

// 17. learning_streaks
export const learningStreaks = sqliteTable('learning_streaks', {
  id: text('id').primaryKey(),
  currentStreakDays: integer('current_streak_days').notNull().default(0),
  longestStreakDays: integer('longest_streak_days').notNull().default(0),
  lastActivityDate: text('last_activity_date').notNull(),
})

// 18. bookmarks
export const bookmarks = sqliteTable('bookmarks', {
  id: text('id').primaryKey(),
  lessonId: text('lesson_id')
    .notNull()
    .references(() => lessons.id, { onDelete: 'cascade' }),
  timestampSeconds: real('timestamp_seconds').notNull(),
  label: text('label').notNull(),
  createdAt: text('created_at').notNull().default(sql`(CURRENT_TIMESTAMP)`),
})

// 19. notes
export const notes = sqliteTable('notes', {
  id: text('id').primaryKey(),
  lessonId: text('lesson_id')
    .notNull()
    .references(() => lessons.id, { onDelete: 'cascade' }),
  timestampSeconds: real('timestamp_seconds'),
  content: text('content').notNull(),
  createdAt: text('created_at').notNull().default(sql`(CURRENT_TIMESTAMP)`),
  updatedAt: text('updated_at').notNull().default(sql`(CURRENT_TIMESTAMP)`),
})

// 20. application_settings
export const applicationSettings = sqliteTable('application_settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
})

// 21. import_jobs
export const importJobs = sqliteTable('import_jobs', {
  id: text('id').primaryKey(),
  courseId: text('course_id')
    .notNull()
    .references(() => courses.id, { onDelete: 'cascade' }),
  status: text('status').notNull().default('RUNNING'), // 'RUNNING', 'COMPLETED', 'FAILED', 'CANCELLED'
  filesIndexed: integer('files_indexed').notNull().default(0),
  filesUpdated: integer('files_updated').notNull().default(0),
  filesRemoved: integer('files_removed').notNull().default(0),
  errorMessage: text('error_message'),
  startedAt: text('started_at').notNull().default(sql`(CURRENT_TIMESTAMP)`),
  completedAt: text('completed_at'),
})

// 22. schema_migrations
export const schemaMigrations = sqliteTable('schema_migrations', {
  version: integer('version').primaryKey(),
  appliedAt: text('applied_at').notNull().default(sql`(CURRENT_TIMESTAMP)`),
})

// 23. book_highlights
export const bookHighlights = sqliteTable(
  'book_highlights',
  {
    id: text('id').primaryKey(),
    courseId: text('course_id')
      .notNull()
      .references(() => courses.id, { onDelete: 'cascade' }),
    lessonId: text('lesson_id').references(() => lessons.id, { onDelete: 'cascade' }),
    pageNumber: integer('page_number').notNull(),
    selectedText: text('selected_text').notNull(),
    color: text('color').notNull().default('yellow'),
    rectsJson: text('rects_json'),
    noteText: text('note_text'),
    createdAt: text('created_at').notNull().default(sql`(CURRENT_TIMESTAMP)`),
    updatedAt: text('updated_at').notNull().default(sql`(CURRENT_TIMESTAMP)`),
  },
  (table) => ({
    coursePageIdx: index('idx_book_highlights_course').on(table.courseId, table.pageNumber),
    lessonIdx: index('idx_book_highlights_lesson').on(table.lessonId),
  })
)
