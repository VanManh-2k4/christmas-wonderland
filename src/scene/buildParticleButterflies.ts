import * as THREE from 'three'
import type { QualityPreset } from './quality'
import { createSeededRandom } from './quality'

export interface ParticleButterfliesHandle {
  group: THREE.Group
  update: (time: number, dt: number, visibleFactor: number, reducedMotion: boolean) => void
  dispose: () => void
}

interface ButterflyOrbit {
  group: THREE.Group
  material: THREE.ShaderMaterial
  baseRadius: number
  baseHeight: number
  heightAmp: number
  orbitSpeed: number
  orbitPhase: number
  bobFreq: number
  dir: number
}

/**
 * Generates a single 3D butterfly geometry sculpted 100% from particles:
 * upper forewings, lower hindwings, central body, and curved antennae.
 */
function createButterflyParticleGeometry(rng: () => number, count = 320): THREE.BufferGeometry {
  const positions = new Float32Array(count * 3)
  const colors = new Float32Array(count * 3)
  const sizes = new Float32Array(count)
  const wingSides = new Float32Array(count) // -1 left wing, +1 right wing, 0 body/antennae
  const phases = new Float32Array(count)

  // Harmonized with the mystical obsidian & charcoal-navy Christmas tree
  const colCharcoal = new THREE.Color('#0E254F')
  const colNavy = new THREE.Color('#183C7A')
  const colSapphire = new THREE.Color('#2569D6')
  const colElectric = new THREE.Color('#4798F7')
  const colIceRim = new THREE.Color('#9ED4FF')
  const tmpCol = new THREE.Color()

  let idx = 0

  // 1. Central body & antennae (~32 particles)
  const bodyCount = 24
  for (let i = 0; i < bodyCount && idx < count; i++) {
    const t = i / (bodyCount - 1) // 0 tail -> 1 head
    const z = (t - 0.5) * 0.24
    const r = Math.sin(t * Math.PI) * 0.014
    const i3 = idx * 3
    positions[i3] = (rng() - 0.5) * r
    positions[i3 + 1] = (rng() - 0.5) * r
    positions[i3 + 2] = z

    tmpCol.copy(colCharcoal).lerp(colSapphire, t * 0.6)
    colors[i3] = tmpCol.r
    colors[i3 + 1] = tmpCol.g
    colors[i3 + 2] = tmpCol.b
    sizes[idx] = 2.0 + rng() * 0.8
    wingSides[idx] = 0
    phases[idx] = rng() * Math.PI * 2
    idx++
  }

  // Two delicate curved antennae (12 particles)
  for (const side of [-1, 1]) {
    for (let j = 0; j < 6 && idx < count; j++) {
      const t = (j + 1) / 6
      const i3 = idx * 3
      positions[i3] = side * (0.012 + t * 0.048)
      positions[i3 + 1] = 0.01 + Math.sin(t * 1.4) * 0.032
      positions[i3 + 2] = 0.11 + t * 0.075

      tmpCol.copy(colElectric).lerp(colIceRim, t * 0.65)
      colors[i3] = tmpCol.r
      colors[i3 + 1] = tmpCol.g
      colors[i3 + 2] = tmpCol.b
      sizes[idx] = 1.6 + rng() * 0.6
      wingSides[idx] = 0
      phases[idx] = rng() * Math.PI * 2
      idx++
    }
  }

  // 2. Four graceful butterfly wings (left & right, upper forewing & lower hindwing)
  while (idx < count) {
    const side = idx % 2 === 0 ? 1 : -1
    const isForewing = rng() < 0.62

    let wx = 0
    let wz = 0
    let edgeDist = 0

    if (isForewing) {
      // Swept upper forewing
      const a = rng() * Math.PI * 0.78 - 0.12
      const radial = Math.pow(rng(), 0.52)
      const wingSpan = 0.25 * (0.72 + 0.35 * Math.sin(a * 1.45))
      wx = Math.cos(a) * wingSpan * radial + 0.018
      wz = Math.sin(a) * wingSpan * radial * 0.88 + 0.015
      edgeDist = radial
    } else {
      // Rounded lower hindwing
      const a = -rng() * Math.PI * 0.74 - 0.05
      const radial = Math.pow(rng(), 0.55)
      const wingSpan = 0.18 * (0.78 + 0.25 * Math.cos(a * 1.6))
      wx = Math.cos(a) * wingSpan * radial + 0.014
      wz = Math.sin(a) * wingSpan * radial * 0.92 - 0.02
      edgeDist = radial
    }

    const i3 = idx * 3
    positions[i3] = side * wx
    positions[i3 + 1] = (rng() - 0.5) * 0.008
    positions[i3 + 2] = wz

    // Dark charcoal-navy near body -> rich sapphire mid-wing -> luminous electric/ice rim
    if (edgeDist > 0.84) {
      tmpCol.copy(colElectric).lerp(colIceRim, (edgeDist - 0.84) / 0.16)
      sizes[idx] = 2.3 + rng() * 1.1
    } else if (edgeDist > 0.45) {
      tmpCol.copy(colNavy).lerp(colSapphire, (edgeDist - 0.45) / 0.39)
      if (rng() > 0.78) tmpCol.lerp(colElectric, 0.55)
      sizes[idx] = 2.0 + rng() * 1.0
    } else {
      tmpCol.copy(colCharcoal).lerp(colNavy, edgeDist / 0.45)
      sizes[idx] = 1.9 + rng() * 0.85
    }

    colors[i3] = tmpCol.r
    colors[i3 + 1] = tmpCol.g
    colors[i3 + 2] = tmpCol.b
    wingSides[idx] = side
    phases[idx] = rng() * Math.PI * 2
    idx++
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
  geo.setAttribute('aWingSide', new THREE.BufferAttribute(wingSides, 1))
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1))
  return geo
}

export function buildParticleButterflies(preset: QualityPreset): ParticleButterfliesHandle {
  const group = new THREE.Group()
  const rng = createSeededRandom(884)
  const disposables: Array<{ dispose: () => void }> = []
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item)
    return item
  }

  const sharedGeo = track(createButterflyParticleGeometry(rng, 320))

  const butterflyConfigs = [
    { r: 2.15, y: 2.2, hAmp: 0.48, speed: 0.56, phase: 0.2, bobFreq: 1.5, dir: 1, scale: 1.25, flapSpeed: 8.6 },
    { r: 1.68, y: 3.7, hAmp: 0.42, speed: 0.68, phase: 2.1, bobFreq: 1.8, dir: -1, scale: 1.05, flapSpeed: 9.8 },
    { r: 2.45, y: 1.45, hAmp: 0.38, speed: 0.48, phase: 3.9, bobFreq: 1.3, dir: 1, scale: 1.32, flapSpeed: 7.9 },
    { r: 1.32, y: 4.75, hAmp: 0.35, speed: 0.74, phase: 5.1, bobFreq: 2.0, dir: 1, scale: 0.96, flapSpeed: 10.4 },
    { r: 1.95, y: 2.95, hAmp: 0.52, speed: 0.6, phase: 1.15, bobFreq: 1.6, dir: -1, scale: 1.15, flapSpeed: 9.1 },
    { r: 2.65, y: 3.35, hAmp: 0.45, speed: 0.44, phase: 4.5, bobFreq: 1.4, dir: 1, scale: 1.18, flapSpeed: 8.3 },
  ]

  const butterflies: ButterflyOrbit[] = []

  butterflyConfigs.forEach((cfg) => {
    const mat = track(
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uFlapSpeed: { value: cfg.flapSpeed },
          uFlapPhase: { value: cfg.phase * 2.0 },
          uOpacity: { value: 0 },
          uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, preset.maxPixelRatio) },
        },
        vertexShader: /* glsl */ `
          attribute float aSize;
          attribute float aWingSide;
          attribute float aPhase;
          varying vec3 vColor;
          varying float vAlpha;
          uniform float uTime;
          uniform float uFlapSpeed;
          uniform float uFlapPhase;
          uniform float uOpacity;
          uniform float uPixelRatio;

          void main() {
            vColor = color;
            vec3 p = position;

            // Realistic 3D wing flapping around the butterfly spine (Z axis)
            if (abs(aWingSide) > 0.5) {
              float flap = sin(uTime * uFlapSpeed + uFlapPhase) * 0.88 + 0.16;
              float angle = flap * aWingSide;
              float c = cos(angle);
              float s = sin(angle);
              float rx = p.x * c - p.y * s;
              float ry = p.x * s + p.y * c;
              p.x = rx;
              p.y = ry;
            }

            float twinkle = 0.78 + 0.22 * sin(uTime * 3.2 + aPhase * 5.0);
            vAlpha = uOpacity * twinkle;

            vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
            gl_Position = projectionMatrix * mvPos;
            gl_PointSize = clamp(aSize * uPixelRatio * (11.5 / max(-mvPos.z, 2.0)), 1.6, 8.5);
          }
        `,
        fragmentShader: /* glsl */ `
          varying vec3 vColor;
          varying float vAlpha;

          void main() {
            if (vAlpha <= 0.01) discard;
            vec2 c = gl_PointCoord - vec2(0.5);
            float d = length(c);
            if (d > 0.5) discard;
            float core = smoothstep(0.46, 0.1, d);
            gl_FragColor = vec4(vColor * 1.15, core * vAlpha * 0.88);
          }
        `,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
      }),
    )

    const bGroup = new THREE.Group()
    bGroup.scale.setScalar(cfg.scale)
    const pts = new THREE.Points(sharedGeo, mat)
    pts.frustumCulled = false
    bGroup.add(pts)
    group.add(bGroup)

    butterflies.push({
      group: bGroup,
      material: mat,
      baseRadius: cfg.r,
      baseHeight: cfg.y,
      heightAmp: cfg.hAmp,
      orbitSpeed: cfg.speed,
      orbitPhase: cfg.phase,
      bobFreq: cfg.bobFreq,
      dir: cfg.dir,
    })
  })

  let smoothOpacity = 0
  const nextPos = new THREE.Vector3()

  const update = (time: number, dt: number, visibleFactor: number, reducedMotion: boolean) => {
    const m = reducedMotion ? 0.3 : 1.0
    const t = time * m
    smoothOpacity += (visibleFactor - smoothOpacity) * (1 - Math.exp(-dt * 3.5))
    group.visible = smoothOpacity > 0.01
    if (!group.visible) return

    for (let i = 0; i < butterflies.length; i++) {
      const b = butterflies[i]
      b.material.uniforms.uTime.value = t
      b.material.uniforms.uOpacity.value = smoothOpacity

      const angle = b.orbitPhase + t * b.orbitSpeed * b.dir
      const rad = b.baseRadius + Math.sin(t * 0.9 + b.orbitPhase) * 0.28
      const x = Math.cos(angle) * rad
      const z = Math.sin(angle) * rad
      const y = b.baseHeight + Math.sin(t * b.bobFreq + b.orbitPhase) * b.heightAmp

      b.group.position.set(x, y, z)

      // Compute forward tangent position slightly ahead in time so butterfly faces its 3D flight path
      const aheadAngle = angle + 0.08 * b.dir
      const aheadRad = b.baseRadius + Math.sin((t + 0.12) * 0.9 + b.orbitPhase) * 0.28
      nextPos.set(
        Math.cos(aheadAngle) * aheadRad,
        b.baseHeight + Math.sin((t + 0.12) * b.bobFreq + b.orbitPhase) * b.heightAmp,
        Math.sin(aheadAngle) * aheadRad,
      )
      b.group.lookAt(nextPos)
    }
  }

  const dispose = () => {
    for (const item of disposables) item.dispose()
  }

  return { group, update, dispose }
}
