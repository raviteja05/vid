import React, { useState, useEffect } from 'react'
import {
  AlertTriangle,
  RotateCcw,
  Calendar,
  Zap,
  Clock,
  ArrowRight,
  CheckCircle2,
  X,
  AlertCircle,
} from 'lucide-react'
import type { ReschedulePreview, RescheduleStrategy, SchedulePlanStatus } from '../../../../shared/types'

interface RescheduleDialogProps {
  isOpen: boolean
  onClose: () => void
  planStatus: SchedulePlanStatus
  onRescheduleApplied: (preview: ReschedulePreview) => void | Promise<void>
}

export const RescheduleDialog: React.FC<RescheduleDialogProps> = ({
  isOpen,
  onClose,
  planStatus,
  onRescheduleApplied,
}) => {
  const [strategy, setStrategy] = useState<RescheduleStrategy>('AUTO_REALLOCATE')
  const [extraDailyMins, setExtraDailyMins] = useState<number>(30)
  const [preview, setPreview] = useState<ReschedulePreview | null>(null)
  const [loadingPreview, setLoadingPreview] = useState<boolean>(false)
  const [applying, setApplying] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)

  // Load preview when dialog opens or strategy changes
  const fetchPreview = async (selectedStrat: RescheduleStrategy, extraMins: number) => {
    try {
      setLoadingPreview(true)
      setError(null)
      const res = await window.api.calendar.previewReschedule({
        planId: planStatus.planId,
        strategy: selectedStrat,
        additionalDailyMinutes: selectedStrat === 'INCREASE_CAPACITY' ? extraMins : undefined,
      })
      if (res.success && res.data) {
        setPreview(res.data)
      } else {
        setError(res.error?.message || 'Failed to preview rescheduling')
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error generating preview')
    } finally {
      setLoadingPreview(false)
    }
  }

  useEffect(() => {
    if (isOpen) {
      fetchPreview(strategy, extraDailyMins)
    }
  }, [isOpen, strategy])

  if (!isOpen) return null

  const handleApply = async () => {
    try {
      setApplying(true)
      setError(null)
      const res = await window.api.calendar.applyReschedule({
        planId: planStatus.planId,
        strategy,
        additionalDailyMinutes: strategy === 'INCREASE_CAPACITY' ? extraDailyMins : undefined,
        newTargetDate: preview?.newTargetDate,
      })

      if (res.success && res.data) {
        await onRescheduleApplied(res.data)
        onClose()
      } else if (res.success) {
        setError('Reschedule completed without returning the updated schedule.')
      } else {
        setError(res.error?.message || 'Failed to apply reschedule')
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error applying reschedule')
    } finally {
      setApplying(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg p-6 space-y-5 shadow-2xl relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
            <RotateCcw className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white tracking-tight">
              Learning Debt Recovery & Rescheduler
            </h3>
            <p className="text-xs text-slate-400">
              Recover missed lessons and adapt your study schedule without manual re-planning.
            </p>
          </div>
        </div>

        {/* Debt Callout */}
        <div className="p-3.5 bg-rose-500/10 border border-rose-500/20 rounded-xl flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 text-rose-300">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              Learning Debt: <strong>{planStatus.learningDebtMinutes} mins</strong> ({planStatus.learningDebtHours} hrs)
            </span>
          </div>
          <span className="text-[11px] text-rose-400/80 font-medium">Past Missed Sessions</span>
        </div>

        {/* Strategy Options */}
        <div className="space-y-2">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">
            Select Recovery Strategy
          </label>

          <div className="grid grid-cols-1 gap-2">
            {/* Strategy 1: Auto Reallocate */}
            <label
              className={`p-3 rounded-xl border flex items-start gap-3 cursor-pointer transition-all ${
                strategy === 'AUTO_REALLOCATE'
                  ? 'bg-purple-600/10 border-purple-500/40 text-white'
                  : 'bg-slate-800/40 border-slate-700/60 text-slate-300 hover:border-slate-600'
              }`}
            >
              <input
                type="radio"
                name="reschedule-strategy"
                value="AUTO_REALLOCATE"
                checked={strategy === 'AUTO_REALLOCATE'}
                onChange={() => setStrategy('AUTO_REALLOCATE')}
                className="mt-0.5 accent-purple-500"
              />
              <div className="space-y-0.5">
                <span className="text-xs font-bold block">Auto Reallocate without Overload</span>
                <span className="text-[11px] text-slate-400 block">
                  Replans pending sessions from the current time without exceeding daily capacity. Keeps the target date and warns if the schedule will miss it.
                </span>
              </div>
            </label>

            {/* Strategy 2: Extend Deadline */}
            <label
              className={`p-3 rounded-xl border flex items-start gap-3 cursor-pointer transition-all ${
                strategy === 'EXTEND_DEADLINE'
                  ? 'bg-purple-600/10 border-purple-500/40 text-white'
                  : 'bg-slate-800/40 border-slate-700/60 text-slate-300 hover:border-slate-600'
              }`}
            >
              <input
                type="radio"
                name="reschedule-strategy"
                value="EXTEND_DEADLINE"
                checked={strategy === 'EXTEND_DEADLINE'}
                onChange={() => setStrategy('EXTEND_DEADLINE')}
                className="mt-0.5 accent-purple-500"
              />
              <div className="space-y-0.5">
                <span className="text-xs font-bold block">Extend Target Deadline</span>
                <span className="text-[11px] text-slate-400 block">
                  Replans pending sessions at your usual daily capacity and extends the target date only if needed.
                </span>
              </div>
            </label>

            {/* Strategy 3: Increase Daily Capacity */}
            <label
              className={`p-3 rounded-xl border flex items-start gap-3 cursor-pointer transition-all ${
                strategy === 'INCREASE_CAPACITY'
                  ? 'bg-purple-600/10 border-purple-500/40 text-white'
                  : 'bg-slate-800/40 border-slate-700/60 text-slate-300 hover:border-slate-600'
              }`}
            >
              <input
                type="radio"
                name="reschedule-strategy"
                value="INCREASE_CAPACITY"
                checked={strategy === 'INCREASE_CAPACITY'}
                onChange={() => setStrategy('INCREASE_CAPACITY')}
                className="mt-0.5 accent-purple-500"
              />
              <div className="space-y-0.5 w-full">
                <span className="text-xs font-bold block">Increase Daily Study Capacity</span>
                <span className="text-[11px] text-slate-400 block">
                  Adds the selected minutes to each active study day. Keeps the target date and reports if that extra capacity is insufficient.
                </span>
                {strategy === 'INCREASE_CAPACITY' && (
                  <div className="pt-2 flex items-center gap-2">
                    <span className="text-xs text-slate-300">Extra daily mins:</span>
                    <input
                      type="number"
                      min="10"
                      max="180"
                      step="5"
                      value={extraDailyMins}
                      onChange={(e) => {
                        const val = parseInt(e.target.value) || 15
                        setExtraDailyMins(val)
                        fetchPreview('INCREASE_CAPACITY', val)
                      }}
                      className="w-20 bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                    />
                  </div>
                )}
              </div>
            </label>
          </div>
        </div>

        {/* Live Preview Box */}
        <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
            Plan Impact Preview
          </span>
          {loadingPreview ? (
            <p className="text-xs text-slate-500">Calculating reschedule impact...</p>
          ) : preview ? (
            <div className="space-y-2 text-xs">
              <p className="text-slate-300 leading-relaxed">{preview.explanation}</p>
              <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-slate-400">
                <span>
                  Reallocated Sessions: <strong className="text-white">{preview.reallocatedSessionsCount}</strong>
                </span>
                {preview.newTargetDate && (
                  <span>
                    Target Deadline: <strong className="text-purple-300">{preview.newTargetDate}</strong>
                  </span>
                )}
                <span>
                  Projected Finish:{' '}
                  <strong className="text-white">{preview.projectedCompletionDate}</strong>
                </span>
                <span className={preview.deadlineMet ? 'text-emerald-400' : 'text-amber-300'}>
                  {preview.deadlineMet ? 'Deadline met' : 'Deadline will be missed'}
                </span>
                {preview.appliedExtraDailyMinutes !== undefined && (
                  <span>
                    Selected Extra Pace:{' '}
                    <strong className="text-amber-300">
                      +{preview.appliedExtraDailyMinutes}m/day
                    </strong>
                  </span>
                )}
                {preview.requiredExtraDailyMinutes !== undefined && (
                  <span>
                    Minimum Extra Needed:{' '}
                    <strong className="text-amber-300">
                      +{preview.requiredExtraDailyMinutes}m/day
                    </strong>
                  </span>
                )}
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-500">No preview available.</p>
          )}
        </div>

        {error && (
          <div className="p-2.5 bg-rose-500/10 border border-rose-500/30 rounded-lg flex items-center gap-2 text-rose-300 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-300 transition-all cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleApply}
            disabled={applying || loadingPreview}
            data-testid="apply-reschedule-button"
            className="px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-xs font-semibold text-white transition-all shadow-lg shadow-purple-600/30 flex items-center gap-2 cursor-pointer"
          >
            {applying ? (
              <span>Applying Reschedule...</span>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>Apply Reschedule</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
