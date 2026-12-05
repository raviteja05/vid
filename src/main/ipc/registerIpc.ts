import { app, dialog, ipcMain, shell } from 'electron'
import { IPC_CHANNELS, type ApiResponse } from '../../shared/contracts'
import {
  AppSettingsSchema,
  ClearScheduleSchema,
  GenerateScheduleSchema,
  GetPlanStatusSchema,
  GetScheduleSchema,
  ImportCourseSchema,
  OpenExternalFileSchema,
  RelocateCourseSchema,
  RescanCourseSchema,
  SaveLessonProgressSchema,
  UpdateAvailabilitySchema,
} from '../../shared/schemas'
import type {
  AppSettings,
  AvailabilityRule,
  CalendarScheduleData,
  Course,
  CourseSectionDetail,
  DashboardOverview,
  FeasibilityReport,
  LearningPlan,
  LessonProgress,
  ScheduleEntry,
  SchedulePlanStatus,
  SystemInfo,
} from '../../shared/types'
import { logger } from '../services/logger'
import type { AppDatabase } from '../database/connection'
import {
  AvailabilityRepository,
  CourseRepository,
  ProgressRepository,
  ScheduleRepository,
  SettingsRepository,
} from '../../infrastructure/repositories'
import { CourseImportService } from '../services/courseImportService'
import { generateSchedule, formatIsoDate, type SchedulableLesson } from '../../domain/scheduling/scheduler'

export function registerIpcHandlers(db: AppDatabase): void {
  const courseRepo = new CourseRepository(db)
  const progressRepo = new ProgressRepository(db)
  const settingsRepo = new SettingsRepository(db)
  const availabilityRepo = new AvailabilityRepository(db)
  const scheduleRepo = new ScheduleRepository(db)
  const importService = new CourseImportService(db)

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
  ipcMain.handle(IPC_CHANNELS.COURSE.DELETE, async (_event, courseId: unknown): Promise<ApiResponse<boolean>> => {
    if (typeof courseId !== 'string') {
      return {
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'courseId must be a string' },
      }
    }
    try {
      const deleted = courseRepo.deleteCourse(courseId)
      return { success: true, data: deleted }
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
      const relocated = courseRepo.relocateCourse(parseResult.data.courseId, parseResult.data.newRootPath)
      if (!relocated) {
        return { success: false, error: { code: 'NOT_FOUND', message: 'Course not found' } }
      }
      return { success: true, data: relocated }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      return { success: false, error: { code: 'DB_ERROR', message } }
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
          courseTitle: courseDetails.course.title,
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
            lessonId: e.lessonId,
            lessonTitle: e.lessonTitle,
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
}
