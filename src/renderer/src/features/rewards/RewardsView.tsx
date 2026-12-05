import React from 'react'
import { Trophy, Award, Sparkles, Flame, CheckCircle2 } from 'lucide-react'

export const RewardsView: React.FC = () => {
  const achievements = [
    {
      id: 'first-course',
      title: 'First Step',
      description: 'Import your first course into Personal Learning Hub',
      points: 50,
      unlocked: false,
    },
    {
      id: 'first-lesson',
      title: 'Quick Learner',
      description: 'Complete your first video lesson',
      points: 10,
      unlocked: false,
    },
    {
      id: 'streak-7',
      title: 'Consistency Master',
      description: 'Maintain a 7-day learning streak',
      points: 100,
      unlocked: false,
    },
    {
      id: 'course-complete',
      title: 'Course Finisher',
      description: 'Complete 100% of an imported course',
      points: 500,
      unlocked: false,
    },
  ]

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white tracking-tight">Achievements & Gamification</h1>
        <p className="text-xs text-slate-400 mt-0.5">
          Earn XP, maintain streaks, and celebrate study milestones with idempotent event tracking.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-5 rounded-xl bg-gradient-to-br from-purple-900/40 to-slate-900 border border-purple-500/20 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-purple-500/20 text-purple-400 flex items-center justify-center">
            <Sparkles className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] text-purple-300 font-semibold uppercase">Total XP</span>
            <p className="text-2xl font-extrabold text-white">0 XP</p>
            <span className="text-[10px] text-slate-400">Level 1 Beginner</span>
          </div>
        </div>

        <div className="p-5 rounded-xl bg-gradient-to-br from-amber-900/40 to-slate-900 border border-amber-500/20 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center">
            <Flame className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] text-amber-300 font-semibold uppercase">Streak</span>
            <p className="text-2xl font-extrabold text-white">0 Days</p>
            <span className="text-[10px] text-slate-400">Longest: 0 Days</span>
          </div>
        </div>

        <div className="p-5 rounded-xl bg-gradient-to-br from-emerald-900/40 to-slate-900 border border-emerald-500/20 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
            <Trophy className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] text-emerald-300 font-semibold uppercase">Badges</span>
            <p className="text-2xl font-extrabold text-white">0 / 4</p>
            <span className="text-[10px] text-slate-400">Unlocked</span>
          </div>
        </div>
      </div>

      <div className="rounded-xl bg-slate-900/60 border border-slate-800 p-6 space-y-4">
        <h2 className="text-sm font-semibold text-slate-200">Badges & Milestones</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {achievements.map((ach) => (
            <div
              key={ach.id}
              className="p-4 rounded-xl bg-slate-950/60 border border-slate-800/80 flex items-start gap-3.5"
            >
              <div className="w-10 h-10 rounded-lg bg-slate-800 flex items-center justify-center text-slate-400 shrink-0">
                <Award className="w-5 h-5" />
              </div>
              <div className="flex-1 space-y-1">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-200">{ach.title}</h4>
                  <span className="text-[10px] font-semibold text-purple-400 px-2 py-0.5 rounded-full bg-purple-500/10">
                    +{ach.points} XP
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">{ach.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
