import {
  Bell,
  BellOff,
  ChevronRight,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  SkipBack,
  SkipForward,
  Snowflake,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react'
import type { Song } from '../lib/music'

export interface ControlDockProps {
  musicPlaying: boolean
  currentTrack: Song
  volume: number
  muted: boolean
  sfxEnabled: boolean
  onToggleMusic: () => void
  onPrevTrack: () => void
  onNextTrack: () => void
  onVolumeChange: (v: number) => void
  onToggleMute: () => void
  onToggleSfx: () => void

  snowEnabled: boolean
  fireworksEnabled: boolean
  autoRotate: boolean
  isFullscreen: boolean
  onToggleSnow: () => void
  onToggleFireworks: () => void
  onToggleAutoRotate: () => void
  onToggleFullscreen: () => void
  onNextWish: () => void
  onResetCamera: () => void

  dimmed: boolean
}

export function ControlDock({
  musicPlaying,
  currentTrack,
  volume,
  muted,
  sfxEnabled,
  onToggleMusic,
  onPrevTrack,
  onNextTrack,
  onVolumeChange,
  onToggleMute,
  onToggleSfx,
  snowEnabled,
  fireworksEnabled,
  autoRotate,
  isFullscreen,
  onToggleSnow,
  onToggleFireworks,
  onToggleAutoRotate,
  onToggleFullscreen,
  onNextWish,
  onResetCamera,
  dimmed,
}: ControlDockProps) {
  return (
    <div
      className={`fixed inset-x-0 bottom-[max(0.55rem,env(safe-area-inset-bottom))] sm:bottom-4 z-30 flex justify-center px-2 sm:px-3 transition-opacity duration-500 ${
        dimmed ? 'opacity-45 hover:opacity-100' : 'opacity-100'
      }`}
    >
      <div className="glass-panel flex items-center justify-center gap-1 sm:gap-1.5 rounded-full px-2 py-1 sm:px-2.5 sm:py-1.5 max-w-full overflow-x-auto">
        {/* Auto Rotate */}
        <button
          type="button"
          onClick={onToggleAutoRotate}
          className={`glass-btn flex h-8 w-8 items-center justify-center rounded-full ${
            autoRotate ? 'glass-btn-active' : 'text-[#EAF8FF]/70'
          }`}
          title={autoRotate ? 'Tắt tự xoay cây thông' : 'Bật tự xoay cây thông'}
          aria-label="Tự xoay"
        >
          <RefreshCw className="h-3.5 w-3.5" />
        </button>

        {/* Music Controls Group */}
        <div className="flex items-center gap-1 border-x border-[#BCEBFF]/15 px-1.5">
          <button
            type="button"
            onClick={onPrevTrack}
            className="glass-btn hidden sm:flex h-7 w-7 items-center justify-center rounded-full text-[#EAF8FF]/80"
            title="Bài trước"
            aria-label="Bài nhạc trước"
          >
            <SkipBack className="h-3 w-3" />
          </button>

          <button
            type="button"
            onClick={onToggleMusic}
            className={`glass-btn flex h-8 w-8 items-center justify-center rounded-full ${
              musicPlaying ? 'glass-btn-active' : 'text-[#EAF8FF]'
            }`}
            title={musicPlaying ? `Đang phát: ${currentTrack.title} (nhấn để tạm dừng)` : 'Phát nhạc Giáng sinh'}
            aria-label={musicPlaying ? 'Tạm dừng nhạc' : 'Phát nhạc Giáng sinh'}
          >
            {musicPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 translate-x-[0.5px]" />}
          </button>

          <button
            type="button"
            onClick={onNextTrack}
            className="glass-btn hidden sm:flex h-7 w-7 items-center justify-center rounded-full text-[#EAF8FF]/80"
            title="Bài tiếp theo"
            aria-label="Bài nhạc tiếp theo"
          >
            <SkipForward className="h-3 w-3" />
          </button>

          {musicPlaying && (
            <span className="hidden md:flex h-3.5 items-end gap-[2px] px-1" aria-hidden="true" title={currentTrack.title}>
              <span className="eq-bar-1 h-full w-[2.5px] rounded-full bg-[#BCEBFF]" />
              <span className="eq-bar-2 h-full w-[2.5px] rounded-full bg-[#EAF8FF]" />
              <span className="eq-bar-3 h-full w-[2.5px] rounded-full bg-[#71DFFF]" />
            </span>
          )}

          <button
            type="button"
            onClick={onToggleMute}
            className="flex h-7 w-7 items-center justify-center rounded-full text-[#EAF8FF]/80 hover:text-[#BCEBFF] transition-colors"
            title={muted ? 'Bật âm thanh' : 'Tắt tiếng'}
            aria-label={muted ? 'Bật âm thanh' : 'Tắt tiếng'}
          >
            {muted || volume === 0 ? <VolumeX className="h-3.5 w-3.5 text-rose-300" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>

          <input
            type="range"
            min={0}
            max={100}
            value={muted ? 0 : Math.round(volume * 100)}
            onChange={(e) => onVolumeChange(Number(e.target.value) / 100)}
            aria-label="Âm lượng"
            className="glass-range hidden md:block w-14 cursor-pointer"
          />

          <button
            type="button"
            onClick={onToggleSfx}
            className={`hidden sm:flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
              sfxEnabled ? 'text-[#BCEBFF] hover:text-[#EAF8FF]' : 'text-[#EAF8FF]/35'
            }`}
            title={sfxEnabled ? 'Tắt hiệu ứng âm thanh' : 'Bật hiệu ứng âm thanh'}
            aria-label="Bật hoặc tắt hiệu ứng âm thanh"
          >
            {sfxEnabled ? <Bell className="h-3.5 w-3.5" /> : <BellOff className="h-3.5 w-3.5" />}
          </button>
        </div>

        {/* Snow */}
        <button
          type="button"
          onClick={onToggleSnow}
          className={`glass-btn flex h-8 w-8 items-center justify-center rounded-full ${
            snowEnabled ? 'glass-btn-active' : 'text-[#EAF8FF]/70'
          }`}
          title={snowEnabled ? 'Tắt tuyết rơi' : 'Bật tuyết rơi'}
          aria-label="Bật hoặc tắt tuyết rơi"
        >
          <Snowflake className="h-4 w-4" />
        </button>

        {/* Fireworks */}
        <button
          type="button"
          onClick={onToggleFireworks}
          className={`glass-btn flex h-8 w-8 items-center justify-center rounded-full ${
            fireworksEnabled ? 'glass-btn-active' : 'text-[#EAF8FF]/70'
          }`}
          title={fireworksEnabled ? 'Tắt pháo hoa nền' : 'Bật pháo hoa nền'}
          aria-label="Bật hoặc tắt pháo hoa"
        >
          <Sparkles className="h-4 w-4" />
        </button>

        {/* Next Wish */}
        <button
          type="button"
          onClick={onNextWish}
          className="glass-btn flex h-8 w-8 items-center justify-center rounded-full text-[#EAF8FF]/85"
          title="Chuyển lời chúc"
          aria-label="Lời chúc tiếp theo"
        >
          <ChevronRight className="h-4 w-4" />
        </button>

        {/* Reset Camera */}
        <button
          type="button"
          onClick={onResetCamera}
          className="glass-btn flex h-8 w-8 items-center justify-center rounded-full text-[#EAF8FF]/85"
          title="Đặt lại góc nhìn camera"
          aria-label="Đặt lại góc nhìn camera"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>

        {/* Fullscreen */}
        <button
          type="button"
          onClick={onToggleFullscreen}
          className="glass-btn flex h-8 w-8 items-center justify-center rounded-full text-[#EAF8FF]/85"
          title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
          aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
        >
          {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
        </button>
      </div>
    </div>
  )
}
