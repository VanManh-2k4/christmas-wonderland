/**
 * Signed Distance Field (SDF) primitives & boolean operations
 * used to sculpt organic multi-tier Christmas tree foliage, branches, and star geometry.
 */

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

/** Smooth polynomial minimum (Smooth Union) for organic SDF blending. */
export function smin(a: number, b: number, k: number): number {
  const h = clamp(0.5 + (0.5 * (b - a)) / k, 0, 1)
  return lerp(b, a, h) - k * h * (1 - h)
}

/** Smooth subtraction: cuts shape `b` from `a`. */
export function smax(a: number, b: number, k: number): number {
  return -smin(-a, -b, k)
}

/** Sphere SDF centered at (cx, cy, cz) with radius r. */
export function sdSphere(
  px: number,
  py: number,
  pz: number,
  cx: number,
  cy: number,
  cz: number,
  r: number,
): number {
  const dx = px - cx
  const dy = py - cy
  const dz = pz - cz
  return Math.hypot(dx, dy, dz) - r
}

/** Capsule / line-segment SDF from A to B with radius r. */
export function sdCapsule(
  px: number,
  py: number,
  pz: number,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  r: number,
): number {
  const pax = px - ax
  const pay = py - ay
  const paz = pz - az
  const bax = bx - ax
  const bay = by - ay
  const baz = bz - az
  const denom = bax * bax + bay * bay + baz * baz
  const h = denom > 1e-6 ? clamp((pax * bax + pay * bay + paz * baz) / denom, 0, 1) : 0
  const dx = pax - bax * h
  const dy = pay - bay * h
  const dz = paz - baz * h
  return Math.hypot(dx, dy, dz) - r
}

/** Capped vertical cone SDF with base at y=y0 (radius r0) and top at y=y1 (radius r1). */
export function sdCappedCone(
  px: number,
  py: number,
  pz: number,
  y0: number,
  y1: number,
  r0: number,
  r1: number,
): number {
  const h = y1 - y0
  const y = py - y0
  const t = clamp(y / h, 0, 1)
  const rAtY = lerp(r0, r1, t)
  const radial = Math.hypot(px, pz) - rAtY
  const vertical = Math.max(y0 - py, py - y1)
  const outside = Math.hypot(Math.max(radial, 0), Math.max(vertical, 0))
  const inside = Math.min(Math.max(radial, vertical), 0)
  return outside + inside
}

export interface TreeTierSpec {
  baseY: number
  topY: number
  baseRadius: number
  topRadius: number
  lobes: number
  phase: number
  droop: number
}

export const TREE_HEIGHT = 7.4
export const TREE_BASE_Y = 0.65
export const TREE_TIER_COUNT = 9

/** Precomputed 9 organic foliage tiers with non-uniform radii, lobe counts, and phase offsets. */
export const TREE_TIERS: TreeTierSpec[] = Array.from({ length: TREE_TIER_COUNT }, (_, i) => {
  const t0 = i / TREE_TIER_COUNT
  const t1 = (i + 1.28) / TREE_TIER_COUNT
  const baseY = TREE_BASE_Y + t0 * (TREE_HEIGHT - 0.55)
  const topY = Math.min(TREE_BASE_Y + TREE_HEIGHT + 0.15, TREE_BASE_Y + t1 * (TREE_HEIGHT - 0.15))
  // Slight bell curve profile: fuller lower-middle, graceful slender crown
  const profile = Math.pow(1 - t0, 1.08) * (1 + 0.08 * Math.sin(t0 * Math.PI))
  const baseRadius = 2.45 * profile + 0.14
  const topRadius = Math.max(0.06, baseRadius * (0.28 + 0.08 * (1 - t0)))
  const lobes = Math.max(5, Math.round(11 - i * 0.65))
  const phase = i * 1.17 + Math.sin(i * 2.3) * 0.35
  const droop = 0.34 * (1 - t0 * 0.68)
  return { baseY, topY, baseRadius, topRadius, lobes, phase, droop }
})

/**
 * Evaluates the composite SDF of the 9-tier organic Christmas tree at (x, y, z).
 * Uses Smooth Union across fluted, drooping tiered boughs so the silhouette has real depth
 * and never looks like a single flat cone.
 */
export function sdChristmasTree(x: number, y: number, z: number): number {
  const angle = Math.atan2(z, x)
  const r = Math.hypot(x, z)
  let d = 1e6

  for (let i = 0; i < TREE_TIERS.length; i++) {
    const tier = TREE_TIERS[i]
    if (y < tier.baseY - 0.85 || y > tier.topY + 0.55) continue
    const hFrac = clamp((y - tier.baseY) / (tier.topY - tier.baseY), 0, 1)
    // Branch flute modulation + organic irregularity
    const flute =
      0.86 +
      0.16 * Math.cos(angle * tier.lobes + tier.phase) +
      0.06 * Math.sin(angle * (tier.lobes * 2 - 1) - tier.phase * 1.4)
    const droopOffset = tier.droop * Math.pow(clamp(r / Math.max(tier.baseRadius, 0.2), 0, 1.2), 1.45) * (1 - hFrac)
    const adjY = y + droopOffset
    const coneD = sdCappedCone(x, adjY, z, tier.baseY, tier.topY, tier.baseRadius * flute, tier.topRadius * flute)
    d = smin(d, coneD, 0.22)
  }

  return d
}

/** Helper: outer radius of the tree silhouette at a given height y and azimuth angle. */
export function getTreeRadiusAt(y: number, angle: number): number {
  let maxR = 0.08
  for (let i = 0; i < TREE_TIERS.length; i++) {
    const tier = TREE_TIERS[i]
    if (y < tier.baseY - 0.15 || y > tier.topY + 0.05) continue
    const hFrac = clamp((y - tier.baseY) / (tier.topY - tier.baseY), 0, 1)
    const flute =
      0.86 +
      0.16 * Math.cos(angle * tier.lobes + tier.phase) +
      0.06 * Math.sin(angle * (tier.lobes * 2 - 1) - tier.phase * 1.4)
    const r = lerp(tier.baseRadius, tier.topRadius, Math.pow(hFrac, 0.92)) * flute
    if (r > maxR) maxR = r
  }
  return maxR
}
