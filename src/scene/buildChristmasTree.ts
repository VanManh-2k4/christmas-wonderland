import * as THREE from 'three'
import type { ProceduralTextureSet } from './proceduralTextures'
import type { QualityPreset } from './quality'
import { createSeededRandom } from './quality'
import { clamp, lerp } from './sdf'

export const PARTICLE_TREE_HEIGHT = 5.35
export const PARTICLE_TREE_BASE_Y = 0.28
export const PARTICLE_TREE_BASE_R = 1.82

export type TreePhase = 'orbit' | 'assembling' | 'formed' | 'dispersing'

export interface TreeUpdateState {
  time: number
  dt: number
  beatPulse: number
  reducedMotion: boolean
}

export interface ChristmasTreeHandle {
  group: THREE.Group
  interactables: THREE.Object3D[]
  starWorldPosition: THREE.Vector3
  getPhase: () => TreePhase
  startIntro: () => void
  triggerDisperse: () => boolean
  triggerStarBurst: () => THREE.Vector3
  triggerOrnament: (id: number) => { position: THREE.Vector3; color: THREE.Color } | null
  toggleGift: (id: number) => { position: THREE.Vector3; color: THREE.Color; opened: boolean } | null
  setHovered: (hit: { type: 'star' | 'ornament' | 'gift' | 'tree' | 'bell'; id: number } | null) => void
  update: (state: TreeUpdateState) => void
  dispose: () => void
}

/** Radius profile of the slender conical Particle Art Christmas tree with organic layered tiers. */
function getConeTreeRadius(hNorm: number, angle: number): number {
  const baseProfile = PARTICLE_TREE_BASE_R * Math.pow(1 - hNorm, 1.06) + 0.03
  const tierWave = 1 + 0.12 * Math.sin(hNorm * Math.PI * 13.0) * (1 - hNorm * 0.45)
  const branchFlute = 1 + 0.06 * Math.cos(angle * 7.0 + hNorm * 10.0)
  return baseProfile * tierWave * branchFlute
}

/** Tests if 2D point (x, y) lies inside a 5-pointed star of given outer/inner radius. */
function pointIn5Star(x: number, y: number, outerR: number, innerR: number): boolean {
  const a = Math.atan2(y, x) - Math.PI / 2
  const r = Math.hypot(x, y)
  const sector = (Math.PI * 2) / 5
  // Fold angle into [0, sector/2]
  let modA = ((a % sector) + sector) % sector
  if (modA > sector * 0.5) modA = sector - modA
  const t = modA / (sector * 0.5)
  // Exact straight-edge polar boundary between outer tip and inner valley
  const x0 = outerR
  const y0 = 0
  const x1 = innerR * Math.cos(sector * 0.5)
  const y1 = innerR * Math.sin(sector * 0.5)
  const cosA = Math.cos(modA)
  const sinA = Math.sin(modA)
  const denom = (y1 - y0) * cosA - (x1 - x0) * sinA
  if (Math.abs(denom) < 1e-6) return r <= lerp(outerR, innerR, t)
  const rEdge = (x0 * y1 - y0 * x1) / denom
  return r <= Math.abs(rEdge)
}

/** Creates a sculpted 3D double-loop ribbon bow with curved flowing tails for ground gift boxes. */
function createBowGroup(material: THREE.Material, scale = 1): THREE.Group {
  const bow = new THREE.Group()
  const loopGeo = new THREE.TorusGeometry(0.09 * scale, 0.024 * scale, 12, 22)
  const knotGeo = new THREE.SphereGeometry(0.038 * scale, 12, 10)

  for (let i = 0; i < 4; i++) {
    const loop = new THREE.Mesh(loopGeo, material)
    const angle = (i * Math.PI) / 2 + Math.PI / 4
    loop.position.set(Math.cos(angle) * 0.075 * scale, 0.048 * scale, Math.sin(angle) * 0.075 * scale)
    loop.rotation.set(0.45, -angle, 0.25)
    loop.scale.set(1.18, 0.72, 0.85)
    bow.add(loop)
  }

  for (const side of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.035 * scale, 0),
      new THREE.Vector3(side * 0.07 * scale, 0.02 * scale, 0.06 * scale),
      new THREE.Vector3(side * 0.14 * scale, -0.025 * scale, 0.13 * scale),
    ])
    const tail = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.014 * scale, 6, false), material)
    bow.add(tail)
  }

  const knot = new THREE.Mesh(knotGeo, material)
  knot.position.y = 0.038 * scale
  bow.add(knot)
  return bow
}

interface OrnamentHitInfo {
  id: number
  hitbox: THREE.Mesh
  color: THREE.Color
}

interface GiftItem {
  id: number
  root: THREE.Group
  lidPivot: THREE.Group
  glowCore: THREE.Mesh
  glowMat: THREE.MeshBasicMaterial
  boxMat: THREE.MeshStandardMaterial
  accentColor: THREE.Color
  baseY: number
  opened: boolean
  openProgress: number
  hoverProgress: number
}

const PHASE_DURATIONS = {
  orbitInitial: 2.3,
  orbitAfterDisperse: 2.1,
  assembling: 2.8,
  dispersing: 1.75,
}

export function buildChristmasTree(
  preset: QualityPreset,
  textures: ProceduralTextureSet,
  onPhaseChange?: (phase: TreePhase) => void,
): ChristmasTreeHandle {
  const rng = createSeededRandom(27)
  const group = new THREE.Group()
  const interactables: THREE.Object3D[] = []
  const disposables: Array<{ dispose: () => void }> = []
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item)
    return item
  }

  // ---------------------------------------------------------------------------
  // 1. 100% PARTICLE CHRISTMAS TREE:
  //    Tree Canopy + Spiral Light Ribbon + 5-Pointed Star + Ornament Baubles
  //    ALL sculpted strictly from 3x larger Cyan (Xanh thanh), Blue (Xanh dương), & White particles!
  // ---------------------------------------------------------------------------
  const canopyCount = preset.treePointCount
  const spiralCount = preset.spiralParticleCount
  const starParticleCount = 3200
  const particlesPerOrnament = 180
  const ornamentTotalParticles = preset.ornamentCount * particlesPerOrnament
  const totalCount = canopyCount + spiralCount + starParticleCount + ornamentTotalParticles

  const pcPos = new Float32Array(totalCount * 3)
  const pcCol = new Float32Array(totalCount * 3)
  const pcOrbit = new Float32Array(totalCount * 4)
  const pcDisperseDir = new Float32Array(totalCount * 3)
  const pcSize = new Float32Array(totalCount)
  const pcOpacity = new Float32Array(totalCount)
  const pcBright = new Float32Array(totalCount)
  const pcPhase = new Float32Array(totalCount)
  const pcLayer = new Float32Array(totalCount)

  // Mystical Dark Palette: ~78% Obsidian Black & Xanh Than + ~18% Deep Sapphire Blue + ~4% Subtle Ice Spark
  const colIceSpark = new THREE.Color('#CBE4FF')       // Điểm sáng rất ít (hạn chế tối đa màu trắng)
  const colObsidian = new THREE.Color('#040A17')       // Đen ánh xanh than
  const colCharcoalDeep = new THREE.Color('#091833')   // Xanh than đậm
  const colCharcoalMid = new THREE.Color('#102854')    // Xanh than chuẩn
  const colCharcoalLight = new THREE.Color('#183A75')  // Xanh than sáng
  const colSapphire = new THREE.Color('#1E56B5')       // Xanh dương đêm
  const colElectricBlue = new THREE.Color('#347EE8')   // Xanh dương ánh sáng 3D
  const tmpCol = new THREE.Color()

  const writeOrbitAndDisperse = (idx: number, tx: number, ty: number, tz: number, angleHint: number) => {
    const i3 = idx * 3
    pcPos[i3] = tx
    pcPos[i3 + 1] = ty
    pcPos[i3 + 2] = tz

    // Wide full-screen 3D galaxy spread so on initial load the particles fill the ENTIRE screen
    const i4 = idx * 4
    const orbitLayer = rng()
    const orbitR = orbitLayer < 0.3 ? 3.2 + rng() * 4.0 : orbitLayer < 0.7 ? 6.5 + rng() * 5.8 : 11.5 + rng() * 6.5
    pcOrbit[i4] = orbitR
    pcOrbit[i4 + 1] = rng() * Math.PI * 2
    pcOrbit[i4 + 2] = -1.2 + rng() * 9.8
    pcOrbit[i4 + 3] = (0.32 + rng() * 0.65) * (rng() > 0.2 ? 1 : -1)

    const burstTheta = angleHint + (rng() - 0.5) * 1.25
    const burstRad = 2.0 + rng() * 3.4
    pcDisperseDir[i3] = Math.cos(burstTheta) * burstRad
    pcDisperseDir[i3 + 1] = (rng() - 0.32) * 2.8
    pcDisperseDir[i3 + 2] = Math.sin(burstTheta) * burstRad
  }

  let cursor = 0

  // (A) TREE CANOPY PARTICLES
  for (let i = 0; i < canopyCount; i++) {
    const u = 1 - Math.pow(rng(), 0.56)
    const hNorm = clamp(u, 0, 1)
    const y = PARTICLE_TREE_BASE_Y + hNorm * PARTICLE_TREE_HEIGHT

    const angle = i * 2.3999632 + (rng() - 0.5) * 1.35
    const maxR = getConeTreeRadius(hNorm, angle)
    const isOuterShell = rng() < 0.78
    const radialFrac = isOuterShell
      ? 0.74 + 0.26 * Math.pow(rng(), 0.45) + (rng() - 0.5) * 0.07
      : Math.pow(rng(), 0.75) * 0.72

    const r = Math.max(0.01, maxR * radialFrac)
    const tx = Math.cos(angle) * r + (rng() - 0.5) * 0.065 * (1 - hNorm * 0.6)
    const ty = y + (rng() - 0.5) * 0.055
    const tz = Math.sin(angle) * r + (rng() - 0.5) * 0.065 * (1 - hNorm * 0.6)

    writeOrbitAndDisperse(cursor, tx, ty, tz, angle)

    const roll = rng()
    if (roll < 0.28) {
      // 28% Obsidian black-navy for mysterious 3D shadow depth
      tmpCol.copy(colObsidian).lerp(colCharcoalDeep, rng())
      pcSize[cursor] = 1.15 + rng() * 1.05
      pcOpacity[cursor] = 0.78 + rng() * 0.2
      pcBright[cursor] = 0.85 + rng() * 0.15
    } else if (roll < 0.78) {
      // 50% Rich Xanh Than (charcoal navy blue) — total 78% dark obsidian/xanh than
      tmpCol.copy(isOuterShell ? colCharcoalMid : colCharcoalDeep).lerp(colCharcoalLight, rng() * (isOuterShell ? 0.9 : 0.45))
      pcSize[cursor] = 1.2 + rng() * 1.1
      pcOpacity[cursor] = 0.74 + rng() * 0.22
      pcBright[cursor] = 0.95 + rng() * 0.22
    } else if (roll < 0.96) {
      // 18% Deep Sapphire / Nocturnal Electric Blue
      tmpCol.copy(colSapphire).lerp(colElectricBlue, rng())
      pcSize[cursor] = 1.15 + rng() * 1.0
      pcOpacity[cursor] = 0.7 + rng() * 0.22
      pcBright[cursor] = 1.02 + rng() * 0.25
    } else {
      // Only 4% subtle ice-silver glint (minimal white!)
      tmpCol.copy(colElectricBlue).lerp(colIceSpark, 0.55 + rng() * 0.45)
      pcSize[cursor] = 1.05 + rng() * 0.85
      pcOpacity[cursor] = 0.72 + rng() * 0.2
      pcBright[cursor] = 1.15 + rng() * 0.25
    }

    const i3 = cursor * 3
    pcCol[i3] = tmpCol.r
    pcCol[i3 + 1] = tmpCol.g
    pcCol[i3 + 2] = tmpCol.b
    pcPhase[cursor] = rng() * Math.PI * 2
    pcLayer[cursor] = hNorm
    cursor++
  }

  // (B) SPIRAL LIGHT RIBBON — 100% PARTICLES (5.2 turns from base to tip)
  const spiralTurns = 5.2
  const spiralPts: THREE.Vector3[] = []
  for (let i = 0; i <= 220; i++) {
    const t = i / 220
    const y = PARTICLE_TREE_BASE_Y + 0.08 + t * (PARTICLE_TREE_HEIGHT - 0.14)
    const angle = t * spiralTurns * Math.PI * 2
    const r = getConeTreeRadius(t, angle) * 1.07 + 0.06 * (1 - t * 0.6)
    spiralPts.push(new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r))
  }
  const spiralCurve = new THREE.CatmullRomCurve3(spiralPts)
  const tmpPt = new THREE.Vector3()

  for (let i = 0; i < spiralCount; i++) {
    const t = i / spiralCount
    spiralCurve.getPointAt(t, tmpPt)
    const spread = 0.055 * (1 - t * 0.5)
    const tx = tmpPt.x + (rng() - 0.5) * spread
    const ty = tmpPt.y + (rng() - 0.5) * spread
    const tz = tmpPt.z + (rng() - 0.5) * spread
    const angle = Math.atan2(tz, tx)

    writeOrbitAndDisperse(cursor, tx, ty, tz, angle)

    // Mystical nocturnal sapphire & deep electric-blue spiral ribbon (minimal white)
    const rRoll = rng()
    tmpCol.copy(rRoll > 0.84 ? colIceSpark : rRoll > 0.35 ? colElectricBlue : colCharcoalLight)
    const i3 = cursor * 3
    pcCol[i3] = tmpCol.r
    pcCol[i3 + 1] = tmpCol.g
    pcCol[i3 + 2] = tmpCol.b
    pcSize[cursor] = 1.45 + rng() * 0.9
    pcOpacity[cursor] = 0.76 + rng() * 0.18
    pcBright[cursor] = 1.05 + rng() * 0.25
    pcPhase[cursor] = t * Math.PI * 16.0 + rng() * 0.5
    pcLayer[cursor] = t
    cursor++
  }

  // (C) 5-POINTED 3D STAR TOPPER — 100% PARTICLES
  const starY = PARTICLE_TREE_BASE_Y + PARTICLE_TREE_HEIGHT + 0.34
  const starOuterR = 0.44
  const starInnerR = 0.18
  let starPlaced = 0
  let starTries = 0
  while (starPlaced < starParticleCount && starTries < starParticleCount * 12) {
    starTries++
    const sx = (rng() * 2 - 1) * starOuterR
    const sy = (rng() * 2 - 1) * starOuterR
    if (!pointIn5Star(sx, sy, starOuterR, starInnerR)) continue

    // Beveled 3D thickness (thicker at center, tapering to sharp star tips)
    const distNorm = Math.min(1, Math.hypot(sx, sy) / starOuterR)
    const maxZ = 0.11 * (1 - distNorm * 0.82)
    const sz = (rng() * 2 - 1) * maxZ

    const tx = sx
    const ty = starY + sy
    const tz = sz
    writeOrbitAndDisperse(cursor, tx, ty, tz, Math.atan2(sy, sx))

    // Mystical glowing sapphire star with subtle silver-blue core
    tmpCol.copy(colIceSpark).lerp(colElectricBlue, 0.32 + distNorm * 0.55)
    const i3 = cursor * 3
    pcCol[i3] = tmpCol.r
    pcCol[i3 + 1] = tmpCol.g
    pcCol[i3 + 2] = tmpCol.b
    pcSize[cursor] = 1.35 + rng() * 0.85
    pcOpacity[cursor] = 0.82 + rng() * 0.14
    pcBright[cursor] = 1.12 + (1 - distNorm) * 0.32
    pcPhase[cursor] = rng() * Math.PI * 2
    pcLayer[cursor] = 1.0
    cursor++
    starPlaced++
  }

  // (D) ORNAMENT BAUBLES ON THE TREE — 100% PARTICLES (Spherical glowing clusters)
  const ornamentHitInfos: OrnamentHitInfo[] = []
  const hitSphereGeo = track(new THREE.SphereGeometry(1, 10, 8))
  const invisibleHitMat = track(new THREE.MeshBasicMaterial({ visible: false }))

  const ornamentColors = [colCharcoalMid, colCharcoalLight, colSapphire, colObsidian, colElectricBlue]

  for (let o = 0; o < preset.ornamentCount; o++) {
    const frac = (o + 0.35 + rng() * 0.4) / preset.ornamentCount
    const hNorm = lerp(0.1, 0.85, Math.pow(frac, 0.85))
    const cy = PARTICLE_TREE_BASE_Y + hNorm * PARTICLE_TREE_HEIGHT
    const angle = o * 2.39996 + (rng() - 0.5) * 0.4
    const radOnTree = getConeTreeRadius(hNorm, angle) * (0.94 + rng() * 0.08)
    const cx = Math.cos(angle) * radOnTree
    const cz = Math.sin(angle) * radOnTree
    const orbR = lerp(0.16, 0.105, hNorm)
    const orbCol = ornamentColors[o % ornamentColors.length]

    // Invisible hitbox so clicking a particle bauble still bursts & reveals a wish
    const hitbox = new THREE.Mesh(hitSphereGeo, invisibleHitMat)
    hitbox.position.set(cx, cy, cz)
    hitbox.scale.setScalar(orbR * 1.3)
    hitbox.userData.interactive = { type: 'ornament', id: o }
    interactables.push(hitbox)
    group.add(hitbox)
    ornamentHitInfos.push({ id: o, hitbox, color: orbCol.clone() })

    for (let p = 0; p < particlesPerOrnament; p++) {
      const th = rng() * Math.PI * 2
      const ph = Math.acos(2 * rng() - 1)
      const sr = orbR * (0.78 + 0.22 * rng())
      const tx = cx + Math.sin(ph) * Math.cos(th) * sr
      const ty = cy + Math.cos(ph) * sr
      const tz = cz + Math.sin(ph) * Math.sin(th) * sr

      writeOrbitAndDisperse(cursor, tx, ty, tz, angle)
      tmpCol.copy(orbCol).lerp(colElectricBlue, rng() * 0.35)
      const i3 = cursor * 3
      pcCol[i3] = tmpCol.r
      pcCol[i3 + 1] = tmpCol.g
      pcCol[i3 + 2] = tmpCol.b
      pcSize[cursor] = 1.45 + rng() * 0.95
      pcOpacity[cursor] = 0.82 + rng() * 0.18
      pcBright[cursor] = 1.2 + rng() * 0.35
      pcPhase[cursor] = rng() * Math.PI * 2
      pcLayer[cursor] = hNorm
      cursor++
    }
  }

  const pcGeo = track(new THREE.BufferGeometry())
  pcGeo.setAttribute('position', new THREE.BufferAttribute(pcPos.subarray(0, cursor * 3), 3))
  pcGeo.setAttribute('color', new THREE.BufferAttribute(pcCol.subarray(0, cursor * 3), 3))
  pcGeo.setAttribute('aOrbit', new THREE.BufferAttribute(pcOrbit.subarray(0, cursor * 4), 4))
  pcGeo.setAttribute('aDisperseDir', new THREE.BufferAttribute(pcDisperseDir.subarray(0, cursor * 3), 3))
  pcGeo.setAttribute('aSize', new THREE.BufferAttribute(pcSize.subarray(0, cursor), 1))
  pcGeo.setAttribute('aOpacity', new THREE.BufferAttribute(pcOpacity.subarray(0, cursor), 1))
  pcGeo.setAttribute('aBright', new THREE.BufferAttribute(pcBright.subarray(0, cursor), 1))
  pcGeo.setAttribute('aPhase', new THREE.BufferAttribute(pcPhase.subarray(0, cursor), 1))
  pcGeo.setAttribute('aLayer', new THREE.BufferAttribute(pcLayer.subarray(0, cursor), 1))

  // GLSL Shader with 3x LARGER crisp glowing particles (cyan / blue / white)
  const pcMat = track(
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, preset.maxPixelRatio) },
        uBeat: { value: 0 },
        uHover: { value: 0 },
        uFormAmount: { value: 0 },
        uAssembleWave: { value: 0 },
        uDisperseKick: { value: 0 },
      },
      vertexShader: /* glsl */ `
        attribute vec4 aOrbit;
        attribute vec3 aDisperseDir;
        attribute float aSize;
        attribute float aOpacity;
        attribute float aBright;
        attribute float aPhase;
        attribute float aLayer;

        varying vec3 vColor;
        varying float vAlpha;
        varying float vBright;

        uniform float uTime;
        uniform float uPixelRatio;
        uniform float uBeat;
        uniform float uHover;
        uniform float uFormAmount;
        uniform float uAssembleWave;
        uniform float uDisperseKick;

        void main() {
          vColor = color;

          // 1. Formed Christmas tree position with gentle internal shimmer drift
          vec3 targetPos = position;
          float drift = 0.015 * (0.4 + 0.6 * aLayer);
          targetPos.x += sin(uTime * 0.9 + aPhase + targetPos.y * 1.4) * drift;
          targetPos.z += cos(uTime * 0.8 + aPhase * 1.3 + targetPos.y * 1.1) * drift;
          targetPos.y += sin(uTime * 0.65 + aPhase * 2.0) * 0.011;

          // 2. 3D multi-layer orbital position around tree center
          float orbitAngle = aOrbit.y + uTime * aOrbit.w;
          float tilt = sin(orbitAngle * 1.5 + aPhase) * 0.55;
          vec3 orbitPos = vec3(
            cos(orbitAngle) * aOrbit.x,
            aOrbit.z + tilt + sin(uTime * 0.7 + aPhase) * 0.25,
            sin(orbitAngle) * aOrbit.x
          );

          // 3. Staggered per-layer smooth convergence (bottom-to-top organic assembly)
          float stagger = clamp((uFormAmount * 1.45) - aLayer * 0.45, 0.0, 1.0);
          float eased = stagger * stagger * (3.0 - 2.0 * stagger);

          vec3 pos = mix(orbitPos, targetPos, eased);
          float swirlArc = sin(eased * 3.1415926) * (1.0 - eased) * 0.65;
          float sCos = cos(swirlArc);
          float sSin = sin(swirlArc);
          pos.xz = mat2(sCos, -sSin, sSin, sCos) * pos.xz;

          pos += aDisperseDir * uDisperseKick * 0.55;

          float waveBand = exp(-pow((aLayer - uAssembleWave) * 7.5, 2.0)) * sin(uFormAmount * 3.1415926);

          vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
          gl_Position = projectionMatrix * mvPos;

          float twinkle = 0.7 + 0.3 * sin(uTime * (1.8 + fract(aPhase) * 2.6) + aPhase * 6.0);
          float orbitBoost = mix(0.88, 1.0, eased);
          vBright = aBright * twinkle * orbitBoost * (1.0 + uBeat * 0.16 + uHover * 0.15 + waveBand * 0.72);
          vAlpha = aOpacity * (0.76 + 0.24 * twinkle) * mix(0.75, 1.0, eased);

          // Large 3D orbs with depth shading
          float streakScale = 1.0 + (1.0 - eased) * 0.12 + waveBand * 0.2;
          gl_PointSize = clamp(aSize * streakScale * uPixelRatio * (24.0 / max(-mvPos.z, 2.5)), 2.2, 15.5);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vAlpha;
        varying float vBright;

        void main() {
          vec2 c = gl_PointCoord - vec2(0.5);
          float d = length(c);
          if (d > 0.5) discard;
          // 3D shaded sphere feel on each particle: subtle top-left rim light + deep dark edge
          float sphereShade = 0.62 + 0.38 * clamp(1.0 - length(c + vec2(0.14, -0.14)) * 1.65, 0.0, 1.0);
          float core = smoothstep(0.46, 0.12, d);
          vec3 col = vColor * vBright * sphereShade;
          gl_FragColor = vec4(col, core * vAlpha * 0.68);
        }
      `,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    }),
  )

  const pointCloud = new THREE.Points(pcGeo, pcMat)
  pointCloud.frustumCulled = false
  group.add(pointCloud)

  // Invisible raycast hitboxes for Tree & Star
  const hitboxGeo = track(new THREE.ConeGeometry(PARTICLE_TREE_BASE_R * 0.92, PARTICLE_TREE_HEIGHT * 0.9, 14))
  const treeHitbox = new THREE.Mesh(hitboxGeo, invisibleHitMat)
  treeHitbox.position.y = PARTICLE_TREE_BASE_Y + PARTICLE_TREE_HEIGHT * 0.46
  treeHitbox.userData.interactive = { type: 'tree', id: 0 }
  interactables.push(treeHitbox)
  group.add(treeHitbox)

  const starHitbox = new THREE.Mesh(hitSphereGeo, invisibleHitMat)
  starHitbox.position.set(0, starY, 0)
  starHitbox.scale.setScalar(0.5)
  starHitbox.userData.interactive = { type: 'star', id: 0 }
  interactables.push(starHitbox)
  group.add(starHitbox)

  // Expanding shockwave ring & point light at star apex
  const ringGeo = track(new THREE.RingGeometry(0.28, 0.36, 48))
  const ringMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x38e8ff,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  )
  const starRing = new THREE.Mesh(ringGeo, ringMat)
  starRing.position.set(0, starY, 0)
  group.add(starRing)

  const starLight = new THREE.PointLight(0x6ceeff, 2.8, 13, 1.6)
  starLight.position.set(0, starY, 0)
  group.add(starLight)

  // ---------------------------------------------------------------------------
  // 2. LUMINOUS GROUND RING + 3D GIFT BOXES AT TREE BASE
  // ---------------------------------------------------------------------------
  const haloGeo = track(new THREE.PlaneGeometry(5.6, 5.6))
  haloGeo.rotateX(-Math.PI / 2)
  const haloMat = track(
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uBoost: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        uniform float uTime;
        uniform float uBoost;

        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          float r = length(p);
          if (r > 1.0) discard;

          float centerGlow = exp(-r * r * 5.2) * 0.72;
          float ring1 = exp(-pow((r - 0.60) * 15.0, 2.0)) * (0.52 + 0.16 * sin(uTime * 2.4));
          float ring2 = exp(-pow((r - 0.82) * 16.0, 2.0)) * 0.24;
          float fade = smoothstep(1.0, 0.25, r);

          vec3 centerCol = vec3(0.12, 0.34, 0.72);
          vec3 ringCol = vec3(0.08, 0.26, 0.58);
          vec3 col = mix(ringCol, centerCol, clamp(centerGlow * 1.15, 0.0, 1.0));

          float alpha = (centerGlow + ring1 + ring2) * fade * (0.44 + uBoost * 0.3);
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  )
  const groundHalo = new THREE.Mesh(haloGeo, haloMat)
  groundHalo.position.y = 0.03
  group.add(groundHalo)

  const baseLight = new THREE.PointLight(0x4da6ff, 2.6, 10, 1.7)
  baseLight.position.set(0, 0.65, 0.75)
  group.add(baseLight)

  const giftSpecs = [
    { x: 0.06, z: 1.15, w: 0.72, h: 0.56, d: 0.72, rotY: 0.24, box: '#163B70', ribbon: '#F5C96A', emissive: 0.25, metal: 0.2, rough: 0.55 },
    { x: -0.98, z: 1.18, w: 0.56, h: 0.44, d: 0.56, rotY: -0.36, box: '#8C1432', ribbon: '#F5C96A', emissive: 0.16, metal: 0.15, rough: 0.68 },
    { x: 1.02, z: 0.96, w: 0.52, h: 0.5, d: 0.52, rotY: 0.58, box: '#0D264C', ribbon: '#75C9FF', emissive: 0.18, metal: 0.52, rough: 0.26 },
  ]

  const gifts: GiftItem[] = []
  giftSpecs.forEach((spec, idx) => {
    const root = new THREE.Group()
    const baseY = 0.02
    root.position.set(spec.x, baseY, spec.z)
    root.rotation.y = spec.rotY

    const boxMat = track(
      new THREE.MeshStandardMaterial({
        color: spec.box,
        emissive: spec.box,
        emissiveIntensity: spec.emissive,
        roughness: spec.rough,
        metalness: spec.metal,
        normalMap: textures.fabricNormal,
        normalScale: new THREE.Vector2(0.35, 0.35),
      }),
    )
    const ribbonMat = track(
      new THREE.MeshStandardMaterial({
        color: spec.ribbon,
        emissive: spec.ribbon,
        emissiveIntensity: idx === 0 ? 0.35 : 0.22,
        roughness: 0.2,
        metalness: 0.85,
        roughnessMap: textures.metalRoughness,
      }),
    )

    const bodyH = spec.h * 0.8
    const bodyMesh = new THREE.Mesh(track(new THREE.BoxGeometry(spec.w, bodyH, spec.d)), boxMat)
    bodyMesh.position.y = bodyH / 2
    bodyMesh.castShadow = preset.shadows
    bodyMesh.receiveShadow = preset.shadows
    bodyMesh.userData.interactive = { type: 'gift', id: idx }
    interactables.push(bodyMesh)
    root.add(bodyMesh)

    const ribT = 0.022
    const ribW = Math.min(spec.w, spec.d) * 0.17
    const ribX = new THREE.Mesh(track(new THREE.BoxGeometry(spec.w + ribT, bodyH + 0.006, ribW)), ribbonMat)
    ribX.position.y = bodyH / 2
    const ribZ = new THREE.Mesh(track(new THREE.BoxGeometry(ribW, bodyH + 0.006, spec.d + ribT)), ribbonMat)
    ribZ.position.y = bodyH / 2
    root.add(ribX, ribZ)

    const glowMat = track(
      new THREE.MeshBasicMaterial({
        color: 0x6ceeff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    const glowCore = new THREE.Mesh(track(new THREE.SphereGeometry(Math.min(spec.w, spec.d) * 0.38, 16, 12)), glowMat)
    glowCore.position.y = bodyH * 0.84
    root.add(glowCore)

    const lidH = spec.h * 0.22
    const lidW = spec.w * 1.07
    const lidD = spec.d * 1.07
    const lidPivot = new THREE.Group()
    lidPivot.position.set(0, bodyH, -lidD / 2)
    root.add(lidPivot)

    const lidMesh = new THREE.Mesh(track(new THREE.BoxGeometry(lidW, lidH, lidD)), boxMat)
    lidMesh.position.set(0, lidH / 2, lidD / 2)
    lidMesh.castShadow = preset.shadows
    lidMesh.userData.interactive = { type: 'gift', id: idx }
    interactables.push(lidMesh)
    lidPivot.add(lidMesh)

    const lidRibX = new THREE.Mesh(track(new THREE.BoxGeometry(lidW + ribT, lidH + ribT, ribW)), ribbonMat)
    lidRibX.position.set(0, lidH / 2, lidD / 2)
    const lidRibZ = new THREE.Mesh(track(new THREE.BoxGeometry(ribW, lidH + ribT, lidD + ribT)), ribbonMat)
    lidRibZ.position.set(0, lidH / 2, lidD / 2)
    lidPivot.add(lidRibX, lidRibZ)

    const bow = createBowGroup(ribbonMat, Math.min(spec.w, spec.d) * 1.25)
    bow.position.set(0, lidH + 0.01, lidD / 2)
    lidPivot.add(bow)

    group.add(root)
    gifts.push({
      id: idx,
      root,
      lidPivot,
      glowCore,
      glowMat,
      boxMat,
      accentColor: new THREE.Color(spec.ribbon),
      baseY,
      opened: false,
      openProgress: 0,
      hoverProgress: 0,
    })
  })

  // ---------------------------------------------------------------------------
  // STATE MACHINE & ANIMATION UPDATE LOOP
  // ---------------------------------------------------------------------------
  let started = false
  let phase: TreePhase = 'orbit'
  let phaseTime = 0
  let hasCompletedIntro = false
  let introReveal = 0
  let orbitTargetDuration = PHASE_DURATIONS.orbitInitial

  const startIntro = () => {
    started = true
    phase = 'orbit'
    phaseTime = 0
    hasCompletedIntro = false
    introReveal = 0
    orbitTargetDuration = PHASE_DURATIONS.orbitInitial
    onPhaseChange?.('orbit')
  }
  let formAmount = 0
  let disperseKick = 0
  let assembleWave = 0

  let starBoost = 0
  let hoverBlend = 0
  let starRingProgress = 1
  let hoveredTarget: { type: 'star' | 'ornament' | 'gift' | 'tree' | 'bell'; id: number } | null = null
  const worldPosTmp = new THREE.Vector3()
  const starWorldPosition = new THREE.Vector3(0, starY, 0)

  const setPhase = (next: TreePhase) => {
    if (phase === next) return
    phase = next
    phaseTime = 0
    onPhaseChange?.(next)
  }

  const triggerDisperse = (): boolean => {
    if (phase !== 'formed') return false
    setPhase('dispersing')
    starBoost = 1.9
    starRingProgress = 0
    return true
  }

  const triggerStarBurst = () => {
    starBoost = 1.65
    starRingProgress = 0
    starHitbox.getWorldPosition(starWorldPosition)
    return starWorldPosition.clone()
  }

  const triggerOrnament = (id: number) => {
    const item = ornamentHitInfos[id]
    if (!item) return null
    item.hitbox.getWorldPosition(worldPosTmp)
    return { position: worldPosTmp.clone(), color: item.color.clone() }
  }

  const toggleGift = (id: number) => {
    const gift = gifts[id]
    if (!gift) return null
    gift.opened = !gift.opened
    gift.root.getWorldPosition(worldPosTmp)
    worldPosTmp.y += 0.44
    return { position: worldPosTmp.clone(), color: gift.accentColor.clone(), opened: gift.opened }
  }

  const setHovered = (hit: { type: 'star' | 'ornament' | 'gift' | 'tree' | 'bell'; id: number } | null) => {
    hoveredTarget = hit
  }

  const update = ({ time, dt, beatPulse, reducedMotion }: TreeUpdateState) => {
    if (!started) return
    const motionScale = reducedMotion ? 0.35 : 1.0
    const t = time * motionScale

    phaseTime += dt
    if (phase === 'orbit') {
      formAmount = 0
      disperseKick = Math.max(0, disperseKick - dt * 1.4)
      assembleWave = 0
      if (phaseTime >= orbitTargetDuration) setPhase('assembling')
    } else if (phase === 'assembling') {
      const p = clamp(phaseTime / PHASE_DURATIONS.assembling, 0, 1)
      formAmount = p
      assembleWave = p
      disperseKick = 0
      if (!hasCompletedIntro) {
        introReveal = clamp(p * 1.25, 0, 1)
      }
      if (p >= 1) {
        formAmount = 1
        hasCompletedIntro = true
        introReveal = 1
        setPhase('formed')
      }
    } else if (phase === 'formed') {
      formAmount = 1
      disperseKick = 0
      assembleWave = 1
    } else if (phase === 'dispersing') {
      const p = clamp(phaseTime / PHASE_DURATIONS.dispersing, 0, 1)
      formAmount = 1 - p
      disperseKick = Math.sin(p * Math.PI)
      assembleWave = 0
      if (p >= 1) {
        formAmount = 0
        orbitTargetDuration = PHASE_DURATIONS.orbitAfterDisperse
        setPhase('orbit')
      }
    }

    const isTreeHovered = (hoveredTarget?.type === 'tree' || hoveredTarget?.type === 'ornament') && phase === 'formed'
    hoverBlend = lerp(hoverBlend, isTreeHovered ? 1 : 0, 1 - Math.exp(-dt * 8))
    starBoost = Math.max(0, starBoost - dt * 1.25)

    // Update unified GPU Particle Tree uniforms
    pcMat.uniforms.uTime.value = t
    pcMat.uniforms.uBeat.value = beatPulse
    pcMat.uniforms.uHover.value = hoverBlend
    pcMat.uniforms.uFormAmount.value = formAmount
    pcMat.uniforms.uAssembleWave.value = assembleWave
    pcMat.uniforms.uDisperseKick.value = disperseKick

    haloMat.uniforms.uTime.value = t
    haloMat.uniforms.uBoost.value = (1 - formAmount) * 0.35 + starBoost * 0.25
    groundHalo.visible = introReveal > 0.02
    groundHalo.scale.setScalar(Math.max(0.01, introReveal))

    const disperseStarFlare = phase === 'dispersing' ? 0.9 : phase === 'orbit' ? 0.45 : 0
    starLight.intensity = (2.6 + 0.5 * Math.sin(t * 2.4) + starBoost * 3.8 + disperseStarFlare * 1.5) * introReveal

    if (starRingProgress < 1) {
      starRingProgress = Math.min(1, starRingProgress + dt * 1.35)
      starRing.scale.setScalar(0.5 + starRingProgress * 4.8)
      ringMat.opacity = (1 - starRingProgress) * 0.85
    } else {
      ringMat.opacity = 0
    }

    for (let i = 0; i < gifts.length; i++) {
      const g = gifts[i]
      g.root.visible = introReveal > 0.02
      g.root.scale.setScalar(Math.max(0.01, introReveal))
      const isHovered = hoveredTarget?.type === 'gift' && hoveredTarget.id === g.id
      g.openProgress = lerp(g.openProgress, g.opened ? 1 : 0, 1 - Math.exp(-dt * 6.5))
      g.hoverProgress = lerp(g.hoverProgress, isHovered ? 1 : 0, 1 - Math.exp(-dt * 10.0))
      g.lidPivot.rotation.x = -g.openProgress * 1.9
      g.root.position.y = g.baseY + g.hoverProgress * 0.07
      const baseEmissive = i === 0 ? 0.25 : 0.16
      g.boxMat.emissiveIntensity = baseEmissive + g.hoverProgress * 0.32 + g.openProgress * 0.35
      g.glowMat.opacity = g.openProgress * (0.78 + 0.18 * Math.sin(time * 4.5 + i))
      g.glowCore.scale.setScalar(0.65 + g.openProgress * 0.68)
    }

    baseLight.intensity = (2.6 + 0.45 * Math.sin(t * 2.2) + starBoost * 0.8) * introReveal
  }

  const dispose = () => {
    for (const item of disposables) item.dispose()
  }

  return {
    group,
    interactables,
    starWorldPosition,
    getPhase: () => phase,
    startIntro,
    triggerDisperse,
    triggerStarBurst,
    triggerOrnament,
    toggleGift,
    setHovered,
    update,
    dispose,
  }
}
