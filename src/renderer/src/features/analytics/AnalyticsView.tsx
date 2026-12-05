import React from 'react'
import { BarChart3, TrendingUp, Calendar, AlertCircle } from 'lucide-react'

export const AnalyticsView: React.FC = () => {
  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white tracking-tight">Analytics & Forecasting</h1>
        <p className="text-xs text-slate-400 mt-0.5">
          Workload forecasting, learning debt analysis, and study consistency metrics.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-1">
          <span className="text-[11px] text-slate-400 font-medium">Weekly Learning Debt</span>
          <p className="text-2xl font-bold text-white">0.0 hrs</p>
          <span className="text-[10px] text-emerald-400">On Track</span>
        </div>
        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-1">
          <span className="text-[11px] text-slate-400 font-medium">Forecasted Completion</span>
          <p className="text-2xl font-bold text-white">—</p>
          <span className="text-[10px] text-slate-500">Awaiting course data</span>
        </div>
        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-1">
          <span className="text-[11px] text-slate-400 font-medium">Daily Consistency</span>
          <p className="text-2xl font-bold text-white">100%</p>
          <span className="text-[10px] text-purple-400">Baseline</span>
        </div>
        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-1">
          <span className="text-[11px] text-slate-400 font-medium">Estimated vs Actual</span>
          <p className="text-2xl font-bold text-white">1.0x</p>
          <span className="text-[10px] text-slate-500">Pace ratio</span>
        </div>
      </div>

      <div className="p-16 rounded-2xl bg-slate-900/60 border border-slate-800 flex flex-col items-center justify-center text-center space-y-3">
        <BarChart3 className="w-12 h-12 text-slate-600" />
        <h3 className="text-sm font-semibold text-slate-200">Interactive charts active in Phase 12</h3>
        <p className="text-xs text-slate-400 max-w-md">
          Visualizations for daily watch hours, completion pace, and learning debt will be rendered
          with Recharts once session logging is active.
        </p>
      </div>
    </div>
  )
}
