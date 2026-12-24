import * as THREE from 'three'

export interface ProceduralTextureSet {
  snowNormal: THREE.CanvasTexture
  fabricNormal: THREE.CanvasTexture
  metalRoughness: THREE.CanvasTexture
  woodAlbedo: THREE.CanvasTexture
  candyStripeAlbedo: THREE.CanvasTexture
  dispose: () => void
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  return [canvas, ctx]
}

function configureTexture(tex: THREE.CanvasTexture, repeatX = 1, repeatY = 1, isColor = false): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(repeatX, repeatY)
  tex.anisotropy = 4
  tex.generateMipmaps = true
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

/**
 * Generates crisp procedural PBR maps (Normal, Roughness, Wood Grain, Candy Cane Stripes)
 * in-memory with zero external network dependency.
 */
export function createProceduralTextures(): ProceduralTextureSet {
  // 1. Snow micro-crystal normal map
  const [snowC, snowCtx] = makeCanvas(256)
  const snowImg = snowCtx.createImageData(256, 256)
  for (let i = 0; i < snowImg.data.length; i += 4) {
    const nx = 128 + (Math.random() - 0.5) * 46
    const ny = 128 + (Math.random() - 0.5) * 46
    snowImg.data[i] = nx
    snowImg.data[i + 1] = ny
    snowImg.data[i + 2] = 242
    snowImg.data[i + 3] = 255
  }
  snowCtx.putImageData(snowImg, 0, 0)
  const snowNormal = configureTexture(new THREE.CanvasTexture(snowC), 12, 12, false)

  // 2. Woven velvet / satin fabric normal map for gift boxes & ribbons
  const [fabC, fabCtx] = makeCanvas(128)
  fabCtx.fillStyle = 'rgb(128,128,255)'
  fabCtx.fillRect(0, 0, 128, 128)
  for (let y = 0; y < 128; y += 4) {
    for (let x = 0; x < 128; x += 4) {
      const alt = ((x + y) / 4) % 2 === 0
      fabCtx.fillStyle = alt ? 'rgb(144,128,245)' : 'rgb(112,138,245)'
      fabCtx.fillRect(x, y, 3, 3)
    }
  }
  const fabricNormal = configureTexture(new THREE.CanvasTexture(fabC), 4, 4, false)

  // 3. Brushed metal roughness map for bells & ornaments
  const [metC, metCtx] = makeCanvas(256)
  metCtx.fillStyle = '#383838'
  metCtx.fillRect(0, 0, 256, 256)
  for (let y = 0; y < 256; y++) {
    const v = 36 + Math.floor(Math.random() * 44)
    metCtx.fillStyle = `rgb(${v},${v},${v})`
    metCtx.fillRect(0, y, 256, 1)
  }
  const metalRoughness = configureTexture(new THREE.CanvasTexture(metC), 2, 2, false)

  // 4. Wood bark albedo for 3D secondary pine trunks
  const [woodC, woodCtx] = makeCanvas(128)
  woodCtx.fillStyle = '#251914'
  woodCtx.fillRect(0, 0, 128, 128)
  for (let x = 0; x < 128; x += 2) {
    const shade = 24 + Math.floor(Math.random() * 28)
    woodCtx.fillStyle = `rgb(${shade + 14}, ${shade + 5}, ${shade})`
    woodCtx.fillRect(x, 0, 2, 128)
  }
  const woodAlbedo = configureTexture(new THREE.CanvasTexture(woodC), 2, 4, true)

  // 5. Nocturnal Candy Cane stripe albedo (dark charcoal-silver + deep nocturnal crimson)
  const [candyC, candyCtx] = makeCanvas(256)
  candyCtx.fillStyle = '#182F54'
  candyCtx.fillRect(0, 0, 256, 256)
  candyCtx.strokeStyle = '#7A112D'
  candyCtx.lineWidth = 36
  for (let i = -256; i < 512; i += 86) {
    candyCtx.beginPath()
    candyCtx.moveTo(i, 0)
    candyCtx.lineTo(i + 256, 256)
    candyCtx.stroke()
  }
  candyCtx.strokeStyle = '#3B7AD9'
  candyCtx.lineWidth = 5
  for (let i = -256; i < 512; i += 86) {
    candyCtx.beginPath()
    candyCtx.moveTo(i + 24, 0)
    candyCtx.lineTo(i + 280, 256)
    candyCtx.stroke()
  }
  const candyStripeAlbedo = configureTexture(new THREE.CanvasTexture(candyC), 1, 5, true)

  const dispose = () => {
    snowNormal.dispose()
    fabricNormal.dispose()
    metalRoughness.dispose()
    woodAlbedo.dispose()
    candyStripeAlbedo.dispose()
  }

  return {
    snowNormal,
    fabricNormal,
    metalRoughness,
    woodAlbedo,
    candyStripeAlbedo,
    dispose,
  }
}
