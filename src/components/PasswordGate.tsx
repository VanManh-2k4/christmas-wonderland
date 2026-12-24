import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Delete, RotateCcw } from 'lucide-react'
import { audio } from '../lib/audio'

const PASSCODE = '2512'

type GateStatus = 'idle' | 'error' | 'success'

export interface PasswordGateProps {
  onUnlocked: () => void
}

const KEYPAD_ROWS: Array<Array<string>> = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['clear', '0', 'back'],
]

function AnimatedBreakableLock({ unlocked }: { unlocked: boolean }) {
  return (
    <svg viewBox="0 0 36 36" className="h-7 w-7 overflow-visible" fill="none" aria-hidden="true">
      {/* Shackle (quai khóa) snaps open & bends outward when unlocked */}
      <motion.path
        d="M12 16 V11 C12 7.2, 24 7.2, 24 11 V16"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        style={{ originX: '24px', originY: '15px' }}
        animate={
          unlocked
            ? { y: -3.5, x: 2, rotate: 34 }
            : { y: 0, x: 0, rotate: 0 }
        }
        transition={{ duration: 0.42, ease: [0.34, 1.56, 0.64, 1] }}
      />

      {/* Left half of padlock body (breaks & tilts left) */}
      <motion.g
        style={{ originX: '14px', originY: '24px' }}
        animate={
          unlocked
            ? { x: -3.2, y: 1.4, rotate: -15 }
            : { x: 0, y: 0, rotate: 0 }
        }
        transition={{ duration: 0.48, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
      >
        <path
          d="M18 16 H10.5 C9.1 16, 8 17.1, 8 18.5 V27.5 C8 28.9, 9.1 30, 10.5 30 H17 L19.2 25.2 L16.2 22 L18 16 Z"
          fill="currentColor"
          fillOpacity="0.22"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </motion.g>

      {/* Right half of padlock body (breaks & tilts right) */}
      <motion.g
        style={{ originX: '22px', originY: '24px' }}
        animate={
          unlocked
            ? { x: 3.4, y: 1.8, rotate: 17 }
            : { x: 0, y: 0, rotate: 0 }
        }
        transition={{ duration: 0.48, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
      >
        <path
          d="M18 16 H25.5 C26.9 16, 28 17.1, 28 18.5 V27.5 C28 28.9, 26.9 30, 25.5 30 H17 L19.2 25.2 L16.2 22 L18 16 Z"
          fill="currentColor"
          fillOpacity="0.22"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </motion.g>

      {/* Center keyhole when locked; electric-blue crack sparks when broken */}
      {!unlocked ? (
        <circle cx="18" cy="23" r="1.9" fill="currentColor" />
      ) : (
        <>
          <motion.path
            d="M18 15.5 L16.2 22 L19.2 25.2 L17 30.5"
            stroke="#93C5FD"
            strokeWidth="1.8"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: [0, 1, 0.8] }}
            transition={{ duration: 0.32, delay: 0.1 }}
          />
          <motion.circle
            cx="11"
            cy="12"
            r="1.3"
            fill="#60A5FA"
            initial={{ scale: 0, opacity: 1, x: 6, y: 8 }}
            animate={{ scale: [0, 1.3, 0], opacity: [1, 1, 0], x: -2, y: -3 }}
            transition={{ duration: 0.6, delay: 0.14 }}
          />
          <motion.circle
            cx="26"
            cy="13"
            r="1.3"
            fill="#93C5FD"
            initial={{ scale: 0, opacity: 1, x: -6, y: 8 }}
            animate={{ scale: [0, 1.4, 0], opacity: [1, 1, 0], x: 4, y: -2 }}
            transition={{ duration: 0.65, delay: 0.16 }}
          />
        </>
      )}
    </svg>
  )
}

export function PasswordGate({ onUnlocked }: PasswordGateProps) {
  const [code, setCode] = useState('')
  const [status, setStatus] = useState<GateStatus>('idle')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [shakeTick, setShakeTick] = useState(0)

  const timersRef = useRef<number[]>([])
  const statusRef = useRef<GateStatus>('idle')
  statusRef.current = status

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) window.clearTimeout(id)
    timersRef.current = []
  }, [])

  useEffect(() => clearTimers, [clearTimers])

  const verifyCode = useCallback(
    (candidate: string) => {
      if (candidate.length !== 4) return
      if (candidate === PASSCODE) {
        // Bật hiệu ứng ổ khóa mở màu xanh dương trong 1s rồi chuyển thẳng sang các hạt bung
        setStatus('success')
        setErrorMsg(null)
        audio.unlock()
        audio.play('chime', { pitch: 1046.5 })
        const t = window.setTimeout(() => {
          onUnlocked()
        }, 1000)
        timersRef.current.push(t)
      } else {
        setStatus('error')
        setErrorMsg('Mật khẩu không chính xác, vui lòng thử lại')
        setShakeTick((n) => n + 1)
        const t = window.setTimeout(() => {
          setCode('')
          setStatus('idle')
        }, 760)
        timersRef.current.push(t)
      }
    },
    [onUnlocked],
  )

  const appendDigit = useCallback(
    (digit: string) => {
      if (statusRef.current !== 'idle') return
      audio.unlock()
      audio.play('click')
      setErrorMsg(null)
      setCode((prev) => {
        if (prev.length >= 4) return prev
        const next = prev + digit
        if (next.length === 4) {
          const t = window.setTimeout(() => verifyCode(next), 90)
          timersRef.current.push(t)
        }
        return next
      })
    },
    [verifyCode],
  )

  const handleBackspace = useCallback(() => {
    if (statusRef.current !== 'idle') return
    audio.unlock()
    audio.play('click')
    setErrorMsg(null)
    setCode((prev) => prev.slice(0, -1))
  }, [])

  const handleClear = useCallback(() => {
    if (statusRef.current !== 'idle') return
    audio.unlock()
    audio.play('click')
    setErrorMsg(null)
    setCode('')
  }, [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (statusRef.current === 'success') return
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault()
        appendDigit(e.key)
      } else if (e.key === 'Backspace') {
        e.preventDefault()
        handleBackspace()
      } else if (e.key === 'Escape') {
        e.preventDefault()
        handleClear()
      } else if (e.key === 'Enter') {
        e.preventDefault()
        setCode((curr) => {
          if (curr.length === 4 && statusRef.current === 'idle') {
            verifyCode(curr)
          }
          return curr
        })
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [appendDigit, handleBackspace, handleClear, verifyCode])

  return (
    <motion.div
      key="password-gate"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.45, ease: 'easeOut' }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#01040B]/35"
      role="dialog"
      aria-modal="true"
      aria-label="Nhập pass nha"
    >
      {/* Centered 3D Glassmorphism Keypad Card */}
      <motion.div
        key={`card-${shakeTick}`}
        initial={{ opacity: 0, scale: 0.92, y: 16 }}
        animate={
          status === 'error'
            ? { opacity: 1, scale: 1, y: 0, x: [0, -10, 10, -7, 7, -3, 3, 0] }
            : { opacity: 1, scale: 1, y: 0, x: 0 }
        }
        exit={{ opacity: 0, scale: 0.96 }}
        transition={
          status === 'error'
            ? { duration: 0.45, ease: 'easeInOut' }
            : { duration: 0.45, ease: [0.22, 1, 0.36, 1] }
        }
        className={`relative w-full max-w-[350px] rounded-3xl px-6 py-7 sm:px-7 sm:py-8
                    bg-[linear-gradient(155deg,rgba(10,25,53,0.78)_0%,rgba(3,8,23,0.88)_100%)]
                    backdrop-blur-2xl border transition-all duration-300 ${
                      status === 'success'
                        ? 'border-[#3B82F6] shadow-[0_0_42px_rgba(37,99,235,0.48),0_20px_50px_rgba(1,4,11,0.85),inset_0_1px_0_rgba(147,197,253,0.3)]'
                        : status === 'error'
                          ? 'border-[#F97316]/75 shadow-[0_0_32px_rgba(249,115,22,0.28),0_20px_50px_rgba(1,4,11,0.85)]'
                          : 'border-[#287BDB]/40 shadow-[0_0_34px_rgba(40,123,219,0.2),0_24px_60px_rgba(1,4,11,0.82),inset_0_1px_0_rgba(117,201,255,0.2)]'
                    }`}
      >
        {/* Top Lock Emblem -> shackle pops open & lock cracks/breaks in glowing blue for 1s */}
        <div className="mb-3 flex justify-center">
          <motion.div
            animate={
              status === 'success'
                ? { scale: [1, 1.22, 1.06] }
                : { scale: 1 }
            }
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className={`flex h-14 w-14 items-center justify-center rounded-2xl border transition-all duration-300 ${
              status === 'success'
                ? 'border-[#60A5FA] bg-[#2563EB]/35 text-[#60A5FA] shadow-[0_0_32px_rgba(59,130,246,0.9),inset_0_0_16px_rgba(96,165,250,0.45)]'
                : 'border-[#287BDB]/45 bg-[#0A1935]/85 text-[#75C9FF] shadow-[0_6px_18px_rgba(1,4,11,0.6),inset_0_1px_0_rgba(117,201,255,0.25)]'
            }`}
          >
            <AnimatedBreakableLock unlocked={status === 'success'} />
          </motion.div>
        </div>

        {/* Playful Title matching the wish typography */}
        <h1 className="font-playful-title text-center text-2xl sm:text-[1.7rem] font-extrabold tracking-wide text-[#CFE4FA] text-glow-ice">
          Nhập pass nha
        </h1>

        {/* 4 Password Dots */}
        <div className="mt-5 mb-2 flex items-center justify-center gap-4" aria-label={`Đã nhập ${code.length} trên 4 chữ số`}>
          {[0, 1, 2, 3].map((idx) => {
            const filled = idx < code.length
            return (
              <motion.div
                key={idx}
                animate={filled ? { scale: [1, 1.28, 1] } : { scale: 1 }}
                transition={{ duration: 0.22 }}
                className={`h-3.5 w-3.5 rounded-full border transition-all duration-200 ${
                  status === 'success'
                    ? 'border-[#60A5FA] bg-[#3B82F6] shadow-[0_0_18px_rgba(59,130,246,0.95)]'
                    : status === 'error'
                      ? 'border-[#F97316] bg-[#F97316] shadow-[0_0_14px_rgba(249,115,22,0.8)]'
                      : filled
                        ? 'border-[#75C9FF] bg-[#75C9FF] shadow-[0_0_14px_rgba(117,201,255,0.85)]'
                        : 'border-[#287BDB]/45 bg-[#030817]/80 shadow-[inset_0_2px_4px_rgba(0,0,0,0.75)]'
                }`}
              />
            )
          })}
        </div>

        {/* Error Feedback Message */}
        <div className="min-h-[1.35rem] mb-3 flex items-center justify-center text-center">
          <AnimatePresence mode="wait">
            {errorMsg && (
              <motion.p
                key="err-msg"
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="font-playful text-xs font-semibold text-[#FB923C]"
                role="alert"
              >
                {errorMsg}
              </motion.p>
            )}
          </AnimatePresence>
        </div>

        {/* 3D Raised Numeric Keypad (0-9, Clear, Backspace) */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
          {KEYPAD_ROWS.flat().map((key) => {
            if (key === 'clear') {
              return (
                <button
                  key="clear"
                  type="button"
                  onClick={handleClear}
                  disabled={status !== 'idle'}
                  title="Xóa toàn bộ (Esc)"
                  aria-label="Xóa toàn bộ"
                  className="flex h-13 sm:h-14 items-center justify-center rounded-2xl border border-[#287BDB]/30
                             bg-[linear-gradient(180deg,rgba(16,38,74,0.68)_0%,rgba(7,19,41,0.88)_100%)]
                             text-[#75C9FF]/80 shadow-[0_4px_0_rgba(1,4,11,0.9),0_8px_16px_rgba(1,4,11,0.55),inset_0_1px_0_rgba(117,201,255,0.18)]
                             transition-all duration-150 hover:-translate-y-[1px] hover:border-[#42DDF5]/60 hover:text-[#EAF5FF]
                             active:translate-y-[3px] active:shadow-[0_1px_0_rgba(1,4,11,0.9)] cursor-pointer disabled:opacity-50"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              )
            }
            if (key === 'back') {
              return (
                <button
                  key="back"
                  type="button"
                  onClick={handleBackspace}
                  disabled={status !== 'idle'}
                  title="Xóa ký tự cuối (Backspace)"
                  aria-label="Xóa ký tự cuối"
                  className="flex h-13 sm:h-14 items-center justify-center rounded-2xl border border-[#287BDB]/30
                             bg-[linear-gradient(180deg,rgba(16,38,74,0.68)_0%,rgba(7,19,41,0.88)_100%)]
                             text-[#75C9FF]/80 shadow-[0_4px_0_rgba(1,4,11,0.9),0_8px_16px_rgba(1,4,11,0.55),inset_0_1px_0_rgba(117,201,255,0.18)]
                             transition-all duration-150 hover:-translate-y-[1px] hover:border-[#42DDF5]/60 hover:text-[#EAF5FF]
                             active:translate-y-[3px] active:shadow-[0_1px_0_rgba(1,4,11,0.9)] cursor-pointer disabled:opacity-50"
                >
                  <Delete className="h-5 w-5" />
                </button>
              )
            }
            return (
              <button
                key={key}
                type="button"
                onClick={() => appendDigit(key)}
                disabled={status !== 'idle'}
                aria-label={`Số ${key}`}
                className="font-playful-title flex h-13 sm:h-14 items-center justify-center rounded-2xl border border-[#287BDB]/35
                           bg-[linear-gradient(180deg,rgba(20,50,98,0.72)_0%,rgba(8,21,46,0.92)_100%)]
                           text-xl sm:text-2xl font-bold text-[#CFE4FA]
                           shadow-[0_4px_0_rgba(1,4,11,0.92),0_8px_18px_rgba(1,4,11,0.55),inset_0_1px_0_rgba(117,201,255,0.24)]
                           transition-all duration-150
                           hover:-translate-y-[1.5px] hover:border-[#42DDF5]/70 hover:text-[#EAF5FF] hover:shadow-[0_5px_0_rgba(1,4,11,0.92),0_0_18px_rgba(66,221,245,0.28),inset_0_1px_0_rgba(234,245,255,0.3)]
                           active:translate-y-[3px] active:shadow-[0_1px_0_rgba(1,4,11,0.92)] cursor-pointer disabled:opacity-50"
              >
                {key}
              </button>
            )
          })}
        </div>
      </motion.div>
    </motion.div>
  )
}
