import * as THREE from 'three'
import type { QualityPreset } from './quality'

export type FireworkStyle = 'sphere' | 'ring' | 'spiral' | 'willow' | 'starburst' | 'sparkles'

const STYLES: FireworkStyle[] = ['sphere', 'ring', 'spiral', 'willow', 'starburst', 'sparkles']

const FIREWORK_PALETTES: [string, string][] = [
  ['#bcebff', '#eaf8ff'], // Ice Crystal
  ['#ffd782', '#fff4d6'], // Soft Warm Gold
  ['#71dfff', '#9b83ff'], // Cyan & Aurora Violet
  ['#f4a8c8', '#eaf8ff'], // Soft Pastel Rose
  ['#7de8c7', '#bcebff'], // Aurora Emerald & Ice
]

interface FireworkSlot {
  active: boolean
  style: FireworkStyle
  age: number
  duration: number
  gravity: number
  drag: number
  count: number
  positions: Float32Array
  velocities: Float32Array
  colors: Float32Array
  sizes: Float32Array
  lifetimes: Float32Array
  geometry: THREE.BufferGeometry
  points: THREE.Points
  flashLight: THREE.PointLight
}

export interface FireworksHandle {
  group: THREE.Group
  setEnabled: (on: boolean) => void
  launchOne: (style?: FireworkStyle) => void
  update: (dt: number, reducedMotion: boolean) => void
  dispose: () => void
}

export function buildFireworks(
  preset: QualityPreset,
  onExplodeSound?: (pan: number, intensity: number) => void,
): FireworksHandle {
  const group = new THREE.Group()
  const disposables: Array<{ dispose: () => void }> = []
  const maxSlots = preset.maxConcurrentFireworks
  const particlesPerBurst = preset.fireworkParticles

  const sharedMat = new THREE.ShaderMaterial({
    uniforms: {
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, preset.maxPixelRatio) },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aAlpha;
      varying vec3 vColor;
      varying float vAlpha;
      uniform float uPixelRatio;

      void main() {
        vColor = color;
        vAlpha = aAlpha;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPos;
        gl_PointSize = aSize * uPixelRatio * (26.0 / max(-mvPos.z, 3.0));
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        if (vAlpha <= 0.01) discard;
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float core = exp(-d * 6.2);
        float glow = smoothstep(0.5, 0.0, d) * 0.45;
        vec3 col = mix(vColor, vec3(1.0, 0.98, 0.92), core * 0.55) * 1.45;
        gl_FragColor = vec4(col, (core + glow) * vAlpha);
      }
    `,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  disposables.push(sharedMat)

  const slots: FireworkSlot[] = []
  for (let s = 0; s < maxSlots; s++) {
    const positions = new Float32Array(particlesPerBurst * 3)
    const velocities = new Float32Array(particlesPerBurst * 3)
    const colors = new Float32Array(particlesPerBurst * 3)
    const sizes = new Float32Array(particlesPerBurst)
    const alphas = new Float32Array(particlesPerBurst)
    const lifetimes = new Float32Array(particlesPerBurst)

    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
    geometry.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1))
    disposables.push(geometry)

    const points = new THREE.Points(geometry, sharedMat)
    points.visible = false
    points.frustumCulled = false
    group.add(points)

    const flashLight = new THREE.PointLight(0xffd76a, 0, 24, 1.6)
    group.add(flashLight)

    slots.push({
      active: false,
      style: 'sphere',
      age: 0,
      duration: 2.2,
      gravity: 3.4,
      drag: 1.45,
      count: particlesPerBurst,
      positions,
      velocities,
      colors,
      sizes,
      lifetimes,
      geometry,
      points,
      flashLight,
    })
  }

  let enabled = true
  let nextSpawnTimer = 1.6
  let styleCursor = 0
  const colA = new THREE.Color()
  const colB = new THREE.Color()
  const tmpCol = new THREE.Color()

  const spawnInSlot = (slot: FireworkSlot, forcedStyle?: FireworkStyle) => {
    const style = forcedStyle ?? STYLES[styleCursor++ % STYLES.length]
    const palette = FIREWORK_PALETTES[Math.floor(Math.random() * FIREWORK_PALETTES.length)]
    colA.set(palette[0])
    colB.set(palette[1])

    // Spawn behind the Low Poly mountains & flanks with gentle scale so Aurora + Particle Tree remain heroes
    const side = Math.random() > 0.5 ? 1 : -1
    const originX = side * (6.5 + Math.random() * 10.5)
    const originY = 6.8 + Math.random() * 4.5
    const originZ = -18.5 - Math.random() * 11.0

    slot.active = true
    slot.style = style
    slot.age = 0
    slot.duration = style === 'willow' ? 3.1 : style === 'sparkles' ? 2.8 : 2.25
    slot.gravity = style === 'willow' ? 4.4 : style === 'sparkles' ? 2.8 : 3.2
    slot.drag = style === 'willow' ? 0.95 : style === 'sparkles' ? 1.85 : 1.45
    slot.points.visible = true

    slot.flashLight.color.copy(colA)
    slot.flashLight.position.set(originX, originY, originZ)
    slot.flashLight.intensity = 6.5

    const alphaAttr = slot.geometry.getAttribute('aAlpha') as THREE.BufferAttribute
    const scale = 0.85 + Math.random() * 0.45

    // Random tilt for ring & spiral planes
    const tiltX = (Math.random() - 0.5) * 0.9
    const tiltZ = (Math.random() - 0.5) * 0.9
    const rotQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(tiltX, Math.random() * Math.PI, tiltZ))
    const v = new THREE.Vector3()

    for (let i = 0; i < slot.count; i++) {
      const i3 = i * 3
      slot.positions[i3] = originX
      slot.positions[i3 + 1] = originY
      slot.positions[i3 + 2] = originZ

      const u = i / slot.count
      if (style === 'sphere') {
        const theta = Math.random() * Math.PI * 2
        const phi = Math.acos(2 * Math.random() - 1)
        const spd = (4.8 + Math.random() * 2.4) * scale
        v.set(Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta)).multiplyScalar(spd)
      } else if (style === 'ring') {
        const theta = u * Math.PI * 2 + (Math.random() - 0.5) * 0.08
        const spd = (5.6 + (Math.random() - 0.5) * 0.9) * scale
        v.set(Math.cos(theta) * spd, (Math.random() - 0.5) * 0.65, Math.sin(theta) * spd).applyQuaternion(rotQuat)
      } else if (style === 'spiral') {
        const arms = 3
        const armAngle = ((i % arms) / arms) * Math.PI * 2
        const t = Math.floor(i / arms) / (slot.count / arms)
        const theta = armAngle + t * Math.PI * 4.0
        const spd = (2.2 + t * 5.2) * scale
        v.set(Math.cos(theta) * spd, (t - 0.5) * 2.8, Math.sin(theta) * spd).applyQuaternion(rotQuat)
      } else if (style === 'willow') {
        const theta = Math.random() * Math.PI * 2
        const phi = Math.acos(2 * Math.random() - 1)
        const spd = (3.4 + Math.random() * 3.8) * scale
        v.set(Math.sin(phi) * Math.cos(theta), Math.cos(phi) * 0.85 + 0.35, Math.sin(phi) * Math.sin(theta)).multiplyScalar(spd)
      } else if (style === 'starburst') {
        const rays = 12
        const rayIdx = i % rays
        const phiRay = Math.acos(1 - (2 * (rayIdx + 0.5)) / rays)
        const thetaRay = Math.PI * (1 + Math.sqrt(5)) * rayIdx
        const spd = (2.0 + (Math.floor(i / rays) / (slot.count / rays)) * 6.2) * scale
        v.set(
          Math.sin(phiRay) * Math.cos(thetaRay),
          Math.cos(phiRay),
          Math.sin(phiRay) * Math.sin(thetaRay),
        ).multiplyScalar(spd)
      } else {
        // Falling sparkles
        const theta = Math.random() * Math.PI * 2
        const radSpd = (1.5 + Math.random() * 4.5) * scale
        v.set(Math.cos(theta) * radSpd, (1.5 + Math.random() * 3.2) * scale, Math.sin(theta) * radSpd)
      }

      slot.velocities[i3] = v.x
      slot.velocities[i3 + 1] = v.y
      slot.velocities[i3 + 2] = v.z

      tmpCol.copy(colA).lerp(colB, Math.random())
      slot.colors[i3] = tmpCol.r
      slot.colors[i3 + 1] = tmpCol.g
      slot.colors[i3 + 2] = tmpCol.b

      slot.sizes[i] = (style === 'willow' ? 4.4 : 5.2) + Math.random() * 3.4
      slot.lifetimes[i] = slot.duration * (0.72 + Math.random() * 0.35)
      alphaAttr.setX(i, 1.0)
    }

    ;(slot.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true
    ;(slot.geometry.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true
    ;(slot.geometry.getAttribute('aSize') as THREE.BufferAttribute).needsUpdate = true
    alphaAttr.needsUpdate = true

    if (onExplodeSound) {
      onExplodeSound(Math.max(-0.85, Math.min(0.85, originX / 12)), 0.72 + Math.random() * 0.25)
    }
  }

  const launchOne = (style?: FireworkStyle) => {
    const free = slots.find((s) => !s.active) ?? slots[0]
    spawnInSlot(free, style)
  }

  const setEnabled = (on: boolean) => {
    enabled = on
    if (on && nextSpawnTimer > 1.2) {
      nextSpawnTimer = 0.45
    }
  }

  const update = (dt: number, reducedMotion: boolean) => {
    if (enabled && !reducedMotion) {
      nextSpawnTimer -= dt
      if (nextSpawnTimer <= 0) {
        const free = slots.find((s) => !s.active)
        if (free) {
          spawnInSlot(free)
        }
        // Gentle intervals so fireworks stay atmospheric behind the mountains
        nextSpawnTimer = 3.8 + Math.random() * 3.6
      }
    }

    for (let s = 0; s < slots.length; s++) {
      const slot = slots[s]
      if (!slot.active) continue

      slot.age += dt
      const dragFactor = Math.exp(-slot.drag * dt)
      const alphaAttr = slot.geometry.getAttribute('aAlpha') as THREE.BufferAttribute
      const posAttr = slot.geometry.getAttribute('position') as THREE.BufferAttribute

      // Flash light decays quickly after detonation
      slot.flashLight.intensity = Math.max(0, 6.5 * Math.exp(-slot.age * 5.5))

      let anyAlive = false
      for (let i = 0; i < slot.count; i++) {
        const lifeNorm = slot.age / slot.lifetimes[i]
        if (lifeNorm >= 1) {
          alphaAttr.setX(i, 0)
          continue
        }
        anyAlive = true
        const i3 = i * 3
        slot.velocities[i3] *= dragFactor
        slot.velocities[i3 + 1] = slot.velocities[i3 + 1] * dragFactor - slot.gravity * dt
        slot.velocities[i3 + 2] *= dragFactor

        slot.positions[i3] += slot.velocities[i3] * dt
        slot.positions[i3 + 1] += slot.velocities[i3 + 1] * dt
        slot.positions[i3 + 2] += slot.velocities[i3 + 2] * dt

        // Twinkling fade-out for sparkles & willow
        let alpha = Math.pow(1 - lifeNorm, 1.45)
        if (slot.style === 'sparkles' || slot.style === 'willow') {
          alpha *= 0.65 + 0.35 * Math.sin(slot.age * 24.0 + i * 1.7)
        }
        alphaAttr.setX(i, alpha)
      }

      posAttr.needsUpdate = true
      alphaAttr.needsUpdate = true

      if (!anyAlive || slot.age > slot.duration + 0.5) {
        slot.active = false
        slot.points.visible = false
        slot.flashLight.intensity = 0
      }
    }
  }

  const dispose = () => {
    for (const item of disposables) {
      item.dispose()
    }
  }

  return { group, setEnabled, launchOne, update, dispose }
}
