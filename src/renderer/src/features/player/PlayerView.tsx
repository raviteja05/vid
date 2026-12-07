import React, { useEffect, useRef, useState, useCallback } from 'react'
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  FastForward,
  SkipBack,
  SkipForward,
  CheckCircle2,
  Circle,
  Folder,
  AlertTriangle,
  ExternalLink,
  BookOpen,
  ChevronRight,
  ChevronDown,
} from 'lucide-react'
import { useNavigationStore } from '../../stores/navigationStore'
import { buildMediaUrl } from '@shared/contracts'
import type { CourseDetails, CourseSectionDetail, Lesson } from '@shared/types'
import { PdfReaderView } from './PdfReaderView'

type PlayerLesson = Lesson & { completed?: boolean; progressPercentage?: number }

export const PlayerView: React.FC = () => {
  const selectedCourseId = useNavigationStore((s) => s.selectedCourseId)
  const selectedLessonId = useNavigationStore((s) => s.selectedLessonId)
  const openPlayer = useNavigationStore((s) => s.openPlayer)
  const setCurrentTab = useNavigationStore((s) => s.setCurrentTab)

  const [courseDetails, setCourseDetails] = useState<CourseDetails | null>(null)
  const [coursesList, setCoursesList] = useState<Array<{ id: string; title: string; totalLessons: number }>>([])
  const [activeLesson, setActiveLesson] = useState<PlayerLesson | null>(null)
  const [allLessons, setAllLessons] = useState<PlayerLesson[]>([])

  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [playbackSpeed, setPlaybackSpeed] = useState(1.0)
  const [volume, setVolume] = useState(1.0)
  const [isMuted, setIsMuted] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [videoError, setVideoError] = useState<string | null>(null)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({})

  const videoRef = useRef<HTMLVideoElement | null>(null)
  const playerContainerRef = useRef<HTMLDivElement | null>(null)
  const lastFlushedTimeRef = useRef<number>(0)
  const activeLessonRef = useRef<PlayerLesson | null>(null)
  activeLessonRef.current = activeLesson

  const markLessonCompleted = useCallback((lessonId: string) => {
    setAllLessons((lessons) =>
      lessons.map((lesson) => (lesson.id === lessonId ? { ...lesson, completed: true } : lesson))
    )
    setActiveLesson((lesson) =>
      lesson?.id === lessonId ? { ...lesson, completed: true } : lesson
    )
    setCourseDetails((details) => {
      if (!details) return details

      const updateSections = (
        sections: CourseSectionDetail[]
      ): { sections: CourseSectionDetail[]; completedLessons: number } => {
        let completedLessons = 0
        const updatedSections = sections.map((section) => {
          const lessons = section.lessons.map((lesson) => {
            const updatedLesson =
              lesson.id === lessonId ? { ...lesson, completed: true } : lesson
            if (updatedLesson.completed) completedLessons += 1
            return updatedLesson
          })
          const subsections = updateSections(section.subsections)
          completedLessons += subsections.completedLessons
          return { ...section, lessons, subsections: subsections.sections }
        })

        return { sections: updatedSections, completedLessons }
      }

      const updated = updateSections(details.sections)
      const totalLessons = details.progressSummary.totalLessons
      const completionPercentage =
        totalLessons > 0
          ? Math.round((updated.completedLessons / totalLessons) * 100)
          : 0

      return {
        ...details,
        course: { ...details.course, completedLessons: updated.completedLessons },
        sections: updated.sections,
        progressSummary: {
          ...details.progressSummary,
          completedLessons: updated.completedLessons,
          completionPercentage,
        },
      }
    })
  }, [])

  // Load course details or fallback course list
  useEffect(() => {
    async function init() {
      if (selectedCourseId) {
        try {
          const res = await window.api.course.getCourseDetails(selectedCourseId)
          if (res.success && res.data) {
            setCourseDetails(res.data)

            // Flatten all playable lessons in order
            const flat: PlayerLesson[] = []
            const extractLessons = (sections: CourseSectionDetail[]) => {
              for (const s of sections) {
                flat.push(...s.lessons)
                extractLessons(s.subsections)
              }
            }
            extractLessons(res.data.sections)
            setAllLessons(flat)

            // Select lesson
            if (selectedLessonId) {
              const matched = flat.find((l) => l.id === selectedLessonId)
              if (matched) setActiveLesson(matched)
              else if (flat.length > 0) setActiveLesson(flat[0])
            } else if (flat.length > 0) {
              setActiveLesson(flat[0])
            }

            // Expand all sections by default
            const expanded: Record<string, boolean> = {}
            for (const s of res.data.sections) {
              expanded[s.id] = true
            }
            setExpandedSections(expanded)
          }
        } catch (err) {
          console.error('Failed to load course details for player:', err)
        }
      } else {
        // Fetch course list so user can choose
        try {
          const res = await window.api.course.listCourses()
          if (res.success && res.data) {
            setCoursesList(res.data)
          }
        } catch (err) {
          console.error('Failed to list courses:', err)
        }
      }
    }

    init()
  }, [selectedCourseId, selectedLessonId])

  // Progress flushing logic
  const flushProgress = useCallback(
    async (completed = false) => {
      const lesson = activeLessonRef.current
      const video = videoRef.current
      if (!lesson || !video || !selectedCourseId) return

      const curr = video.currentTime
      const last = lastFlushedTimeRef.current
      const delta = Math.max(0, curr - last)

      if (delta > 0.5 || completed) {
        try {
          const result = await window.api.lesson.saveProgress({
            courseId: selectedCourseId,
            lessonId: lesson.id,
            lastPositionSeconds: curr,
            watchedDeltaSeconds: Math.round(delta * 10) / 10,
            interval: {
              startSeconds: Math.round(last * 10) / 10,
              endSeconds: Math.round(curr * 10) / 10,
            },
            completed,
          })
          if (!result.success) {
            console.error('Failed to flush progress:', result.error?.message ?? 'Save was rejected')
            return
          }
          lastFlushedTimeRef.current = curr
          if (completed) markLessonCompleted(lesson.id)
        } catch (err) {
          console.error('Failed to flush progress:', err)
        }
      }
    },
    [markLessonCompleted, selectedCourseId]
  )

  // Flush on unmount or beforeunload
  useEffect(() => {
    const handleBeforeUnload = () => {
      flushProgress()
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload)
      flushProgress()
    }
  }, [flushProgress])

  // Periodic flush every 5 seconds during playback
  useEffect(() => {
    if (!isPlaying) return

    const interval = setInterval(() => {
      flushProgress()
    }, 5000)

    return () => clearInterval(interval)
  }, [isPlaying, flushProgress])

  // Load saved position on lesson change
  useEffect(() => {
    if (!activeLesson) return

    setVideoError(null)
    setIsPlaying(false)
    setCurrentTime(0)
    lastFlushedTimeRef.current = 0

    // Fetch existing progress
    window.api.lesson.getProgress(activeLesson.id).then((res) => {
      if (res.success && res.data && videoRef.current) {
        const savedPos = res.data.lastPositionSeconds || 0
        // Restore position if within valid range
        if (savedPos > 0 && (!activeLesson.durationSeconds || savedPos < activeLesson.durationSeconds - 5)) {
          videoRef.current.currentTime = savedPos
          setCurrentTime(savedPos)
          lastFlushedTimeRef.current = savedPos
        }
      }
    })
  }, [activeLesson?.id])

  // Video event handlers
  const handleTimeUpdate = () => {
    if (videoRef.current) {
      setCurrentTime(videoRef.current.currentTime)
    }
  }

  const handleLoadedMetadata = () => {
    if (videoRef.current) {
      setDuration(videoRef.current.duration)
      videoRef.current.playbackRate = playbackSpeed
    }
  }

  const handleEnded = () => {
    setIsPlaying(false)
    flushProgress(true) // Mark complete on natural finish

    // Auto-advance to next lesson if available
    handleNextLesson()
  }

  const handleVideoError = () => {
    setVideoError(
      'Chromium cannot decode this video format/codec natively. You can open and watch this video in your default OS media player.'
    )
    setIsPlaying(false)
  }

  // Playback controls
  const togglePlay = () => {
    if (!videoRef.current) return
    if (isPlaying) {
      videoRef.current.pause()
      setIsPlaying(false)
      flushProgress()
    } else {
      videoRef.current.play().then(() => setIsPlaying(true)).catch((e) => {
        console.warn('Playback play request failed:', e)
      })
    }
  }

  const handleSeek = (newTime: number) => {
    if (!videoRef.current) return
    flushProgress() // Flush prior segment before jumping
    videoRef.current.currentTime = newTime
    setCurrentTime(newTime)
    lastFlushedTimeRef.current = newTime
  }

  const handleSpeedChange = (speed: number) => {
    setPlaybackSpeed(speed)
    if (videoRef.current) {
      videoRef.current.playbackRate = speed
    }
  }

  const handleVolumeChange = (newVol: number) => {
    setVolume(newVol)
    setIsMuted(newVol === 0)
    if (videoRef.current) {
      videoRef.current.volume = newVol
      videoRef.current.muted = newVol === 0
    }
  }

  const toggleMute = () => {
    if (!videoRef.current) return
    const nextMuted = !isMuted
    setIsMuted(nextMuted)
    videoRef.current.muted = nextMuted
  }

  const toggleFullscreen = async () => {
    const playerContainer = playerContainerRef.current
    if (!playerContainer) return

    if (isFullscreen) {
      if (document.fullscreenElement === playerContainer) {
        try {
          await document.exitFullscreen()
        } catch (err) {
          console.error('Failed to exit player fullscreen:', err)
        }
      } else {
        setIsFullscreen(false)
      }
      return
    }

    setIsFullscreen(true)
    if (typeof playerContainer.requestFullscreen !== 'function') return

    try {
      await playerContainer.requestFullscreen()
    } catch (err) {
      console.error('Failed to toggle player fullscreen:', err)
    }
  }

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(document.fullscreenElement === playerContainerRef.current)
    }

    document.addEventListener('fullscreenchange', handleFullscreenChange)
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange)
  }, [])

  const handlePrevLesson = () => {
    if (!activeLesson || allLessons.length <= 1) return
    const currentIndex = allLessons.findIndex((l) => l.id === activeLesson.id)
    if (currentIndex > 0) {
      flushProgress()
      setActiveLesson(allLessons[currentIndex - 1])
    }
  }

  const handleNextLesson = () => {
    if (!activeLesson || allLessons.length <= 1) return
    const currentIndex = allLessons.findIndex((l) => l.id === activeLesson.id)
    if (currentIndex < allLessons.length - 1) {
      flushProgress()
      setActiveLesson(allLessons[currentIndex + 1])
    }
  }

  const handleOpenExternal = () => {
    if (!courseDetails || !activeLesson) return
    const sep = courseDetails.course.rootPath.includes('\\') ? '\\' : '/'
    const fullPath = `${courseDetails.course.rootPath}${sep}${activeLesson.relativePath.replace(/[\\/]/g, sep)}`
    window.api.app.openExternal(fullPath)
  }

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore keystrokes inside input or textarea
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) return

      switch (e.key.toLowerCase()) {
        case ' ':
        case 'k':
          e.preventDefault()
          togglePlay()
          break
        case 'arrowleft':
        case 'j':
          e.preventDefault()
          handleSeek(Math.max(0, currentTime - 5))
          break
        case 'arrowright':
        case 'l':
          e.preventDefault()
          handleSeek(Math.min(duration, currentTime + 5))
          break
        case 'arrowup':
          e.preventDefault()
          handleVolumeChange(Math.min(1, volume + 0.1))
          break
        case 'arrowdown':
          e.preventDefault()
          handleVolumeChange(Math.max(0, volume - 0.1))
          break
        case 'm':
          e.preventDefault()
          toggleMute()
          break
        case 'f':
          e.preventDefault()
          toggleFullscreen()
          break
        case 'n':
          e.preventDefault()
          handleNextLesson()
          break
        case 'p':
          e.preventDefault()
          handlePrevLesson()
          break
        case 'escape':
          if (isFullscreen && document.fullscreenElement !== playerContainerRef.current) {
            setIsFullscreen(false)
          }
          break
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [currentTime, duration, volume, isMuted, isPlaying, isFullscreen, activeLesson, allLessons])

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60)
    const s = Math.floor(secs % 60)
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
  }

  // If no course selected, offer courses picker
  if (!selectedCourseId) {
    return (
      <div className="max-w-4xl mx-auto p-12 text-center space-y-4">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-purple-500/10 border border-purple-500/20 text-purple-400 flex items-center justify-center">
          <BookOpen className="w-8 h-8" />
        </div>
        <h2 className="text-lg font-bold text-white">Select a Course to Start Learning</h2>
        <p className="text-xs text-slate-400 max-w-md mx-auto">
          Choose any course from your imported library to resume playback right where you left off.
        </p>

        {coursesList.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl mx-auto pt-4 text-left">
            {coursesList.map((c) => (
              <button
                key={c.id}
                onClick={() => openPlayer(c.id)}
                className="p-4 rounded-xl bg-slate-900 border border-slate-800 hover:border-purple-500/50 flex flex-col justify-between transition-all group"
              >
                <h4 className="text-xs font-bold text-white group-hover:text-purple-300 truncate">
                  {c.title}
                </h4>
                <span className="text-[11px] text-slate-400 mt-2">{c.totalLessons} lessons</span>
              </button>
            ))}
          </div>
        ) : (
          <button
            onClick={() => setCurrentTab('courses')}
            className="px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold shadow-lg shadow-purple-600/30 transition-all"
          >
            Import a Course
          </button>
        )}
      </div>
    )
  }

  // If this is a PDF Book, delegate to modern distraction-free PDF Reader View
  if (courseDetails?.course.courseType === 'BOOK') {
    return (
      <PdfReaderView
        courseDetails={courseDetails}
        initialLessonId={selectedLessonId}
        onBack={() => setCurrentTab('courses')}
        onLessonCompleted={markLessonCompleted}
      />
    )
  }

  const mediaUrl =
    selectedCourseId && activeLesson
      ? buildMediaUrl(selectedCourseId, activeLesson.relativePath)
      : undefined

  return (
    <div className="h-full flex flex-col lg:flex-row gap-6 max-w-7xl mx-auto select-none">
      {/* Main Player Stage & Details */}
      <div className="flex-1 flex flex-col space-y-4 min-w-0">
        {/* HTML5 Video Stage */}
        <div
          ref={playerContainerRef}
          className={`player-stage relative aspect-video w-full rounded-2xl bg-black border border-slate-800 overflow-hidden shadow-2xl flex flex-col justify-end group${isFullscreen ? ' player-stage--fullscreen' : ''}`}
        >
          {activeLesson && mediaUrl ? (
            <video
              ref={videoRef}
              src={mediaUrl}
              onTimeUpdate={handleTimeUpdate}
              onLoadedMetadata={handleLoadedMetadata}
              onEnded={handleEnded}
              onError={handleVideoError}
              onClick={togglePlay}
              className="w-full h-full object-contain cursor-pointer"
            />
          ) : (
            <div className="flex-1 flex items-center justify-center text-xs text-slate-500">
              No lesson selected
            </div>
          )}

          {/* Video Error Fallback Banner */}
          {videoError && (
            <div className="absolute inset-0 bg-slate-950/90 backdrop-blur flex flex-col items-center justify-center p-6 text-center space-y-3 z-30">
              <AlertTriangle className="w-12 h-12 text-amber-400" />
              <div className="space-y-1 max-w-md">
                <h3 className="text-sm font-bold text-white">Playback Unsupported</h3>
                <p className="text-xs text-slate-300 leading-relaxed">{videoError}</p>
              </div>
              <button
                onClick={handleOpenExternal}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold shadow-lg shadow-purple-600/30 transition-all"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Open in External Media Player</span>
              </button>
            </div>
          )}

          {/* Bottom Floating Controls Overlay */}
          <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-slate-950 via-slate-950/80 to-transparent p-4 flex flex-col gap-2 transition-opacity duration-200 group-hover:opacity-100 opacity-95">
            {/* Seek bar */}
            <div
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect()
                const clickPos = (e.clientX - rect.left) / rect.width
                handleSeek(clickPos * (duration || 1))
              }}
              className="w-full h-2 bg-slate-800/80 hover:h-2.5 rounded-full cursor-pointer overflow-hidden transition-all relative"
            >
              <div
                className="h-full bg-purple-600 rounded-full"
                style={{ width: `${duration > 0 ? (currentTime / duration) * 100 : 0}%` }}
              />
            </div>

            {/* Controls Row */}
            <div className="flex items-center justify-between text-xs text-slate-200 pt-1">
              <div className="flex items-center gap-3">
                <button
                  onClick={handlePrevLesson}
                  title="Previous Lesson (P)"
                  className="hover:text-purple-400 transition-colors p-1"
                >
                  <SkipBack className="w-4 h-4" />
                </button>

                <button
                  onClick={togglePlay}
                  title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
                  className="p-1.5 rounded-full bg-purple-600 hover:bg-purple-500 text-white transition-all shadow"
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                </button>

                <button
                  onClick={handleNextLesson}
                  title="Next Lesson (N)"
                  className="hover:text-purple-400 transition-colors p-1"
                >
                  <SkipForward className="w-4 h-4" />
                </button>

                {/* Volume slider */}
                <div className="flex items-center gap-1.5 pl-2">
                  <button onClick={toggleMute} className="hover:text-white transition-colors">
                    {isMuted || volume === 0 ? (
                      <VolumeX className="w-4 h-4 text-slate-400" />
                    ) : (
                      <Volume2 className="w-4 h-4" />
                    )}
                  </button>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={isMuted ? 0 : volume}
                    onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
                    className="w-16 h-1 accent-purple-500 cursor-pointer"
                  />
                </div>

                <span className="text-[11px] text-slate-400 font-mono pl-2">
                  {formatTime(currentTime)} / {formatTime(duration)}
                </span>
              </div>

              <div className="flex items-center gap-3">
                {/* Speed selector */}
                <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 rounded px-2 py-0.5">
                  <FastForward className="w-3 h-3 text-purple-400" />
                  <select
                    value={playbackSpeed}
                    onChange={(e) => handleSpeedChange(parseFloat(e.target.value))}
                    aria-label="Playback Speed"
                    className="bg-transparent text-[11px] text-slate-300 focus:outline-none cursor-pointer"
                  >
                    {[0.5, 0.75, 1.0, 1.25, 1.5, 1.75, 2.0].map((s) => (
                      <option key={s} value={s} className="bg-slate-900 text-slate-200">
                        {s}x
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  onClick={toggleFullscreen}
                  title={isFullscreen ? 'Exit Fullscreen (F)' : 'Fullscreen (F)'}
                  aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                  className="rounded-lg bg-slate-950/80 p-2 text-white hover:bg-purple-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-purple-400 transition-colors"
                >
                  {isFullscreen ? <Minimize className="w-5 h-5" /> : <Maximize className="w-5 h-5" />}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Lesson Information Banner */}
        <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-4 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-purple-400 font-semibold uppercase tracking-wider">
              {courseDetails?.course.title}
            </span>
            <button
              onClick={() => void flushProgress(true)}
              disabled={activeLesson?.completed}
              aria-label={activeLesson?.completed ? 'Lesson completed' : 'Mark as Complete'}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 hover:bg-emerald-500 hover:text-white text-xs font-medium transition-all disabled:cursor-default disabled:hover:bg-emerald-500/10"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{activeLesson?.completed ? 'Completed' : 'Mark as Complete'}</span>
            </button>
          </div>
          <h2 className="text-base font-bold text-white">{activeLesson?.title || 'No Lesson'}</h2>
          <p className="text-xs text-slate-500 font-mono">{activeLesson?.relativePath}</p>
        </div>
      </div>

      {/* Curriculum Sidebar */}
      <div className="w-full lg:w-80 rounded-2xl bg-slate-900/80 border border-slate-800 flex flex-col h-[650px] shrink-0">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-white">Course Content</h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {allLessons.length} lessons • {courseDetails?.sections.length} sections
            </p>
          </div>
        </div>

        {/* Scrollable sections list */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {courseDetails?.sections.map((sec) => {
            const isExpanded = expandedSections[sec.id] ?? true
            return (
              <div key={sec.id} className="rounded-xl border border-slate-800/80 bg-slate-950/40 overflow-hidden">
                <button
                  onClick={() =>
                    setExpandedSections((prev) => ({ ...prev, [sec.id]: !isExpanded }))
                  }
                  className="w-full p-2.5 flex items-center justify-between bg-slate-900 hover:bg-slate-850 text-left text-xs transition-colors"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {isExpanded ? (
                      <ChevronDown className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    )}
                    <span className="font-semibold text-slate-200 truncate">{sec.name}</span>
                  </div>
                  <span className="text-[10px] text-slate-500 shrink-0">{sec.lessons.length}</span>
                </button>

                {isExpanded && (
                  <div className="divide-y divide-slate-900">
                    {sec.lessons.map((lesson) => {
                      const isActive = activeLesson?.id === lesson.id
                      return (
                        <button
                          key={lesson.id}
                          onClick={() => {
                            flushProgress()
                            setActiveLesson(lesson)
                          }}
                          className={`w-full p-2.5 flex items-center justify-between text-left transition-colors ${
                            isActive
                              ? 'bg-purple-600/20 text-purple-300 font-semibold'
                              : 'hover:bg-slate-900/60 text-slate-400'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {lesson.completed ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            ) : (
                              <Circle className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                            )}
                            <span className="text-xs truncate">{lesson.title}</span>
                          </div>
                          <span className="text-[10px] text-slate-500 font-mono ml-2 shrink-0">
                            {formatTime(lesson.durationSeconds || 0)}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
