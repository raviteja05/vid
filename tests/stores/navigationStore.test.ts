import { describe, it, expect, beforeEach } from 'vitest'
import { useNavigationStore } from '../../src/renderer/src/stores/navigationStore'

describe('navigationStore', () => {
  beforeEach(() => {
    useNavigationStore.setState({
      currentTab: 'dashboard',
      selectedCourseId: null,
      selectedLessonId: null,
    })
  })

  it('initializes with dashboard tab', () => {
    const state = useNavigationStore.getState()
    expect(state.currentTab).toBe('dashboard')
    expect(state.selectedCourseId).toBeNull()
  })

  it('updates current tab', () => {
    useNavigationStore.getState().setCurrentTab('courses')
    expect(useNavigationStore.getState().currentTab).toBe('courses')

    useNavigationStore.getState().setCurrentTab('settings')
    expect(useNavigationStore.getState().currentTab).toBe('settings')
  })

  it('navigates to player with course and lesson context', () => {
    useNavigationStore.getState().openPlayer('course-123', 'lesson-456')
    const state = useNavigationStore.getState()
    expect(state.currentTab).toBe('player')
    expect(state.selectedCourseId).toBe('course-123')
    expect(state.selectedLessonId).toBe('lesson-456')
  })
})
