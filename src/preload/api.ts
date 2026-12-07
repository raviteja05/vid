import { ipcRenderer } from 'electron'
import { IPC_CHANNELS, type ApiResponse, type WindowApi, type ImportBookInput, type SelectFileOptionsInput } from '../shared/contracts'
import type {
  AppSettingsInput,
  AvailabilityRuleInput,
  CalculateWorkloadInput,
  ClearScheduleInput,
  CreateAssignmentInput,
  CreateBackupInput,
  CreatePracticeTaskInput,
  DeleteCourseInput,
  DeleteTaskInput,
  ExportJsonInput,
  GenerateScheduleInput,
  GetPlanStatusInput,
  GetScheduleInput,
  ImportCourseInput,
  ImportJsonInput,
  RelocateCourseInput,
  RescanCourseInput,
  ReschedulePlanInput,
  ResetCourseInput,
  RestoreBackupInput,
  SaveLessonProgressInput,
  UpdateAssignmentInput,
  UpdateAvailabilityInput,
  UpdatePracticeTaskInput,
  CreateHighlightInput,
  DeleteHighlightInput,
  ListHighlightsInput,
  CreateNoteInput,
  UpdateNoteInput,
  DeleteNoteInput,
  ListNotesInput,
} from '../shared/schemas'
import type {
  AnalyticsSummary,
  AppSettings,
  Assignment,
  AvailabilityRule,
  BackupInfo,
  CalendarScheduleData,
  Course,
  CourseDetails,
  DailyStudyRecord,
  DashboardOverview,
  FeasibilityReport,
  GamificationProfile,
  LearningPlan,
  LessonProgress,
  PracticeTask,
  ReschedulePreview,
  RestoreResult,
  ScheduleEntry,
  SchedulePlanStatus,
  SystemInfo,
  WorkloadEstimate,
  BookHighlight,
  Note,
  NoteWithLesson,
} from '../shared/types'

export const api: WindowApi = {
  app: {
    getInfo: (): Promise<ApiResponse<SystemInfo>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.APP.GET_INFO)
    },
    selectDirectory: (): Promise<ApiResponse<string | null>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.APP.SELECT_DIRECTORY)
    },
    selectFile: (options?: SelectFileOptionsInput): Promise<ApiResponse<string | null>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.APP.SELECT_FILE, options)
    },
    openExternal: (filePath: string): Promise<ApiResponse<void>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.APP.OPEN_EXTERNAL, { filePath })
    },
    getSettings: (): Promise<ApiResponse<AppSettings>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.APP.GET_SETTINGS)
    },
    updateSettings: (settings: AppSettingsInput): Promise<ApiResponse<AppSettings>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.APP.UPDATE_SETTINGS, settings)
    },
  },
  course: {
    importCourse: (input: ImportCourseInput): Promise<ApiResponse<Course>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.COURSE.IMPORT, input)
    },
    listCourses: (): Promise<ApiResponse<Course[]>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.COURSE.LIST)
    },
    getCourse: (courseId: string): Promise<ApiResponse<Course | null>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.COURSE.GET_BY_ID, courseId)
    },
    getCourseDetails: (courseId: string): Promise<ApiResponse<CourseDetails | null>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.COURSE.GET_DETAILS, courseId)
    },
    rescanCourse: (input: RescanCourseInput): Promise<ApiResponse<Course>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.COURSE.RESCAN, input)
    },
    deleteCourse: (input: string | DeleteCourseInput): Promise<ApiResponse<boolean>> => {
      const payload = typeof input === 'string' ? { courseId: input } : input
      return ipcRenderer.invoke(IPC_CHANNELS.COURSE.DELETE, payload)
    },
    resetCourse: (input: ResetCourseInput | { courseId: string }): Promise<ApiResponse<boolean>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.COURSE.RESET, input)
    },
    relocateCourse: (input: RelocateCourseInput): Promise<ApiResponse<Course>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.COURSE.RELOCATE, input)
    },
  },
  book: {
    importBook: (input: ImportBookInput): Promise<ApiResponse<Course>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.BOOK.IMPORT, input)
    },
  },
  lesson: {
    getProgress: (lessonId: string): Promise<ApiResponse<LessonProgress | null>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.LESSON.GET_PROGRESS, lessonId)
    },
    saveProgress: (input: SaveLessonProgressInput): Promise<ApiResponse<LessonProgress>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.LESSON.SAVE_PROGRESS, input)
    },
  },
  stats: {
    getDashboard: (): Promise<ApiResponse<DashboardOverview>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.STATS.GET_DASHBOARD)
    },
  },
  calendar: {
    getAvailability: (): Promise<ApiResponse<AvailabilityRule[]>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.CALENDAR.GET_AVAILABILITY)
    },
    setAvailability: (
      input: UpdateAvailabilityInput | AvailabilityRuleInput[]
    ): Promise<ApiResponse<AvailabilityRule[]>> => {
      const payload = Array.isArray(input) ? { rules: input } : input
      return ipcRenderer.invoke(IPC_CHANNELS.CALENDAR.SET_AVAILABILITY, payload)
    },
    getSchedule: (range?: GetScheduleInput): Promise<ApiResponse<CalendarScheduleData>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.CALENDAR.GET_SCHEDULE, range)
    },
    generateSchedule: (
      input: GenerateScheduleInput
    ): Promise<
      ApiResponse<{
        plan: LearningPlan
        entries: ScheduleEntry[]
        feasibility: FeasibilityReport
      }>
    > => {
      return ipcRenderer.invoke(IPC_CHANNELS.CALENDAR.GENERATE_SCHEDULE, input)
    },
    clearSchedule: (planId: string): Promise<ApiResponse<boolean>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.CALENDAR.CLEAR_SCHEDULE, { planId })
    },
    getPlanStatus: (planId?: string): Promise<ApiResponse<SchedulePlanStatus | null>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.CALENDAR.GET_PLAN_STATUS, { planId })
    },
    previewReschedule: (input: ReschedulePlanInput): Promise<ApiResponse<ReschedulePreview>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.CALENDAR.PREVIEW_RESCHEDULE, input)
    },
    applyReschedule: (input: ReschedulePlanInput): Promise<ApiResponse<ReschedulePreview>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.CALENDAR.APPLY_RESCHEDULE, input)
    },
  },
  practice: {
    listTasks: (courseId?: string): Promise<ApiResponse<PracticeTask[]>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.PRACTICE.LIST_TASKS, courseId)
    },
    createTask: (input: CreatePracticeTaskInput): Promise<ApiResponse<PracticeTask>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.PRACTICE.CREATE_TASK, input)
    },
    updateTask: (input: UpdatePracticeTaskInput): Promise<ApiResponse<PracticeTask>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.PRACTICE.UPDATE_TASK, input)
    },
    deleteTask: (taskId: string): Promise<ApiResponse<boolean>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.PRACTICE.DELETE_TASK, { id: taskId })
    },
    listAssignments: (courseId?: string): Promise<ApiResponse<Assignment[]>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.PRACTICE.LIST_ASSIGNMENTS, courseId)
    },
    createAssignment: (input: CreateAssignmentInput): Promise<ApiResponse<Assignment>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.PRACTICE.CREATE_ASSIGNMENT, input)
    },
    updateAssignment: (input: UpdateAssignmentInput): Promise<ApiResponse<Assignment>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.PRACTICE.UPDATE_ASSIGNMENT, input)
    },
    deleteAssignment: (assignmentId: string): Promise<ApiResponse<boolean>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.PRACTICE.DELETE_ASSIGNMENT, { id: assignmentId })
    },
    calculateWorkload: (input: CalculateWorkloadInput): Promise<ApiResponse<WorkloadEstimate>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.PRACTICE.CALCULATE_WORKLOAD, input)
    },
  },
  rewards: {
    getProfile: (): Promise<ApiResponse<GamificationProfile>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.REWARDS.GET_PROFILE)
    },
    claimReward: (input: { rewardType: string; points: number; sourceEventId: string }): Promise<ApiResponse<boolean>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.REWARDS.CLAIM_REWARD, input)
    },
    recordActivity: (date?: string): Promise<ApiResponse<GamificationProfile>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.REWARDS.RECORD_ACTIVITY, { date })
    },
  },
  analytics: {
    getSummary: (days?: number): Promise<ApiResponse<AnalyticsSummary>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.ANALYTICS.GET_SUMMARY, days)
    },
    getTimeSeries: (days?: number): Promise<ApiResponse<DailyStudyRecord[]>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.ANALYTICS.GET_TIME_SERIES, days)
    },
  },
  highlight: {
    listByCourse: (
      input: ListHighlightsInput | { courseId: string; pageNumber?: number }
    ): Promise<ApiResponse<BookHighlight[]>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.HIGHLIGHT.LIST_BY_COURSE, input)
    },
    createHighlight: (input: CreateHighlightInput): Promise<ApiResponse<BookHighlight>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.HIGHLIGHT.CREATE, input)
    },
    deleteHighlight: (
      input: DeleteHighlightInput | { id: string }
    ): Promise<ApiResponse<boolean>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.HIGHLIGHT.DELETE, input)
    },
  },
  note: {
    listByCourse: (
      input: ListNotesInput | { courseId: string }
    ): Promise<ApiResponse<NoteWithLesson[]>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.NOTE.LIST_BY_COURSE, input)
    },
    createNote: (input: CreateNoteInput): Promise<ApiResponse<Note>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.NOTE.CREATE, input)
    },
    updateNote: (input: UpdateNoteInput): Promise<ApiResponse<Note>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.NOTE.UPDATE, input)
    },
    deleteNote: (input: DeleteNoteInput | { id: string }): Promise<ApiResponse<boolean>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.NOTE.DELETE, input)
    },
  },
  backup: {
    createBackup: (input?: CreateBackupInput): Promise<ApiResponse<BackupInfo>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.BACKUP.CREATE, input)
    },
    restoreBackup: (input: RestoreBackupInput): Promise<ApiResponse<RestoreResult>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.BACKUP.RESTORE, input)
    },
    exportJson: (input?: ExportJsonInput): Promise<ApiResponse<{ filePath: string; count: number }>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.BACKUP.EXPORT_JSON, input)
    },
    importJson: (input: ImportJsonInput): Promise<ApiResponse<{ imported: boolean; courseCount: number }>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.BACKUP.IMPORT_JSON, input)
    },
    selectBackupPath: (): Promise<ApiResponse<string | null>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.BACKUP.SELECT_BACKUP_PATH)
    },
    selectRestoreFile: (): Promise<ApiResponse<string | null>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.BACKUP.SELECT_RESTORE_FILE)
    },
  },
}
