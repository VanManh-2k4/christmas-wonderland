import * as THREE from 'three'
import type { ProceduralTextureSet } from './proceduralTextures'
import type { QualityPreset } from './quality'
import { createSeededRandom } from './quality'

export interface Decorations3DHandle {
  group: THREE.Group
  interactables: THREE.Object3D[]
  ringBell: (id: number) => { position: THREE.Vector3; color: THREE.Color } | null
  update: (time: number, dt: number, reducedMotion: boolean) => void
  dispose: () => void
}

/** Creates a 3D LatheGeometry Christmas bell body with flared rim. */
function createBellBodyGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.34),
    new THREE.Vector2(0.06, 0.33),
    new THREE.Vector2(0.11, 0.28),
    new THREE.Vector2(0.13, 0.16),
    new THREE.Vector2(0.16, 0.05),
    new THREE.Vector2(0.22, -0.02),
    new THREE.Vector2(0.24, -0.05),
    new THREE.Vector2(0.21, -0.06),
  ]
  return new THREE.LatheGeometry(pts, 24)
}

/** Creates a 3D extruded 6-pointed crystalline snowflake geometry. */
function createSnowflake3DGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape()
  const arms = 6
  const outerR = 0.24
  const midR = 0.13
  const innerR = 0.055

  for (let i = 0; i < arms; i++) {
    const a = (i / arms) * Math.PI * 2
    const aNext = ((i + 0.5) / arms) * Math.PI * 2
    const aSide1 = a - 0.16
    const aSide2 = a + 0.16

    const x0 = Math.cos(aSide1) * midR
    const y0 = Math.sin(aSide1) * midR
    const xTip = Math.cos(a) * outerR
    const yTip = Math.sin(a) * outerR
    const x1 = Math.cos(aSide2) * midR
    const y1 = Math.sin(aSide2) * midR
    const xVal = Math.cos(aNext) * innerR
    const yVal = Math.sin(aNext) * innerR

    if (i === 0) shape.moveTo(x0, y0)
    else shape.lineTo(x0, y0)
    shape.lineTo(xTip, yTip)
    shape.lineTo(x1, y1)
    shape.lineTo(xVal, yVal)
  }
  shape.closePath()

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.025,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.008,
    bevelSegments: 2,
  })
  geo.center()
  return geo
}

/** Creates a curved 3D candy cane TubeGeometry. */
function createCandyCaneGeometry(): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.34, 0),
    new THREE.Vector3(0, 0.62, 0),
    new THREE.Vector3(0.03, 0.76, 0),
    new THREE.Vector3(0.12, 0.83, 0),
    new THREE.Vector3(0.22, 0.78, 0),
    new THREE.Vector3(0.25, 0.66, 0),
  ])
  return new THREE.TubeGeometry(curve, 36, 0.044, 12, false)
}

interface BellItem {
  id: number
  pivot: THREE.Group
  clapperPivot: THREE.Group
  swingAmp: number
  phase: number
  worldPos: THREE.Vector3
}

interface Snowflake3DItem {
  mesh: THREE.Mesh
  baseX: number
  baseY: number
  baseZ: number
  rotSpeedX: number
  rotSpeedY: number
  rotSpeedZ: number
  fallSpeed: number
  phase: number
}

export function buildDecorations3D(
  preset: QualityPreset,
  textures: ProceduralTextureSet,
): Decorations3DHandle {
  const group = new THREE.Group()
  const interactables: THREE.Object3D[] = []
  const rng = createSeededRandom(512)
  const disposables: Array<{ dispose: () => void }> = []
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item)
    return item
  }

  // ---------------------------------------------------------------------------
  // 1. 3D METALLIC HANGING CHRISTMAS BELLS (With internal clappers & 3D bows)
  // ---------------------------------------------------------------------------
  const bellGeo = track(createBellBodyGeometry())
  const clapperGeo = track(new THREE.SphereGeometry(0.052, 12, 10))
  const clapperRodGeo = track(new THREE.CylinderGeometry(0.01, 0.01, 0.24, 6))
  const bellRingGeo = track(new THREE.TorusGeometry(0.045, 0.012, 8, 16))
  const bowLoopGeo = track(new THREE.TorusGeometry(0.07, 0.018, 10, 18))

  const goldBellMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf5c96a,
      emissive: 0xc98a22,
      emissiveIntensity: 0.22,
      metalness: 0.94,
      roughness: 0.2,
      roughnessMap: textures.metalRoughness,
    }),
  )
  const crimsonBowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x9b1838,
      emissive: 0x5c0c20,
      emissiveIntensity: 0.18,
      metalness: 0.16,
      roughness: 0.58,
      normalMap: textures.fabricNormal,
    }),
  )
  const cordMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x75c9ff,
      emissive: 0x42ddf5,
      emissiveIntensity: 0.35,
      metalness: 0.6,
      roughness: 0.3,
    }),
  )

  const bellConfigs = [
    { x: -2.45, y: 4.55, z: 1.65, scale: 1.05, phase: 0.2 },
    { x: 2.15, y: 4.95, z: 1.2, scale: 0.92, phase: 1.8 },
    { x: 5.85, y: 4.65, z: -1.4, scale: 1.15, phase: 3.1 },
  ]

  const bells: BellItem[] = []
  bellConfigs.forEach((cfg, idx) => {
    const pivot = new THREE.Group()
    pivot.position.set(cfg.x, cfg.y, cfg.z)
    pivot.scale.setScalar(cfg.scale)

    // Delicate hanging cord extending upward
    const cord = new THREE.Mesh(track(new THREE.CylinderGeometry(0.008, 0.008, 2.2, 6)), cordMat)
    cord.position.y = 1.44
    pivot.add(cord)

    const topRing = new THREE.Mesh(bellRingGeo, goldBellMat)
    topRing.position.y = 0.36
    pivot.add(topRing)

    // 3D Crimson Bow atop the bell
    for (const side of [-1, 1]) {
      const loop = new THREE.Mesh(bowLoopGeo, crimsonBowMat)
      loop.position.set(side * 0.065, 0.35, 0.02)
      loop.rotation.set(0.25, side * 0.35, side * 0.4)
      pivot.add(loop)
    }

    const body = new THREE.Mesh(bellGeo, goldBellMat)
    body.castShadow = preset.shadows
    body.userData.interactive = { type: 'bell', id: idx }
    interactables.push(body)
    pivot.add(body)

    // Real 3D internal clapper pivoting inside the bell
    const clapperPivot = new THREE.Group()
    clapperPivot.position.y = 0.24
    const rod = new THREE.Mesh(clapperRodGeo, goldBellMat)
    rod.position.y = -0.12
    const ball = new THREE.Mesh(clapperGeo, goldBellMat)
    ball.position.y = -0.26
    clapperPivot.add(rod, ball)
    pivot.add(clapperPivot)

    group.add(pivot)
    bells.push({
      id: idx,
      pivot,
      clapperPivot,
      swingAmp: 0,
      phase: cfg.phase,
      worldPos: new THREE.Vector3(),
    })
  })

  // ---------------------------------------------------------------------------
  // 2. 3D CURVED CANDY CANES (Helical Glossy PBR Texture)
  // ---------------------------------------------------------------------------
  const candyGeo = track(createCandyCaneGeometry())
  const candyMat = track(
    new THREE.MeshPhysicalMaterial({
      map: textures.candyStripeAlbedo,
      roughness: 0.14,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    }),
  )

  const candyConfigs = [
    { x: -1.65, y: 0.0, z: 1.55, rotY: 0.55, tiltZ: 0.18, scale: 1.05 },
    { x: 1.55, y: 0.0, z: 1.38, rotY: -2.4, tiltZ: -0.16, scale: 0.95 },
    { x: -2.35, y: 0.02, z: 0.25, rotY: 1.25, tiltZ: 0.12, scale: 1.1 },
    { x: 2.35, y: 0.0, z: -0.65, rotY: -1.1, tiltZ: -0.14, scale: 0.9 },
  ]
  for (const cc of candyConfigs) {
    const cane = new THREE.Mesh(candyGeo, candyMat)
    cane.position.set(cc.x, cc.y, cc.z)
    cane.rotation.set(0, cc.rotY, cc.tiltZ)
    cane.scale.setScalar(cc.scale)
    cane.castShadow = preset.shadows
    group.add(cane)
  }

  // ---------------------------------------------------------------------------
  // 3. 3D CRYSTALLINE SNOWFLAKES (Extruded Beveled Ice Glass Floating in 3D)
  // ---------------------------------------------------------------------------
  const flakeGeo = track(createSnowflake3DGeometry())
  const flakeMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x1b4682,
      emissive: 0x0c2854,
      emissiveIntensity: 0.45,
      roughness: 0.12,
      metalness: 0.25,
      transmission: 0.55,
      thickness: 0.18,
      ior: 1.35,
      clearcoat: 1.0,
    }),
  )

  const snowflakes3D: Snowflake3DItem[] = []
  for (let i = 0; i < preset.snowflake3DCount; i++) {
    const mesh = new THREE.Mesh(flakeGeo, flakeMat)
    // Distribute across foreground & midground (both left and right of scene)
    const baseX = (rng() - 0.35) * 14.5
    const baseY = 0.8 + rng() * 7.5
    const baseZ = -3.5 + rng() * 8.5
    const sc = 0.45 + rng() * 0.72
    mesh.position.set(baseX, baseY, baseZ)
    mesh.scale.setScalar(sc)
    mesh.rotation.set(rng() * Math.PI, rng() * Math.PI, rng() * Math.PI)
    group.add(mesh)

    snowflakes3D.push({
      mesh,
      baseX,
      baseY,
      baseZ,
      rotSpeedX: (rng() - 0.5) * 0.6,
      rotSpeedY: (rng() - 0.5) * 0.85,
      rotSpeedZ: (rng() - 0.5) * 0.5,
      fallSpeed: 0.18 + rng() * 0.25,
      phase: rng() * Math.PI * 2,
    })
  }

  // ---------------------------------------------------------------------------
  // 4. 3D SECONDARY SNOW-DUSTED PINE TREES (Multi-tier 3D Geometry + Bark)
  // ---------------------------------------------------------------------------
  const trunkMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.woodAlbedo,
      roughness: 0.92,
      metalness: 0.02,
    }),
  )
  const pineMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x040d1e,
      roughness: 0.9,
      metalness: 0.05,
      flatShading: true,
    }),
  )
  const snowCapMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x122c56,
      roughness: 0.85,
      metalness: 0.06,
      normalMap: textures.snowNormal,
      flatShading: true,
    }),
  )

  const pTrunkGeo = track(new THREE.CylinderGeometry(0.08, 0.16, 0.9, 7))
  const tier1Geo = track(new THREE.ConeGeometry(0.95, 1.55, 8))
  const tier2Geo = track(new THREE.ConeGeometry(0.75, 1.35, 8))
  const tier3Geo = track(new THREE.ConeGeometry(0.52, 1.1, 8))
  const capGeo = track(new THREE.ConeGeometry(0.32, 0.65, 8))

  for (let i = 0; i < preset.secondaryPineCount; i++) {
    const pine = new THREE.Group()
    // Place on midground & distant snowy slopes on left and far-right (never blocking hero tree or text)
    const side = i % 2 === 0 ? -1 : 1
    const px = side === -1 ? -4.2 - rng() * 14.5 : 3.2 + rng() * 16.5
    const pz = -4.2 - rng() * 11.5
    const sc = 0.62 + rng() * 0.92

    const trunk = new THREE.Mesh(pTrunkGeo, trunkMat)
    trunk.position.y = 0.45
    pine.add(trunk)

    const t1 = new THREE.Mesh(tier1Geo, pineMat)
    t1.position.y = 1.3
    const t2 = new THREE.Mesh(tier2Geo, pineMat)
    t2.position.y = 2.15
    const t3 = new THREE.Mesh(tier3Geo, pineMat)
    t3.position.y = 2.95
    const snowCap = new THREE.Mesh(capGeo, snowCapMat)
    snowCap.position.y = 3.42

    pine.add(t1, t2, t3, snowCap)
    pine.position.set(px, -0.08, pz)
    pine.rotation.y = rng() * Math.PI * 2
    pine.scale.setScalar(sc)
    group.add(pine)
  }

  const ringBell = (id: number) => {
    const b = bells[id]
    if (!b) return null
    b.swingAmp = 0.55
    b.pivot.getWorldPosition(b.worldPos)
    return { position: b.worldPos.clone(), color: new THREE.Color('#F5C96A') }
  }

  const update = (time: number, dt: number, reducedMotion: boolean) => {
    const m = reducedMotion ? 0.25 : 1.0
    const t = time * m

    for (let i = 0; i < bells.length; i++) {
      const b = bells[i]
      if (b.swingAmp > 0.002) {
        b.swingAmp *= Math.exp(-dt * 2.1)
      } else {
        b.swingAmp = 0
      }
      const idleSwing = Math.sin(t * 1.45 + b.phase) * 0.06
      const ringSwing = Math.sin(time * 9.5 + b.phase) * b.swingAmp
      b.pivot.rotation.z = idleSwing + ringSwing
      // Clapper swings slightly out of phase for realistic bell physics
      b.clapperPivot.rotation.z = -idleSwing * 1.4 - Math.sin(time * 9.5 + b.phase - 0.5) * b.swingAmp * 1.5
    }

    for (let i = 0; i < snowflakes3D.length; i++) {
      const f = snowflakes3D[i]
      f.mesh.rotation.x += dt * f.rotSpeedX * m
      f.mesh.rotation.y += dt * f.rotSpeedY * m
      f.mesh.rotation.z += dt * f.rotSpeedZ * m
      const span = 8.4
      const y = ((f.baseY - t * f.fallSpeed) % span + span) % span + 0.4
      f.mesh.position.y = y
      f.mesh.position.x = f.baseX + Math.sin(t * 0.55 + f.phase) * 0.45
    }
  }

  const dispose = () => {
    for (const item of disposables) item.dispose()
  }

  return { group, interactables, ringBell, update, dispose }
}
