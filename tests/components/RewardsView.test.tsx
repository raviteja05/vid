// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { RewardsView } from '../../src/renderer/src/features/rewards/RewardsView'
import type { GamificationProfile } from '../../src/shared/types'

const mockProfile: GamificationProfile = {
  totalXp: 250,
  levelInfo: {
    level: 2,
    title: 'Apprentice Learner',
    currentLevelXp: 150,
    xpForNextLevel: 300,
    progressPercentage: 50,
  },
  streak: {
    currentStreakDays: 5,
    longestStreakDays: 8,
    lastActivityDate: '2026-03-01',
  },
  restDays: [0, 6],
  achievements: [
    {
      id: 'first-step',
      title: 'First Step',
      description: 'Import your first course into Personal Learning Hub',
      points: 50,
      badgeIcon: 'Compass',
      unlocked: true,
      unlockedAt: '2026-03-01T10:00:00Z',
    },
    {
      id: 'first-lesson',
      title: 'Quick Learner',
      description: 'Complete your first video lesson',
      points: 10,
      badgeIcon: 'CheckCircle2',
      unlocked: false,
    },
  ],
  recentRewards: [
    {
      id: 'rew-1',
      rewardType: 'LESSON_COMPLETE',
      points: 10,
      createdAt: '2026-03-01T12:00:00Z',
      sourceEventId: 'lesson-1',
    },
  ],
}

describe('RewardsView Component', () => {
  beforeEach(() => {
    ;(window as any).api = {
      rewards: {
        getProfile: vi.fn().mockResolvedValue({ success: true, data: mockProfile }),
      },
    }
  })

  it('renders level info, XP progress, and streaks accurately', async () => {
    render(<RewardsView />)

    await waitFor(() => {
      expect(screen.getByText('Apprentice Learner')).toBeInTheDocument()
      expect(screen.getByText('250 Total XP Accumulated')).toBeInTheDocument()
      expect(screen.getByText('5 Days')).toBeInTheDocument()
      expect(screen.getByText('Longest: 8d')).toBeInTheDocument()
      expect(screen.getByText(/150 \/ 300 XP \(50%\)/)).toBeInTheDocument()
    })
  })

  it('renders unlocked and locked achievements correctly', async () => {
    render(<RewardsView />)

    await waitFor(() => {
      expect(screen.getByText('First Step')).toBeInTheDocument()
      expect(screen.getByText('Quick Learner')).toBeInTheDocument()
      expect(screen.getByText('1 of 2 Badges Earned')).toBeInTheDocument()
      expect(screen.getByText('+50 XP')).toBeInTheDocument()
      expect(screen.getAllByText('+10 XP').length).toBeGreaterThanOrEqual(1)
    })
  })

  it('renders recent XP history log', async () => {
    render(<RewardsView />)

    await waitFor(() => {
      expect(screen.getByText('LESSON COMPLETE')).toBeInTheDocument()
      expect(screen.getByText('ID: lesson-1')).toBeInTheDocument()
      expect(screen.getAllByText('+10 XP').length).toBeGreaterThanOrEqual(1)
    })
  })
})
