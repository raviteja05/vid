import React, { useEffect, useState } from 'react'
import { Flame, Sparkles, Search, MonitorCheck } from 'lucide-react'
import type { SystemInfo, GamificationProfile } from '@shared/types'

export const Header: React.FC = () => {
  const [sysInfo, setSysInfo] = useState<SystemInfo | null>(null)
  const [profile, setProfile] = useState<GamificationProfile | null>(null)

  useEffect(() => {
    if (window.api?.app?.getInfo) {
      window.api.app.getInfo().then((res) => {
        if (res.success && res.data) {
          setSysInfo(res.data)
        }
      })
    }

    if (window.api?.rewards?.getProfile) {
      window.api.rewards.getProfile().then((res) => {
        if (res.success && res.data) {
          setProfile(res.data)
        }
      })
    }
  }, [])

  const currentStreak = profile?.streak?.currentStreakDays ?? 0
  const totalXp = profile?.totalXp ?? 0

  return (
    <header className="h-14 border-b border-slate-800 bg-slate-900/60 backdrop-blur px-6 flex items-center justify-between select-none">
      <div className="flex items-center gap-4">
        <div className="relative w-72">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search courses, lessons, notes..."
            className="w-full bg-slate-950/70 border border-slate-800 rounded-lg pl-9 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-purple-500 transition-colors"
          />
        </div>
      </div>

      <div className="flex items-center gap-4 text-xs font-medium">
        {/* Streak indicator */}
        <div className="flex items-center gap-1.5 px-3 py-1 bg-amber-500/10 border border-amber-500/30 rounded-full text-amber-400">
          <Flame className="w-3.5 h-3.5 fill-amber-400" />
          <span>{currentStreak} Day{currentStreak === 1 ? '' : 's'} Streak</span>
        </div>

        {/* XP Points */}
        <div className="flex items-center gap-1.5 px-3 py-1 bg-purple-500/10 border border-purple-500/30 rounded-full text-purple-400">
          <Sparkles className="w-3.5 h-3.5" />
          <span>{totalXp} XP</span>
        </div>

        {/* System info badge */}
        <div className="flex items-center gap-1.5 px-2.5 py-1 text-slate-400 bg-slate-800/40 rounded-md border border-slate-700/50">
          <MonitorCheck className="w-3.5 h-3.5 text-emerald-400" />
          <span>v{sysInfo?.version || '0.1.0'}</span>
        </div>
      </div>
    </header>
  )
}
