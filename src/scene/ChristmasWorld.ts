import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { audio } from '../lib/audio'
import { buildChristmasTree, type ChristmasTreeHandle, type TreePhase } from './buildChristmasTree'
import { buildDecorations3D, type Decorations3DHandle } from './buildDecorations3D'
import { buildEnvironment, type EnvironmentHandle } from './buildEnvironment'
import { buildFireworks, type FireworksHandle } from './buildFireworks'
import { buildParticleButterflies, type ParticleButterfliesHandle } from './buildParticleButterflies'
import { buildSnowAndSparkles, type SnowAndSparklesHandle } from './buildSnowAndSparkles'
import { createProceduralTextures, type ProceduralTextureSet } from './proceduralTextures'
import { HD_QUALITY, prefersReducedMotion, type QualityPreset } from './quality'

export interface WorldInteractionEvent {
  type: 'star' | 'ornament' | 'gift' | 'tree' | 'bell'
  id: number
  opened?: boolean
}

export interface ChristmasWorldOptions {
  container: HTMLElement
  onInteract?: (ev: WorldInteractionEvent) => void
  onTreePhaseChange?: (phase: TreePhase) => void
}

export class ChristmasWorld {
  private container: HTMLElement
  private preset: QualityPreset
  private renderer: THREE.WebGLRenderer
  private scene: THREE.Scene
  private camera: THREE.PerspectiveCamera
  private controls: OrbitControls
  private composer: EffectComposer | null = null
  private bloomPass: UnrealBloomPass | null = null
  private envRT: THREE.WebGLRenderTarget | null = null
  private textures: ProceduralTextureSet

  private tree: ChristmasTreeHandle
  private butterflies: ParticleButterfliesHandle
  private decorations: Decorations3DHandle
  private env: EnvironmentHandle
  private snowSparkles: SnowAndSparklesHandle
  private fireworks: FireworksHandle
  private allInteractables: THREE.Object3D[] = []

  private raycaster = new THREE.Raycaster()
  private pointer = new THREE.Vector2(-99, -99)
  private pointerDownPos = new THREE.Vector2()
  private pointerIsDown = false
  private hoveredHit: { type: 'star' | 'ornament' | 'gift' | 'tree' | 'bell'; id: number } | null = null

  // Subtle camera parallax target
  private parallaxTarget = new THREE.Vector2(0, 0)
  private parallaxCurrent = new THREE.Vector2(0, 0)

  private rafId = 0
  private disposed = false
  private elapsed = 0
  private lastNow = 0
  private beatPulse = 0
  private reducedMotion = prefersReducedMotion()
  private treeSpinEnabled = true
  private unlocked = false
  private unlockingProgress = 0
  private introRevealed = false
  private worldReveal = 0

  private resetAnim = {
    active: false,
    progress: 1,
    fromPos: new THREE.Vector3(),
    toPos: new THREE.Vector3(),
    fromTarget: new THREE.Vector3(),
    toTarget: new THREE.Vector3(),
  }

  private unsubBeat: (() => void) | null = null
  private onInteract?: (ev: WorldInteractionEvent) => void

  constructor(opts: ChristmasWorldOptions) {
    this.container = opts.container
    this.preset = HD_QUALITY
    this.onInteract = opts.onInteract

    const width = Math.max(this.container.clientWidth, 1)
    const height = Math.max(this.container.clientHeight, 1)

    // -------------------------------------------------------------------------
    // RENDERER (WebGL2, ACESFilmicToneMapping, SRGBColorSpace, Soft Shadows)
    // -------------------------------------------------------------------------
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.preset.maxPixelRatio))
    this.renderer.setSize(width, height)
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 0.86
    this.renderer.shadowMap.enabled = this.preset.shadows
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.container.appendChild(this.renderer.domElement)

    // -------------------------------------------------------------------------
    // SCENE, LAYERED OBSIDIAN-NAVY FOG & ENVIRONMENT REFLECTIONS
    // -------------------------------------------------------------------------
    this.scene = new THREE.Scene()
    this.scene.background = new THREE.Color('#01040B')
    this.scene.fog = new THREE.FogExp2('#01040B', 0.026)

    const pmrem = new THREE.PMREMGenerator(this.renderer)
    const roomEnv = new RoomEnvironment()
    this.envRT = pmrem.fromScene(roomEnv, 0.04)
    this.scene.environment = this.envRT.texture
    this.scene.environmentIntensity = 0.34
    roomEnv.dispose()
    pmrem.dispose()

    this.textures = createProceduralTextures()

    // -------------------------------------------------------------------------
    // CAMERA (FOV 45°, 16:9 Left-Tree / Right-Wish Framing)
    // -------------------------------------------------------------------------
    this.camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 160)
    const { pos, target } = this.computeIdealCamera(width, height)
    this.camera.position.copy(pos)

    // -------------------------------------------------------------------------
    // ORBIT CONTROLS
    // -------------------------------------------------------------------------
    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.target.copy(target)
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.06
    this.controls.enablePan = false
    this.controls.minDistance = 5.4
    this.controls.maxDistance = 26
    this.controls.minPolarAngle = 0.45
    this.controls.maxPolarAngle = Math.PI * 0.485
    this.controls.autoRotate = false
    this.controls.update()

    // -------------------------------------------------------------------------
    // PHYSICALLY BASED NOCTURNAL LIGHTING (Obsidian & Deep Sapphire Mood)
    // -------------------------------------------------------------------------
    const hemiLight = new THREE.HemisphereLight(0x285ea8, 0x02050d, 0.32)
    this.scene.add(hemiLight)

    const moonLight = new THREE.DirectionalLight(0x5292db, 0.82)
    moonLight.position.set(8, 14, 10)
    moonLight.castShadow = this.preset.shadows
    if (this.preset.shadows) {
      moonLight.shadow.mapSize.set(this.preset.shadowMapSize, this.preset.shadowMapSize)
      moonLight.shadow.camera.near = 2
      moonLight.shadow.camera.far = 36
      const d = 9.5
      moonLight.shadow.camera.left = -d
      moonLight.shadow.camera.right = d
      moonLight.shadow.camera.top = d
      moonLight.shadow.camera.bottom = -d
      moonLight.shadow.bias = -0.0005
    }
    this.scene.add(moonLight)

    // Focused cinematic SpotLight carving foreground bells, candy canes, and gifts
    const heroSpot = new THREE.SpotLight(0x75c9ff, 2.2, 26, Math.PI * 0.32, 0.65, 1.2)
    heroSpot.position.set(-4.5, 9.5, 7.5)
    heroSpot.target.position.set(0, 1.6, 0.5)
    this.scene.add(heroSpot, heroSpot.target)

    const warmRim = new THREE.DirectionalLight(0xf5c96a, 0.55)
    warmRim.position.set(-9, 7, -6)
    this.scene.add(warmRim)

    // -------------------------------------------------------------------------
    // BUILD UNIFIED 3D WORLD SUBSYSTEMS
    // -------------------------------------------------------------------------
    // In locked Password Gate mode: show live 3D Aurora sky, Low Poly snow terrain,
    // 3D floating crystal snowflakes, distant pines, and falling 3D snow behind the keypad!
    this.env = buildEnvironment(this.preset, this.textures)
    this.env.group.visible = true
    this.scene.add(this.env.group)

    this.tree = buildChristmasTree(this.preset, this.textures, (phase) => {
      if (phase === 'assembling' || phase === 'formed') {
        this.introRevealed = true
      }
      opts.onTreePhaseChange?.(phase)
    })
    this.tree.group.visible = false
    this.scene.add(this.tree.group)

    this.butterflies = buildParticleButterflies(this.preset)
    this.butterflies.group.visible = false
    this.scene.add(this.butterflies.group)

    this.decorations = buildDecorations3D(this.preset, this.textures)
    this.decorations.group.visible = true
    this.scene.add(this.decorations.group)

    this.snowSparkles = buildSnowAndSparkles(this.preset)
    this.snowSparkles.group.visible = true
    this.scene.add(this.snowSparkles.group)

    this.fireworks = buildFireworks(this.preset, (pan, intensity) => {
      audio.play('firework', { pan, intensity })
    })
    this.fireworks.group.visible = false
    this.scene.add(this.fireworks.group)

    // Priority order for picking: ornaments, gifts, star, bells first; conical tree hitbox last
    this.allInteractables = [
      ...this.decorations.interactables,
      ...this.tree.interactables.filter((o) => o.userData.interactive?.type !== 'tree'),
      ...this.tree.interactables.filter((o) => o.userData.interactive?.type === 'tree'),
    ]

    // -------------------------------------------------------------------------
    // POST-PROCESSING (EffectComposer + UnrealBloomPass + OutputPass)
    // -------------------------------------------------------------------------
    if (this.preset.bloom) {
      this.composer = new EffectComposer(this.renderer)
      this.composer.addPass(new RenderPass(this.scene, this.camera))
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        this.preset.bloomStrength,
        this.preset.bloomRadius,
        this.preset.bloomThreshold,
      )
      this.composer.addPass(this.bloomPass)
      this.composer.addPass(new OutputPass())
    }

    this.unsubBeat = audio.onBeat((pulse) => {
      this.beatPulse = Math.max(this.beatPulse, pulse.isDownbeat ? 1.0 : 0.55)
    })

    window.addEventListener('resize', this.handleResize)
    document.addEventListener('visibilitychange', this.handleVisibility)
    this.renderer.domElement.addEventListener('pointermove', this.handlePointerMove)
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown)
    this.renderer.domElement.addEventListener('pointerup', this.handlePointerUp)

    this.lastNow = performance.now()
    this.rafId = requestAnimationFrame(this.animate)
  }

  private computeIdealCamera(width: number, height: number): { pos: THREE.Vector3; target: THREE.Vector3 } {
    const aspect = width / Math.max(height, 1)
    const treeFullHeight = 6.2
    const vFovRad = THREE.MathUtils.degToRad(45)
    const isWide = aspect >= 1.12

    if (isWide) {
      // Desktop / Landscape 16:9: tree gracefully fills left 42%, wishes on right 55%
      const dist = Math.max(8.2, Math.min(16.5, (treeFullHeight / 0.68) / (2 * Math.tan(vFovRad / 2))))
      const halfWidthAtTarget = dist * Math.tan(vFovRad / 2) * aspect
      const offsetX = halfWidthAtTarget * 0.42
      return {
        pos: new THREE.Vector3(offsetX * 0.92, 3.15, dist),
        target: new THREE.Vector3(offsetX, 2.75, 0),
      }
    }

    // Mobile Portrait & Narrow Tablet:
    // Position the entire tree (y = 0..6.0) cleanly in the UPPER HALF (10%..52% of screen)
    // so the bottom wish card & control bar NEVER cover the tree or gift boxes!
    const neededDistForHeight = (treeFullHeight / 0.42) / (2 * Math.tan(vFovRad / 2))
    const neededDistForWidth = (4.6 / Math.max(aspect, 0.42)) / (2 * Math.tan(vFovRad / 2))
    const dist = Math.max(15.5, Math.min(22.5, Math.max(neededDistForHeight, neededDistForWidth)))
    return {
      pos: new THREE.Vector3(0, 2.4, dist),
      target: new THREE.Vector3(0, 0.35, 0),
    }
  }

  private handleResize = () => {
    if (this.disposed) return
    const width = Math.max(this.container.clientWidth, 1)
    const height = Math.max(this.container.clientHeight, 1)
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
    const { pos, target } = this.computeIdealCamera(width, height)
    this.camera.position.copy(pos)
    this.controls.target.copy(target)
    this.controls.update()

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.preset.maxPixelRatio))
    this.renderer.setSize(width, height)
    this.composer?.setSize(width, height)
    this.bloomPass?.setSize(width, height)
  }

  private handleVisibility = () => {
    if (!document.hidden) {
      this.lastNow = performance.now()
    }
  }

  private updatePointerNdc(e: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect()
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
  }

  private pickInteractive(): { type: 'star' | 'ornament' | 'gift' | 'tree' | 'bell'; id: number } | null {
    this.raycaster.setFromCamera(this.pointer, this.camera)
    const hits = this.raycaster.intersectObjects(this.allInteractables, false)
    if (hits.length === 0) return null
    // Prefer specific ornament/gift/star/bell over the broader tree hitbox if both intersect
    for (const h of hits) {
      const data = h.object.userData.interactive as
        | { type: 'star' | 'ornament' | 'gift' | 'tree' | 'bell'; id: number }
        | undefined
      if (data && data.type !== 'tree') return data
    }
    const fallback = hits[0].object.userData.interactive as
      | { type: 'star' | 'ornament' | 'gift' | 'tree' | 'bell'; id: number }
      | undefined
    return fallback ?? null
  }

  private handlePointerMove = (e: PointerEvent) => {
    this.updatePointerNdc(e)
    // Gentle camera parallax driven by pointer position
    this.parallaxTarget.set(this.pointer.x * 0.24, this.pointer.y * 0.14)

    if (this.pointerIsDown) return
    const hit = this.pickInteractive()
    this.hoveredHit = hit
    this.tree.setHovered(hit)
    this.renderer.domElement.style.cursor = hit ? 'pointer' : 'grab'
  }

  private handlePointerDown = (e: PointerEvent) => {
    if (!this.unlocked) return
    // Only respond to direct canvas clicks, never UI controls
    if (e.target !== this.renderer.domElement) return
    this.pointerIsDown = true
    this.pointerDownPos.set(e.clientX, e.clientY)
    this.resetAnim.active = false
  }

  private handlePointerUp = (e: PointerEvent) => {
    if (!this.pointerIsDown) return
    this.pointerIsDown = false
    const moveDist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y)
    if (moveDist > 7) return

    this.updatePointerNdc(e)
    const hit = this.pickInteractive() ?? this.hoveredHit
    if (!hit) return

    audio.unlock()

    if (hit.type === 'gift') {
      const res = this.tree.toggleGift(hit.id)
      if (res) {
        if (res.opened) {
          this.snowSparkles.emitBurst(res.position, res.color, 68, 1.6)
          audio.play('gift')
        } else {
          audio.play('click')
        }
        this.onInteract?.({ type: 'gift', id: hit.id, opened: res.opened })
      }
    } else if (hit.type === 'bell') {
      const res = this.decorations.ringBell(hit.id)
      if (res) {
        this.snowSparkles.emitBurst(res.position, res.color, 44, 0.2)
        audio.play('bell')
        this.onInteract?.({ type: 'bell', id: hit.id })
      }
    } else if (hit.type === 'tree' || hit.type === 'ornament' || hit.type === 'star') {
      // Clicking ANYWHERE on the Christmas tree disperses all particles!
      if (this.tree.triggerDisperse()) {
        if (hit.type === 'star') {
          const pos = this.tree.triggerStarBurst()
          this.snowSparkles.emitBurst(pos, new THREE.Color('#42DDF5'), 72, 0.4)
        } else {
          this.snowSparkles.emitBurst(new THREE.Vector3(0, 2.8, 0), new THREE.Color('#42DDF5'), 80, 0.45)
        }
        audio.play('sparkleWave')
        audio.play('whoosh')
        this.onInteract?.({ type: 'tree', id: 0 })
      }
    }
  }

  // ---------------------------------------------------------------------------
  // PUBLIC CONTROLS
  // ---------------------------------------------------------------------------
  /** Transitions cleanly from Password Gate directly into the full-screen swirling particles intro -> tree assembly! */
  unlockExperience() {
    if (this.unlocked) return
    this.unlocked = true
    this.introRevealed = false
    this.worldReveal = 0
    // Hide scenery briefly so the user sees ONLY the full-screen swirling particles first, then smooth assembly reveal
    this.env.group.visible = false
    this.decorations.group.visible = false
    this.snowSparkles.group.visible = false
    this.fireworks.group.visible = false
    this.tree.group.visible = true
    this.tree.startIntro()
  }

  setSnowEnabled(on: boolean) {
    this.snowSparkles.setSnowEnabled(on)
  }

  setFireworksEnabled(on: boolean) {
    this.fireworks.setEnabled(on)
    if (on) this.fireworks.launchOne()
  }

  setAutoRotate(on: boolean) {
    this.treeSpinEnabled = on
  }

  triggerTreeDisperse(): boolean {
    const ok = this.tree.triggerDisperse()
    if (ok) {
      this.snowSparkles.emitBurst(new THREE.Vector3(0, 2.8, 0), new THREE.Color('#42DDF5'), 88, 0.5)
      audio.play('sparkleWave')
      audio.play('whoosh')
    }
    return ok
  }

  resetCamera() {
    const width = Math.max(this.container.clientWidth, 1)
    const height = Math.max(this.container.clientHeight, 1)
    const { pos, target } = this.computeIdealCamera(width, height)
    this.resetAnim.active = true
    this.resetAnim.progress = 0
    this.resetAnim.fromPos.copy(this.camera.position)
    this.resetAnim.toPos.copy(pos)
    this.resetAnim.fromTarget.copy(this.controls.target)
    this.resetAnim.toTarget.copy(target)
  }

  // ---------------------------------------------------------------------------
  // DELTA-TIME RENDER LOOP
  // ---------------------------------------------------------------------------
  private animate = (now: number) => {
    if (this.disposed) return
    this.rafId = requestAnimationFrame(this.animate)

    if (document.hidden) {
      this.lastNow = now
      return
    }

    const rawDt = (now - this.lastNow) / 1000
    this.lastNow = now
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05)
    this.elapsed += dt

    this.beatPulse = Math.max(0, this.beatPulse - dt * 2.8)

    if (this.resetAnim.active) {
      this.resetAnim.progress = Math.min(1, this.resetAnim.progress + dt * 1.9)
      const ease = 1 - Math.pow(1 - this.resetAnim.progress, 3)
      this.camera.position.lerpVectors(this.resetAnim.fromPos, this.resetAnim.toPos, ease)
      this.controls.target.lerpVectors(this.resetAnim.fromTarget, this.resetAnim.toTarget, ease)
      if (this.resetAnim.progress >= 1) this.resetAnim.active = false
    }

    // Continuous smooth rotation of the formed Point Cloud tree (reference ~0.005 rad/frame @ 60fps = 0.28 rad/s)
    if (this.treeSpinEnabled && !this.reducedMotion) {
      this.tree.group.rotation.y += dt * 0.26
    }

    // Apply subtle parallax drift to scene root without breaking OrbitControls
    if (!this.reducedMotion) {
      const lerpK = 1 - Math.exp(-dt * 3.5)
      this.parallaxCurrent.lerp(this.parallaxTarget, lerpK)
      this.decorations.group.position.x = this.parallaxCurrent.x * 0.45
      this.decorations.group.position.y = this.parallaxCurrent.y * 0.25
    }

    this.controls.update()

    // Locked gate subtle camera drift & unlock light surge
    if (!this.unlocked) {
      if (this.unlockingProgress > 0) {
        this.unlockingProgress = Math.min(1, this.unlockingProgress + dt * 1.4)
      }
      this.env.update(this.elapsed, this.reducedMotion)
      this.decorations.update(this.elapsed, dt, this.reducedMotion)
      this.snowSparkles.update(this.elapsed, dt, this.reducedMotion)
      this.controls.update()
      if (this.composer) this.composer.render()
      else this.renderer.render(this.scene, this.camera)
      return
    }

    // Smoothly reveal scenery (mountains, bells, candy canes, snow, fireworks) once particles start assembling
    if (this.introRevealed) {
      this.worldReveal = Math.min(1, this.worldReveal + dt * 0.65)
      const easeReveal = this.worldReveal * this.worldReveal * (3 - 2 * this.worldReveal)
      this.env.group.visible = true
      this.decorations.group.visible = true
      this.decorations.group.scale.setScalar(0.35 + 0.65 * easeReveal)
      this.snowSparkles.group.visible = true
      this.fireworks.group.visible = true
    }

    this.env.update(this.elapsed, this.reducedMotion)
    this.tree.update({
      time: this.elapsed,
      dt,
      beatPulse: this.beatPulse,
      reducedMotion: this.reducedMotion,
    })
    // Butterflies fly continuously around the tree when it is formed and rotating
    const butterfliesVisible = this.tree.getPhase() === 'formed' ? 1 : 0
    this.butterflies.update(this.elapsed, dt, butterfliesVisible, this.reducedMotion)
    this.decorations.update(this.elapsed, dt, this.reducedMotion)
    this.snowSparkles.update(this.elapsed, dt, this.reducedMotion)
    if (this.introRevealed) {
      this.fireworks.update(dt, this.reducedMotion)
    }

    if (this.composer) {
      this.composer.render()
    } else {
      this.renderer.render(this.scene, this.camera)
    }
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    cancelAnimationFrame(this.rafId)
    this.unsubBeat?.()

    window.removeEventListener('resize', this.handleResize)
    document.removeEventListener('visibilitychange', this.handleVisibility)
    this.renderer.domElement.removeEventListener('pointermove', this.handlePointerMove)
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown)
    this.renderer.domElement.removeEventListener('pointerup', this.handlePointerUp)

    this.controls.dispose()
    this.tree.dispose()
    this.butterflies.dispose()
    this.decorations.dispose()
    this.env.dispose()
    this.snowSparkles.dispose()
    this.fireworks.dispose()
    this.textures.dispose()
    this.envRT?.dispose()
    this.composer?.dispose()
    this.renderer.dispose()

    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement)
    }
  }
}
