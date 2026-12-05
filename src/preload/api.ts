import { ipcRenderer } from 'electron'
import { IPC_CHANNELS, type ApiResponse, type WindowApi } from '../shared/contracts'
import type {
  AppSettingsInput,
  AvailabilityRuleInput,
  ClearScheduleInput,
  GenerateScheduleInput,
  GetScheduleInput,
  ImportCourseInput,
  RelocateCourseInput,
  RescanCourseInput,
  SaveLessonProgressInput,
  UpdateAvailabilityInput,
} from '../shared/schemas'
import type {
  AppSettings,
  AvailabilityRule,
  CalendarScheduleData,
  Course,
  CourseDetails,
  DashboardOverview,
  FeasibilityReport,
  LearningPlan,
  LessonProgress,
  ScheduleEntry,
  SchedulePlanStatus,
  SystemInfo,
} from '../shared/types'

export const api: WindowApi = {
  app: {
    getInfo: (): Promise<ApiResponse<SystemInfo>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.APP.GET_INFO)
    },
    selectDirectory: (): Promise<ApiResponse<string | null>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.APP.SELECT_DIRECTORY)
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
    deleteCourse: (courseId: string): Promise<ApiResponse<boolean>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.COURSE.DELETE, courseId)
    },
    relocateCourse: (input: RelocateCourseInput): Promise<ApiResponse<Course>> => {
      return ipcRenderer.invoke(IPC_CHANNELS.COURSE.RELOCATE, input)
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
  },
}
