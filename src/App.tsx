import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ChristmasCanvas } from './components/ChristmasCanvas'
import { ControlDock } from './components/ControlDock'
import { PasswordGate } from './components/PasswordGate'
import { WishOverlay } from './components/WishOverlay'
import { WISHES } from './data/wishes'
import { audio } from './lib/audio'
import { SONGS } from './lib/music'
import type { WorldInteractionEvent } from './scene/ChristmasWorld'
import type { TreePhase } from './scene/buildChristmasTree'

// Câu chúc đầu tiên dành riêng cho em gái + 21 lời chúc dành cho gia đình, bạn bè và người yêu
const SISTER_FIRST_WISH = {
  id: 9001,
  category: 'family' as const,
  text: 'Chúc em gái một mùa Giáng Sinh thật an lành và hạnh phúc nhé! Mong em luôn vui vẻ, xinh đẹp, gặp thật nhiều may mắn và luôn được yêu thương. Chúc mọi điều tốt đẹp nhất sẽ đến với cô em gái đáng yêu của anh. Merry Christmas! ❤️🎄',
}

const CURATED_WISHES = [
  SISTER_FIRST_WISH,
  ...WISHES.filter((w) => w.category === 'family' || w.category === 'friends' || w.category === 'love'),
]

export default function App() {
  // Password Gate lock state (always starts locked on visit, no bypass)
  const [unlocked, setUnlocked] = useState(false)

  // Scene toggles
  const [snowEnabled, setSnowEnabled] = useState(true)
  const [fireworksEnabled, setFireworksEnabled] = useState(true)
  const [autoRotate, setAutoRotate] = useState(true)
  const [resetTrigger, setResetTrigger] = useState(0)
  const [treePhase, setTreePhase] = useState<TreePhase>('orbit')
  const [uiRevealed, setUiRevealed] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)

  // Music & Audio (auto-starts the exact moment the particles finish forming the Christmas tree)
  const [musicPlaying, setMusicPlaying] = useState(false)
  const [trackIndex, setTrackIndex] = useState(0)
  const [volume, setVolume] = useState(0.7)
  const [muted, setMuted] = useState(false)
  const [sfxEnabled, setSfxEnabled] = useState(true)
  const musicAutoStartedRef = useRef(false)

  // Wishes
  const [wishIndex, setWishIndex] = useState(0)

  // Toast & idle dim
  const [toastMsg, setToastMsg] = useState<string | null>(null)
  const [controlsDimmed, setControlsDimmed] = useState(false)

  const toastTimerRef = useRef<number | null>(null)
  const idleTimerRef = useRef<number | null>(null)

  const notify = useCallback((msg: string) => {
    setToastMsg(msg)
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2600)
  }, [])

  useEffect(() => {
    return audio.onTrackChange((idx) => setTrackIndex(idx))
  }, [])

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onFs)
    return () => document.removeEventListener('fullscreenchange', onFs)
  }, [])

  useEffect(() => {
    const resetIdle = () => {
      setControlsDimmed(false)
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current)
      idleTimerRef.current = window.setTimeout(() => setControlsDimmed(true), 7500)
    }
    resetIdle()
    window.addEventListener('pointermove', resetIdle, { passive: true })
    window.addEventListener('pointerdown', resetIdle, { passive: true })
    window.addEventListener('keydown', resetIdle)
    return () => {
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current)
      window.removeEventListener('pointermove', resetIdle)
      window.removeEventListener('pointerdown', resetIdle)
      window.removeEventListener('keydown', resetIdle)
    }
  }, [])

  // Audio handlers
  const handleToggleMusic = useCallback(() => {
    audio.unlock()
    const next = !musicPlaying
    setMusicPlaying(next)
    if (next && muted) {
      setMuted(false)
      audio.setEnabled(true)
    }
    audio.setMusicEnabled(next)
  }, [musicPlaying, muted])

  const handlePrevTrack = useCallback(() => {
    audio.unlock()
    audio.prevTrack()
    if (!musicPlaying) {
      setMusicPlaying(true)
      audio.setMusicEnabled(true)
    }
  }, [musicPlaying])

  const handleNextTrack = useCallback(() => {
    audio.unlock()
    audio.nextTrack()
    if (!musicPlaying) {
      setMusicPlaying(true)
      audio.setMusicEnabled(true)
    }
  }, [musicPlaying])

  const handleVolumeChange = useCallback(
    (v: number) => {
      audio.unlock()
      setVolume(v)
      audio.setVolume(v)
      if (v > 0 && muted) {
        setMuted(false)
        audio.setEnabled(true)
      }
    },
    [muted],
  )

  const handleToggleMute = useCallback(() => {
    audio.unlock()
    const nextMuted = !muted
    setMuted(nextMuted)
    audio.setEnabled(!nextMuted)
  }, [muted])

  const handleToggleSfx = useCallback(() => {
    audio.unlock()
    const next = !sfxEnabled
    setSfxEnabled(next)
    audio.setSfxEnabled(next)
    if (next) audio.play('chime')
  }, [sfxEnabled])

  // Wish & 3D interaction handlers
  const handleNextWish = useCallback(() => {
    audio.unlock()
    audio.play('chime', { pitch: 1174 })
    setWishIndex((i) => (i + 1) % CURATED_WISHES.length)
  }, [])

  const handleRandomWish = useCallback(() => {
    audio.unlock()
    audio.play('sparkleWave')
    setWishIndex((prev) => {
      let next = Math.floor(Math.random() * CURATED_WISHES.length)
      if (next === prev) next = (prev + 1) % CURATED_WISHES.length
      return next
    })
  }, [])

  const handleTreePhaseChange = useCallback((phase: TreePhase) => {
    setTreePhase(phase)
    if (phase === 'assembling' || phase === 'formed') {
      setUiRevealed(true)
    }
    if (phase === 'formed' && !musicAutoStartedRef.current) {
      musicAutoStartedRef.current = true
      audio.unlock()
      audio.setMusicEnabled(true)
      setMusicPlaying(true)
    }
  }, [])

  const handleInteract = useCallback(
    (ev: WorldInteractionEvent) => {
      if (ev.type === 'bell') {
        notify('Tiếng chuông Giáng sinh ngân vang!')
      } else if (ev.type === 'gift' && ev.opened) {
        setWishIndex((ev.id * 7 + 2) % CURATED_WISHES.length)
        notify(`Bạn vừa mở hộp quà 3D #${ev.id + 1}!`)
      }
    },
    [notify],
  )

  const handleToggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen()
      } else {
        await document.exitFullscreen()
      }
    } catch {
      notify('Trình duyệt không hỗ trợ toàn màn hình')
    }
  }, [notify])

  const handleResetCamera = useCallback(() => {
    audio.unlock()
    audio.play('click')
    setResetTrigger((n) => n + 1)
  }, [])

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#01040B]">
      {/* UNIFIED ULTRA 3D DARK CHRISTMAS WORLD (LOCKED HD MODE) */}
      <ChristmasCanvas
        unlocked={unlocked}
        snowEnabled={snowEnabled}
        fireworksEnabled={fireworksEnabled}
        autoRotate={autoRotate}
        resetTrigger={resetTrigger}
        onInteract={handleInteract}
        onTreePhaseChange={handleTreePhaseChange}
      />

      {/* ANIMATED 3D CHRISTMAS PASSWORD GATE (2512) */}
      <AnimatePresence>
        {!unlocked && (
          <PasswordGate
            onUnlocked={() => {
              // Giữ AudioContext đã mở quyền từ thao tác nhập pass, nhạc sẽ tự bật khi cây thông hình thành xong
              audio.unlock()
              setUnlocked(true)
            }}
          />
        )}
      </AnimatePresence>

      {/* RIGHT-SIDE EDITORIAL PANEL (Only mounted after unlock & during tree assembly) */}
      {unlocked && (
        <WishOverlay
          visible={uiRevealed}
          wish={CURATED_WISHES[wishIndex] ?? CURATED_WISHES[0]}
          treePhase={treePhase}
          onNextWish={handleNextWish}
          onRandomWish={handleRandomWish}
          onNotify={notify}
        />
      )}

      {/* BOTTOM MINIMAL DARK NAVY GLASSMORPHISM PILL BAR */}
      <AnimatePresence>
        {unlocked && uiRevealed && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.45, ease: [0.22, 1, 0.36, 1] }}
          >
            <ControlDock
              musicPlaying={musicPlaying}
              currentTrack={SONGS[trackIndex] ?? SONGS[0]}
              volume={volume}
              muted={muted}
              sfxEnabled={sfxEnabled}
              onToggleMusic={handleToggleMusic}
              onPrevTrack={handlePrevTrack}
              onNextTrack={handleNextTrack}
              onVolumeChange={handleVolumeChange}
              onToggleMute={handleToggleMute}
              onToggleSfx={handleToggleSfx}
              snowEnabled={snowEnabled}
              fireworksEnabled={fireworksEnabled}
              autoRotate={autoRotate}
              isFullscreen={isFullscreen}
              onToggleSnow={() => {
                audio.unlock()
                audio.play('click')
                setSnowEnabled((v) => !v)
              }}
              onToggleFireworks={() => {
                audio.unlock()
                audio.play('click')
                setFireworksEnabled((v) => !v)
              }}
              onToggleAutoRotate={() => {
                audio.unlock()
                audio.play('click')
                setAutoRotate((v) => !v)
              }}
              onToggleFullscreen={handleToggleFullscreen}
              onNextWish={handleNextWish}
              onResetCamera={handleResetCamera}
              dimmed={controlsDimmed}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* SUBTLE TOAST NOTIFICATION */}
      <AnimatePresence>
        {toastMsg && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            className="pointer-events-none fixed bottom-16 sm:bottom-18 left-1/2 z-40 -translate-x-1/2 whitespace-nowrap rounded-full border border-[#42DDF5]/40 bg-[#071329]/90 px-4 py-1.5 text-xs text-[#EAF5FF] shadow-lg backdrop-blur-md"
          >
            {toastMsg}
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  )
}
