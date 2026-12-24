/**
 * 4 bản nhạc Giáng sinh vui tươi, nhộn nhịp (giai điệu thuộc phạm vi công cộng - public domain),
 * phối khí theo phong cách Christmas Pop / Festive Orchestra tổng hợp trực tiếp bằng Web Audio API.
 * Cú pháp: "Nốt:phách" (vd "E5:1", "R:0.5" là dấu lặng).
 */
export interface Song {
  id: string
  title: string
  subtitle: string
  bpm: number
  beatsPerBar: number
  style: 'pop' | 'waltz' | 'brass' | 'celebration'
  melody: string
  chords: string
}

export const SONGS: Song[] = [
  {
    id: 'jingle-bells-pop',
    title: 'Jingle Bells (Festive Pop)',
    subtitle: 'Sôi động · 134 BPM',
    bpm: 134,
    beatsPerBar: 4,
    style: 'pop',
    melody: `
      E5:1 E5:1 E5:2  E5:1 E5:1 E5:2  E5:1 G5:1 C5:1.5 D5:0.5  E5:3.5 R:0.5
      F5:1 F5:1 F5:1.5 F5:0.5  F5:1 E5:1 E5:1 E5:0.5 E5:0.5  E5:1 D5:1 D5:1 E5:1  D5:2 G5:2
      E5:1 E5:1 E5:2  E5:1 E5:1 E5:2  E5:1 G5:1 C5:1.5 D5:0.5  E5:3.5 R:0.5
      F5:1 F5:1 F5:1.5 F5:0.5  F5:1 E5:1 E5:1 E5:0.5 E5:0.5  G5:1 G5:1 F5:1 D5:1  C5:3.5 R:0.5
      G4:1 E5:1 D5:1 C5:1  G4:3 G4:0.5 G4:0.5  G4:1 E5:1 D5:1 C5:1  A4:3.5 R:0.5
      A4:1 F5:1 E5:1 D5:1  B4:3 R:1  G5:1 G5:1 F5:1 D5:1  E5:3.5 R:0.5
    `,
    chords: `
      C:4 C:4 C:4 C:4  F:4 C:4 D7:4 G7:4
      C:4 C:4 C:4 C:4  F:4 C:4 G7:4 C:4
      C:4 C:4 C:4 F:4  F:4 G7:4 G7:4 C:4
    `,
  },
  {
    id: 'we-wish-you',
    title: 'We Wish You a Merry Christmas',
    subtitle: 'Rộn ràng · 148 BPM',
    bpm: 148,
    beatsPerBar: 3,
    style: 'waltz',
    melody: `
      R:2 C5:1
      F5:1 F5:0.5 G5:0.5 F5:0.5 E5:0.5  D5:1 D5:1 D5:1
      G5:1 G5:0.5 A5:0.5 G5:0.5 F5:0.5  E5:1 C5:1 C5:1
      A5:1 A5:0.5 A#5:0.5 A5:0.5 G5:0.5  F5:1 D5:1 C5:0.5 C5:0.5
      D5:1 G5:1 E5:1  F5:2 C5:1
      F5:1 F5:1 F5:1  E5:2 E5:1
      F5:1 E5:1 D5:1  C5:2 G5:1
      A5:1 G5:1 F5:1  C6:1 C5:1 C5:0.5 C5:0.5
      D5:1 G5:1 E5:1  F5:3
    `,
    chords: `
      R:3
      F:3 Dm:3 G7:3 C:3 A7:3 Dm:3 Bb:3 F:3
      F:3 C:3 Dm:3 C:3 F:3 F:3 C7:3 F:3
    `,
  },
  {
    id: 'deck-the-halls',
    title: 'Deck the Halls (Joyful Bells)',
    subtitle: 'Tươi sáng · 128 BPM',
    bpm: 128,
    beatsPerBar: 4,
    style: 'brass',
    melody: `
      G5:1.5 F5:0.5 E5:1 D5:1  C5:1 D5:1 E5:1 C5:1
      D5:0.5 E5:0.5 F5:0.5 D5:0.5 E5:1.5 D5:0.5  C5:1 B4:1 C5:2
      G5:1.5 F5:0.5 E5:1 D5:1  C5:1 D5:1 E5:1 C5:1
      D5:0.5 E5:0.5 F5:0.5 D5:0.5 E5:1.5 D5:0.5  C5:1 B4:1 C5:2
      D5:1.5 E5:0.5 F5:1 D5:1  E5:1.5 F5:0.5 G5:1 D5:1
      E5:0.5 F5:0.5 G5:1 A5:0.5 B5:0.5 C6:1  B5:1 A5:1 G5:2
      G5:1.5 F5:0.5 E5:1 D5:1  C5:1 D5:1 E5:1 C5:1
      A5:0.5 A5:0.5 A5:0.5 A5:0.5 G5:1.5 F5:0.5  E5:1 D5:1 C5:2
    `,
    chords: `
      C:4 C:4 G7:4 C:4
      C:4 C:4 G7:4 C:4
      G7:4 C:4 F:4 G7:4
      C:4 C:4 F:4 C:4
    `,
  },
  {
    id: 'joy-to-the-world',
    title: 'Joy to the World (Celebration)',
    subtitle: 'Hân hoan · 122 BPM',
    bpm: 122,
    beatsPerBar: 4,
    style: 'celebration',
    melody: `
      C6:2 B5:1.5 A5:0.5  G5:3 F5:1  E5:2 D5:2  C5:3 G5:1
      A5:3 A5:1  B5:3 B5:1  C6:3 C6:1  C6:1 B5:1 A5:1 G5:1
      G5:1.5 F5:0.5 E5:1 C6:1  C6:1 B5:1 A5:1 G5:1
      G5:1.5 F5:0.5 E5:1 E5:1  E5:1 E5:1 E5:1 E5:0.5 F5:0.5
      G5:3 F5:0.5 E5:0.5  D5:1 D5:1 D5:1 D5:0.5 E5:0.5
      F5:3 E5:0.5 D5:0.5  E5:1 C6:2 A5:1  G5:1.5 F5:0.5 E5:1 F5:1
      E5:2 D5:2  C5:4
    `,
    chords: `
      C:4 G:4 F:4 C:4
      F:4 G7:4 C:4 C:4
      C:4 C:4 C:4 C:4
      G7:4 G7:4 F:4 C:4
      G7:4 C:4
    `,
  },
]

const NOTE_INDEX: Record<string, number> = {
  C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6,
  G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11,
}

export function noteToMidi(note: string): number | null {
  if (note === 'R') return null
  const m = /^([A-G][#b]?)(-?\d)$/.exec(note)
  if (!m) return null
  return 12 * (parseInt(m[2], 10) + 1) + NOTE_INDEX[m[1]]
}

export const midiToFreq = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12)

export interface NoteEvent {
  midi: number | null
  beats: number
}

export function parseMelody(src: string): NoteEvent[] {
  return src
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((tok) => {
      const [n, b] = tok.split(':')
      return { midi: noteToMidi(n), beats: parseFloat(b) }
    })
}

const CHORD_SHAPES: Record<string, number[]> = {
  '': [0, 4, 7],
  m: [0, 3, 7],
  '7': [0, 4, 7, 10],
}

export interface ChordEvent {
  root: number | null
  notes: number[]
  beats: number
}

export function parseChords(src: string): ChordEvent[] {
  return src
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((tok) => {
      const [name, b] = tok.split(':')
      const beats = parseFloat(b)
      if (name === 'R') return { root: null, notes: [], beats }
      const m = /^([A-G][#b]?)(m|7)?$/.exec(name)
      if (!m) return { root: null, notes: [], beats }
      const root = 48 + NOTE_INDEX[m[1]] // C3..B3
      const shape = CHORD_SHAPES[m[2] ?? '']
      return { root, notes: shape.map((s) => root + 12 + s), beats }
    })
}
