import React from 'react'
import { CheckSquare, Plus, BookOpen, Clock } from 'lucide-react'

export const PracticeView: React.FC = () => {
  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight">Practice & Assignments</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Reinforce key concepts with practice tasks, assignments, and revision checkpoints.
          </p>
        </div>
        <button className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold shadow-lg shadow-purple-600/30 transition-all">
          <Plus className="w-4 h-4" />
          <span>Add Assignment</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-2">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
            Pending Tasks
          </span>
          <p className="text-2xl font-bold text-white">0</p>
        </div>
        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-2">
          <span className="text-[11px] font-semibold text-amber-400 uppercase tracking-wider">
            In Progress
          </span>
          <p className="text-2xl font-bold text-white">0</p>
        </div>
        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-2">
          <span className="text-[11px] font-semibold text-emerald-400 uppercase tracking-wider">
            Completed
          </span>
          <p className="text-2xl font-bold text-white">0</p>
        </div>
      </div>

      <div className="p-16 rounded-2xl bg-slate-900/60 border border-slate-800 flex flex-col items-center justify-center text-center space-y-3">
        <CheckSquare className="w-12 h-12 text-slate-600" />
        <h3 className="text-sm font-semibold text-slate-200">No practice tasks or assignments</h3>
        <p className="text-xs text-slate-400 max-w-md">
          Practice activities can be scheduled automatically after N lessons or added manually for
          each course section.
        </p>
      </div>
    </div>
  )
}
