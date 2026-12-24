import * as THREE from 'three'
import type { QualityPreset } from './quality'
import { createSeededRandom } from './quality'

export interface SnowAndSparklesHandle {
  group: THREE.Group
  setSnowEnabled: (on: boolean) => void
  emitBurst: (origin: THREE.Vector3, color: THREE.Color, count?: number, upwardBias?: number) => void
  update: (time: number, dt: number, reducedMotion: boolean) => void
  dispose: () => void
}

export function buildSnowAndSparkles(preset: QualityPreset): SnowAndSparklesHandle {
  const group = new THREE.Group()
  const rng = createSeededRandom(73)
  const disposables: Array<{ dispose: () => void }> = []
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item)
    return item
  }

  // ---------------------------------------------------------------------------
  // 1. MULTI-LAYER GPU SNOWFALL (Foreground, Mid-space, Deep Background)
  //    Distributed so snow frames the tree without obscuring its center.
  // ---------------------------------------------------------------------------
  const snowCount = preset.snowCount
  const snowPos = new Float32Array(snowCount * 3)
  const snowSize = new Float32Array(snowCount)
  const snowSpeed = new Float32Array(snowCount)
  const snowPhase = new Float32Array(snowCount)
  const snowAlpha = new Float32Array(snowCount)

  for (let i = 0; i < snowCount; i++) {
    // 3 depth layers: 0 = near camera, 1 = mid-space, 2 = deep behind tree
    const layer = i % 3
    let x = 0
    let z = 0
    if (layer === 0) {
      // Near ring (around camera / outer foreground)
      const angle = rng() * Math.PI * 2
      const rad = 5.5 + rng() * 8.5
      x = Math.cos(angle) * rad
      z = Math.sin(angle) * rad
      snowSize[i] = 3.2 + rng() * 3.0
      snowSpeed[i] = 1.05 + rng() * 0.75
      snowAlpha[i] = 0.42 + rng() * 0.3
    } else if (layer === 1) {
      // Mid-space ring around tree (avoid core r < 2.2 so tree stays crisp)
      const angle = rng() * Math.PI * 2
      const rad = 2.6 + rng() * 10.5
      x = Math.cos(angle) * rad
      z = Math.sin(angle) * rad
      snowSize[i] = 2.0 + rng() * 2.2
      snowSpeed[i] = 0.75 + rng() * 0.55
      snowAlpha[i] = 0.55 + rng() * 0.32
    } else {
      // Deep background layer
      const angle = rng() * Math.PI * 2
      const rad = 11.0 + rng() * 17.0
      x = Math.cos(angle) * rad
      z = Math.sin(angle) * rad
      snowSize[i] = 1.4 + rng() * 1.6
      snowSpeed[i] = 0.48 + rng() * 0.42
      snowAlpha[i] = 0.35 + rng() * 0.3
    }

    snowPos[i * 3] = x
    snowPos[i * 3 + 1] = rng() * 18.0
    snowPos[i * 3 + 2] = z
    snowPhase[i] = rng() * Math.PI * 2
  }

  const snowGeo = track(new THREE.BufferGeometry())
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3))
  snowGeo.setAttribute('aSize', new THREE.BufferAttribute(snowSize, 1))
  snowGeo.setAttribute('aSpeed', new THREE.BufferAttribute(snowSpeed, 1))
  snowGeo.setAttribute('aPhase', new THREE.BufferAttribute(snowPhase, 1))
  snowGeo.setAttribute('aAlpha', new THREE.BufferAttribute(snowAlpha, 1))

  const snowMat = track(
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, preset.maxPixelRatio) },
        uOpacity: { value: 1.0 },
      },
      vertexShader: /* glsl */ `
        attribute float aSize;
        attribute float aSpeed;
        attribute float aPhase;
        attribute float aAlpha;
        varying float vAlpha;
        varying float vRot;
        uniform float uTime;
        uniform float uPixelRatio;
        uniform float uOpacity;

        void main() {
          vec3 p = position;
          float heightSpan = 18.0;
          // Continuous falling wrap
          p.y = mod(p.y - uTime * aSpeed, heightSpan);
          // Gentle swirling winter wind
          float wind = sin(uTime * 0.45 + aPhase) * 0.85 + cos(uTime * 0.22) * 0.45;
          p.x += wind + sin(uTime * 0.9 + aPhase * 2.1 + p.y * 0.35) * 0.35;
          p.z += cos(uTime * 0.72 + aPhase * 1.7 + p.y * 0.25) * 0.32;

          // Smooth fade in at top and fade out near snowy ground
          float edgeFade = smoothstep(0.0, 1.4, p.y) * smoothstep(heightSpan, heightSpan - 2.2, p.y);
          vAlpha = aAlpha * edgeFade * uOpacity;
          vRot = uTime * (0.6 + aSpeed * 0.5) + aPhase;

          vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mvPos;
          gl_PointSize = aSize * uPixelRatio * (18.0 / max(-mvPos.z, 2.5));
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vAlpha;
        varying float vRot;

        void main() {
          if (vAlpha <= 0.005) discard;
          vec2 uv = gl_PointCoord - vec2(0.5);
          float c = cos(vRot);
          float s = sin(vRot);
          uv = mat2(c, -s, s, c) * uv;
          float d = length(uv);
          if (d > 0.5) discard;
          // Soft snowflake bokeh with subtle 6-spoke crystal glint
          float angle = atan(uv.y, uv.x);
          float crystal = 0.85 + 0.15 * cos(angle * 6.0);
          float soft = smoothstep(0.5, 0.06, d) * crystal;
          gl_FragColor = vec4(0.32, 0.56, 0.88, soft * vAlpha * 0.45);
        }
      `,
      transparent: true,
      depthWrite: false,
    }),
  )
  const snowPoints = new THREE.Points(snowGeo, snowMat)
  group.add(snowPoints)

  // ---------------------------------------------------------------------------
  // 2. MAGICAL RISING SPARKLES & AMBIENT GLOWING PARTICLES AROUND THE TREE
  // ---------------------------------------------------------------------------
  const spCount = preset.sparkleCount
  const spPos = new Float32Array(spCount * 3)
  const spCol = new Float32Array(spCount * 3)
  const spSize = new Float32Array(spCount)
  const spPhase = new Float32Array(spCount)
  const spSpeed = new Float32Array(spCount)

  const sparklePalette = [
    new THREE.Color('#163A75'), // xanh than sáng
    new THREE.Color('#2462C2'), // xanh dương đêm
    new THREE.Color('#478CE8'), // xanh dương sáng
    new THREE.Color('#8EC2FA'), // ánh xanh băng dịu
  ]

  for (let i = 0; i < spCount; i++) {
    const nearStar = i < spCount * 0.24
    const i3 = i * 3
    if (nearStar) {
      const r = 0.22 + rng() * 1.15
      const a = rng() * Math.PI * 2
      spPos[i3] = Math.cos(a) * r
      spPos[i3 + 1] = 4.9 + rng() * 1.6
      spPos[i3 + 2] = Math.sin(a) * r
    } else {
      const r = 0.8 + rng() * 3.1
      const a = rng() * Math.PI * 2
      spPos[i3] = Math.cos(a) * r
      spPos[i3 + 1] = rng() * 6.5
      spPos[i3 + 2] = Math.sin(a) * r
    }

    const col = sparklePalette[i % sparklePalette.length]
    spCol[i3] = col.r
    spCol[i3 + 1] = col.g
    spCol[i3 + 2] = col.b
    spSize[i] = 2.4 + rng() * 3.8
    spPhase[i] = rng() * Math.PI * 2
    spSpeed[i] = 0.22 + rng() * 0.45
  }

  const spGeo = track(new THREE.BufferGeometry())
  spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3))
  spGeo.setAttribute('color', new THREE.BufferAttribute(spCol, 3))
  spGeo.setAttribute('aSize', new THREE.BufferAttribute(spSize, 1))
  spGeo.setAttribute('aPhase', new THREE.BufferAttribute(spPhase, 1))
  spGeo.setAttribute('aSpeed', new THREE.BufferAttribute(spSpeed, 1))

  const spMat = track(
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, preset.maxPixelRatio) },
      },
      vertexShader: /* glsl */ `
        attribute float aSize;
        attribute float aPhase;
        attribute float aSpeed;
        varying vec3 vColor;
        varying float vAlpha;
        uniform float uTime;
        uniform float uPixelRatio;

        void main() {
          vColor = color;
          vec3 p = position;
          float span = 6.8;
          p.y = mod(p.y + uTime * aSpeed, span);

          // Spiral drift around the tree
          float orbit = uTime * (0.14 + aSpeed * 0.25) + aPhase;
          float r = length(p.xz);
          float baseAngle = atan(p.z, p.x);
          p.x = cos(baseAngle + orbit * 0.35) * r;
          p.z = sin(baseAngle + orbit * 0.35) * r;

          float lifeFade = smoothstep(0.0, 1.4, p.y) * smoothstep(span, span - 2.0, p.y);
          float twinkle = 0.35 + 0.65 * sin(uTime * 3.1 + aPhase * 7.0);
          vAlpha = lifeFade * twinkle * 0.85;

          vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mvPos;
          gl_PointSize = aSize * uPixelRatio * (18.0 / max(-mvPos.z, 2.0));
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float core = exp(-d * 6.5);
          float halo = smoothstep(0.5, 0.0, d) * 0.45;
          gl_FragColor = vec4(vColor * 1.25, (core + halo) * vAlpha);
        }
      `,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  )
  const sparklePoints = new THREE.Points(spGeo, spMat)
  group.add(sparklePoints)

  // ---------------------------------------------------------------------------
  // 3. INTERACTIVE BURST PARTICLE POOL (For Star, Ornaments, and Gift Openings)
  // ---------------------------------------------------------------------------
  const MAX_BURST = 360
  const bPos = new Float32Array(MAX_BURST * 3)
  const bVel = new Float32Array(MAX_BURST * 3)
  const bCol = new Float32Array(MAX_BURST * 3)
  const bLife = new Float32Array(MAX_BURST)
  const bMaxLife = new Float32Array(MAX_BURST)
  const bSize = new Float32Array(MAX_BURST)
  let bCursor = 0

  const bGeo = track(new THREE.BufferGeometry())
  const bPosAttr = new THREE.BufferAttribute(bPos, 3)
  const bColAttr = new THREE.BufferAttribute(bCol, 3)
  const bLifeAttr = new THREE.BufferAttribute(bLife, 1)
  const bSizeAttr = new THREE.BufferAttribute(bSize, 1)
  bGeo.setAttribute('position', bPosAttr)
  bGeo.setAttribute('color', bColAttr)
  bGeo.setAttribute('aLife', bLifeAttr)
  bGeo.setAttribute('aSize', bSizeAttr)

  const bMat = track(
    new THREE.ShaderMaterial({
      uniforms: {
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, preset.maxPixelRatio) },
      },
      vertexShader: /* glsl */ `
        attribute float aLife;
        attribute float aSize;
        varying vec3 vColor;
        varying float vLife;
        uniform float uPixelRatio;
        void main() {
          vColor = color;
          vLife = aLife;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPos;
          gl_PointSize = aSize * uPixelRatio * max(aLife, 0.0) * (20.0 / max(-mvPos.z, 2.0));
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vLife;
        void main() {
          if (vLife <= 0.01) discard;
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float a = exp(-d * 5.2) * vLife;
          gl_FragColor = vec4(vColor * 1.45, a);
        }
      `,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  )
  const burstPoints = new THREE.Points(bGeo, bMat)
  burstPoints.frustumCulled = false
  group.add(burstPoints)

  const emitBurst = (origin: THREE.Vector3, color: THREE.Color, count = 48, upwardBias = 0.8) => {
    for (let i = 0; i < count; i++) {
      const idx = bCursor
      bCursor = (bCursor + 1) % MAX_BURST
      const i3 = idx * 3

      bPos[i3] = origin.x + (Math.random() - 0.5) * 0.14
      bPos[i3 + 1] = origin.y + (Math.random() - 0.5) * 0.14
      bPos[i3 + 2] = origin.z + (Math.random() - 0.5) * 0.14

      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(2 * Math.random() - 1)
      const speed = 1.4 + Math.random() * 2.8
      bVel[i3] = Math.sin(phi) * Math.cos(theta) * speed
      bVel[i3 + 1] = Math.cos(phi) * speed + upwardBias * (1.2 + Math.random() * 1.4)
      bVel[i3 + 2] = Math.sin(phi) * Math.sin(theta) * speed

      const mixGold = Math.random() > 0.45
      bCol[i3] = mixGold ? 1.0 : color.r
      bCol[i3 + 1] = mixGold ? 0.86 : color.g
      bCol[i3 + 2] = mixGold ? 0.44 : color.b

      const life = 0.85 + Math.random() * 0.75
      bLife[idx] = 1.0
      bMaxLife[idx] = life
      bSize[idx] = 4.2 + Math.random() * 4.2
    }
    bPosAttr.needsUpdate = true
    bColAttr.needsUpdate = true
    bLifeAttr.needsUpdate = true
    bSizeAttr.needsUpdate = true
  }

  let snowEnabled = true
  let snowOpacity = 1.0

  const setSnowEnabled = (on: boolean) => {
    snowEnabled = on
  }

  const update = (time: number, dt: number, reducedMotion: boolean) => {
    const t = reducedMotion ? time * 0.25 : time
    snowOpacity += ((snowEnabled ? 1 : 0) - snowOpacity) * (1 - Math.exp(-dt * 4.5))
    snowMat.uniforms.uTime.value = t
    snowMat.uniforms.uOpacity.value = snowOpacity
    snowPoints.visible = snowOpacity > 0.01

    spMat.uniforms.uTime.value = t

    let hasActiveBurst = false
    const drag = Math.exp(-dt * 2.1)
    for (let i = 0; i < MAX_BURST; i++) {
      if (bLife[i] <= 0) continue
      hasActiveBurst = true
      const i3 = i * 3
      bVel[i3] *= drag
      bVel[i3 + 1] = bVel[i3 + 1] * drag - 3.6 * dt
      bVel[i3 + 2] *= drag
      bPos[i3] += bVel[i3] * dt
      bPos[i3 + 1] += bVel[i3 + 1] * dt
      bPos[i3 + 2] += bVel[i3 + 2] * dt
      bLife[i] = Math.max(0, bLife[i] - dt / Math.max(bMaxLife[i], 0.2))
    }
    if (hasActiveBurst) {
      bPosAttr.needsUpdate = true
      bLifeAttr.needsUpdate = true
    }
  }

  const dispose = () => {
    for (const item of disposables) {
      item.dispose()
    }
  }

  return { group, setSnowEnabled, emitBurst, update, dispose }
}
