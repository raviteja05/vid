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
}

export const useNavigationStore = create<NavigationState>((set) => ({
  currentTab: 'dashboard',
  selectedCourseId: null,
  selectedLessonId: null,
  setCurrentTab: (tab) => set({ currentTab: tab }),
  openPlayer: (courseId, lessonId) =>
    set({
      currentTab: 'player',
      selectedCourseId: courseId,
      selectedLessonId: lessonId || null,
    }),
}))
