import { SONGS, midiToFreq, parseChords, parseMelody, type ChordEvent, type NoteEvent, type Song } from './music'

/**
 * AudioEngine – Hệ thống âm thanh lễ hội tổng hợp hoàn toàn bằng Web Audio API:
 * - 4 bản nhạc Giáng sinh vui tươi, nhộn nhịp (Christmas Pop / Festive Orchestra):
 *   chuông leng keng, piano điện sáng, guitar đệm nhịp, bass nảy, trống kick/snare/hi-hat, glockenspiel.
 * - Phát beat-sync event theo từng phách để cây thông hạt, đèn & hiệu ứng nhún nhảy theo nhịp nhạc.
 * - Hiệu ứng fade-in / fade-out mượt, nén động (compressor) chống rè, không chồng âm ngoài ý muốn.
 * - Chỉ phát sau tương tác của người dùng (tuân thủ autoplay policy).
 */
export type Sfx =
  | 'click'
  | 'bell'
  | 'gift'
  | 'chime'
  | 'firework'
  | 'launch'
  | 'celebrate'
  | 'whoosh'
  | 'sparkleWave'
  | 'cardOpen'

export interface BeatPulse {
  beatIndex: number
  isDownbeat: boolean
  intensity: number
  bpm: number
}

interface ParsedSong {
  meta: Song
  melody: NoteEvent[]
  chords: ChordEvent[]
  totalBeats: number
}

type BeatListener = (pulse: BeatPulse) => void
type TrackListener = (songIndex: number) => void

const MUSIC_LEVEL = 0.56

class AudioEngine {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private musicBus: GainNode | null = null
  private trackBus: GainNode | null = null
  private trackNodes = new Set<AudioScheduledSourceNode>()
  private sfxBus: GainNode | null = null
  private reverbSend: GainNode | null = null
  private noise: AudioBuffer | null = null

  private enabled = true
  private musicEnabled = false
  private sfxEnabled = true
  private volume = 0.7

  private songs: ParsedSong[] = SONGS.map((s) => {
    const melody = parseMelody(s.melody)
    return {
      meta: s,
      melody,
      chords: parseChords(s.chords),
      totalBeats: melody.reduce((a, n) => a + n.beats, 0),
    }
  })

  private musicTimer: number | null = null
  private musicPlaying = false
  private songIdx = 0
  private melodyIdx = 0
  private chordIdx = 0
  private beatIdx = 0
  private melodyTime = 0
  private chordTime = 0
  private beatTime = 0
  private songEnd = 0
  private stopTimeout: number | null = null
  private beatTimeouts = new Set<number>()

  private lastPlayed = new Map<Sfx, number>()
  private activeBooms = 0
  private beatListeners = new Set<BeatListener>()
  private trackListeners = new Set<TrackListener>()

  get unlocked() {
    return this.ctx !== null && this.ctx.state === 'running'
  }

  get currentTrackIndex() {
    return this.songIdx
  }

  get currentTrack(): Song {
    return SONGS[this.songIdx] ?? SONGS[0]
  }

  get isMusicActive() {
    return this.musicPlaying && this.enabled && this.musicEnabled
  }

  onBeat(fn: BeatListener) {
    this.beatListeners.add(fn)
    return () => {
      this.beatListeners.delete(fn)
    }
  }

  onTrackChange(fn: TrackListener) {
    this.trackListeners.add(fn)
    return () => {
      this.trackListeners.delete(fn)
    }
  }

  private emitTrack() {
    this.trackListeners.forEach((fn) => fn(this.songIdx))
  }

  /** Gọi trong sự kiện click/tap của người dùng. */
  unlock() {
    if (!this.ctx) {
      const Ctor: typeof AudioContext | undefined =
        window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctor) return
      try {
        this.ctx = new Ctor({ latencyHint: 'interactive' })
      } catch {
        return
      }
      this.buildGraph()
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined)
    }
    this.syncMusic()
  }

  private buildGraph() {
    const ctx = this.ctx!
    this.master = ctx.createGain()
    this.master.gain.value = this.enabled ? this.volume * this.volume * 1.12 : 0

    // Compressor + soft headroom để âm nhạc dày, sáng và không bao giờ rè
    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = -12
    comp.knee.value = 16
    comp.ratio.value = 4.5
    comp.attack.value = 0.003
    comp.release.value = 0.22
    this.master.connect(comp).connect(ctx.destination)

    this.musicBus = ctx.createGain()
    this.musicBus.gain.value = 0
    this.musicBus.connect(this.master)

    this.sfxBus = ctx.createGain()
    this.sfxBus.gain.value = 0.92
    this.sfxBus.connect(this.master)

    // Reverb sáng nhẹ cho cảm giác phòng hòa nhạc Giáng sinh
    const reverb = ctx.createConvolver()
    reverb.buffer = this.makeImpulse(2.1, 3.0)
    this.reverbSend = ctx.createGain()
    this.reverbSend.gain.value = 0.26
    this.reverbSend.connect(reverb).connect(this.master)

    // Bộ đệm nhiễu dùng chung cho trống, chuông leng keng và pháo hoa
    const len = ctx.sampleRate * 2
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate)
    const data = this.noise.getChannelData(0)
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1

    document.addEventListener('visibilitychange', this.onVisibility)
  }

  private clearBeatTimeouts() {
    this.beatTimeouts.forEach((id) => window.clearTimeout(id))
    this.beatTimeouts.clear()
  }

  /** Tạo nhánh GainNode riêng cho bài đang phát và ngắt mượt hoàn toàn bài cũ (tránh chồng âm khi đổi bài nhanh). */
  private rotateTrackBus() {
    const ctx = this.ctx
    if (!ctx || !this.musicBus) return
    const now = ctx.currentTime
    if (this.trackBus) {
      const oldBus = this.trackBus
      const oldNodes = Array.from(this.trackNodes)
      this.trackNodes.clear()
      try {
        oldBus.gain.cancelScheduledValues(now)
        oldBus.gain.setValueAtTime(oldBus.gain.value, now)
        oldBus.gain.linearRampToValueAtTime(0.0001, now + 0.06)
      } catch {
        /* ignore */
      }
      window.setTimeout(() => {
        for (const node of oldNodes) {
          try {
            node.stop()
            node.disconnect()
          } catch {
            /* node đã dừng */
          }
        }
        try {
          oldBus.disconnect()
        } catch {
          /* ignore */
        }
      }, 90)
    }
    const nextBus = ctx.createGain()
    nextBus.gain.setValueAtTime(0.0001, now)
    nextBus.gain.linearRampToValueAtTime(1, now + 0.08)
    nextBus.connect(this.musicBus)
    this.trackBus = nextBus
  }

  private registerTrackNode(node: AudioScheduledSourceNode) {
    this.trackNodes.add(node)
    node.onended = () => {
      this.trackNodes.delete(node)
    }
  }

  private onVisibility = () => {
    if (!this.ctx) return
    if (document.hidden) {
      if (this.musicTimer !== null) {
        window.clearInterval(this.musicTimer)
        this.musicTimer = null
      }
      this.clearBeatTimeouts()
      void this.ctx.suspend().catch(() => undefined)
    } else {
      void this.ctx.resume().catch(() => undefined)
      if (this.musicPlaying && this.musicTimer === null) {
        this.musicTimer = window.setInterval(() => this.scheduleMusic(), 45)
      }
    }
  }

  private makeImpulse(seconds: number, decay: number) {
    const ctx = this.ctx!
    const rate = ctx.sampleRate
    const len = Math.floor(rate * seconds)
    const buf = ctx.createBuffer(2, len, rate)
    for (let c = 0; c < 2; c++) {
      const ch = buf.getChannelData(c)
      for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay)
    }
    return buf
  }

  /* ------------------------------ Cài đặt & Chọn bài ------------------------------ */

  setEnabled(on: boolean) {
    this.enabled = on
    this.applyMaster()
    this.syncMusic()
  }

  setVolume(v: number) {
    this.volume = Math.min(1, Math.max(0, v))
    this.applyMaster()
  }

  setMusicEnabled(on: boolean) {
    this.musicEnabled = on
    this.syncMusic()
  }

  setSfxEnabled(on: boolean) {
    this.sfxEnabled = on
  }

  /** Khôi phục chỉ số bài nhạc đã lưu trước khi AudioContext chạy (không tự động phát). */
  setTrackSilent(index: number) {
    const safe = Number.isFinite(index) ? ((Math.floor(index) % this.songs.length) + this.songs.length) % this.songs.length : 0
    if (this.songIdx === safe) return
    this.songIdx = safe
    this.emitTrack()
  }

  selectTrack(index: number) {
    const next = ((index % this.songs.length) + this.songs.length) % this.songs.length
    this.songIdx = next
    this.emitTrack()
    if (this.ctx && this.musicPlaying && this.musicBus) {
      this.clearBeatTimeouts()
      this.rotateTrackBus()
      this.beginSong(this.ctx.currentTime + 0.08)
    }
  }

  nextTrack() {
    this.selectTrack(this.songIdx + 1)
  }

  prevTrack() {
    this.selectTrack(this.songIdx - 1)
  }

  private applyMaster() {
    if (!this.ctx || !this.master) return
    const target = this.enabled ? this.volume * this.volume * 1.12 : 0
    this.master.gain.cancelScheduledValues(this.ctx.currentTime)
    this.master.gain.setTargetAtTime(target, this.ctx.currentTime, 0.04)
  }

  private syncMusic() {
    if (!this.ctx) return
    const shouldPlay = this.enabled && this.musicEnabled
    if (shouldPlay && !this.musicPlaying) this.startMusic()
    else if (!shouldPlay && this.musicPlaying) this.stopMusic()
  }

  /* ------------------------------ Bộ lập lịch nhạc Pop Giáng sinh ------------------------------ */

  private startMusic() {
    const ctx = this.ctx
    if (!ctx || !this.musicBus) return
    if (this.stopTimeout) {
      window.clearTimeout(this.stopTimeout)
      this.stopTimeout = null
    }
    this.musicPlaying = true
    const now = ctx.currentTime
    if (!this.trackBus) this.rotateTrackBus()
    this.musicBus.gain.cancelScheduledValues(now)
    this.musicBus.gain.setValueAtTime(this.musicBus.gain.value, now)
    this.musicBus.gain.linearRampToValueAtTime(MUSIC_LEVEL, now + 1.1)
    if (this.musicTimer === null && !document.hidden) {
      this.beginSong(now + 0.12)
      this.musicTimer = window.setInterval(() => this.scheduleMusic(), 45)
    }
  }

  private stopMusic() {
    const ctx = this.ctx
    if (!ctx || !this.musicBus) return
    this.musicPlaying = false
    this.clearBeatTimeouts()
    const now = ctx.currentTime
    this.musicBus.gain.cancelScheduledValues(now)
    this.musicBus.gain.setValueAtTime(this.musicBus.gain.value, now)
    this.musicBus.gain.linearRampToValueAtTime(0, now + 0.55)
    this.stopTimeout = window.setTimeout(() => {
      if (this.musicTimer !== null) window.clearInterval(this.musicTimer)
      this.musicTimer = null
      this.stopTimeout = null
    }, 620)
  }

  private beginSong(at: number) {
    const song = this.songs[this.songIdx]
    this.melodyIdx = 0
    this.chordIdx = 0
    this.beatIdx = 0
    this.melodyTime = at
    this.chordTime = at
    this.beatTime = at
    this.songEnd = at + (song.totalBeats * 60) / song.meta.bpm
  }

  private scheduleMusic() {
    const ctx = this.ctx
    const bus = this.trackBus ?? this.musicBus
    if (!ctx || !bus || !this.musicPlaying || document.hidden) return
    const horizon = ctx.currentTime + 0.26
    if (this.melodyTime < ctx.currentTime - 1) {
      this.beginSong(ctx.currentTime + 0.1)
    }

    const song = this.songs[this.songIdx]
    const spb = 60 / song.meta.bpm
    const bpb = song.meta.beatsPerBar

    // 1. Giai điệu chính (Bright Christmas Piano + Glockenspiel Sparkle)
    while (this.melodyIdx < song.melody.length && this.melodyTime < horizon) {
      const n = song.melody[this.melodyIdx]
      if (n.midi !== null) {
        const freq = midiToFreq(n.midi)
        const dur = n.beats * spb
        this.festivePiano(freq, this.melodyTime, dur, 0.23, bus, true)
        this.glockenspiel(freq * 2, this.melodyTime, Math.min(dur, 0.45), 0.065, bus, true)
      }
      this.melodyTime += n.beats * spb
      this.melodyIdx++
    }

    // 2. Hợp âm đệm guitar strum + bass nảy vui tươi
    while (this.chordIdx < song.chords.length && this.chordTime < horizon) {
      const c = song.chords[this.chordIdx]
      if (c.root !== null) {
        this.upbeatAccompaniment(c, this.chordTime, spb, song.meta.style, bus)
      }
      this.chordTime += c.beats * spb
      this.chordIdx++
    }

    // 3. Bộ gõ lễ hội (Kick, Snare/Clap, Sleigh Bells leng keng) + Beat Sync
    while (this.beatTime < Math.min(horizon, this.songEnd)) {
      const stepInBar = this.beatIdx % bpb
      const isDownbeat = stepInBar === 0
      const t = this.beatTime

      if (isDownbeat || (bpb === 4 && stepInBar === 2)) {
        this.kick(t, isDownbeat ? 0.34 : 0.24, bus)
      }
      if ((bpb === 4 && (stepInBar === 1 || stepInBar === 3)) || (bpb === 3 && stepInBar === 1)) {
        this.snareClap(t, 0.16, bus)
      }
      this.sleigh(t, isDownbeat ? 0.085 : 0.055, bus, true)
      this.sleigh(t + spb * 0.5, 0.042, bus, true)

      // Gửi nhịp beat về giao diện (có theo dõi handle để hủy sạch khi dừng/đổi bài)
      const delayMs = Math.max(0, (t - ctx.currentTime) * 1000)
      const beatIndex = this.beatIdx
      const bpm = song.meta.bpm
      const tid = window.setTimeout(() => {
        this.beatTimeouts.delete(tid)
        if (!this.musicPlaying || document.hidden) return
        const pulse: BeatPulse = {
          beatIndex,
          isDownbeat,
          intensity: isDownbeat ? 1 : 0.55,
          bpm,
        }
        this.beatListeners.forEach((fn) => fn(pulse))
      }, delayMs)
      this.beatTimeouts.add(tid)

      this.beatTime += spb
      this.beatIdx++
    }

    // Chuyển bài tiếp theo mượt mà khi kết thúc
    if (this.melodyIdx >= song.melody.length && ctx.currentTime > this.songEnd - 0.18) {
      this.songIdx = (this.songIdx + 1) % this.songs.length
      this.emitTrack()
      this.beginSong(this.songEnd + 0.9)
    }
  }

  /* ------------------------------ Nhạc cụ Lễ Hội ------------------------------ */

  /** Bright Festive Electric Piano / Bell-Synth */
  private festivePiano(freq: number, t: number, dur: number, gain: number, dest: AudioNode, tracked = false) {
    const ctx = this.ctx!
    const release = Math.max(0.28, Math.min(1.1, dur * 1.15))
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(Math.min(7200, freq * 7), t)
    filter.frequency.exponentialRampToValueAtTime(Math.max(900, freq * 2.2), t + release)

    const env = ctx.createGain()
    env.gain.setValueAtTime(0.0001, t)
    env.gain.exponentialRampToValueAtTime(gain, t + 0.008)
    env.gain.exponentialRampToValueAtTime(gain * 0.48, t + Math.min(0.14, dur * 0.4))
    env.gain.exponentialRampToValueAtTime(0.0001, t + release)

    filter.connect(env).connect(dest)
    if (this.reverbSend) {
      const s = ctx.createGain()
      s.gain.value = 0.55
      env.connect(s).connect(this.reverbSend)
    }

    const osc1 = ctx.createOscillator()
    osc1.type = 'triangle'
    osc1.frequency.value = freq

    const osc2 = ctx.createOscillator()
    osc2.type = 'sine'
    osc2.frequency.value = freq * 2
    const g2 = ctx.createGain()
    g2.gain.value = 0.28

    if (tracked) {
      this.registerTrackNode(osc1)
      this.registerTrackNode(osc2)
    }

    osc1.connect(filter)
    osc2.connect(g2).connect(filter)
    osc1.start(t)
    osc2.start(t)
    osc1.stop(t + release + 0.04)
    osc2.stop(t + release + 0.04)
  }

  /** Glockenspiel / Chuông sáng lung linh */
  private glockenspiel(freq: number, t: number, dur: number, gain: number, dest: AudioNode, tracked = false) {
    const ctx = this.ctx!
    const decay = Math.max(0.35, Math.min(1.2, dur * 1.5))
    const env = ctx.createGain()
    env.gain.setValueAtTime(0.0001, t)
    env.gain.exponentialRampToValueAtTime(gain, t + 0.004)
    env.gain.exponentialRampToValueAtTime(0.0001, t + decay)
    env.connect(dest)
    if (this.reverbSend) {
      const s = ctx.createGain()
      s.gain.value = 0.7
      env.connect(s).connect(this.reverbSend)
    }
    for (const [ratio, amp] of [
      [1, 1],
      [2.76, 0.16],
    ] as [number, number][]) {
      const o = ctx.createOscillator()
      o.type = 'sine'
      o.frequency.value = freq * ratio
      if (tracked) this.registerTrackNode(o)
      const g = ctx.createGain()
      g.gain.value = amp
      o.connect(g).connect(env)
      o.start(t)
      o.stop(t + decay + 0.03)
    }
  }

  /** Đệm Guitar Strum + Bass Pop nảy nhịp */
  private upbeatAccompaniment(chord: ChordEvent, t: number, spb: number, style: Song['style'], bus: AudioNode) {
    const ctx = this.ctx!
    const beats = Math.max(1, Math.round(chord.beats))

    // Bass nảy theo từng phách (gốc -> bậc 5 -> gốc)
    if (chord.root !== null) {
      const rootMidi = chord.root - 12 // quãng trầm ấm (C2..B2)
      for (let b = 0; b < beats; b++) {
        const bt = t + b * spb
        const midi = b % 2 === 0 ? rootMidi : rootMidi + 7
        const o = ctx.createOscillator()
        o.type = style === 'brass' ? 'sawtooth' : 'triangle'
        o.frequency.value = midiToFreq(midi)
        this.registerTrackNode(o)
        const lp = ctx.createBiquadFilter()
        lp.type = 'lowpass'
        lp.frequency.value = 420
        const g = ctx.createGain()
        g.gain.setValueAtTime(0.0001, bt)
        g.gain.exponentialRampToValueAtTime(0.22, bt + 0.012)
        g.gain.exponentialRampToValueAtTime(0.0001, bt + spb * 0.85)
        o.connect(lp).connect(g).connect(bus)
        o.start(bt)
        o.stop(bt + spb * 0.9)
      }
    }

    // Guitar / Piano strum nhịp chẵn (vui tươi, thoáng, không đục)
    const strumOffsets = beats === 3 ? [0, 1, 2] : [0, 1, 2, 2.5, 3]
    for (const off of strumOffsets) {
      if (off >= beats) continue
      const st = t + off * spb
      const isAccent = off === 0 || off === 2
      chord.notes.forEach((midi, idx) => {
        const nt = st + idx * 0.012 // quạt dây guitar nhẹ
        const o = ctx.createOscillator()
        o.type = 'triangle'
        o.frequency.value = midiToFreq(midi)
        this.registerTrackNode(o)
        const lp = ctx.createBiquadFilter()
        lp.type = 'lowpass'
        lp.frequency.value = isAccent ? 2400 : 1700
        const g = ctx.createGain()
        g.gain.setValueAtTime(0.0001, nt)
        g.gain.exponentialRampToValueAtTime(isAccent ? 0.055 : 0.036, nt + 0.008)
        g.gain.exponentialRampToValueAtTime(0.0001, nt + spb * 0.55)
        o.connect(lp).connect(g).connect(bus)
        o.start(nt)
        o.stop(nt + spb * 0.6)
      })
    }
  }

  /** Trống Kick pop êm ấm */
  private kick(t: number, gain: number, dest: AudioNode = this.musicBus!) {
    const ctx = this.ctx!
    const o = ctx.createOscillator()
    o.type = 'sine'
    o.frequency.setValueAtTime(135, t)
    o.frequency.exponentialRampToValueAtTime(46, t + 0.11)
    this.registerTrackNode(o)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(gain, t + 0.005)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18)
    o.connect(g).connect(dest)
    o.start(t)
    o.stop(t + 0.2)
  }

  /** Snare / Clap lễ hội giòn nhẹ */
  private snareClap(t: number, gain: number, dest: AudioNode = this.musicBus!) {
    const ctx = this.ctx!
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 1850
    bp.Q.value = 1.1
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(gain, t + 0.004)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11)
    const src = this.noiseSource(t, 0.13)
    this.registerTrackNode(src)
    src.connect(bp).connect(g).connect(dest)
  }

  private noiseSource(t: number, dur: number) {
    const ctx = this.ctx!
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    const offset = Math.random() * 1.4
    src.start(t, offset, dur)
    return src
  }

  /** Chuông xe tuần lộc (Sleigh Bells) leng keng đặc trưng Giáng sinh */
  private sleigh(t: number, gain: number, dest: AudioNode = this.musicBus!, tracked = false) {
    const ctx = this.ctx!
    const hp = ctx.createBiquadFilter()
    hp.type = 'bandpass'
    hp.frequency.value = 6800
    hp.Q.value = 1.6
    const env = ctx.createGain()
    env.gain.setValueAtTime(0.0001, t)
    env.gain.exponentialRampToValueAtTime(gain, t + 0.004)
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.085)
    const src = this.noiseSource(t, 0.1)
    if (tracked) this.registerTrackNode(src)
    src.connect(hp).connect(env).connect(dest)
  }

  /** Chuông nhà thờ / Chuông Noel */
  private bellTone(freq: number, t: number, gain: number, length = 2.4) {
    const ctx = this.ctx!
    const out = ctx.createGain()
    out.gain.value = gain
    out.connect(this.sfxBus!)
    if (this.reverbSend) out.connect(this.reverbSend)
    const partials: [number, number, number][] = [
      [0.5, 0.32, 1.0],
      [1, 1, 1.0],
      [2.0, 0.48, 0.72],
      [2.76, 0.36, 0.55],
      [5.4, 0.16, 0.35],
    ]
    for (const [ratio, amp, lenK] of partials) {
      const o = ctx.createOscillator()
      o.type = 'sine'
      o.frequency.value = freq * ratio
      const g = ctx.createGain()
      const end = t + length * lenK
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(amp, t + 0.004)
      g.gain.exponentialRampToValueAtTime(0.0001, end)
      o.connect(g).connect(out)
      o.start(t)
      o.stop(end + 0.05)
    }
  }

  /* ------------------------------ Hiệu ứng SFX ------------------------------ */

  private throttle(name: Sfx, ms: number) {
    const now = performance.now()
    const last = this.lastPlayed.get(name) ?? 0
    if (now - last < ms) return false
    this.lastPlayed.set(name, now)
    return true
  }

  private ready() {
    return !!this.ctx && this.ctx.state === 'running' && this.enabled && this.sfxEnabled && !!this.sfxBus
  }

  play(name: Sfx, opts: { pan?: number; pitch?: number; intensity?: number } = {}) {
    if (!this.ready()) return
    const ctx = this.ctx!
    const t = ctx.currentTime + 0.01
    switch (name) {
      case 'click': {
        if (!this.throttle(name, 45)) return
        const o = ctx.createOscillator()
        o.type = 'sine'
        o.frequency.setValueAtTime(1550, t)
        o.frequency.exponentialRampToValueAtTime(880, t + 0.055)
        const g = ctx.createGain()
        g.gain.setValueAtTime(0.0001, t)
        g.gain.exponentialRampToValueAtTime(0.085, t + 0.004)
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08)
        o.connect(g).connect(this.sfxBus!)
        o.start(t)
        o.stop(t + 0.09)
        break
      }
      case 'chime': {
        if (!this.throttle(name, 35)) return
        this.glockenspiel(opts.pitch ?? 1046.5, t, 0.75, 0.24, this.sfxBus!)
        break
      }
      case 'sparkleWave': {
        if (!this.throttle(name, 140)) return
        const notes = [659.25, 783.99, 987.77, 1318.5, 1567.98, 2093]
        notes.forEach((f, i) => this.glockenspiel(f, t + i * 0.048, 0.55, 0.14 - i * 0.012, this.sfxBus!))
        break
      }
      case 'cardOpen': {
        if (!this.throttle(name, 140)) return
        const bp = ctx.createBiquadFilter()
        bp.type = 'bandpass'
        bp.frequency.setValueAtTime(600, t)
        bp.frequency.exponentialRampToValueAtTime(2800, t + 0.28)
        const g = ctx.createGain()
        g.gain.setValueAtTime(0.0001, t)
        g.gain.exponentialRampToValueAtTime(0.11, t + 0.04)
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32)
        this.noiseSource(t, 0.35).connect(bp).connect(g).connect(this.sfxBus!)
        ;[783.99, 1046.5, 1318.5, 1567.98].forEach((f, i) =>
          this.glockenspiel(f, t + 0.05 + i * 0.06, 0.65, 0.14, this.sfxBus!),
        )
        break
      }
      case 'bell': {
        if (!this.throttle(name, 120)) return
        const base = opts.pitch ?? 880
        this.bellTone(base, t, 0.16)
        this.bellTone(base * 1.5, t + 0.14, 0.08, 1.9)
        for (let i = 0; i < 6; i++) this.sleigh(t + i * 0.05 + Math.random() * 0.015, 0.055, this.sfxBus!)
        break
      }
      case 'whoosh': {
        if (!this.throttle(name, 120)) return
        const bp = ctx.createBiquadFilter()
        bp.type = 'bandpass'
        bp.Q.value = 1.2
        bp.frequency.setValueAtTime(320, t)
        bp.frequency.exponentialRampToValueAtTime(3400, t + 0.42)
        const g = ctx.createGain()
        g.gain.setValueAtTime(0.0001, t)
        g.gain.exponentialRampToValueAtTime(0.16, t + 0.1)
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.52)
        this.noiseSource(t, 0.56).connect(bp).connect(g).connect(this.sfxBus!)
        break
      }
      case 'gift': {
        if (!this.throttle(name, 120)) return
        const bp = ctx.createBiquadFilter()
        bp.type = 'bandpass'
        bp.Q.value = 0.9
        bp.frequency.setValueAtTime(520, t)
        bp.frequency.exponentialRampToValueAtTime(4200, t + 0.28)
        const g = ctx.createGain()
        g.gain.setValueAtTime(0.0001, t)
        g.gain.exponentialRampToValueAtTime(0.17, t + 0.025)
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34)
        this.noiseSource(t, 0.38).connect(bp).connect(g).connect(this.sfxBus!)
        const arp = [1046.5, 1318.5, 1568, 2093, 2637]
        arp.forEach((f, i) => this.glockenspiel(f, t + 0.06 + i * 0.055, 0.55, 0.16 - i * 0.015, this.sfxBus!))
        break
      }
      case 'launch': {
        if (!this.throttle(name, 90)) return
        const panner = this.makePanner(opts.pan ?? 0)
        const o = ctx.createOscillator()
        o.type = 'sine'
        o.frequency.setValueAtTime(520 + Math.random() * 200, t)
        o.frequency.exponentialRampToValueAtTime(1700 + Math.random() * 600, t + 0.85)
        const g = ctx.createGain()
        g.gain.setValueAtTime(0.0001, t)
        g.gain.exponentialRampToValueAtTime(0.018, t + 0.09)
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9)
        o.connect(g).connect(panner)
        o.start(t)
        o.stop(t + 0.95)
        break
      }
      case 'firework': {
        if (this.activeBooms >= 4 || !this.throttle(name, 70)) return
        this.activeBooms++
        window.setTimeout(() => (this.activeBooms = Math.max(0, this.activeBooms - 1)), 850)
        const k = Math.min(1.3, Math.max(0.5, opts.intensity ?? 1))
        const panner = this.makePanner(opts.pan ?? 0)
        const lp = ctx.createBiquadFilter()
        lp.type = 'lowpass'
        lp.frequency.setValueAtTime(1450, t)
        lp.frequency.exponentialRampToValueAtTime(190, t + 0.78)
        const g = ctx.createGain()
        g.gain.setValueAtTime(0.0001, t)
        g.gain.exponentialRampToValueAtTime(0.46 * k, t + 0.008)
        g.gain.exponentialRampToValueAtTime(0.0001, t + 1.35)
        this.noiseSource(t, 1.45).connect(lp).connect(g).connect(panner)
        const thump = ctx.createOscillator()
        thump.type = 'sine'
        thump.frequency.setValueAtTime(112, t)
        thump.frequency.exponentialRampToValueAtTime(40, t + 0.34)
        const tg = ctx.createGain()
        tg.gain.setValueAtTime(0.0001, t)
        tg.gain.exponentialRampToValueAtTime(0.42 * k, t + 0.01)
        tg.gain.exponentialRampToValueAtTime(0.0001, t + 0.42)
        thump.connect(tg).connect(panner)
        thump.start(t)
        thump.stop(t + 0.46)
        const crackles = 6 + Math.floor(Math.random() * 5)
        for (let i = 0; i < crackles; i++) {
          const ct = t + 0.22 + Math.random() * 0.85
          const hp = ctx.createBiquadFilter()
          hp.type = 'highpass'
          hp.frequency.value = 2600 + Math.random() * 2800
          const cg = ctx.createGain()
          cg.gain.setValueAtTime(0.0001, ct)
          cg.gain.exponentialRampToValueAtTime(0.048 * k, ct + 0.002)
          cg.gain.exponentialRampToValueAtTime(0.0001, ct + 0.03)
          this.noiseSource(ct, 0.04).connect(hp).connect(cg).connect(panner)
        }
        break
      }
      case 'celebrate': {
        if (!this.throttle(name, 550)) return
        const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568, 2093]
        notes.forEach((f, i) => this.glockenspiel(f, t + i * 0.075, 0.9, 0.18, this.sfxBus!))
        this.bellTone(1046.5, t + 0.58, 0.13, 2.8)
        for (let i = 0; i < 10; i++) this.sleigh(t + i * 0.065, 0.055, this.sfxBus!)
        break
      }
    }
  }

  private makePanner(pan: number): AudioNode {
    const ctx = this.ctx!
    if (typeof ctx.createStereoPanner === 'function') {
      const p = ctx.createStereoPanner()
      p.pan.value = Math.max(-1, Math.min(1, pan))
      p.connect(this.sfxBus!)
      if (this.reverbSend) {
        const s = ctx.createGain()
        s.gain.value = 0.55
        p.connect(s).connect(this.reverbSend)
      }
      return p
    }
    return this.sfxBus!
  }
}

export const audio = new AudioEngine()

export const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98, 1760, 2093]
