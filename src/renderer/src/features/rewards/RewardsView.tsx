import React, { useEffect, useState } from 'react'
import {
  Trophy,
  Award,
  Sparkles,
  Flame,
  CheckCircle2,
  Zap,
  Clock,
  Compass,
  Calendar,
  ShieldCheck,
  Lock,
} from 'lucide-react'
import type { GamificationProfile, AchievementDefinition } from '@shared/types'

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Compass,
  CheckCircle2,
  Zap,
  Flame,
  Trophy,
  Award,
  Sparkles,
  Clock,
}

export const RewardsView: React.FC = () => {
  const [profile, setProfile] = useState<GamificationProfile | null>(null)
  const [loading, setLoading] = useState<boolean>(true)

  const fetchProfile = async () => {
    if (window.api?.rewards?.getProfile) {
      try {
        const res = await window.api.rewards.getProfile()
        if (res.success && res.data) {
          setProfile(res.data)
        }
      } catch (err) {
        console.error('Failed to load profile', err)
      } finally {
        setLoading(false)
      }
    } else {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchProfile()
  }, [])

  const levelInfo = profile?.levelInfo ?? {
    level: 1,
    title: 'Novice Scholar',
    currentLevelXp: 0,
    xpForNextLevel: 100,
    progressPercentage: 0,
  }

  const streak = profile?.streak ?? {
    currentStreakDays: 0,
    longestStreakDays: 0,
    lastActivityDate: '',
  }

  const achievements: AchievementDefinition[] = profile?.achievements ?? []
  const unlockedCount = achievements.filter((a) => a.unlocked).length

  const daysOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  const restDays = profile?.restDays ?? []

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* View Header */}
      <div>
        <h1 className="text-xl font-bold text-white tracking-tight">Achievements & Gamification</h1>
        <p className="text-xs text-slate-400 mt-0.5">
          Earn XP, level up, maintain learning streaks, and celebrate milestones with verified offline persistence.
        </p>
      </div>

      {/* Profile Overview Banner */}
      <div className="p-6 rounded-2xl bg-gradient-to-r from-purple-950/60 via-slate-900 to-indigo-950/40 border border-purple-500/20 shadow-xl backdrop-blur relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-purple-500/20 border border-purple-500/40 text-purple-400 flex flex-col items-center justify-center font-extrabold shadow-inner">
              <span className="text-[10px] uppercase tracking-wider text-purple-300">Lvl</span>
              <span className="text-2xl leading-none">{levelInfo.level}</span>
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-white tracking-wide">{levelInfo.title}</h2>
                <span className="px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 text-[10px] font-semibold border border-purple-500/30">
                  Level {levelInfo.level}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                {profile?.totalXp ?? 0} Total XP Accumulated
              </p>
            </div>
          </div>

          {/* Level Progress */}
          <div className="flex-1 max-w-md space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300 font-medium">Level Progress</span>
              <span className="text-purple-300 font-bold">
                {levelInfo.currentLevelXp} / {levelInfo.xpForNextLevel} XP ({levelInfo.progressPercentage}%)
              </span>
            </div>
            <div className="h-3 w-full bg-slate-950 rounded-full overflow-hidden border border-purple-500/20 p-0.5">
              <div
                className="h-full bg-gradient-to-r from-purple-500 to-indigo-500 rounded-full transition-all duration-500"
                style={{ width: `${levelInfo.progressPercentage}%` }}
              />
            </div>
            <p className="text-[10px] text-slate-400 text-right">
              {levelInfo.xpForNextLevel - levelInfo.currentLevelXp} XP to Level {levelInfo.level + 1}
            </p>
          </div>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Total XP Card */}
        <div className="p-5 rounded-xl bg-slate-900/60 border border-slate-800 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-400 flex items-center justify-center shrink-0">
            <Sparkles className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] text-purple-300 font-semibold uppercase tracking-wider">Total Experience</span>
            <p className="text-2xl font-extrabold text-white mt-0.5">{profile?.totalXp ?? 0} XP</p>
            <span className="text-[11px] text-slate-400">Rank: {levelInfo.title}</span>
          </div>
        </div>

        {/* Streak Card */}
        <div className="p-5 rounded-xl bg-slate-900/60 border border-slate-800 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
            <Flame className="w-6 h-6 fill-amber-400/20" />
          </div>
          <div className="flex-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-amber-300 font-semibold uppercase tracking-wider">Active Streak</span>
              <span className="text-[10px] text-slate-400">Longest: {streak.longestStreakDays}d</span>
            </div>
            <p className="text-2xl font-extrabold text-white mt-0.5">{streak.currentStreakDays} Days</p>
            <div className="flex items-center gap-1.5 mt-1">
              <ShieldCheck className="w-3 h-3 text-emerald-400" />
              <span className="text-[10px] text-slate-400">
                Rest days ({restDays.map((d) => daysOfWeek[d]).join(', ') || 'None'}) preserved
              </span>
            </div>
          </div>
        </div>

        {/* Achievements Card */}
        <div className="p-5 rounded-xl bg-slate-900/60 border border-slate-800 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
            <Trophy className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] text-emerald-300 font-semibold uppercase tracking-wider">Milestones Unlocked</span>
            <p className="text-2xl font-extrabold text-white mt-0.5">
              {unlockedCount} / {achievements.length}
            </p>
            <span className="text-[11px] text-slate-400">
              {Math.round((unlockedCount / (achievements.length || 1)) * 100)}% Complete
            </span>
          </div>
        </div>
      </div>

      {/* Badges Grid */}
      <div className="rounded-xl bg-slate-900/60 border border-slate-800 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-200">Badges & Milestones Catalog</h2>
            <p className="text-xs text-slate-400">Idempotently unlocked through verified study actions</p>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-slate-800 text-slate-300 border border-slate-700">
            {unlockedCount} of {achievements.length} Badges Earned
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {achievements.map((ach) => {
            const Icon = ICON_MAP[ach.badgeIcon] || Award
            return (
              <div
                key={ach.id}
                className={`p-4 rounded-xl border flex items-start gap-3.5 transition-all ${
                  ach.unlocked
                    ? 'bg-slate-950/70 border-emerald-500/30'
                    : 'bg-slate-950/30 border-slate-800/80 opacity-60'
                }`}
              >
                <div
                  className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                    ach.unlocked
                      ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                      : 'bg-slate-800/60 text-slate-500 border border-slate-700/40'
                  }`}
                >
                  {ach.unlocked ? <Icon className="w-5 h-5" /> : <Lock className="w-4 h-4" />}
                </div>

                <div className="flex-1 space-y-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-bold text-slate-200 truncate">{ach.title}</h4>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                        ach.unlocked
                          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                          : 'bg-slate-800 text-slate-400 border border-slate-700'
                      }`}
                    >
                      +{ach.points} XP
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">{ach.description}</p>
                  {ach.unlocked && ach.unlockedAt && (
                    <p className="text-[10px] text-emerald-400/80 font-medium">
                      Unlocked on {ach.unlockedAt.split('T')[0]}
                    </p>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Recent XP Activity Log */}
      <div className="rounded-xl bg-slate-900/60 border border-slate-800 p-6 space-y-4">
        <h2 className="text-sm font-semibold text-slate-200">Recent XP History Log</h2>
        {(!profile?.recentRewards || profile.recentRewards.length === 0) ? (
          <p className="text-xs text-slate-500 italic py-2">No XP activity recorded yet. Complete lessons or assignments to begin earning XP!</p>
        ) : (
          <div className="space-y-2">
            {profile.recentRewards.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between p-3 rounded-lg bg-slate-950/50 border border-slate-800/60 text-xs"
              >
                <div className="flex items-center gap-3">
                  <div className="w-7 h-7 rounded-md bg-purple-500/10 text-purple-400 flex items-center justify-center">
                    <Sparkles className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <span className="font-semibold text-slate-200">{item.rewardType.replace(/_/g, ' ')}</span>
                    <span className="text-[10px] text-slate-500 block">ID: {item.sourceEventId}</span>
                  </div>
                </div>
                <div className="text-right">
                  <span className="font-bold text-purple-400">+{item.points} XP</span>
                  <span className="text-[10px] text-slate-500 block">
                    {item.createdAt ? item.createdAt.split('T')[0] : ''}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
