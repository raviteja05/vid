import React, { useEffect, useState } from 'react'
import { Settings as SettingsIcon, Save, Database, ShieldCheck, Check } from 'lucide-react'
import type { AppSettings, SystemInfo } from '@shared/types'

export const SettingsView: React.FC = () => {
  const [settings, setSettings] = useState<AppSettings>({
    theme: 'dark',
    defaultPlaybackSpeed: 1.0,
    completionThresholdPercentage: 90,
    dailyGoalMinutes: 60,
    autoRescanIntervalMinutes: 60,
    customMediaProtocolsEnabled: true,
  })
  const [sysInfo, setSysInfo] = useState<SystemInfo | null>(null)
  const [saved, setSaved] = useState(false)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    async function loadData() {
      if (window.api?.app?.getSettings) {
        const sRes = await window.api.app.getSettings()
        if (sRes.success && sRes.data) {
          setSettings(sRes.data)
        }
      }
      if (window.api?.app?.getInfo) {
        const iRes = await window.api.app.getInfo()
        if (iRes.success && iRes.data) {
          setSysInfo(iRes.data)
        }
      }
      setIsLoading(false)
    }
    loadData()
  }, [])

  const handleSave = async () => {
    if (window.api?.app?.updateSettings) {
      const res = await window.api.app.updateSettings(settings)
      if (res.success && res.data) {
        setSettings(res.data)
        setSaved(true)
        setTimeout(() => setSaved(false), 2000)
      }
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight">Application Settings</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Configure learning defaults, completion thresholds, and local media policies.
          </p>
        </div>
        <button
          onClick={handleSave}
          disabled={isLoading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold shadow-lg shadow-purple-600/30 transition-all disabled:opacity-50"
        >
          {saved ? <Check className="w-4 h-4 text-emerald-300" /> : <Save className="w-4 h-4" />}
          <span>{saved ? 'Saved!' : 'Save Settings'}</span>
        </button>
      </div>

      {/* Playback & Study Preferences */}
      <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-6 space-y-5">
        <h2 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
          <SettingsIcon className="w-4 h-4 text-purple-400" />
          <span>Playback & Study Preferences</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
          <div className="space-y-1.5">
            <label className="text-slate-300 font-medium">Default Playback Speed</label>
            <select
              value={settings.defaultPlaybackSpeed}
              onChange={(e) =>
                setSettings({ ...settings, defaultPlaybackSpeed: parseFloat(e.target.value) })
              }
              aria-label="Default Playback Speed"
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:border-purple-500"
            >
              {[0.5, 0.75, 1.0, 1.25, 1.5, 1.75, 2.0].map((s) => (
                <option key={s} value={s}>
                  {s}x
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-slate-300 font-medium">
              Completion Threshold ({settings.completionThresholdPercentage}%)
            </label>
            <input
              type="range"
              min="50"
              max="100"
              step="5"
              value={settings.completionThresholdPercentage}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  completionThresholdPercentage: parseInt(e.target.value, 10),
                })
              }
              aria-label="Completion Threshold"
              className="w-full accent-purple-500 cursor-pointer"
            />
            <p className="text-[11px] text-slate-500">
              Lessons are marked complete once watched coverage reaches this threshold.
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="text-slate-300 font-medium">Daily Goal (Minutes)</label>
            <input
              type="number"
              min="10"
              max="600"
              value={settings.dailyGoalMinutes}
              onChange={(e) =>
                setSettings({ ...settings, dailyGoalMinutes: parseInt(e.target.value, 10) || 60 })
              }
              aria-label="Daily Goal Minutes"
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:border-purple-500"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-slate-300 font-medium">Theme</label>
            <select
              value={settings.theme}
              onChange={(e) =>
                setSettings({ ...settings, theme: e.target.value as 'light' | 'dark' | 'system' })
              }
              aria-label="Theme"
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:border-purple-500"
            >
              <option value="dark">Dark Theme (Default)</option>
              <option value="light">Light Theme</option>
              <option value="system">System Preference</option>
            </select>
          </div>
        </div>
      </div>

      {/* Storage and Diagnostics */}
      <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-6 space-y-4">
        <h2 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
          <Database className="w-4 h-4 text-emerald-400" />
          <span>Storage & Diagnostics</span>
        </h2>

        <div className="p-4 rounded-lg bg-slate-950/70 border border-slate-800 space-y-2 text-xs">
          <div className="flex justify-between py-1 border-b border-slate-800/80">
            <span className="text-slate-400">Application Version</span>
            <span className="font-mono text-slate-200">{sysInfo?.version || '0.1.0'}</span>
          </div>
          <div className="flex justify-between py-1 border-b border-slate-800/80">
            <span className="text-slate-400">Electron Runtime</span>
            <span className="font-mono text-slate-200">{sysInfo?.electronVersion || 'N/A'}</span>
          </div>
          <div className="flex justify-between py-1 border-b border-slate-800/80">
            <span className="text-slate-400">Node Environment</span>
            <span className="font-mono text-slate-200">{sysInfo?.nodeVersion || 'N/A'}</span>
          </div>
          <div className="flex justify-between py-1 border-b border-slate-800/80">
            <span className="text-slate-400">OS Platform</span>
            <span className="font-mono text-slate-200">{sysInfo?.platform || 'N/A'}</span>
          </div>
          <div className="flex justify-between py-1">
            <span className="text-slate-400">User Data Path</span>
            <span className="font-mono text-slate-300 text-[11px] truncate max-w-sm">
              {sysInfo?.userDataPath || 'Electron AppData'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 text-[11px] text-slate-400">
          <ShieldCheck className="w-4 h-4 text-purple-400 shrink-0" />
          <span>
            Context isolation, secure preload, and strict protocol validation are enforced.
          </span>
        </div>
      </div>
    </div>
  )
}
