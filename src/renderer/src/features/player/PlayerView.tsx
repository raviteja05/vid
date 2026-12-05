import React, { useState } from 'react'
import { Play, Pause, Volume2, Maximize, FastForward, Bookmark, FileText } from 'lucide-react'

export const PlayerView: React.FC = () => {
  const [isPlaying, setIsPlaying] = useState(false)
  const [speed, setSpeed] = useState(1.0)
  const [activeTab, setActiveTab] = useState<'curriculum' | 'notes'>('curriculum')

  const speeds = [0.5, 0.75, 1.0, 1.25, 1.5, 1.75, 2.0]

  return (
    <div className="h-full flex flex-col lg:flex-row gap-6 max-w-7xl mx-auto">
      {/* Main Player Area */}
      <div className="flex-1 flex flex-col space-y-4">
        {/* Video Canvas Stage */}
        <div className="relative aspect-video w-full rounded-2xl bg-black border border-slate-800 flex flex-col items-center justify-center overflow-hidden shadow-2xl group">
          <div className="text-center space-y-2 p-6 select-none">
            <div className="w-16 h-16 mx-auto rounded-full bg-purple-600/20 border border-purple-500/30 flex items-center justify-center text-purple-400">
              <Play className="w-7 h-7 ml-1" />
            </div>
            <h3 className="text-sm font-semibold text-slate-200">Video Player</h3>
            <p className="text-xs text-slate-500 max-w-sm">
              Select a lesson from an imported course to begin playback. Progress will persist
              automatically every 5 seconds.
            </p>
          </div>

          {/* Player Controls Bar */}
          <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-slate-950 via-slate-950/80 to-transparent p-4 flex flex-col gap-2">
            {/* Progress track stub */}
            <div className="w-full h-1.5 bg-slate-800 rounded-full cursor-pointer overflow-hidden relative group/bar">
              <div className="h-full bg-purple-600 w-1/4 rounded-full relative">
                <div className="absolute right-0 top-1/2 -translate-y-1/2 w-3 h-3 bg-white rounded-full opacity-0 group-hover/bar:opacity-100 shadow" />
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-slate-300">
              <div className="flex items-center gap-4">
                <button
                  onClick={() => setIsPlaying(!isPlaying)}
                  className="hover:text-white transition-colors"
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                </button>
                <div className="flex items-center gap-1.5">
                  <Volume2 className="w-4 h-4" />
                  <span className="text-[11px] text-slate-400">100%</span>
                </div>
                <span className="text-[11px] text-slate-400 font-mono">00:00 / 00:00</span>
              </div>

              <div className="flex items-center gap-3">
                {/* Speed selector */}
                <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 rounded px-2 py-0.5">
                  <FastForward className="w-3 h-3 text-slate-400" />
                  <select
                    value={speed}
                    onChange={(e) => setSpeed(parseFloat(e.target.value))}
                    aria-label="Playback Speed"
                    className="bg-transparent text-[11px] text-slate-300 focus:outline-none cursor-pointer"
                  >
                    {speeds.map((s) => (
                      <option key={s} value={s} className="bg-slate-900 text-slate-200">
                        {s}x
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  aria-label="Fullscreen"
                  className="hover:text-white transition-colors p-1"
                >
                  <Maximize className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Tabbed details: Notes & Bookmarks */}
        <div className="flex-1 rounded-xl bg-slate-900/60 border border-slate-800 p-4 space-y-3">
          <div className="flex items-center gap-4 border-b border-slate-800 pb-2 text-xs font-medium">
            <button
              onClick={() => setActiveTab('curriculum')}
              className={`flex items-center gap-2 pb-1.5 border-b-2 transition-colors ${
                activeTab === 'curriculum'
                  ? 'border-purple-500 text-purple-400 font-semibold'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Overview</span>
            </button>
            <button
              onClick={() => setActiveTab('notes')}
              className={`flex items-center gap-2 pb-1.5 border-b-2 transition-colors ${
                activeTab === 'notes'
                  ? 'border-purple-500 text-purple-400 font-semibold'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span>Notes & Bookmarks</span>
            </button>
          </div>

          <div className="text-xs text-slate-400 py-4">
            {activeTab === 'curriculum' ? (
              <p>No active lesson selected. Open a course to see lesson details.</p>
            ) : (
              <p>Timestamped notes will appear here during playback.</p>
            )}
          </div>
        </div>
      </div>

      {/* Curriculum Sidebar */}
      <div className="w-full lg:w-80 rounded-2xl bg-slate-900/80 border border-slate-800 flex flex-col h-[600px]">
        <div className="p-4 border-b border-slate-800">
          <h2 className="text-sm font-bold text-white">Course Content</h2>
          <p className="text-[11px] text-slate-400 mt-0.5">0 sections • 0 lessons</p>
        </div>
        <div className="flex-1 p-6 flex flex-col items-center justify-center text-center text-xs text-slate-500 space-y-2">
          <p>No course selected</p>
          <p className="text-[11px] text-slate-600">
            Lessons and nested sections will be displayed here.
          </p>
        </div>
      </div>
    </div>
  )
}
