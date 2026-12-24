export interface QualityPreset {
  maxPixelRatio: number
  shadows: boolean
  shadowMapSize: number
  bloom: boolean
  bloomStrength: number
  bloomRadius: number
  bloomThreshold: number
  treePointCount: number
  spiralParticleCount: number
  ornamentCount: number
  snowCount: number
  sparkleCount: number
  snowflake3DCount: number
  secondaryPineCount: number
  fireworkParticles: number
  maxConcurrentFireworks: number
}

/** Single locked HD quality preset for the entire 3D experience. */
export const HD_QUALITY: QualityPreset = {
  maxPixelRatio: 2,
  shadows: true,
  shadowMapSize: 1024,
  bloom: true,
  bloomStrength: 0.24,
  bloomRadius: 0.34,
  bloomThreshold: 0.92,
  treePointCount: 95000,
  spiralParticleCount: 4800,
  ornamentCount: 24,
  snowCount: 2200,
  sparkleCount: 480,
  snowflake3DCount: 24,
  secondaryPineCount: 18,
  fireworkParticles: 180,
  maxConcurrentFireworks: 2,
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** Mulberry32 deterministic PRNG (seeded with 27 as in the Point Cloud reference). */
export function createSeededRandom(seed = 27): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
