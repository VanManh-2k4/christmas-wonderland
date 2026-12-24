import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, ChevronRight, Hand, Share2, Shuffle } from 'lucide-react'
import type { Wish } from '../data/wishes'
import { shareLink, siteUrl } from '../lib/share'
import type { TreePhase } from '../scene/buildChristmasTree'

export interface WishOverlayProps {
  visible: boolean
  wish: Wish
  treePhase: TreePhase
  onNextWish: () => void
  onRandomWish: () => void
  onNotify: (msg: string) => void
}

const TITLE_TEXT = 'Merry Christmas'
const SUBTITLE_TEXT = 'Giáng Sinh An Lành!'

function PlayfulRunningText({ phase }: { phase: TreePhase }) {
  const words =
    phase === 'assembling'
      ? ['Xoay', 'xoay...', 'gom', 'hạt', 'lại', 'nào!', 'Cây', 'thông', 'Noel', 'sắp', 'hiện', 'hình', 'rồi', 'đây~', '✦']
      : ['Ú', 'òa!', 'Hàng', 'vạn', 'hạt', 'phép', 'thuật', 'đang', 'nhảy', 'múa', 'khắp', 'bầu', 'trời', 'đêm', 'Noel~', '✦']

  return (
    <div className="relative w-full overflow-hidden py-1.5" aria-live="polite">
      <div className="playful-marquee-track items-center gap-2">
        {[0, 1].map((dup) => (
          <span key={dup} className="inline-flex items-center gap-1.5 pr-8">
            {words.map((w, idx) => (
              <span
                key={`${dup}-${idx}`}
                className="playful-hop font-playful text-base sm:text-lg font-semibold text-[#75C9FF] drop-shadow-[0_2px_12px_rgba(1,4,11,0.95)]"
                style={{ animationDelay: `${(idx % 6) * 0.11}s` }}
              >
                {w}
              </span>
            ))}
          </span>
        ))}
      </div>
    </div>
  )
}

/** Splits text into visual grapheme clusters so multi-codepoint emoji like ❤️ stay intact. */
function splitGraphemes(str: string): string[] {
  const IntlWithSeg = Intl as unknown as {
    Segmenter?: new (locale: string, opts: { granularity: 'grapheme' }) => {
      segment: (input: string) => Iterable<{ segment: string }>
    }
  }
  if (typeof IntlWithSeg.Segmenter === 'function') {
    const seg = new IntlWithSeg.Segmenter('vi', { granularity: 'grapheme' })
    return Array.from(seg.segment(str), (s) => s.segment)
  }
  return Array.from(str)
}

/** Renders characters one-by-one grouped by word (whitespace-nowrap) so words never break mid-word. */
function PlayfulChars({
  text,
  visibleCount,
  isTitle = false,
  showCursor = false,
}: {
  text: string
  visibleCount: number
  isTitle?: boolean
  showCursor?: boolean
}) {
  const words = text.split(' ')
  let globalIdx = 0

  return (
    <>
      {words.map((word, wIdx) => {
        const wordStart = globalIdx
        const chars = splitGraphemes(word)
        globalIdx += chars.length + (wIdx < words.length - 1 ? 1 : 0)

        if (visibleCount <= wordStart) return null
        const shownCount = Math.min(chars.length, visibleCount - wordStart)

        return (
          <span key={wIdx}>
            <span className="inline-block whitespace-nowrap">
              {chars.slice(0, shownCount).map((ch, cIdx) => {
                const absIdx = wordStart + cIdx
                const tilt = absIdx % 2 === 0 ? -2.5 : 2.5
                return (
                  <span
                    key={cIdx}
                    className={`char-pop ${isTitle ? 'playful-wiggle' : ''}`}
                    style={{
                      rotate: `${tilt}deg`,
                      animationDelay: isTitle ? `${(absIdx % 7) * 0.12}s` : '0s',
                    }}
                  >
                    {ch}
                  </span>
                )
              })}
            </span>
            {wIdx < words.length - 1 && visibleCount > wordStart + chars.length ? ' ' : ''}
          </span>
        )
      })}
      {showCursor && (
        <span className="ml-0.5 inline-block animate-pulse text-[#42DDF5]" aria-hidden="true">
          ✦
        </span>
      )}
    </>
  )
}

export function WishOverlay({
  visible,
  wish,
  treePhase,
  onNextWish,
  onRandomWish,
  onNotify,
}: WishOverlayProps) {
  const [copiedRecently, setCopiedRecently] = useState(false)
  const [glowPulse, setGlowPulse] = useState(false)

  // Continuous character-by-character counter from "Merry Christmas" -> "Giáng Sinh An Lành!" -> full wish
  const titleChars = splitGraphemes(TITLE_TEXT).length
  const subChars = splitGraphemes(SUBTITLE_TEXT).length
  const wishChars = splitGraphemes(wish.text).length
  const totalChars = titleChars + subChars + wishChars

  const [typedCount, setTypedCount] = useState(0)

  const isAnimatingParticles = treePhase !== 'formed'

  // Start / restart sequential character-by-character typing when visible & wish changes (or tree finishes forming)
  useEffect(() => {
    if (!visible) return
    setGlowPulse(true)
    const pulseId = window.setTimeout(() => setGlowPulse(false), 580)
    setTypedCount(0)

    const intervalId = window.setInterval(() => {
      setTypedCount((prev) => {
        if (prev >= totalChars) {
          window.clearInterval(intervalId)
          return prev
        }
        return prev + 1
      })
    }, 36)

    return () => {
      window.clearTimeout(pulseId)
      window.clearInterval(intervalId)
    }
  }, [visible, wish.id, totalChars])

  const titleShown = Math.min(typedCount, titleChars)
  const subShown = Math.max(0, Math.min(typedCount - titleChars, subChars))
  const wishShown = Math.max(0, Math.min(typedCount - titleChars - subChars, wishChars))

  const handleShare = async () => {
    const shareText = `Merry Christmas! Giáng Sinh An Lành! ${wish.text}`
    const res = await shareLink({
      title: 'Merry Christmas ✦ Ultra 3D Christmas Wonderland',
      text: shareText,
      url: siteUrl(),
    })
    if (res === 'shared') {
      onNotify('Đã chia sẻ lời chúc Giáng sinh!')
    } else if (res === 'copied') {
      setCopiedRecently(true)
      onNotify('Đã sao chép lời chúc & liên kết!')
      window.setTimeout(() => setCopiedRecently(false), 2000)
    }
  }

  return (
    <>
      {/* 5-Finger Open Hand blinking gently at the center of the 3D tree */}
      <AnimatePresence>
        {visible && treePhase === 'formed' && (
          <motion.div
            key="hand-indicator"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            transition={{ duration: 0.35 }}
            className="pointer-events-none fixed left-1/2 top-[30%] -translate-x-1/2 -translate-y-1/2
                       lg:left-[26%] lg:top-[52%] z-20 flex items-center justify-center"
            aria-hidden="true"
          >
            <Hand
              strokeWidth={1.7}
              className="hand-blink h-8 w-8 sm:h-10 sm:w-10 lg:h-11 lg:w-11 text-[#9FD4FF] drop-shadow-[0_0_16px_rgba(66,221,245,0.85)]"
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Right-Side Editorial Panel (Desktop) / Compact Bottom Panel (Mobile, never covers the tree) */}
      <AnimatePresence>
        {visible && (
          <motion.section
            key="wish-overlay"
            initial={{ opacity: 0, x: 36, y: 10 }}
            animate={{ opacity: 1, x: 0, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none fixed inset-x-0 bottom-[3.85rem] sm:bottom-[4.25rem] top-auto z-20 flex flex-col items-center px-3 sm:px-5
                       lg:inset-y-0 lg:left-[46%] lg:right-0 lg:bottom-14 lg:items-start lg:justify-center lg:px-10 xl:px-14"
            aria-label="Lời chúc Giáng sinh"
          >
            <div className="pointer-events-auto flex w-full max-w-[440px] lg:max-w-[540px] flex-col items-center text-center lg:items-start lg:text-left">
              {/* Playful Bouncy Title: Merry Christmas */}
              <h1
                aria-label={TITLE_TEXT}
                className="font-playful-title min-h-[2.2rem] sm:min-h-[3rem] lg:min-h-[4.2rem] text-[1.75rem] sm:text-4xl lg:text-5xl xl:text-[3.7rem] font-extrabold leading-[1.1] tracking-wide text-[#CFE4FA] text-glow-ice"
              >
                <PlayfulChars
                  text={TITLE_TEXT}
                  visibleCount={titleShown}
                  isTitle
                  showCursor={typedCount < titleChars}
                />
              </h1>

              {/* Playful Wish Block */}
              <div
                className={`mt-1.5 sm:mt-2.5 lg:mt-3 w-full rounded-2xl px-3.5 py-2.5 sm:px-4 sm:py-3.5 lg:bg-transparent lg:backdrop-blur-none lg:border-none lg:shadow-none lg:px-0 lg:py-1
                            bg-[#040C1E]/76 backdrop-blur-md border border-[#75C9FF]/18 transition-all duration-500 ${
                              glowPulse ? 'drop-shadow-[0_0_20px_rgba(66,221,245,0.42)]' : ''
                            }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h2
                    aria-label={SUBTITLE_TEXT}
                    className="font-playful-title whitespace-nowrap min-h-[1.5rem] sm:min-h-[2rem] text-[1.05rem] sm:text-xl lg:text-2xl xl:text-[1.72rem] font-bold tracking-wide text-[#75C9FF] text-glow-ice"
                  >
                    <PlayfulChars
                      text={SUBTITLE_TEXT}
                      visibleCount={subShown}
                      showCursor={typedCount >= titleChars && typedCount < titleChars + subChars}
                    />
                  </h2>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={onRandomWish}
                      className="glass-btn flex h-7 w-7 items-center justify-center rounded-full text-[#CFE4FA]/85"
                      title="Lời chúc ngẫu nhiên"
                      aria-label="Lời chúc ngẫu nhiên"
                    >
                      <Shuffle className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={onNextWish}
                      className="glass-btn flex h-7 w-7 items-center justify-center rounded-full text-[#75C9FF]"
                      title="Lời chúc tiếp theo"
                      aria-label="Lời chúc tiếp theo"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleShare}
                      className="glass-btn flex h-7 w-7 items-center justify-center rounded-full text-[#CFE4FA]/85"
                      title="Chia sẻ / Sao chép lời chúc"
                      aria-label="Chia sẻ lời chúc"
                    >
                      {copiedRecently ? <Check className="h-3.5 w-3.5 text-[#42DDF5]" /> : <Share2 className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>

                <div className="no-scrollbar mt-1.5 sm:mt-2 min-h-[3.8rem] max-h-[26vh] overflow-y-auto lg:max-h-none lg:overflow-visible sm:min-h-[4.8rem] lg:min-h-[5.8rem] flex items-start text-left">
                  <AnimatePresence mode="wait">
                    {isAnimatingParticles && typedCount >= totalChars ? (
                      <motion.div
                        key={`playful-${treePhase}`}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -5 }}
                        transition={{ duration: 0.25 }}
                        className="w-full"
                      >
                        <PlayfulRunningText phase={treePhase} />
                      </motion.div>
                    ) : (
                      <p
                        key={wish.id}
                        aria-label={wish.text}
                        className="font-playful text-[13px] sm:text-[15px] lg:text-base xl:text-[1.12rem] font-medium leading-[1.6] sm:leading-[1.75] lg:leading-[1.82] text-[#C8E0F8] drop-shadow-[0_2px_14px_rgba(1,4,11,0.96)]"
                      >
                        <PlayfulChars
                          text={wish.text}
                          visibleCount={wishShown}
                          showCursor={typedCount >= titleChars + subChars && typedCount < totalChars}
                        />
                      </p>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </>
  )
}
