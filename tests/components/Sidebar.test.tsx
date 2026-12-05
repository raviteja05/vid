// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { Sidebar } from '../../src/renderer/src/components/layout/Sidebar'
import { useNavigationStore } from '../../src/renderer/src/stores/navigationStore'

describe('Sidebar Component', () => {
  beforeEach(() => {
    useNavigationStore.setState({
      currentTab: 'dashboard',
      selectedCourseId: null,
      selectedLessonId: null,
    })
  })

  it('renders brand heading and all 8 navigation items', () => {
    render(<Sidebar />)
    expect(screen.getByText('Learning Hub')).toBeInTheDocument()
    expect(screen.getByText('Personal Edition')).toBeInTheDocument()

    expect(screen.getByText('Dashboard')).toBeInTheDocument()
    expect(screen.getByText('My Courses')).toBeInTheDocument()
    expect(screen.getByText('Learning Player')).toBeInTheDocument()
    expect(screen.getByText('Learning Calendar')).toBeInTheDocument()
    expect(screen.getByText('Practice & Assignments')).toBeInTheDocument()
    expect(screen.getByText('Analytics')).toBeInTheDocument()
    expect(screen.getByText('Achievements')).toBeInTheDocument()
    expect(screen.getByText('Settings')).toBeInTheDocument()
  })

  it('clicking a navigation item updates the store state', () => {
    render(<Sidebar />)
    const coursesBtn = screen.getByRole('button', { name: /my courses/i })
    fireEvent.click(coursesBtn)

    expect(useNavigationStore.getState().currentTab).toBe('courses')
  })
})
