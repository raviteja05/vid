import { create } from 'zustand'

export type NavTab =
  | 'dashboard'
  | 'courses'
  | 'player'
  | 'calendar'
  | 'practice'
  | 'analytics'
  | 'rewards'
  | 'settings'

interface NavigationState {
  currentTab: NavTab
  selectedCourseId: string | null
  selectedLessonId: string | null
  setCurrentTab: (tab: NavTab) => void
  openPlayer: (courseId: string, lessonId?: string) => void
  viewCourseDetail: (courseId: string) => void
  clearSelectedCourse: () => void
}

export const useNavigationStore = create<NavigationState>((set) => ({
  currentTab: 'dashboard',
  selectedCourseId: null,
  selectedLessonId: null,
  setCurrentTab: (tab) =>
    set({
      currentTab: tab,
      // If switching to another main tab other than courses or player, clear course selection
      selectedCourseId: tab === 'courses' || tab === 'player' ? undefined : null,
    }),
  openPlayer: (courseId, lessonId) =>
    set({
      currentTab: 'player',
      selectedCourseId: courseId,
      selectedLessonId: lessonId || null,
    }),
  viewCourseDetail: (courseId) =>
    set({
      currentTab: 'courses',
      selectedCourseId: courseId,
    }),
  clearSelectedCourse: () =>
    set({
      selectedCourseId: null,
    }),
}))
