import * as THREE from 'three'
import type { ProceduralTextureSet } from './proceduralTextures'
import type { QualityPreset } from './quality'
import { createSeededRandom } from './quality'

export interface EnvironmentHandle {
  group: THREE.Group
  update: (time: number, reducedMotion: boolean) => void
  dispose: () => void
}

/**
 * Generates a faceted Low Poly mountain range mesh with irregular triangulated polygons
 * and per-face vertex coloring in deep navy, royal blue, ice blue, and frost highlights.
 */
function createLowPolyMountainLayer(opts: {
  width: number
  depth: number
  segX: number
  segZ: number
  zOffset: number
  maxHeight: number
  baseY: number
  seed: number
  ridgeFreq: number
  valleyColor: string
  midColor: string
  peakColor: string
  shadowTint: string
  snowNormal: THREE.Texture
}): THREE.Mesh {
  const rng = createSeededRandom(opts.seed)
  const indexed = new THREE.PlaneGeometry(opts.width, opts.depth, opts.segX, opts.segZ)
  indexed.rotateX(-Math.PI / 2)

  const pos = indexed.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i)
    let z = pos.getZ(i)

    // Irregular polygon jitter (except outer boundary edges)
    const edgeMaskX = 1 - Math.pow(Math.abs(x) / (opts.width * 0.5), 6)
    const edgeMaskZ = 1 - Math.pow(Math.abs(z) / (opts.depth * 0.5), 6)
    x += (rng() - 0.5) * (opts.width / opts.segX) * 0.62 * edgeMaskX
    z += (rng() - 0.5) * (opts.depth / opts.segZ) * 0.62 * edgeMaskZ

    // Multi-peak procedural jagged ridge silhouette across the full horizontal span
    const zProfile = Math.sin(((z + opts.depth * 0.5) / opts.depth) * Math.PI)
    const n1 = Math.abs(Math.sin(x * opts.ridgeFreq + 0.7) * Math.cos(x * opts.ridgeFreq * 0.45 - 0.3))
    const n2 = Math.abs(Math.sin(x * opts.ridgeFreq * 2.15 + z * 0.18 + 1.4)) * 0.52
    const n3 = Math.abs(Math.cos(x * opts.ridgeFreq * 3.7 - z * 0.25)) * 0.24
    const peakShape = Math.pow(n1 * 0.72 + n2 + n3, 1.35)

    // Slightly dip right behind the left-side tree so the tree crown & aurora breathe cleanly
    const treeDip = 1 - 0.24 * Math.exp(-Math.pow((x + 1.8) / 7.0, 2))
    const y = opts.baseY + peakShape * opts.maxHeight * Math.pow(Math.max(zProfile, 0), 0.72) * treeDip

    pos.setXYZ(i, x, y, z)
  }

  // Convert to non-indexed for crisp Low Poly faceted triangles + per-triangle vertex colors
  const geo = indexed.toNonIndexed()
  indexed.dispose()
  geo.computeVertexNormals()

  const fPos = geo.attributes.position as THREE.BufferAttribute
  const fNorm = geo.attributes.normal as THREE.BufferAttribute
  const colors = new Float32Array(fPos.count * 3)

  const cValley = new THREE.Color(opts.valleyColor)
  const cMid = new THREE.Color(opts.midColor)
  const cPeak = new THREE.Color(opts.peakColor)
  const cShadow = new THREE.Color(opts.shadowTint)
  const tmp = new THREE.Color()
  const lightDir = new THREE.Vector3(-0.35, 0.72, 0.6).normalize()
  const triNorm = new THREE.Vector3()

  for (let i = 0; i < fPos.count; i += 3) {
    const avgY = (fPos.getY(i) + fPos.getY(i + 1) + fPos.getY(i + 2)) / 3
    const hNorm = Math.max(0, Math.min(1, (avgY - opts.baseY) / Math.max(opts.maxHeight, 0.5)))

    triNorm.set(fNorm.getX(i), fNorm.getY(i), fNorm.getZ(i)).normalize()
    const facing = Math.max(0, triNorm.dot(lightDir))
    // Distinguish steep dark slate rock faces vs snow-covered upper slopes
    const isSnowSlope = triNorm.y > 0.72 && hNorm > 0.28

    if (isSnowSlope) {
      tmp.copy(cMid).lerp(cPeak, Math.min(1, hNorm * 1.15))
    } else if (hNorm < 0.48) {
      tmp.copy(cValley).lerp(cMid, (hNorm / 0.48) * 0.75)
    } else {
      tmp.copy(cValley).lerp(cMid, 0.85)
    }
    tmp.lerp(cShadow, (1 - facing) * 0.52)
    const jitter = (rng() - 0.5) * 0.05
    tmp.offsetHSL(0, 0, jitter)

    for (let k = 0; k < 3; k++) {
      const idx3 = (i + k) * 3
      colors[idx3] = tmp.r
      colors[idx3 + 1] = tmp.g
      colors[idx3 + 2] = tmp.b
    }
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.88,
    metalness: 0.06,
    normalMap: opts.snowNormal,
    normalScale: new THREE.Vector2(0.28, 0.28),
    envMapIntensity: 0.24,
  })

  const mesh = new THREE.Mesh(geo, mat)
  mesh.position.z = opts.zOffset
  return mesh
}

export function buildEnvironment(preset: QualityPreset, textures: ProceduralTextureSet): EnvironmentHandle {
  const group = new THREE.Group()
  const rng = createSeededRandom(108)
  const disposables: Array<{ dispose: () => void }> = []
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item)
    return item
  }

  // ---------------------------------------------------------------------------
  // 1. DEEP NAVY NIGHT SKY DOME + MULTI-LAYER PROCEDURAL AURORA BOREALIS (GLSL)
  // ---------------------------------------------------------------------------
  const skyGeo = track(new THREE.SphereGeometry(110, 48, 32))
  const skyMat = track(
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vWorldDir;
        uniform float uTime;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
          for (int i = 0; i < 4; i++) {
            v += a * noise(p);
            p = rot * p * 2.03;
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, -0.15, 1.0);

          // Ultra-dark Obsidian Black & Charcoal Navy Night Sky (#010207 -> #030714 -> #061024)
          vec3 zenith = vec3(0.004, 0.009, 0.028);
          vec3 midSky = vec3(0.012, 0.026, 0.065);
          vec3 horizon = vec3(0.022, 0.052, 0.12);

          vec3 col = mix(horizon, midSky, smoothstep(-0.02, 0.26, h));
          col = mix(col, zenith, smoothstep(0.24, 0.84, h));

          // Mysterious nocturnal indigo & deep sapphire Aurora curtains
          if (h > 0.01) {
            vec2 aUv = dir.xz / (h + 0.28);
            float t = uTime * 0.065;

            float w1 = fbm(vec2(aUv.x * 0.65 + t, aUv.y * 0.42 - t * 0.5));
            float w2 = fbm(vec2(aUv.x * 1.15 - t * 0.65, aUv.y * 0.78 + w1 * 1.55));
            float w3 = fbm(vec2(aUv.x * 1.9 + t * 0.4, aUv.y * 1.1 - w2 * 1.2));

            float curtain1 = smoothstep(0.46, 0.80, w1) * smoothstep(0.88, 0.38, w2);
            float curtain2 = smoothstep(0.52, 0.86, w2) * smoothstep(0.92, 0.42, w3) * 0.65;
            float heightMask = smoothstep(0.02, 0.20, h) * smoothstep(0.84, 0.26, h);

            vec3 auroraAbyss = vec3(0.03, 0.09, 0.24);
            vec3 auroraSapphire = vec3(0.07, 0.22, 0.48);
            vec3 auroraTealDark = vec3(0.06, 0.32, 0.46);

            vec3 aCol1 = mix(auroraAbyss, auroraSapphire, smoothstep(0.14, 0.46, h));
            vec3 aCol2 = mix(auroraSapphire, auroraTealDark, smoothstep(0.32, 0.72, w2));

            col += (aCol1 * curtain1 * 0.48 + aCol2 * curtain2 * 0.36) * heightMask;
          }

          // Subtle dark navy horizon mist
          float mist = exp(-abs(h) * 7.8) * 0.14;
          col += vec3(0.06, 0.16, 0.34) * mist;

          gl_FragColor = vec4(col, 1.0);
        }
      `,
      side: THREE.BackSide,
      depthWrite: false,
    }),
  )
  group.add(new THREE.Mesh(skyGeo, skyMat))

  // ---------------------------------------------------------------------------
  // 2. RICH STARFIELD (Thousands of stars: mix of twinkling & steady stars)
  // ---------------------------------------------------------------------------
  const starCount = 2200
  const starPos = new Float32Array(starCount * 3)
  const starCol = new Float32Array(starCount * 3)
  const starSize = new Float32Array(starCount)
  const starPhase = new Float32Array(starCount)
  const starTwinkleAmp = new Float32Array(starCount)
  const tmpCol = new THREE.Color()

  for (let i = 0; i < starCount; i++) {
    const theta = rng() * Math.PI * 2
    const phi = Math.acos(0.05 + rng() * 0.95)
    const r = 82 + rng() * 14
    const i3 = i * 3
    starPos[i3] = r * Math.sin(phi) * Math.cos(theta)
    starPos[i3 + 1] = r * Math.cos(phi)
    starPos[i3 + 2] = r * Math.sin(phi) * Math.sin(theta)

    const tint = rng()
    if (tint > 0.82) tmpCol.set('#ffe7a8')
    else if (tint > 0.42) tmpCol.set('#bcebff')
    else tmpCol.set('#f4fbff')

    starCol[i3] = tmpCol.r
    starCol[i3 + 1] = tmpCol.g
    starCol[i3 + 2] = tmpCol.b
    starSize[i] = 1.1 + Math.pow(rng(), 2.4) * 3.4
    starPhase[i] = rng() * Math.PI * 2
    // ~45% steady stars, ~55% gently twinkling stars
    starTwinkleAmp[i] = rng() > 0.45 ? 0.55 : 0.06
  }

  const starGeo = track(new THREE.BufferGeometry())
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3))
  starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3))
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSize, 1))
  starGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhase, 1))
  starGeo.setAttribute('aTwinkleAmp', new THREE.BufferAttribute(starTwinkleAmp, 1))

  const starMat = track(
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, preset.maxPixelRatio) },
      },
      vertexShader: /* glsl */ `
        attribute float aSize;
        attribute float aPhase;
        attribute float aTwinkleAmp;
        varying vec3 vColor;
        varying float vAlpha;
        uniform float uTime;
        uniform float uPixelRatio;

        void main() {
          vColor = color;
          float tw = 1.0 - aTwinkleAmp * (0.5 - 0.5 * sin(uTime * 1.9 + aPhase * 6.0));
          vAlpha = tw * 0.92;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPos;
          gl_PointSize = aSize * uPixelRatio * (0.85 + 0.25 * tw);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float a = smoothstep(0.5, 0.04, d) * vAlpha;
          gl_FragColor = vec4(vColor, a);
        }
      `,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  )
  group.add(new THREE.Points(starGeo, starMat))

  // ---------------------------------------------------------------------------
  // 3. LOW POLY SNOW MOUNTAIN LANDSCAPE (Multi-Layer Full Horizontal Span)
  // ---------------------------------------------------------------------------
  // Foreground Low Poly snow ground (faceted snow field with gentle mounds)
  const fgIndexed = new THREE.PlaneGeometry(86, 42, 46, 22)
  fgIndexed.rotateX(-Math.PI / 2)
  const fgPos = fgIndexed.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < fgPos.count; i++) {
    let x = fgPos.getX(i)
    let z = fgPos.getZ(i)
    const distFromTree = Math.hypot(x, z)
    // Keep basin under the tree flat; gently undulate everywhere else with Low Poly facets
    const basinMask = Math.max(0, Math.min(1, (distFromTree - 2.6) / 6.5))
    x += (rng() - 0.5) * 0.72 * basinMask
    z += (rng() - 0.5) * 0.72 * basinMask
    const y =
      (Math.sin(x * 0.16) * Math.cos(z * 0.18) * 0.45 +
        Math.abs(Math.sin(x * 0.09 + z * 0.11)) * 0.55) *
        basinMask -
      0.04
    fgPos.setXYZ(i, x, y, z)
  }
  const fgGeo = track(fgIndexed.toNonIndexed())
  fgIndexed.dispose()
  fgGeo.computeVertexNormals()

  const fgNonPos = fgGeo.attributes.position as THREE.BufferAttribute
  const fgNonNorm = fgGeo.attributes.normal as THREE.BufferAttribute
  const fgCols = new Float32Array(fgNonPos.count * 3)
  const cSnowDark = new THREE.Color('#020612')
  const cSnowMid = new THREE.Color('#061228')
  const cSnowIce = new THREE.Color('#122B54')
  const lightDir = new THREE.Vector3(-0.3, 0.75, 0.55).normalize()
  const nTmp = new THREE.Vector3()
  const cTmp = new THREE.Color()

  for (let i = 0; i < fgNonPos.count; i += 3) {
    const cx = (fgNonPos.getX(i) + fgNonPos.getX(i + 1) + fgNonPos.getX(i + 2)) / 3
    const cz = (fgNonPos.getZ(i) + fgNonPos.getZ(i + 1) + fgNonPos.getZ(i + 2)) / 3
    const dist = Math.hypot(cx, cz)
    nTmp.set(fgNonNorm.getX(i), fgNonNorm.getY(i), fgNonNorm.getZ(i)).normalize()
    const facing = Math.max(0, nTmp.dot(lightDir))

    // Brighter ice-blue reflection near the tree base, deeper navy further out
    const treeBounce = Math.exp(-dist * 0.14)
    cTmp.copy(cSnowDark).lerp(cSnowMid, 0.35 + facing * 0.55)
    cTmp.lerp(cSnowIce, treeBounce * 0.62 + (rng() - 0.5) * 0.05)

    for (let k = 0; k < 3; k++) {
      fgCols[(i + k) * 3] = cTmp.r
      fgCols[(i + k) * 3 + 1] = cTmp.g
      fgCols[(i + k) * 3 + 2] = cTmp.b
    }
  }
  fgGeo.setAttribute('color', new THREE.BufferAttribute(fgCols, 3))
  const fgMat = track(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      roughness: 0.86,
      metalness: 0.05,
      normalMap: textures.snowNormal,
      normalScale: new THREE.Vector2(0.35, 0.35),
      envMapIntensity: 0.24,
    }),
  )
  const fgGround = new THREE.Mesh(fgGeo, fgMat)
  fgGround.receiveShadow = preset.shadows
  fgGround.position.z = -3
  group.add(fgGround)

  // Near Low Poly Snow Mountain Range (mysterious obsidian & charcoal-navy facets)
  const nearMountains = createLowPolyMountainLayer({
    width: 92,
    depth: 16,
    segX: 38,
    segZ: 7,
    zOffset: -14.5,
    maxHeight: 5.4,
    baseY: -0.25,
    seed: 204,
    ridgeFreq: 0.17,
    valleyColor: '#02050E',
    midColor: '#061126',
    peakColor: '#163361',
    shadowTint: '#010207',
    snowNormal: textures.snowNormal,
  })
  track(nearMountains.geometry)
  track(nearMountains.material as THREE.Material)
  group.add(nearMountains)

  // Far Low Poly Mountain Range (deep black-navy silhouettes)
  const farMountains = createLowPolyMountainLayer({
    width: 118,
    depth: 22,
    segX: 42,
    segZ: 7,
    zOffset: -26.5,
    maxHeight: 8.6,
    baseY: -0.35,
    seed: 319,
    ridgeFreq: 0.125,
    valleyColor: '#010308',
    midColor: '#040B1B',
    peakColor: '#0D2144',
    shadowTint: '#010205',
    snowNormal: textures.snowNormal,
  })
  track(farMountains.geometry)
  track(farMountains.material as THREE.Material)
  group.add(farMountains)

  const update = (time: number, reducedMotion: boolean) => {
    const t = reducedMotion ? time * 0.2 : time
    skyMat.uniforms.uTime.value = t
    starMat.uniforms.uTime.value = t
  }

  const dispose = () => {
    for (const item of disposables) item.dispose()
  }

  return { group, update, dispose }
}
