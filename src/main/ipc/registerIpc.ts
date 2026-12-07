import { app, dialog, ipcMain, shell } from 'electron'
import { IPC_CHANNELS, type ApiResponse } from '../../shared/contracts'
import {
  AppSettingsSchema,
  CalculateWorkloadSchema,
  ClearScheduleSchema,
  CreateAssignmentSchema,
  CreateBackupSchema,
  CreatePracticeTaskSchema,
  DeleteCourseSchema,
  DeleteTaskSchema,
  ExportJsonSchema,
  GenerateScheduleSchema,
  GetPlanStatusSchema,
  GetScheduleSchema,
  ImportBookSchema,
  ImportCourseSchema,
  ImportJsonSchema,
  OpenExternalFileSchema,
  RelocateCourseSchema,
  RescanCourseSchema,
  ReschedulePlanSchema,
  ResetCourseSchema,
  RestoreBackupSchema,
  SaveLessonProgressSchema,
  SelectFileOptionsSchema,
  UpdateAssignmentSchema,
  UpdateAvailabilitySchema,
  UpdatePracticeTaskSchema,
  CreateHighlightSchema,
  DeleteHighlightSchema,
  ListHighlightsSchema,
  CreateNoteSchema,
  UpdateNoteSchema,
  DeleteNoteSchema,
  ListNotesSchema,
} from '../../shared/schemas'
import type {
  AnalyticsSummary,
  AppSettings,
  Assignment,
  AvailabilityRule,
  BackupInfo,
  BookHighlight,
  CalendarScheduleData,
  Course,
  CourseSectionDetail,
  DailyStudyRecord,
  DashboardOverview,
  FeasibilityReport,
  GamificationProfile,
  LearningPlan,
  LessonProgress,
  Note,
  NoteWithLesson,
  PracticeTask,
  ReschedulePreview,
  RestoreResult,
  ScheduleEntry,
  SchedulePlanStatus,
  SystemInfo,
  WorkloadEstimate,
} from '../../shared/types'
import { logger } from '../services/logger'
import type { AppDatabase } from '../database/connection'
import {
  AnalyticsRepository,
  AvailabilityRepository,
  BookHighlightRepository,
  CourseRepository,
  NoteRepository,
  PracticeRepository,
  ProgressRepository,
  RewardRepository,
  ScheduleRepository,
  SettingsRepository,
} from '../../infrastructure/repositories'
import { CourseImportService } from '../services/courseImportService'
import { BookImportService } from '../services/bookImportService'
import { BackupService } from '../services/backupService'
import { generateSchedule, formatIsoDate, type SchedulableLesson } from '../../domain/scheduling/scheduler'
import { rescheduleStudyPlan } from '../../domain/scheduling/rescheduler'
import { XP_AWARDS } from '../../domain/rewards'

export function registerIpcHandlers(db: AppDatabase): void {
  let courseRepo = new CourseRepository(db)
  let progressRepo = new ProgressRepository(db)
  let settingsRepo = new SettingsRepository(db)
  let availabilityRepo = new AvailabilityRepository(db)
  let scheduleRepo = new ScheduleRepository(db)
  let practiceRepo = new PracticeRepository(db)
  let rewardRepo = new RewardRepository(db)
  let analyticsRepo = new AnalyticsRepository(db)
  let highlightRepo = new BookHighlightRepository(db)
  let noteRepo = new NoteRepository(db)
  let importService = new CourseImportService(db)
  let bookImportService = new BookImportService(db)

  const backupService = new BackupService(db, (newDb) => {
    courseRepo = new CourseRepository(newDb)
    progressRepo = new ProgressRepository(newDb)
    settingsRepo = new SettingsRepository(newDb)
    availabilityRepo = new AvailabilityRepository(newDb)
    scheduleRepo = new ScheduleRepository(newDb)
    practiceRepo = new PracticeRepository(newDb)
    rewardRepo = new RewardRepository(newDb)
    analyticsRepo = new AnalyticsRepository(newDb)
    highlightRepo = new BookHighlightRepository(newDb)
    noteRepo = new NoteRepository(newDb)
    importService = new CourseImportService(newDb)
    bookImportService = new BookImportService(newDb)
  })

  // APP: GET_INFO
  ipcMain.handle(IPC_CHANNELS.APP.GET_INFO, async (): Promise<ApiResponse<SystemInfo>> => {
    return {
      success: true,
      data: {
        version: app.getVersion(),
        electronVersion: process.versions.electron || '',
        nodeVersion: process.versions.node,
        platform: process.platform,
        userDataPath: app.getPath('userData'),
      },
    }
  })

  // APP: SELECT_DIRECTORY
  ipcMain.handle(IPC_CHANNELS.APP.SELECT_DIRECTORY, async (): Promise<ApiResponse<string | null>> => {
    try {
      const result = await dialog.showOpenDialog({
        title: 'Select Course Root Folder',
        properties: ['openDirectory'],
      })

      if (result.canceled || result.filePaths.length === 0) {
        return { success: true, data: null }
      }

      return { success: true, data: result.filePaths[0] }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      logger.error({ error: message }, 'Failed to open directory dialog')
      return {
        success: false,
        error: { code: 'DIALOG_ERROR', message },
      }
    }
  })

  // APP: SELECT_FILE
  ipcMain.handle(
    IPC_CHANNELS.APP.SELECT_FILE,
    async (_event, input?: unknown): Promise<ApiResponse<string | null>> => {
      const parsed = SelectFileOptionsSchema.safeParse(input ?? {})
      const title = parsed.success ? parsed.data.title || 'Select File' : 'Select File'
      const extensions = parsed.success && parsed.data.extensions ? parsed.data.extensions : ['pdf']

      try {
        const result = await dialog.showOpenDialog({
          title,
          filters: [{ name: 'Document Files', extensions }],
          properties: ['openFile'],
        })

        if (result.canceled || result.filePaths.length === 0) {
          return { success: true, data: null }
        }

        return { success: true, data: result.filePaths[0] }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        logger.error({ error: message }, 'Failed to open file dialog')
        return {
          success: false,
          error: { code: 'DIALOG_ERROR', message },
        }
      }
    }
  )

  // APP: OPEN_EXTERNAL
  ipcMain.handle(IPC_CHANNELS.APP.OPEN_EXTERNAL, async (_event, input: unknown): Promise<ApiResponse<void>> => {
    const parseResult = OpenExternalFileSchema.safeParse(input)
    if (!parseResult.success) {
      return {
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid path provided',
          details: parseResult.error.format(),
        },
      }
    }

    try {
      await shell.openPath(parseResult.data.filePath)
      return { success: true }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      return {
        success: false,
        error: { code: 'OPEN_FAILED', message },
      }
    }
  })

  // APP: GET_SETTINGS
  ipcMain.handle(IPC_CHANNELS.APP.GET_SETTINGS, async (): Promise<ApiResponse<AppSettings>> => {
    try {
      const current = settingsRepo.getSettings()
      return { success: true, data: current }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      return { success: false, error: { code: 'SETTINGS_ERROR', message } }
    }
  })

  // APP: UPDATE_SETTINGS
  ipcMain.handle(IPC_CHANNELS.APP.UPDATE_SETTINGS, async (_event, input: unknown): Promise<ApiResponse<AppSettings>> => {
    const parseResult = AppSettingsSchema.safeParse(input)
    if (!parseResult.success) {
      return {
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid settings schema',
          details: parseResult.error.format(),
        },
      }
    }

    try {
      const updated = settingsRepo.updateSettings(parseResult.data)
      logger.info('Updated application settings in SQLite database')
      return { success: true, data: updated }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      return { success: false, error: { code: 'SETTINGS_UPDATE_ERROR', message } }
    }
  })

  // COURSE: IMPORT
  ipcMain.handle(IPC_CHANNELS.COURSE.IMPORT, async (_event, input: unknown): Promise<ApiResponse<Course>> => {
    const parseResult = ImportCourseSchema.safeParse(input)
    if (!parseResult.success) {
      return {
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid course import path',
          details: parseResult.error.format(),
        },
      }
    }

    try {
      const course = await importService.importCourse(parseResult.data.folderPath)
      return { success: true, data: course }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      logger.error({ error: message }, 'Course import failed')
      return { success: false, error: { code: 'IMPORT_FAILED', message } }
    }
  })

  // BOOK: IMPORT
  ipcMain.handle(IPC_CHANNELS.BOOK.IMPORT, async (_event, input: unknown): Promise<ApiResponse<Course>> => {
    const parseResult = ImportBookSchema.safeParse(input)
    if (!parseResult.success) {
      return {
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid book file path',
          details: parseResult.error.format(),
        },
      }
    }

    try {
      const course = await bookImportService.importBook(parseResult.data.filePath)
      return { success: true, data: course }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      logger.error({ error: message }, 'Book import failed')
      return { success: false, error: { code: 'IMPORT_FAILED', message } }
    }
  })

  // COURSE: LIST
  ipcMain.handle(IPC_CHANNELS.COURSE.LIST, async (): Promise<ApiResponse<Course[]>> => {
    try {
      const all = courseRepo.listAll()
      return { success: true, data: all }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      return { success: false, error: { code: 'DB_ERROR', message } }
    }
  })

  // COURSE: GET_BY_ID
  ipcMain.handle(IPC_CHANNELS.COURSE.GET_BY_ID, async (_event, courseId: unknown): Promise<ApiResponse<Course | null>> => {
    if (typeof courseId !== 'string') {
      return {
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'courseId must be a string' },
      }
    }
    try {
      const course = courseRepo.findById(courseId)
      return { success: true, data: course }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      return { success: false, error: { code: 'DB_ERROR', message } }
    }
  })

  // COURSE: GET_DETAILS
  ipcMain.handle(IPC_CHANNELS.COURSE.GET_DETAILS, async (_event, courseId: unknown): Promise<ApiResponse<any>> => {
    if (typeof courseId !== 'string') {
      return {
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'courseId must be a string' },
      }
    }
    try {
      const details = courseRepo.getCourseDetails(courseId)
      return { success: true, data: details }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      return { success: false, error: { code: 'DB_ERROR', message } }
    }
  })

  // COURSE: RESCAN
  ipcMain.handle(IPC_CHANNELS.COURSE.RESCAN, async (_event, input: unknown): Promise<ApiResponse<Course>> => {
    const parseResult = RescanCourseSchema.safeParse(input)
    if (!parseResult.success) {
      return {
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Invalid rescan request' },
      }
    }
    try {
      const course = await importService.rescanCourse(parseResult.data.courseId)
      return { success: true, data: course }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      return { success: false, error: { code: 'RESCAN_FAILED', message } }
    }
  })

  // COURSE: DELETE
  ipcMain.handle(IPC_CHANNELS.COURSE.DELETE, async (_event, input: unknown): Promise<ApiResponse<boolean>> => {
    const rawId = typeof input === 'string' ? input : (input as { courseId?: string })?.courseId
    const parseResult = DeleteCourseSchema.safeParse({ courseId: rawId })
    if (!parseResult.success) {
      return {
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Invalid courseId format' },
      }
    }
    try {
      const deleted = courseRepo.deleteCourse(parseResult.data.courseId)
      return { success: true, data: deleted }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      return { success: false, error: { code: 'DB_ERROR', message } }
    }
  })

  // COURSE: RESET
  ipcMain.handle(IPC_CHANNELS.COURSE.RESET, async (_event, input: unknown): Promise<ApiResponse<boolean>> => {
    const rawId = typeof input === 'string' ? input : (input as { courseId?: string })?.courseId
    const parseResult = ResetCourseSchema.safeParse({ courseId: rawId })
    if (!parseResult.success) {
      return {
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Invalid courseId format' },
      }
    }
    try {
      const reset = courseRepo.resetCourse(parseResult.data.courseId)
      if (!reset) {
        return { success: false, error: { code: 'NOT_FOUND', message: 'Course not found' } }
      }
      return { success: true, data: true }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      return { success: false, error: { code: 'DB_ERROR', message } }
    }
  })

  // COURSE: RELOCATE
  ipcMain.handle(IPC_CHANNELS.COURSE.RELOCATE, async (_event, input: unknown): Promise<ApiResponse<Course>> => {
    const parseResult = RelocateCourseSchema.safeParse(input)
    if (!parseResult.success) {
      return {
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Invalid relocate request' },
      }
    }
    try {
      const relocated = await importService.relocateCourse(parseResult.data.courseId, parseResult.data.newRootPath)
      if (!relocated) {
        return { success: false, error: { code: 'NOT_FOUND', message: 'Course not found' } }
      }
      return { success: true, data: relocated }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      return { success: false, error: { code: 'RELOCATE_ERROR', message } }
    }
  })

  // LESSON: GET_PROGRESS
  ipcMain.handle(IPC_CHANNELS.LESSON.GET_PROGRESS, async (_event, lessonId: unknown): Promise<ApiResponse<LessonProgress | null>> => {
    if (typeof lessonId !== 'string') {
      return {
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'lessonId must be a string' },
      }
    }
    try {
      const progress = progressRepo.getProgress(lessonId)
      return { success: true, data: progress }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      return { success: false, error: { code: 'DB_ERROR', message } }
    }
  })

  // LESSON: SAVE_PROGRESS
  ipcMain.handle(IPC_CHANNELS.LESSON.SAVE_PROGRESS, async (_event, input: unknown): Promise<ApiResponse<LessonProgress>> => {
    const parseResult = SaveLessonProgressSchema.safeParse(input)
    if (!parseResult.success) {
      return {
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid progress data',
          details: parseResult.error.format(),
        },
      }
    }

    try {
      const progress = progressRepo.saveProgress(parseResult.data)
      if (parseResult.data.interval) {
        progressRepo.recordWatchInterval(
          parseResult.data.lessonId,
          parseResult.data.interval.startSeconds,
          parseResult.data.interval.endSeconds
        )
      }

      // Record daily activity & streak
      const todayDate = new Date().toISOString().split('T')[0]
      rewardRepo.updateStreak(todayDate)

      // Award XP if completed (idempotent via unique sourceEventId)
      if (progress.completed) {
        rewardRepo.recordReward({
          rewardType: 'LESSON_COMPLETE',
          points: XP_AWARDS.LESSON_COMPLETE,
          sourceEventId: `lesson-complete-${parseResult.data.lessonId}`,
        })
      }

      // Re-evaluate achievements
      rewardRepo.checkAndUnlockAchievements(todayDate)

      return { success: true, data: progress }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      return { success: false, error: { code: 'DB_ERROR', message } }
    }
  })

  // STATS: GET_DASHBOARD
  ipcMain.handle(IPC_CHANNELS.STATS.GET_DASHBOARD, async (): Promise<ApiResponse<DashboardOverview>> => {
    try {
      const continueLearning = progressRepo.getMostRecentLesson()
      const metrics = progressRepo.getLibraryMetrics()
      const recentActivity = progressRepo.getRecentActivity(10)

      return {
        success: true,
        data: {
          continueLearning,
          metrics,
          recentActivity,
        },
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      logger.error({ error: message }, 'Failed to get dashboard overview')
      return { success: false, error: { code: 'STATS_ERROR', message } }
    }
  })

  // CALENDAR: GET_AVAILABILITY
  ipcMain.handle(IPC_CHANNELS.CALENDAR.GET_AVAILABILITY, async (): Promise<ApiResponse<AvailabilityRule[]>> => {
    try {
      const rules = availabilityRepo.getAvailability()
      return { success: true, data: rules }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      logger.error({ error: message }, 'Failed to get availability rules')
      return { success: false, error: { code: 'CALENDAR_ERROR', message } }
    }
  })

  // CALENDAR: SET_AVAILABILITY
  ipcMain.handle(
    IPC_CHANNELS.CALENDAR.SET_AVAILABILITY,
    async (_event, input: unknown): Promise<ApiResponse<AvailabilityRule[]>> => {
      const normalizedInput = Array.isArray(input) ? { rules: input } : input
      const parseResult = UpdateAvailabilitySchema.safeParse(normalizedInput)
      if (!parseResult.success) {
        return {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid availability rules schema',
            details: parseResult.error.format(),
          },
        }
      }

      try {
        const updated = availabilityRepo.setAvailability(parseResult.data.rules)
        return { success: true, data: updated }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        logger.error({ error: message }, 'Failed to set availability rules')
        return { success: false, error: { code: 'CALENDAR_ERROR', message } }
      }
    }
  )

  // CALENDAR: GET_SCHEDULE
  ipcMain.handle(
    IPC_CHANNELS.CALENDAR.GET_SCHEDULE,
    async (_event, input: unknown): Promise<ApiResponse<CalendarScheduleData>> => {
      const parseResult = GetScheduleSchema.safeParse(input ?? {})
      if (!parseResult.success) {
        return {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid schedule query parameters',
            details: parseResult.error.format(),
          },
        }
      }

      try {
        const schedule = availabilityRepo.getCalendarSchedule(parseResult.data)
        return { success: true, data: schedule }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        logger.error({ error: message }, 'Failed to get calendar schedule')
        return { success: false, error: { code: 'CALENDAR_ERROR', message } }
      }
    }
  )

  // CALENDAR: GENERATE_SCHEDULE
  ipcMain.handle(
    IPC_CHANNELS.CALENDAR.GENERATE_SCHEDULE,
    async (
      _event,
      input: unknown
    ): Promise<
      ApiResponse<{
        plan: LearningPlan
        entries: ScheduleEntry[]
        feasibility: FeasibilityReport
      }>
    > => {
      const parseResult = GenerateScheduleSchema.safeParse(input)
      if (!parseResult.success) {
        return {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid schedule generation parameters',
            details: parseResult.error.format(),
          },
        }
      }

      const { courseId, planTitle, targetDate, startDate, maxSessionMinutes, bufferPercentage } =
        parseResult.data

      try {
        const courseDetails = courseRepo.getCourseDetails(courseId)
        if (!courseDetails) {
          return {
            success: false,
            error: { code: 'COURSE_NOT_FOUND', message: 'Course not found' },
          }
        }

        const courseType = courseDetails.course.courseType
        const courseTitle = courseDetails.course.title

        // Collect all lessons from sections hierarchy
        const allLessons: SchedulableLesson[] = []
        function collectLessons(sections: CourseSectionDetail[]) {
          for (const sec of sections) {
            for (const l of sec.lessons) {
              allLessons.push({
                id: l.id,
                courseId: l.courseId,
                title: l.title,
                durationSeconds: l.durationSeconds,
                sortOrder: l.sortOrder,
                completed: l.completed ?? false,
                courseType,
                startPage: l.startPage,
                endPage: l.endPage,
                pageCount: l.pageCount,
              })
            }
            if (sec.subsections && sec.subsections.length > 0) {
              collectLessons(sec.subsections)
            }
          }
        }
        collectLessons(courseDetails.sections)

        // Prioritize uncompleted lessons, fallback to all if course is 100% completed
        const uncompleted = allLessons.filter((l) => !l.completed)
        const lessonsToSchedule = uncompleted.length > 0 ? uncompleted : allLessons

        const rules = availabilityRepo.getAvailability()

        const generated = generateSchedule({
          courseId,
          courseTitle,
          courseType,
          planTitle,
          lessons: lessonsToSchedule,
          rules,
          startDate,
          targetDate,
          maxSessionMinutes,
          bufferPercentage,
        })

        const saved = scheduleRepo.saveSchedulePlan(
          {
            title: planTitle,
            startDate: startDate ?? formatIsoDate(new Date()),
            targetDate: targetDate ?? null,
            status: 'ACTIVE',
          },
          generated.entries.map((e) => ({
            courseId: e.courseId,
            courseTitle: e.courseTitle,
            courseType: e.courseType,
            lessonId: e.lessonId,
            lessonTitle: e.lessonTitle,
            startPage: e.startPage,
            endPage: e.endPage,
            pageCount: e.pageCount,
            taskId: e.taskId,
            entryType: e.entryType,
            scheduledStart: e.scheduledStart,
            scheduledEnd: e.scheduledEnd,
            estimatedMinutes: e.estimatedMinutes,
            actualMinutes: e.actualMinutes,
            status: e.status,
          }))
        )

        return {
          success: true,
          data: {
            plan: saved.plan,
            entries: saved.entries,
            feasibility: generated.feasibility,
          },
        }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        logger.error({ error: message }, 'Failed to generate learning plan schedule')
        return { success: false, error: { code: 'SCHEDULE_ERROR', message } }
      }
    }
  )

  // CALENDAR: CLEAR_SCHEDULE
  ipcMain.handle(
    IPC_CHANNELS.CALENDAR.CLEAR_SCHEDULE,
    async (_event, input: unknown): Promise<ApiResponse<boolean>> => {
      const parseResult = ClearScheduleSchema.safeParse(input)
      if (!parseResult.success) {
        return {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid plan clear parameters',
            details: parseResult.error.format(),
          },
        }
      }

      try {
        const cleared = scheduleRepo.clearPlan(parseResult.data.planId)
        return { success: true, data: cleared }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        logger.error({ error: message }, 'Failed to clear learning plan')
        return { success: false, error: { code: 'SCHEDULE_ERROR', message } }
      }
    }
  )

  // CALENDAR: GET_PLAN_STATUS
  ipcMain.handle(
    IPC_CHANNELS.CALENDAR.GET_PLAN_STATUS,
    async (_event, input: unknown): Promise<ApiResponse<SchedulePlanStatus | null>> => {
      const parseResult = GetPlanStatusSchema.safeParse(input ?? {})
      if (!parseResult.success) {
        return {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid plan status query parameters',
            details: parseResult.error.format(),
          },
        }
      }

      try {
        const status = scheduleRepo.getPlanStatus(parseResult.data?.planId)
        return { success: true, data: status }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        logger.error({ error: message }, 'Failed to get learning plan status')
        return { success: false, error: { code: 'SCHEDULE_ERROR', message } }
      }
    }
  )

  // CALENDAR: PREVIEW_RESCHEDULE
  ipcMain.handle(
    IPC_CHANNELS.CALENDAR.PREVIEW_RESCHEDULE,
    async (_event, input: unknown): Promise<ApiResponse<ReschedulePreview>> => {
      const parseResult = ReschedulePlanSchema.safeParse(input)
      if (!parseResult.success) {
        return {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid reschedule parameters',
            details: parseResult.error.format(),
          },
        }
      }

      try {
        const { planId, strategy, newTargetDate, additionalDailyMinutes } = parseResult.data
        const activePlan = scheduleRepo.getActivePlan()
        if (!activePlan || activePlan.id !== planId) {
          return {
            success: false,
            error: { code: 'NOT_FOUND', message: 'Active learning plan not found' },
          }
        }

        const scheduleData = availabilityRepo.getCalendarSchedule()
        const rules = availabilityRepo.getAvailability()

        const preview = rescheduleStudyPlan({
          planId,
          courseId: activePlan.courseId ?? '',
          courseTitle: activePlan.courseTitle,
          courseType: activePlan.courseType,
          targetDate: newTargetDate ?? activePlan.targetDate,
          rules,
          existingEntries: scheduleData.entries,
          strategy,
          additionalDailyMinutes,
        })

        return { success: true, data: preview }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        logger.error({ error: message }, 'Failed to generate reschedule preview')
        return { success: false, error: { code: 'RESCHEDULE_ERROR', message } }
      }
    }
  )

  // CALENDAR: APPLY_RESCHEDULE
  ipcMain.handle(
    IPC_CHANNELS.CALENDAR.APPLY_RESCHEDULE,
    async (_event, input: unknown): Promise<ApiResponse<ReschedulePreview>> => {
      const parseResult = ReschedulePlanSchema.safeParse(input)
      if (!parseResult.success) {
        return {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid reschedule parameters',
            details: parseResult.error.format(),
          },
        }
      }

      try {
        const { planId, strategy, newTargetDate, additionalDailyMinutes } = parseResult.data
        const activePlan = scheduleRepo.getActivePlan()
        if (!activePlan || activePlan.id !== planId) {
          return {
            success: false,
            error: { code: 'NOT_FOUND', message: 'Active learning plan not found' },
          }
        }

        const scheduleData = availabilityRepo.getCalendarSchedule()
        const rules = availabilityRepo.getAvailability()

        const preview = rescheduleStudyPlan({
          planId,
          courseId: activePlan.courseId ?? '',
          courseTitle: activePlan.courseTitle,
          courseType: activePlan.courseType,
          targetDate: newTargetDate ?? activePlan.targetDate,
          rules,
          existingEntries: scheduleData.entries,
          strategy,
          additionalDailyMinutes,
        })

        // Commit atomically to SQLite
        scheduleRepo.applyReschedulePlan(planId, preview.updatedEntries, preview.newTargetDate)

        return { success: true, data: preview }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        logger.error({ error: message }, 'Failed to apply reschedule')
        return { success: false, error: { code: 'RESCHEDULE_ERROR', message } }
      }
    }
  )

  // ==========================================
  // PRACTICE & ASSIGNMENTS IPC HANDLERS
  // ==========================================

  // PRACTICE: LIST_TASKS
  ipcMain.handle(
    IPC_CHANNELS.PRACTICE.LIST_TASKS,
    async (_event, courseId?: unknown): Promise<ApiResponse<PracticeTask[]>> => {
      try {
        const tasks = practiceRepo.listPracticeTasks(typeof courseId === 'string' ? courseId : undefined)
        return { success: true, data: tasks }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        logger.error({ error: message }, 'Failed to list practice tasks')
        return { success: false, error: { code: 'PRACTICE_ERROR', message } }
      }
    }
  )

  // PRACTICE: CREATE_TASK
  ipcMain.handle(
    IPC_CHANNELS.PRACTICE.CREATE_TASK,
    async (_event, input: unknown): Promise<ApiResponse<PracticeTask>> => {
      const parseResult = CreatePracticeTaskSchema.safeParse(input)
      if (!parseResult.success) {
        return {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid practice task data',
            details: parseResult.error.format(),
          },
        }
      }

      try {
        const task = practiceRepo.createPracticeTask(parseResult.data)
        return { success: true, data: task }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        logger.error({ error: message }, 'Failed to create practice task')
        return { success: false, error: { code: 'PRACTICE_ERROR', message } }
      }
    }
  )

  // PRACTICE: UPDATE_TASK
  ipcMain.handle(
    IPC_CHANNELS.PRACTICE.UPDATE_TASK,
    async (_event, input: unknown): Promise<ApiResponse<PracticeTask>> => {
      const parseResult = UpdatePracticeTaskSchema.safeParse(input)
      if (!parseResult.success) {
        return {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid practice task update data',
            details: parseResult.error.format(),
          },
        }
      }

      try {
        const task = practiceRepo.updatePracticeTask(parseResult.data)
        return { success: true, data: task }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        logger.error({ error: message }, 'Failed to update practice task')
        return { success: false, error: { code: 'PRACTICE_ERROR', message } }
      }
    }
  )

  // PRACTICE: DELETE_TASK
  ipcMain.handle(
    IPC_CHANNELS.PRACTICE.DELETE_TASK,
    async (_event, input: unknown): Promise<ApiResponse<boolean>> => {
      const parseResult = DeleteTaskSchema.safeParse(input)
      if (!parseResult.success) {
        return {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid task delete parameters',
            details: parseResult.error.format(),
          },
        }
      }

      try {
        const deleted = practiceRepo.deletePracticeTask(parseResult.data.id)
        return { success: true, data: deleted }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        logger.error({ error: message }, 'Failed to delete practice task')
        return { success: false, error: { code: 'PRACTICE_ERROR', message } }
      }
    }
  )

  // PRACTICE: LIST_ASSIGNMENTS
  ipcMain.handle(
    IPC_CHANNELS.PRACTICE.LIST_ASSIGNMENTS,
    async (_event, courseId?: unknown): Promise<ApiResponse<Assignment[]>> => {
      try {
        const assignmentsList = practiceRepo.listAssignments(
          typeof courseId === 'string' ? courseId : undefined
        )
        return { success: true, data: assignmentsList }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        logger.error({ error: message }, 'Failed to list assignments')
        return { success: false, error: { code: 'PRACTICE_ERROR', message } }
      }
    }
  )

  // PRACTICE: CREATE_ASSIGNMENT
  ipcMain.handle(
    IPC_CHANNELS.PRACTICE.CREATE_ASSIGNMENT,
    async (_event, input: unknown): Promise<ApiResponse<Assignment>> => {
      const parseResult = CreateAssignmentSchema.safeParse(input)
      if (!parseResult.success) {
        return {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid assignment data',
            details: parseResult.error.format(),
          },
        }
      }

      try {
        const assignment = practiceRepo.createAssignment(parseResult.data)
        return { success: true, data: assignment }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        logger.error({ error: message }, 'Failed to create assignment')
        return { success: false, error: { code: 'PRACTICE_ERROR', message } }
      }
    }
  )

  // PRACTICE: UPDATE_ASSIGNMENT
  ipcMain.handle(
    IPC_CHANNELS.PRACTICE.UPDATE_ASSIGNMENT,
    async (_event, input: unknown): Promise<ApiResponse<Assignment>> => {
      const parseResult = UpdateAssignmentSchema.safeParse(input)
      if (!parseResult.success) {
        return {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid assignment update data',
            details: parseResult.error.format(),
          },
        }
      }

      try {
        const assignment = practiceRepo.updateAssignment(parseResult.data)

        // If completed, award assignment completion XP idempotently and update streak
        if (assignment.status === 'COMPLETED') {
          const todayDate = new Date().toISOString().split('T')[0]
          rewardRepo.updateStreak(todayDate)
          rewardRepo.recordReward({
            rewardType: 'ASSIGNMENT_COMPLETE',
            points: XP_AWARDS.ASSIGNMENT_COMPLETE,
            sourceEventId: `assignment-complete-${assignment.id}`,
          })
          rewardRepo.checkAndUnlockAchievements(todayDate)
        }

        return { success: true, data: assignment }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        logger.error({ error: message }, 'Failed to update assignment')
        return { success: false, error: { code: 'PRACTICE_ERROR', message } }
      }
    }
  )

  // PRACTICE: DELETE_ASSIGNMENT
  ipcMain.handle(
    IPC_CHANNELS.PRACTICE.DELETE_ASSIGNMENT,
    async (_event, input: unknown): Promise<ApiResponse<boolean>> => {
      const parseResult = DeleteTaskSchema.safeParse(input)
      if (!parseResult.success) {
        return {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid assignment delete parameters',
            details: parseResult.error.format(),
          },
        }
      }

      try {
        const deleted = practiceRepo.deleteAssignment(parseResult.data.id)
        return { success: true, data: deleted }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        logger.error({ error: message }, 'Failed to delete assignment')
        return { success: false, error: { code: 'PRACTICE_ERROR', message } }
      }
    }
  )

  // PRACTICE: CALCULATE_WORKLOAD
  ipcMain.handle(
    IPC_CHANNELS.PRACTICE.CALCULATE_WORKLOAD,
    async (_event, input: unknown): Promise<ApiResponse<WorkloadEstimate>> => {
      const parseResult = CalculateWorkloadSchema.safeParse(input)
      if (!parseResult.success) {
        return {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid workload calculation data',
            details: parseResult.error.format(),
          },
        }
      }

      try {
        const estimate = practiceRepo.calculateWorkload(parseResult.data)
        return { success: true, data: estimate }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        logger.error({ error: message }, 'Failed to calculate workload')
        return { success: false, error: { code: 'PRACTICE_ERROR', message } }
      }
    }
  )

  // ==========================================
  // REWARDS & GAMIFICATION IPC HANDLERS
  // ==========================================

  // REWARDS: GET_PROFILE
  ipcMain.handle(IPC_CHANNELS.REWARDS.GET_PROFILE, async (): Promise<ApiResponse<GamificationProfile>> => {
    try {
      const todayDate = new Date().toISOString().split('T')[0]
      const profile = rewardRepo.getGamificationProfile(todayDate)
      return { success: true, data: profile }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      logger.error({ error: message }, 'Failed to get gamification profile')
      return { success: false, error: { code: 'REWARD_ERROR', message } }
    }
  })

  // REWARDS: CLAIM_REWARD
  ipcMain.handle(
    IPC_CHANNELS.REWARDS.CLAIM_REWARD,
    async (_event, input: unknown): Promise<ApiResponse<boolean>> => {
      if (!input || typeof input !== 'object') {
        return {
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'Invalid reward payload' },
        }
      }
      const data = input as { rewardType?: string; points?: number; sourceEventId?: string }
      if (!data.rewardType || typeof data.points !== 'number' || !data.sourceEventId) {
        return {
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'Missing reward parameters' },
        }
      }

      try {
        const awarded = rewardRepo.recordReward({
          rewardType: data.rewardType,
          points: data.points,
          sourceEventId: data.sourceEventId,
        })
        return { success: true, data: awarded }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        logger.error({ error: message }, 'Failed to claim reward')
        return { success: false, error: { code: 'REWARD_ERROR', message } }
      }
    }
  )

  // REWARDS: RECORD_ACTIVITY
  ipcMain.handle(
    IPC_CHANNELS.REWARDS.RECORD_ACTIVITY,
    async (_event, input?: unknown): Promise<ApiResponse<GamificationProfile>> => {
      try {
        const req = input as { date?: string } | undefined
        const targetDate = req?.date ?? new Date().toISOString().split('T')[0]
        rewardRepo.updateStreak(targetDate)
        const profile = rewardRepo.getGamificationProfile(targetDate)
        return { success: true, data: profile }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        logger.error({ error: message }, 'Failed to record activity')
        return { success: false, error: { code: 'REWARD_ERROR', message } }
      }
    }
  )

  // ==========================================
  // ANALYTICS & FORECASTING IPC HANDLERS
  // ==========================================

  // ANALYTICS: GET_SUMMARY
  ipcMain.handle(
    IPC_CHANNELS.ANALYTICS.GET_SUMMARY,
    async (_event, days?: unknown): Promise<ApiResponse<AnalyticsSummary>> => {
      try {
        const daysCount = typeof days === 'number' && days > 0 ? days : 14
        const summary = analyticsRepo.getAnalyticsSummary(daysCount)
        return { success: true, data: summary }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        logger.error({ error: message }, 'Failed to get analytics summary')
        return { success: false, error: { code: 'ANALYTICS_ERROR', message } }
      }
    }
  )

  // ANALYTICS: GET_TIME_SERIES
  ipcMain.handle(
    IPC_CHANNELS.ANALYTICS.GET_TIME_SERIES,
    async (_event, days?: unknown): Promise<ApiResponse<DailyStudyRecord[]>> => {
      try {
        const daysCount = typeof days === 'number' && days > 0 ? days : 14
        const series = analyticsRepo.getTimeSeries(daysCount)
        return { success: true, data: series }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        logger.error({ error: message }, 'Failed to get analytics time series')
        return { success: false, error: { code: 'ANALYTICS_ERROR', message } }
      }
    }
  )

  // ==========================================
  // HIGHLIGHTS & NOTES IPC HANDLERS
  // ==========================================

  // HIGHLIGHT: LIST_BY_COURSE
  ipcMain.handle(
    IPC_CHANNELS.HIGHLIGHT.LIST_BY_COURSE,
    async (_event, input: unknown): Promise<ApiResponse<BookHighlight[]>> => {
      const parseResult = ListHighlightsSchema.safeParse(input)
      if (!parseResult.success) {
        return {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid list highlights input',
            details: parseResult.error.format(),
          },
        }
      }
      try {
        const highlights = highlightRepo.listByCourse(parseResult.data.courseId, parseResult.data.pageNumber)
        return { success: true, data: highlights }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        logger.error({ error: message }, 'Failed to list book highlights')
        return { success: false, error: { code: 'HIGHLIGHT_ERROR', message } }
      }
    }
  )

  // HIGHLIGHT: CREATE
  ipcMain.handle(
    IPC_CHANNELS.HIGHLIGHT.CREATE,
    async (_event, input: unknown): Promise<ApiResponse<BookHighlight>> => {
      const parseResult = CreateHighlightSchema.safeParse(input)
      if (!parseResult.success) {
        return {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid create highlight input',
            details: parseResult.error.format(),
          },
        }
      }
      try {
        const highlight = highlightRepo.create(parseResult.data)

        // Automatic Note Capture: If lessonId is present, automatically capture a note
        if (highlight.lessonId) {
          try {
            noteRepo.create({
              lessonId: highlight.lessonId,
              timestampSeconds: highlight.pageNumber,
              content: highlight.selectedText,
            })
          } catch (noteErr) {
            logger.warn({ error: noteErr }, 'Failed to automatically capture note for highlight')
          }
        }

        return { success: true, data: highlight }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        logger.error({ error: message }, 'Failed to create highlight')
        return { success: false, error: { code: 'HIGHLIGHT_ERROR', message } }
      }
    }
  )

  // HIGHLIGHT: DELETE
  ipcMain.handle(
    IPC_CHANNELS.HIGHLIGHT.DELETE,
    async (_event, input: unknown): Promise<ApiResponse<boolean>> => {
      const parseResult = DeleteHighlightSchema.safeParse(input)
      if (!parseResult.success) {
        return {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid delete highlight input',
            details: parseResult.error.format(),
          },
        }
      }
      try {
        const deleted = highlightRepo.delete(parseResult.data.id)
        return { success: true, data: deleted }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        logger.error({ error: message }, 'Failed to delete highlight')
        return { success: false, error: { code: 'HIGHLIGHT_ERROR', message } }
      }
    }
  )

  // NOTE: LIST_BY_COURSE
  ipcMain.handle(
    IPC_CHANNELS.NOTE.LIST_BY_COURSE,
    async (_event, input: unknown): Promise<ApiResponse<NoteWithLesson[]>> => {
      const parseResult = ListNotesSchema.safeParse(input)
      if (!parseResult.success) {
        return {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid list notes input',
            details: parseResult.error.format(),
          },
        }
      }
      try {
        const notesList = noteRepo.listByCourse(parseResult.data.courseId)
        return { success: true, data: notesList }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        logger.error({ error: message }, 'Failed to list notes')
        return { success: false, error: { code: 'NOTE_ERROR', message } }
      }
    }
  )

  // NOTE: CREATE
  ipcMain.handle(
    IPC_CHANNELS.NOTE.CREATE,
    async (_event, input: unknown): Promise<ApiResponse<Note>> => {
      const parseResult = CreateNoteSchema.safeParse(input)
      if (!parseResult.success) {
        return {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid create note input',
            details: parseResult.error.format(),
          },
        }
      }
      try {
        const note = noteRepo.create(parseResult.data)
        return { success: true, data: note }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        logger.error({ error: message }, 'Failed to create note')
        return { success: false, error: { code: 'NOTE_ERROR', message } }
      }
    }
  )

  // NOTE: UPDATE
  ipcMain.handle(
    IPC_CHANNELS.NOTE.UPDATE,
    async (_event, input: unknown): Promise<ApiResponse<Note>> => {
      const parseResult = UpdateNoteSchema.safeParse(input)
      if (!parseResult.success) {
        return {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid update note input',
            details: parseResult.error.format(),
          },
        }
      }
      try {
        const updated = noteRepo.update(parseResult.data.id, parseResult.data.content)
        if (!updated) {
          return { success: false, error: { code: 'NOT_FOUND', message: 'Note not found' } }
        }
        return { success: true, data: updated }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        logger.error({ error: message }, 'Failed to update note')
        return { success: false, error: { code: 'NOTE_ERROR', message } }
      }
    }
  )

  // NOTE: DELETE
  ipcMain.handle(
    IPC_CHANNELS.NOTE.DELETE,
    async (_event, input: unknown): Promise<ApiResponse<boolean>> => {
      const parseResult = DeleteNoteSchema.safeParse(input)
      if (!parseResult.success) {
        return {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid delete note input',
            details: parseResult.error.format(),
          },
        }
      }
      try {
        const deleted = noteRepo.delete(parseResult.data.id)
        return { success: true, data: deleted }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        logger.error({ error: message }, 'Failed to delete note')
        return { success: false, error: { code: 'NOTE_ERROR', message } }
      }
    }
  )

  // ==========================================
  // BACKUP & RESTORE IPC HANDLERS
  // ==========================================

  // BACKUP: CREATE
  ipcMain.handle(
    IPC_CHANNELS.BACKUP.CREATE,
    async (_event, input?: unknown): Promise<ApiResponse<BackupInfo>> => {
      const parseResult = CreateBackupSchema.safeParse(input || {})
      if (!parseResult.success) {
        return {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid backup input',
            details: parseResult.error.format(),
          },
        }
      }
      try {
        const backupInfo = await backupService.createBackup(parseResult.data.destinationFilePath)
        return { success: true, data: backupInfo }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        logger.error({ error: message }, 'Failed to create database backup')
        return { success: false, error: { code: 'BACKUP_FAILED', message } }
      }
    }
  )

  // BACKUP: RESTORE
  ipcMain.handle(
    IPC_CHANNELS.BACKUP.RESTORE,
    async (_event, input: unknown): Promise<ApiResponse<RestoreResult>> => {
      const parseResult = RestoreBackupSchema.safeParse(input)
      if (!parseResult.success) {
        return {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid restore input',
            details: parseResult.error.format(),
          },
        }
      }
      try {
        const result = await backupService.restoreBackup(parseResult.data.backupFilePath)
        return { success: true, data: result }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        logger.error({ error: message }, 'Failed to restore database backup')
        return { success: false, error: { code: 'RESTORE_FAILED', message } }
      }
    }
  )

  // BACKUP: EXPORT_JSON
  ipcMain.handle(
    IPC_CHANNELS.BACKUP.EXPORT_JSON,
    async (_event, input?: unknown): Promise<ApiResponse<{ filePath: string; count: number }>> => {
      const parseResult = ExportJsonSchema.safeParse(input || {})
      if (!parseResult.success) {
        return {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid export input',
            details: parseResult.error.format(),
          },
        }
      }
      try {
        const result = await backupService.exportJsonMetadata(parseResult.data.destinationFilePath)
        return { success: true, data: { filePath: result.filePath, count: result.count } }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        logger.error({ error: message }, 'Failed to export JSON metadata')
        return { success: false, error: { code: 'EXPORT_FAILED', message } }
      }
    }
  )

  // BACKUP: IMPORT_JSON
  ipcMain.handle(
    IPC_CHANNELS.BACKUP.IMPORT_JSON,
    async (_event, input: unknown): Promise<ApiResponse<{ imported: boolean; courseCount: number }>> => {
      const parseResult = ImportJsonSchema.safeParse(input)
      if (!parseResult.success) {
        return {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid import input',
            details: parseResult.error.format(),
          },
        }
      }
      try {
        const result = await backupService.importJsonMetadata(parseResult.data.jsonFilePath)
        return { success: true, data: result }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        logger.error({ error: message }, 'Failed to import JSON metadata')
        return { success: false, error: { code: 'IMPORT_FAILED', message } }
      }
    }
  )

  // BACKUP: SELECT_BACKUP_PATH
  ipcMain.handle(IPC_CHANNELS.BACKUP.SELECT_BACKUP_PATH, async (): Promise<ApiResponse<string | null>> => {
    try {
      const result = await dialog.showSaveDialog({
        title: 'Save SQLite Database Backup',
        defaultPath: `learning_hub_backup_${new Date().toISOString().slice(0, 10)}.db`,
        filters: [{ name: 'SQLite Database', extensions: ['db', 'sqlite'] }],
      })
      if (result.canceled || !result.filePath) {
        return { success: true, data: null }
      }
      return { success: true, data: result.filePath }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      logger.error({ error: message }, 'Failed to open save backup dialog')
      return { success: false, error: { code: 'DIALOG_ERROR', message } }
    }
  })

  // BACKUP: SELECT_RESTORE_FILE
  ipcMain.handle(IPC_CHANNELS.BACKUP.SELECT_RESTORE_FILE, async (): Promise<ApiResponse<string | null>> => {
    try {
      const result = await dialog.showOpenDialog({
        title: 'Select Backup or JSON File to Restore',
        properties: ['openFile'],
        filters: [
          { name: 'Database & Metadata Files', extensions: ['db', 'sqlite', 'json'] },
          { name: 'SQLite Databases (*.db, *.sqlite)', extensions: ['db', 'sqlite'] },
          { name: 'JSON Metadata Exports (*.json)', extensions: ['json'] },
        ],
      })
      if (result.canceled || result.filePaths.length === 0) {
        return { success: true, data: null }
      }
      return { success: true, data: result.filePaths[0] }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      logger.error({ error: message }, 'Failed to open restore file dialog')
      return { success: false, error: { code: 'DIALOG_ERROR', message } }
    }
  })
}
