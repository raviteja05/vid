import React from 'react'
import { Calendar as CalendarIcon, Clock, AlertTriangle, Plus } from 'lucide-react'

export const CalendarView: React.FC = () => {
  const days = [
    { day: 'Mon', minutes: 60 },
    { day: 'Tue', minutes: 90 },
    { day: 'Wed', minutes: 60 },
    { day: 'Thu', minutes: 90 },
    { day: 'Fri', minutes: 60 },
    { day: 'Sat', minutes: 180 },
    { day: 'Sun', minutes: 120 },
  ]

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight">Learning Calendar</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Deadline-aware study planning and automatic rescheduling engine.
          </p>
        </div>
        <button className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold shadow-lg shadow-purple-600/30 transition-all">
          <Plus className="w-4 h-4" />
          <span>New Study Plan</span>
        </button>
      </div>

      {/* Capacity Card */}
      <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-purple-400" />
            <h3 className="text-xs font-bold text-slate-200">Weekly Study Capacity Budget</h3>
          </div>
          <span className="text-xs font-semibold text-purple-400">11.0 hrs / week</span>
        </div>
        <div className="grid grid-cols-7 gap-2 pt-1">
          {days.map((item) => (
            <div
              key={item.day}
              className="p-2.5 rounded-lg bg-slate-950/60 border border-slate-800 text-center space-y-1"
            >
              <span className="text-[11px] font-semibold text-slate-400">{item.day}</span>
              <p className="text-xs font-bold text-slate-200">{item.minutes}m</p>
            </div>
          ))}
        </div>
      </div>

      {/* Schedule Feasibility & Timetable Placeholder */}
      <div className="p-16 rounded-2xl bg-slate-900/60 border border-slate-800 flex flex-col items-center justify-center text-center space-y-3">
        <CalendarIcon className="w-12 h-12 text-slate-600" />
        <h3 className="text-sm font-semibold text-slate-200">No active schedule generated</h3>
        <p className="text-xs text-slate-400 max-w-md">
          Once you import courses and set a target completion date, the deterministic scheduler
          allocates daily sessions without overloading your configured capacity.
        </p>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 text-amber-400 text-[11px] font-medium border border-amber-500/20">
          <AlertTriangle className="w-3.5 h-3.5" />
          <span>Ahead/behind rescheduling activated in Phase 8</span>
        </div>
      </div>
    </div>
  )
}
