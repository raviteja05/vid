export type FileCategory = 'VIDEO' | 'DOCUMENT' | 'CODE' | 'OTHER'

export type CourseType = 'VIDEO' | 'BOOK'

export type CourseStatus = 'READY' | 'INDEXING' | 'ERROR' | 'MISSING'

export interface Course {
  id: string
  title: string
  rootPath: string
  description?: string
  courseType?: CourseType
  totalDurationSeconds: number
  totalLessons: number
  completedLessons: number
  createdAt: string
  updatedAt: string
  lastScannedAt: string
  status: CourseStatus
}

export interface CourseSection {
  id: string
  courseId: string
  parentSectionId?: string | null
  name: string
  relativePath: string
  sortOrder: number
}

export interface CourseFile {
  id: string
  courseId: string
  sectionId?: string | null
  relativePath: string
  fileName: string
  fileType: FileCategory
  fileSize: number
  modifiedAt: string
  fingerprint?: string
  availabilityStatus: 'AVAILABLE' | 'MISSING'
}

export interface Lesson {
  id: string
  courseId: string
  fileId: string
  title: string
  durationSeconds: number
  sortOrder: number
  isPlayable: boolean
  relativePath: string
  startPage?: number | null
  endPage?: number | null
  pageCount?: number | null
}

export interface HighlightRect {
  x: number // percentage 0-100 or 0-1
  y: number
  width: number
  height: number
}

export interface BookHighlight {
  id: string
  courseId: string
  lessonId?: string | null
  pageNumber: number
  selectedText: string
  color: string
  rectsJson?: string | null
  noteText?: string | null
  createdAt: string
  updatedAt: string
}

export interface Note {
  id: string
  lessonId: string
  timestampSeconds?: number | null
  content: string
  createdAt: string
  updatedAt: string
}

export interface NoteWithLesson extends Note {
  lessonTitle?: string
  pageNumber?: number | null
}

export interface ImportBookInput {
  filePath: string
}

export interface CourseSectionDetail extends CourseSection {
  lessons: Array<Lesson & { completed?: boolean; progressPercentage?: number }>
  files: CourseFile[]
  subsections: CourseSectionDetail[]
  totalDurationSeconds: number
}

export interface CourseDetails {
  course: Course
  sections: CourseSectionDetail[]
  rootFiles: CourseFile[]
  progressSummary: {
    totalLessons: number
    completedLessons: number
    completionPercentage: number
  }
}

export interface LessonProgress {
  lessonId: string
  courseId: string
  lastPositionSeconds: number
  watchedSeconds: number
  completionPercentage: number
  completed: boolean
  completedAt?: string | null
  lastWatchedAt: string
}

export interface WatchInterval {
  id: string
  lessonId: string
  startSeconds: number
  endSeconds: number
}

export interface LearningSession {
  id: string
  courseId: string
  lessonId: string
  startedAt: string
  endedAt?: string
  activeSeconds: number
}

export interface PracticeTask {
  id: string
  courseId: string
  courseTitle?: string
  sectionId?: string | null
  title: string
  description?: string | null
  estimatedMinutes: number
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED'
  createdAt: string
}

export interface AssignmentProgress {
  id?: string
  assignmentId: string
  spentMinutes: number
  notes?: string | null
  updatedAt?: string | null
}

export interface Assignment {
  id: string
  courseId: string
  courseTitle?: string
  title: string
  description?: string | null
  dueDate?: string | null
  estimatedMinutes: number
  status: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED' | 'OVERDUE'
  completedAt?: string | null
  createdAt: string
  progress?: AssignmentProgress | null
}

export interface WorkloadEstimate {
  videoMinutes: number
  playbackSpeed: number
  viewingMinutes: number
  notesMinutes: number
  revisionMinutes: number
  practiceMinutes: number
  totalWorkloadMinutes: number
  totalWorkloadHours: number
}

export interface Reward {
  id: string
  rewardType: string
  points: number
  createdAt: string
  sourceEventId: string
}

export interface LearningStreak {
  currentStreakDays: number
  longestStreakDays: number
  lastActivityDate: string
}

export interface AchievementDefinition {
  id: string
  title: string
  description: string
  points: number
  badgeIcon: string
  unlocked: boolean
  unlockedAt?: string | null
}

export interface LevelInfo {
  level: number
  title: string
  currentLevelXp: number
  xpForNextLevel: number
  progressPercentage: number
}

export interface GamificationProfile {
  totalXp: number
  levelInfo: LevelInfo
  streak: LearningStreak
  restDays: number[]
  achievements: AchievementDefinition[]
  recentRewards: Reward[]
}

export interface DailyStudyRecord {
  date: string
  dayLabel: string
  actualMinutes: number
  plannedMinutes: number
}

export interface CourseCompletionTrend {
  courseId: string
  courseTitle: string
  totalDurationMinutes: number
  completedMinutes: number
  remainingMinutes: number
  completionPercentage: number
  projectedFinishDate: string | null
  dailyPaceMinutes: number
}

export interface AnalyticsSummary {
  totalActiveMinutes: number
  totalActiveHours: number
  averageDailyMinutes: number
  consistencyScore: number
  learningDebtMinutes: number
  learningDebtHours: number
  projectedOverallFinishDate: string | null
  timeSeries: DailyStudyRecord[]
  coursesTrend: CourseCompletionTrend[]
}

export interface AppSettings {
  theme: 'light' | 'dark' | 'system'
  defaultPlaybackSpeed: number
  completionThresholdPercentage: number
  dailyGoalMinutes: number
  autoRescanIntervalMinutes: number
  customMediaProtocolsEnabled: boolean
}

export interface SystemInfo {
  version: string
  electronVersion: string
  nodeVersion: string
  platform: string
  userDataPath: string
}

export interface RecentActivityItem {
  courseId: string
  courseTitle: string
  lessonId: string
  lessonTitle: string
  durationSeconds: number
  watchedSeconds: number
  completionPercentage: number
  completed: boolean
  lastWatchedAt: string
}

export interface LibraryMetrics {
  activeCourses: number
  totalWatchedSeconds: number
  completedLessons: number
  totalLessons: number
  overallCompletionPercentage: number
}

export interface ContinueLearningLesson {
  course: Course
  lesson: Lesson
  progress: LessonProgress
}

export interface DashboardOverview {
  continueLearning: ContinueLearningLesson | null
  metrics: LibraryMetrics
  recentActivity: RecentActivityItem[]
}

export interface AvailabilityRule {
  id?: string
  dayOfWeek: number // 0 = Sun, 1 = Mon, ..., 6 = Sat
  availableMinutes: number
  isRestDay: boolean
}

export type ScheduleEntryType = 'LESSON' | 'PRACTICE' | 'ASSIGNMENT' | 'REVISION'
export type ScheduleEntryStatus = 'PLANNED' | 'COMPLETED' | 'MISSED' | 'PARTIAL'

export interface ScheduleEntry {
  id: string
  planId: string
  courseId: string
  courseTitle?: string
  courseType?: CourseType
  lessonId?: string | null
  lessonTitle?: string | null
  startPage?: number | null
  endPage?: number | null
  pageCount?: number | null
  taskId?: string | null
  entryType: ScheduleEntryType
  scheduledStart: string
  scheduledEnd: string
  estimatedMinutes: number
  actualMinutes: number
  status: ScheduleEntryStatus
}

export interface CalendarScheduleData {
  availabilityRules: AvailabilityRule[]
  entries: ScheduleEntry[]
  weeklyCapacityMinutes: number
  weeklyCapacityHours: number
  activePlan?: LearningPlan | null
  planStatus?: SchedulePlanStatus | null
}

export type AheadBehindStatus = 'ON_TRACK' | 'AHEAD' | 'BEHIND'

export interface LearningPlan {
  id: string
  title: string
  startDate: string
  targetDate?: string | null
  status: 'ACTIVE' | 'COMPLETED' | 'PAUSED'
  createdAt: string
  courseId?: string
  courseTitle?: string
  courseType?: CourseType
  totalEntries?: number
}

export interface FeasibilityReport {
  isFeasible: boolean
  totalRequiredMinutes: number
  totalRequiredHours: number
  availableCapacityMinutes: number
  availableCapacityHours: number
  shortfallMinutes: number
  shortfallHours: number
  projectedCompletionDate: string
  targetDate?: string
  dailyPaceMinutesNeeded?: number
  dailyPacePagesNeeded?: number
  totalPages?: number
  explanation: string
}

export interface SchedulePlanStatus {
  planId: string
  planTitle: string
  courseId?: string
  courseTitle?: string
  courseType?: CourseType
  startDate: string
  targetDate?: string | null
  status: AheadBehindStatus
  varianceMinutes: number
  learningDebtMinutes: number
  learningDebtHours: number
  plannedMinutesToDate: number
  completedMinutesToDate: number
  totalPlannedMinutes: number
  totalCompletedMinutes: number
  totalLessons: number
  completedLessons: number
  isFeasible: boolean
  projectedCompletionDate: string
}

export type RescheduleStrategy = 'AUTO_REALLOCATE' | 'EXTEND_DEADLINE' | 'INCREASE_CAPACITY'

export interface ReschedulePreview {
  planId: string
  strategy: RescheduleStrategy
  learningDebtMinutes: number
  learningDebtHours: number
  missedSessionsCount: number
  reallocatedSessionsCount: number
  projectedCompletionDate: string
  deadlineMet: boolean
  appliedExtraDailyMinutes?: number
  originalTargetDate?: string | null
  newTargetDate?: string | null
  requiredExtraDailyMinutes?: number
  updatedEntries: ScheduleEntry[]
  explanation: string
}

// ==========================================
// Phase 13: Backup, Restore & Relocation Types
// ==========================================

export interface BackupInfo {
  backupPath: string
  sizeBytes: number
  createdAt: string
}

export interface RestoreResult {
  success: boolean
  restoredFrom: string
  preRestoreBackupPath?: string
  restoredAt: string
}

export interface ExportData {
  version: number
  exportedAt: string
  courses: Array<{
    id: string
    title: string
    rootPath: string
    description?: string | null
    totalDurationSeconds: number
    totalLessons: number
  }>
  sections: Array<{
    id: string
    courseId: string
    parentSectionId?: string | null
    name: string
    relativePath: string
    sortOrder: number
  }>
  lessons?: Array<{
    id: string
    courseId: string
    sectionId?: string | null
    title: string
    durationSeconds: number
    sortOrder: number
  }>
  notes: Array<{
    id: string
    lessonId: string
    timestampSeconds?: number | null
    content: string
    createdAt: string
    updatedAt: string
  }>
  bookmarks: Array<{
    id: string
    lessonId: string
    timestampSeconds: number
    label: string
    createdAt: string
  }>
  learningPlans: Array<{
    id: string
    title: string
    startDate: string
    targetDate?: string | null
    status: string
    createdAt: string
  }>
  availabilityRules: Array<{
    id?: string
    dayOfWeek: number
    availableMinutes: number
    isRestDay: boolean
  }>
  settings: Record<string, string>
}





