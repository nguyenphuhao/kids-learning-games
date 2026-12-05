// Cảnh 3D trò "Bắn trứng" dựng bằng Babylon.js. Chỉ được tải khi mở trò. Luật chơi nằm trong EggBoard.ts; file này
// chỉ dựng hình theo trạng thái của nó.
//   - Camera nhìn thẳng (orthographic), 1 đơn vị = 1 px CSS, nên chỗ chạm trên màn hình trùng toạ độ của luật chơi.
//   - Kiểu hoạt hình, màu kẹo tươi: trời xanh chuyển màu, mặt trời, mây tròn trôi, đồi cỏ màu phẳng (không dùng ảnh
//     chụp thật để không lệch với nhân vật đồ chơi). Phản chiếu nhẹ từ ảnh trời lọc sẵn (sky.env của trò bowling,
//     Poly Haven, CC0). Bụi cây, cây là mô hình low-poly Quaternius (CC0, public/assets/quaternius/).
//   - Trứng là khối tiện (lathe) hình quả trứng, chất liệu PBR bóng có lớp phủ (clear coat), có mặt cười (mắt to có
//     chấm sáng, má hồng) quay ra phía camera, mỗi màu một hoa văn nhạt quanh mặt (chấm, sóng, sọc, sao, tim).
//     Trứng vỡ thì tách hai nửa vỏ, gà con bay ra.
//   - Bạn chim, gà con, tổ dựng từ khối tròn bo mềm (chưa tải được mô hình chim CC0 trong phiên làm trò).
// Theo AGENTS.md (iPad): không dùng DefaultRenderingPipeline; màu ACES đặt ở imageProcessingConfiguration; khử răng
// cưa của canvas; mất WebGL không coi là lỗi.

import { Camera } from '@babylonjs/core/Cameras/camera'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Engine } from '@babylonjs/core/Engines/engine'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent'
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader'
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration'
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { CubeTexture } from '@babylonjs/core/Materials/Textures/cubeTexture'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import '@babylonjs/core/Materials/Textures/Loaders/envTextureLoader'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { CreateDisc } from '@babylonjs/core/Meshes/Builders/discBuilder'
import { CreateLathe } from '@babylonjs/core/Meshes/Builders/latheBuilder'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder'
import { CreateTube } from '@babylonjs/core/Meshes/Builders/tubeBuilder'
import type { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh'
import '@babylonjs/core/Meshes/instancedMesh'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
// Các phần Babylon cần nạp trước (side effect) khi import từng file.
import '@babylonjs/core/Culling/ray'
import { Scene } from '@babylonjs/core/scene'
import { registerBuiltInLoaders } from '@babylonjs/loaders/dynamic'
import { EggBoard, type EggEvents, type EggLevel, type Insets } from './EggBoard'

export type { EggLevel, Insets } from './EggBoard'

const BASE = import.meta.env.BASE_URL
const SKY = `${BASE}assets/bowling`
const MODELS = `${BASE}assets/quaternius`
/** Đợi ảnh, mô hình và shader tối đa chừng này rồi vẽ cảnh luôn (tải xong sau sẽ tự hiện). */
const READY_TIMEOUT_MS = 6000

// Đỏ, vàng, xanh dương, xanh lá, tím: năm màu kẹo tươi, dễ phân biệt.
const PALETTE = [
  { base: '#ff5d73', mark: '#ffe3e8' },
  { base: '#ffd23f', mark: '#fff6c9' },
  { base: '#4aa8ff', mark: '#dff0ff' },
  { base: '#5fd36b', mark: '#e6ffd9' },
  { base: '#b67cff', mark: '#f1e4ff' },
]
/** Cột ảnh hoa văn quay ra phía camera (đo bằng cách tô vạch màu thử). Mặt trứng vẽ ở đây. */
const FACE_X = 174

export type EggHandle = {
  /** Dựng ván mới theo mức chơi. */
  newBoard: (level: EggLevel) => void
  /** Cho phép hoặc chặn bắn (ví dụ lúc hiện màn hình hoàn thành). */
  setEnabled: (on: boolean) => void
  /** Tính lại bố cục (ví dụ khi thẻ điểm vừa hiện, chỗ trống phía trên đổi). */
  relayout: () => void
  destroy: () => void
}

export type EggSceneEvents = EggEvents & {
  /** Đang chuyển sang bước dựng cảnh (cho màn hình tải). */
  onStage?: (stage: 'scene') => void
}

/** Nhóm bản sao (instance) của một mesh: mỗi khung hình lấy lại từ đầu, bản nào không dùng thì ẩn. */
class Pool<T extends TransformNode> {
  private items: T[] = []
  private used = 0
  private make: () => T
  constructor(make: () => T) {
    this.make = make
  }
  begin() {
    this.used = 0
  }
  get(): T {
    let it = this.items[this.used]
    if (!it) {
      it = this.make()
      this.items.push(it)
    }
    this.used++
    it.setEnabled(true)
    return it
  }
  end() {
    for (let i = this.used; i < this.items.length; i++) this.items[i].setEnabled(false)
  }
}

/** Ảnh hoa văn quanh quả trứng (u: vòng quanh, v: từ đỉnh xuống đáy). */
function patternTexture(scene: Scene, color: number): DynamicTexture {
  const W = 512
  const H = 256
  const tex = new DynamicTexture(`eggPat${color}`, { width: W, height: H }, scene, true)
  const c = tex.getContext() as CanvasRenderingContext2D
  const p = PALETTE[color]
  c.fillStyle = p.base
  c.fillRect(0, 0, W, H)
  c.fillStyle = p.mark
  c.strokeStyle = p.mark
  c.globalAlpha = 0.75
  const star = (x: number, y: number, r: number) => {
    c.beginPath()
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5
      const rr = i % 2 ? r * 0.45 : r
      c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr)
    }
    c.closePath()
    c.fill()
  }
  const heart = (x: number, y: number, r: number) => {
    c.beginPath()
    c.moveTo(x, y + r * 0.8)
    c.bezierCurveTo(x - r * 1.3, y - r * 0.1, x - r * 0.5, y - r * 1.1, x, y - r * 0.35)
    c.bezierCurveTo(x + r * 0.5, y - r * 1.1, x + r * 1.3, y - r * 0.1, x, y + r * 0.8)
    c.fill()
  }
  // Vẽ lặp ba lần lệch một vòng để hình ở mép trái/phải nối liền khi quấn quanh quả trứng.
  const wrap = (f: (dx: number) => void) => [-W, 0, W].forEach(f)
  if (color === 0) {
    const dots = [[40, 70, 20], [140, 150, 26], [230, 60, 18], [320, 170, 22], [410, 90, 24], [480, 190, 16], [90, 210, 14], [270, 120, 14], [370, 40, 12], [190, 230, 12]]
    wrap((dx) => dots.forEach(([x, y, r]) => (c.beginPath(), c.arc(x + dx, y, r, 0, Math.PI * 2), c.fill())))
  } else if (color === 1) {
    c.lineWidth = 18
    c.lineJoin = 'round'
    for (const y of [105, 165]) {
      c.beginPath()
      for (let i = 0; i <= 16; i++) c.lineTo((i * W) / 16, y + (i % 2 ? -16 : 16))
      c.stroke()
    }
  } else if (color === 2) {
    c.lineWidth = 22
    for (let i = -6; i <= 12; i++) {
      c.beginPath()
      c.moveTo(i * 64, H + 10)
      c.lineTo(i * 64 + 180, -10)
      c.stroke()
    }
  } else if (color === 3) {
    const stars = [[60, 90, 34], [190, 160, 28], [310, 80, 32], [440, 170, 30], [120, 210, 18], [380, 220, 16], [250, 40, 16]]
    wrap((dx) => stars.forEach(([x, y, r]) => star(x + dx, y, r)))
  } else {
    const hearts = [[70, 110, 32], [200, 170, 26], [320, 90, 30], [450, 170, 28], [140, 40, 16], [390, 230, 16], [260, 230, 14]]
    wrap((dx) => hearts.forEach(([x, y, r]) => heart(x + dx, y, r)))
  }
  c.globalAlpha = 1
  // Vùng mặt sạch hoa văn: phủ lại màu nền thành hình bầu dục mềm.
  {
    const g = c.createRadialGradient(FACE_X, 135, 10, FACE_X, 135, 85)
    g.addColorStop(0, p.base)
    g.addColorStop(0.7, p.base)
    g.addColorStop(1, p.base + '00')
    c.fillStyle = g
    c.beginPath()
    c.ellipse(FACE_X, 135, 85, 70, 0, 0, Math.PI * 2)
    c.fill()
  }
  // Mặt: mắt đen có chấm sáng, má hồng, miệng cười. Ảnh bị kéo giãn khi quấn quanh quả trứng (chiều ngang khoảng 95
  // điểm ảnh một đơn vị, chiều dọc 128), nên hình tròn vẽ hẹp lại theo chiều ngang.
  {
    const kx = 0.74
    const ey = 118
    for (const dx of [-44, 44]) {
      c.fillStyle = '#2b2440'
      c.beginPath()
      c.ellipse(FACE_X + dx, ey, 17 * kx * 1.35, 24, 0, 0, Math.PI * 2)
      c.fill()
      c.fillStyle = '#ffffff'
      c.beginPath()
      c.ellipse(FACE_X + dx - 5, ey - 9, 6.5 * kx * 1.35, 9, 0, 0, Math.PI * 2)
      c.fill()
      c.beginPath()
      c.ellipse(FACE_X + dx + 5, ey + 8, 3 * kx * 1.35, 4.2, 0, 0, Math.PI * 2)
      c.fill()
      c.fillStyle = 'rgb(255 110 140 / 55%)'
      c.beginPath()
      c.ellipse(FACE_X + dx * 1.6, ey + 32, 14 * kx * 1.35, 9, 0, 0, Math.PI * 2)
      c.fill()
    }
    c.strokeStyle = '#2b2440'
    c.lineWidth = 5
    c.lineCap = 'round'
    c.beginPath()
    c.ellipse(FACE_X, ey + 26, 13 * kx * 1.35, 11, 0, 0.15 * Math.PI, 0.85 * Math.PI)
    c.stroke()
  }
  tex.update()
  // Khối tiện có u chạy dọc đường viền, v chạy vòng quanh: xoay ảnh 90° cho đúng chiều đã vẽ.
  tex.wAng = Math.PI / 2
  tex.wrapU = Texture.WRAP_ADDRESSMODE
  tex.wrapV = Texture.WRAP_ADDRESSMODE
  return tex
}

/** Đường viền quả trứng để tiện (lathe), từ t0 tới t1 (0 = đáy, π = đỉnh). Cao 2 (y từ -1 tới 1), đáy to hơn đỉnh. */
function eggProfile(t0: number, t1: number, n: number): Vector3[] {
  const pts: Vector3[] = []
  for (let i = 0; i <= n; i++) {
    const t = t0 + ((t1 - t0) * i) / n
    const r = 0.86 * Math.sin(t) * (1 + 0.14 * Math.cos(t))
    pts.push(new Vector3(Math.max(r, 0.0001), -Math.cos(t), 0))
  }
  return pts
}

export async function createEggScene(canvas: HTMLCanvasElement, events: EggSceneEvents, getInsets: () => Insets): Promise<EggHandle> {
  const engine = new Engine(canvas, true, { stencil: false, preserveDrawingBuffer: false }, false)
  try {
    return await buildScene(engine, canvas, events, getInsets)
  } catch (e) {
    engine.dispose()
    throw e
  }
}

async function buildScene(engine: Engine, canvas: HTMLCanvasElement, events: EggSceneEvents, getInsets: () => Insets): Promise<EggHandle> {
  engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, 1.5))
  events.onStage?.('scene')

  const board = new EggBoard(events, getInsets)
  const scene = new Scene(engine)
  scene.clearColor = new Color4(0.62, 0.8, 0.95, 1)
  scene.skipPointerMovePicking = true

  // Ánh sáng ảnh trời thật (IBL) và màu kiểu phim (ACES).
  scene.environmentTexture = CubeTexture.CreateFromPrefilteredData(`${SKY}/sky.env`, scene)
  scene.environmentIntensity = 0.7
  const ip = scene.imageProcessingConfiguration
  ip.toneMappingEnabled = true
  ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES
  ip.exposure = 1.2
  ip.contrast = 1.0

  // Camera nhìn thẳng vào mặt phẳng z = 0, 1 đơn vị = 1 px CSS. Toạ độ thế giới: x = px - W/2, y = H/2 - py.
  const camera = new FreeCamera('cam', new Vector3(0, 0, -3000), scene)
  camera.mode = Camera.ORTHOGRAPHIC_CAMERA
  camera.setTarget(new Vector3(0, 0, 0))
  camera.minZ = 1
  camera.maxZ = 8000
  camera.inputs.clear()

  const sun = new DirectionalLight('sun', new Vector3(0.45, -0.7, 0.55), scene)
  sun.position = new Vector3(-900, 1400, -1500)
  sun.intensity = 1.8
  const fill = new HemisphericLight('fill', new Vector3(0, 1, -0.4), scene)
  fill.intensity = 0.7
  fill.groundColor = new Color3(0.75, 0.8, 0.9)
  const shadows = new ShadowGenerator(1024, sun)
  shadows.usePoissonSampling = true
  shadows.bias = 0.002
  shadows.setDarkness(0.7)

  // ---------- Vật liệu ----------
  const pbr = (name: string, hex: string, rough = 0.6) => {
    const m = new PBRMaterial(name, scene)
    m.albedoColor = Color3.FromHexString(hex).toLinearSpace()
    m.metallic = 0
    m.roughness = rough
    return m
  }
  const glow = (name: string, hex: string) => {
    const m = new StandardMaterial(name, scene)
    m.disableLighting = true
    m.emissiveColor = Color3.FromHexString(hex)
    return m
  }

  // Kiểu hoạt hình: màu phẳng tươi, không dùng ảnh chụp (cỏ, gỗ, trời thật đánh nhau với nhân vật đồ chơi).
  const woodMat = pbr('wood', '#f0b47a', 0.55)
  const grassMat = pbr('grass', '#6fd25a', 0.9)
  const grassMat2 = pbr('grass2', '#a6e978', 0.9)

  // ---------- Nền: trời xanh chuyển màu, mặt trời, mây tròn, đồi cỏ ----------
  const skyTex = new DynamicTexture('skyGrad', { width: 4, height: 256 }, scene, false)
  {
    const c = skyTex.getContext() as CanvasRenderingContext2D
    const g = c.createLinearGradient(0, 0, 0, 256)
    g.addColorStop(0, '#5fbcff')
    g.addColorStop(0.55, '#a9ddff')
    g.addColorStop(1, '#e8f8ff')
    c.fillStyle = g
    c.fillRect(0, 0, 4, 256)
    skyTex.update()
  }
  const skyMat = new StandardMaterial('skyMat', scene)
  skyMat.disableLighting = true
  skyMat.emissiveTexture = skyTex
  skyMat.diffuseColor = Color3.Black()
  const skyPlane = CreatePlane('sky', { size: 1 }, scene)
  skyPlane.material = skyMat
  skyPlane.position.z = 4000

  // Mặt trời: đĩa vàng có quầng sáng.
  const sunDisc = CreateDisc('sunDisc', { radius: 1, tessellation: 40 }, scene)
  sunDisc.material = glow('sunMat', '#ffe066')
  const sunHalo = CreateDisc('sunHalo', { radius: 1, tessellation: 40 }, scene)
  const haloMat = glow('haloMat', '#fff4b0')
  haloMat.alpha = 0.45
  sunHalo.material = haloMat

  // Mây tròn: vài quả cầu trắng gộp thành một đám, nhân bản trôi chậm.
  const cloudMat = new StandardMaterial('cloudMat', scene)
  cloudMat.diffuseColor = new Color3(1, 1, 1)
  cloudMat.emissiveColor = new Color3(0.78, 0.84, 0.92)
  cloudMat.specularColor = Color3.Black()
  const cloudBase = Mesh.MergeMeshes(
    [
      [0, 0, 0.55],
      [0.6, 0.18, 0.7],
      [1.25, 0, 0.5],
      [-0.55, -0.05, 0.42],
      [0.35, -0.12, 0.5],
    ].map(([x, y, r], i) => {
      const m = CreateSphere(`cl${i}`, { diameter: r * 2, segments: 12 }, scene)
      m.position.set(x, y, 0)
      return m
    }),
    true,
  )!
  cloudBase.material = cloudMat
  cloudBase.scaling.y = 0.8
  cloudBase.setEnabled(false)
  const clouds = [0, 1, 2, 3].map((i) => {
    const m = cloudBase.createInstance(`cloud${i}`)
    m.position.z = 3500
    return m
  })

  const hillBack = CreateDisc('hillBack', { radius: 1, tessellation: 64 }, scene)
  hillBack.material = grassMat2
  hillBack.position.z = 3000
  const hillFront = CreateDisc('hillFront', { radius: 1, tessellation: 64 }, scene)
  hillFront.material = grassMat
  hillFront.position.z = 2000

  // Khung bảng: tấm kính mờ phía sau lưới (nhận bóng trứng), hai cột gỗ hai bên (chỗ trứng nảy), thanh gỗ trên trần.
  const root = new TransformNode('board', scene)
  const panelMat = new PBRMaterial('panel', scene)
  panelMat.albedoColor = new Color3(1, 1, 1)
  panelMat.alpha = 0.28
  panelMat.metallic = 0
  panelMat.roughness = 1
  const panel = CreatePlane('panel', { size: 1 }, scene)
  panel.material = panelMat
  panel.receiveShadows = true
  panel.parent = root
  // Cột và thanh trên bo tròn, đầu cột có núm tròn như đồ chơi gỗ.
  const postL = CreateCylinder('postL', { diameter: 1, height: 1, tessellation: 20 }, scene)
  const postR = CreateCylinder('postR', { diameter: 1, height: 1, tessellation: 20 }, scene)
  const beam = CreateCylinder('beam', { diameter: 1, height: 1, tessellation: 20 }, scene)
  beam.rotation.z = Math.PI / 2
  const knobMat = pbr('knob', '#ff8fa3', 0.45)
  const knobs = [0, 1].map((i) => {
    const k = CreateSphere(`knob${i}`, { diameter: 1, segments: 16 }, scene)
    k.material = knobMat
    k.parent = root
    return k
  })
  for (const m of [postL, postR, beam]) {
    m.material = woodMat
    m.parent = root
  }
  const leafMat = pbr('leaf', '#4cc95c', 0.55)
  const leafBase = CreateSphere('leaf', { diameter: 1, segments: 8 }, scene)
  leafBase.material = leafMat
  leafBase.setEnabled(false)
  const leaves = new Pool<InstancedMesh>(() => {
    const m = leafBase.createInstance('leafI')
    m.parent = root
    return m
  })
  // Vạch đỏ: trứng chạm vạch là thua. Trứng tới gần thì vạch nhấp nháy.
  const dashMat = glow('dash', '#e53935')
  dashMat.alpha = 0.7
  const dashBase = CreateBox('dash', { size: 1 }, scene)
  dashBase.material = dashMat
  dashBase.setEnabled(false)
  const dashes = new Pool<InstancedMesh>(() => {
    const m = dashBase.createInstance('dashI')
    m.parent = root
    return m
  })

  // ---------- Trứng ----------
  const eggMats = PALETTE.map((_, i) => {
    const m = new PBRMaterial(`egg${i}`, scene)
    m.albedoTexture = patternTexture(scene, i)
    m.metallic = 0
    m.roughness = 0.38
    m.clearCoat.isEnabled = true
    m.clearCoat.intensity = 0.7
    m.clearCoat.roughness = 0.08
    return m
  })
  const eggShape = eggProfile(0, Math.PI, 28)
  const makeLathe = (name: string, shape: Vector3[], mat: PBRMaterial, sideOrientation = Mesh.FRONTSIDE) => {
    const m = CreateLathe(name, { shape, tessellation: 36, sideOrientation }, scene)
    m.material = mat
    m.setEnabled(false)
    m.isPickable = false
    return m
  }
  const eggBases = eggMats.map((m, i) => makeLathe(`egg${i}`, eggShape, m))
  for (const b of eggBases) shadows.addShadowCaster(b, true)
  const eggPools = eggBases.map((b) => new Pool<InstancedMesh>(() => {
    const m = b.createInstance('eggI')
    m.parent = root
    return m
  }))
  const topBases = eggMats.map((m, i) => makeLathe(`eggTop${i}`, eggProfile(Math.PI * 0.48, Math.PI, 16), m, Mesh.DOUBLESIDE))
  const botBases = eggMats.map((m, i) => makeLathe(`eggBot${i}`, eggProfile(0, Math.PI * 0.52, 16), m, Mesh.DOUBLESIDE))
  const topPools = topBases.map((b) => new Pool<InstancedMesh>(() => {
    const m = b.createInstance('topI')
    m.parent = root
    return m
  }))
  const botPools = botBases.map((b) => new Pool<InstancedMesh>(() => {
    const m = b.createInstance('botI')
    m.parent = root
    return m
  }))
  const dotMats = PALETTE.map((p, i) => {
    const m = pbr(`dot${i}`, p.base, 0.3)
    m.emissiveColor = Color3.FromHexString(p.base).scale(0.35)
    return m
  })
  const dotPools = dotMats.map((mat) => {
    const b = CreateSphere('dot', { diameter: 1, segments: 10 }, scene)
    b.material = mat
    b.setEnabled(false)
    return new Pool<InstancedMesh>(() => {
      const m = b.createInstance('dotI')
      m.parent = root
      return m
    })
  })

  // ---------- Gà con (khối tròn bo mềm, gom vào một nút để nhân bản) ----------
  const yellow = pbr('chick', '#ffd23f', 0.5)
  yellow.clearCoat.isEnabled = true
  yellow.clearCoat.intensity = 0.3
  const dark = pbr('eye', '#22232f', 0.2)
  const orange = pbr('beak', '#ff8a00', 0.45)
  const pink = pbr('cheek', '#ff9a9a', 0.7)
  const white = pbr('white', '#ffffff', 0.25)
  const chickTpl = new TransformNode('chickTpl', scene)
  {
    const add = (m: Mesh, mat: PBRMaterial, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
      m.material = mat
      m.position.set(x, y, z)
      m.scaling.set(sx, sy, sz)
      m.parent = chickTpl
      m.isPickable = false
      return m
    }
    add(CreateSphere('cBody', { diameter: 1.5, segments: 16 }, scene), yellow, 0, 0, 0)
    add(CreateSphere('cWingL', { diameter: 0.7, segments: 10 }, scene), yellow, -0.72, -0.05, 0.05, 1, 0.55, 0.6).rotation.z = -0.6
    add(CreateSphere('cWingR', { diameter: 0.7, segments: 10 }, scene), yellow, 0.72, -0.05, 0.05, 1, 0.55, 0.6).rotation.z = 0.6
    for (const ex of [-0.27, 0.27]) {
      add(CreateSphere('cEye', { diameter: 0.27, segments: 10 }, scene), dark, ex, 0.15, -0.64, 1, 1.15, 0.6)
      add(CreateSphere('cShine', { diameter: 0.09, segments: 6 }, scene), white, ex - 0.04, 0.21, -0.72)
    }
    add(CreateSphere('cCheekL', { diameter: 0.22, segments: 8 }, scene), pink, -0.46, -0.08, -0.55, 1, 0.6, 0.4)
    add(CreateSphere('cCheekR', { diameter: 0.22, segments: 8 }, scene), pink, 0.46, -0.08, -0.55, 1, 0.6, 0.4)
    const beak = add(CreateCylinder('cBeak', { diameterTop: 0, diameterBottom: 0.26, height: 0.3, tessellation: 12 }, scene), orange, 0, -0.04, -0.78)
    beak.rotation.x = -Math.PI / 2
    add(CreateSphere('cTuft', { diameter: 0.25, segments: 8 }, scene), yellow, 0.06, 0.78, 0, 0.8, 1.4, 0.8).rotation.z = -0.4
  }
  chickTpl.setEnabled(false)
  const chicks = new Pool<TransformNode>(() => {
    const n = chickTpl.instantiateHierarchy(root, undefined, (src, clone) => {
      clone.name = src.name + 'I'
    })!
    return n
  })

  // ---------- Bạn chim, tổ, mũi tên ngắm ----------
  const teal = pbr('bird', '#4cc3ff', 0.4)
  teal.clearCoat.isEnabled = true
  teal.clearCoat.intensity = 0.5
  const tealDark = pbr('birdDark', '#2b97e8', 0.5)
  const cream = pbr('belly', '#fff4dc', 0.7)
  const bird = new TransformNode('bird', scene)
  bird.parent = root
  /** Con ngươi kèm chấm sáng của từng mắt, dịch theo hướng ngắm. */
  const pupils: TransformNode[] = []
  const birdWing = CreateSphere('bWing', { diameter: 0.8, segments: 12 }, scene)
  {
    const add = (m: Mesh, mat: PBRMaterial, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
      m.material = mat
      m.position.set(x, y, z)
      m.scaling.set(sx, sy, sz)
      m.parent = bird
      m.isPickable = false
      shadows.addShadowCaster(m)
      return m
    }
    add(CreateSphere('bTail', { diameter: 0.9, segments: 12 }, scene), tealDark, -0.95, 0.15, 0.3, 1, 0.45, 0.6).rotation.z = 0.6
    add(CreateSphere('bBody', { diameter: 2.1, segments: 24 }, scene), teal, 0, 0, 0)
    add(CreateSphere('bBelly', { diameter: 1.3, segments: 16 }, scene), cream, 0, -0.4, -0.55, 1, 0.75, 0.6)
    add(birdWing, tealDark, 0.85, -0.1, 0, 0.9, 0.55, 0.6)
    for (const ex of [-0.34, 0.34]) {
      add(CreateSphere('bEye', { diameter: 0.66, segments: 16 }, scene), white, ex, 0.28, -0.78, 1, 1.1, 0.5)
      const eye = new TransformNode('bPupilNode', scene)
      eye.parent = bird
      eye.position.set(ex, 0.28, -1.0)
      const pupil = CreateSphere('bPupil', { diameter: 0.38, segments: 14 }, scene)
      pupil.material = dark
      pupil.scaling.set(1, 1.15, 0.5)
      pupil.parent = eye
      const shine = CreateSphere('bShine', { diameter: 0.13, segments: 8 }, scene)
      shine.material = white
      shine.position.set(-0.07, 0.09, -0.1)
      shine.parent = eye
      pupils.push(eye)
      add(CreateSphere('bCheek', { diameter: 0.34, segments: 10 }, scene), pink, ex * 1.75, -0.12, -0.78, 1, 0.6, 0.4)
    }
    for (const fx of [-0.35, 0.35]) {
      add(CreateSphere('bFoot', { diameter: 0.36, segments: 10 }, scene), orange, fx, -1.0, -0.3, 1, 0.45, 0.9)
    }
    const beak = add(CreateCylinder('bBeak', { diameterTop: 0, diameterBottom: 0.36, height: 0.36, tessellation: 12 }, scene), orange, 0, 0.0, -1.05)
    beak.rotation.x = -Math.PI / 2
    beak.rotation.z = Math.PI
    add(CreateSphere('bTuft', { diameter: 0.4, segments: 10 }, scene), tealDark, 0.1, 1.05, 0, 0.7, 1.3, 0.7).rotation.z = -0.35
  }

  const strawMat = pbr('straw', '#e2a463', 0.8)
  const makeNest = (name: string) => {
    const n = CreateTorus(name, { diameter: 1.9, thickness: 0.55, tessellation: 28 }, scene)
    n.material = strawMat
    n.rotation.x = -1.15
    n.parent = root
    return n
  }
  const nest = makeNest('nest')
  const nestNext = makeNest('nestNext')

  const arrow = new TransformNode('arrow', scene)
  arrow.parent = root
  {
    const shaft = CreateCylinder('aShaft', { diameter: 0.22, height: 0.55, tessellation: 12 }, scene)
    shaft.position.y = 1.4
    const head = CreateCylinder('aHead', { diameterTop: 0, diameterBottom: 0.62, height: 0.5, tessellation: 16 }, scene)
    head.position.y = 1.9
    for (const m of [shaft, head]) {
      m.material = white
      m.parent = arrow
    }
  }
  // Mũi tên vòng gợi ý chạm tổ để đổi quả.
  const swapIcon = new TransformNode('swap', scene)
  swapIcon.parent = root
  {
    const path: Vector3[] = []
    for (let i = 0; i <= 16; i++) {
      const a = Math.PI * (0.15 + (0.75 * i) / 16)
      path.push(new Vector3(Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0))
    }
    const tube = CreateTube('swapArc', { path, radius: 0.07, tessellation: 10, cap: Mesh.CAP_ALL }, scene)
    const tip = CreateCylinder('swapTip', { diameterTop: 0, diameterBottom: 0.3, height: 0.3, tessellation: 12 }, scene)
    tip.position.set(Math.cos(Math.PI * 0.15) * 0.5, Math.sin(Math.PI * 0.15) * 0.5 - 0.08, 0)
    tip.rotation.z = Math.PI
    for (const m of [tube, tip]) {
      m.material = white
      m.parent = swapIcon
    }
  }

  // ---------- Mô hình cây cối (Quaternius, CC0) ----------
  registerBuiltInLoaders()
  type Prop = { node: TransformNode; h: number }
  const props: Record<string, Prop | null> = { bush1: null, bush2: null, tree1: null }
  const loadProp = async (file: string) => {
    try {
      const c = await LoadAssetContainerAsync(`${MODELS}/${file}.glb`, scene, { pluginExtension: '.glb' })
      c.addAllToScene()
      const top = c.meshes[0]
      const { min, max } = top.getHierarchyBoundingVectors(true)
      const node = new TransformNode(file, scene)
      top.parent = node
      top.position.subtractInPlace(new Vector3((min.x + max.x) / 2, min.y, (min.z + max.z) / 2))
      for (const m of c.meshes) m.isPickable = false
      props[file] = { node, h: max.y - min.y }
      relayout()
    } catch (e) {
      // Không tải được mô hình: vẫn chơi được, chỉ thiếu cây cối.
      console.warn('Eggs: không tải được', file, e)
    }
  }
  const propsReady = Promise.all(Object.keys(props).map(loadProp))

  // ---------- Bố cục ----------
  let W = 1
  let H = 1
  const wx = (x: number) => x - W / 2
  const wy = (y: number) => H / 2 - y

  function placeProp(p: Prop | null, x: number, y: number, h: number, z: number, flip = false) {
    if (!p) return
    const s = h / p.h
    p.node.scaling.set(flip ? -s : s, s, s)
    p.node.position.set(wx(x), wy(y), z)
    p.node.rotation.y = flip ? 0.4 : -0.4
  }

  function relayout() {
    const rect = canvas.getBoundingClientRect()
    W = Math.max(1, rect.width)
    H = Math.max(1, rect.height)
    board.layout(W, H)
    const R = board.R
    camera.orthoLeft = -W / 2
    camera.orthoRight = W / 2
    camera.orthoTop = H / 2
    camera.orthoBottom = -H / 2

    skyPlane.scaling.set(W, H, 1)

    const hillY = board.shooterY - R * 0.6
    hillBack.scaling.set(W * 0.9, R * 6, 1)
    hillBack.position.set(wx(W * 0.2), wy(hillY + R * 4.2), 3000)
    hillFront.scaling.set(W * 1.1, R * 6, 1)
    hillFront.position.set(wx(W * 0.75), wy(hillY + R * 5.4), 2000)
    sunDisc.scaling.setAll(R * 1.5)
    sunDisc.position.set(wx(W * 0.72), wy(board.top + R * 5.5), 3600)
    sunHalo.scaling.setAll(R * 2.3)
    sunHalo.position.set(sunDisc.position.x, sunDisc.position.y, 3700)
    clouds.forEach((cl, i) => cl.scaling.set(R * (1.6 + (i % 2) * 0.5), R * (1.25 + (i % 2) * 0.4), R))

    const x0 = board.left
    const x1 = board.left + board.boardW
    const top = board.top
    const midY = (top + board.deadY) / 2
    const h = board.deadY - top
    panel.scaling.set(board.boardW, h + 12, 1)
    panel.position.set(wx((x0 + x1) / 2), wy(midY), R * 1.15)
    const postW = Math.max(8, R * 0.38)
    postL.scaling.set(postW, h + 24, postW)
    postL.position.set(wx(x0 - postW / 2), wy(midY + 6), 0)
    postR.scaling.set(postW, h + 24, postW)
    postR.position.set(wx(x1 + postW / 2), wy(midY + 6), 0)
    beam.scaling.set(postW * 1.15, board.boardW + postW * 2, postW * 1.15)
    beam.position.set(wx((x0 + x1) / 2), wy(top - postW * 0.4), 0)
    knobs.forEach((k, i) => {
      k.scaling.setAll(postW * 2)
      k.position.set(wx(i ? x1 + postW / 2 : x0 - postW / 2), wy(top - postW * 0.4), -postW * 0.2)
    })

    // Lá dây leo trên hai cột.
    leaves.begin()
    for (const [x, side] of [[x0 - postW / 2, -1], [x1 + postW / 2, 1]] as const) {
      let i = 0
      for (let y = top + R * 0.7; y < board.deadY; y += R * 1.5, i++) {
        const l = leaves.get()
        const s = i % 2 ? 1 : -1
        l.scaling.set(R * 0.55, R * 0.28, R * 0.18)
        l.rotation.z = s * 0.5 * side
        l.position.set(wx(x + s * postW * 0.7), wy(y), -postW * 0.4)
      }
    }
    leaves.end()

    // Vạch đỏ nét đứt.
    dashes.begin()
    const dashW = 12
    for (let x = x0 + 4; x < x1 - 4; x += dashW + 8) {
      const d = dashes.get()
      d.scaling.set(Math.min(dashW, x1 - 4 - x), 3, 2)
      d.position.set(wx(x + dashW / 2), wy(board.deadY), -2)
    }
    dashes.end()

    bird.scaling.setAll(R * 1.0)
    bird.position.set(wx(board.shooterX - R * 2.6), wy(board.shooterY + R * 0.15), -R)
    nest.scaling.setAll(R)
    nest.position.set(wx(board.shooterX), wy(board.shooterY + R * 0.6), -R * 0.3)
    nestNext.scaling.setAll(R * 0.7)
    nestNext.position.set(wx(board.nextX), wy(board.shooterY + R * 0.65), -R * 0.3)
    arrow.scaling.setAll(R)
    arrow.position.set(wx(board.shooterX), wy(board.shooterY), -R * 0.5)
    swapIcon.scaling.setAll(R)
    swapIcon.position.set(wx(board.shooterX + R * 1.35), wy(board.shooterY - R * 0.95), -R)

    // Bụi cây hai góc dưới, cây to bên cạnh bảng khi màn rộng còn chỗ.
    const groundY = board.shooterY + R * 1.6
    placeProp(props.bush1, R * 1.4, Math.min(H, groundY + R * 0.6), R * 2.2, 1500)
    placeProp(props.bush2, W - R * 1.5, Math.min(H, groundY + R * 0.4), R * 2.6, 1500, true)
    const side = Math.min(x0, W - x1)
    if (props.tree1) {
      props.tree1.node.setEnabled(side > R * 4)
      placeProp(props.tree1, W - side / 2, groundY - R * 0.6, Math.min(H * 0.55, R * 9), 2500)
    }
  }

  // ---------- Đồng bộ hình theo trạng thái mỗi khung hình ----------
  function sync() {
    const R = board.R
    root.position.x = board.shake > 0 ? Math.sin(board.time * 60) * board.shake * 6 : 0
    for (const p of [...eggPools, ...topPools, ...botPools, ...dotPools]) p.begin()
    chicks.begin()
    const eggAt = (color: number, x: number, y: number, s = 1, rot = 0, z = 0) => {
      const e = eggPools[color].get()
      e.scaling.setAll(R * 0.96 * s)
      e.position.set(wx(x), wy(y), z)
      e.rotation.set(0, 0, rot)
      return e
    }
    for (const e of board.eggs()) eggAt(e.color, e.x, e.y, 1, e.wob)
    for (const f of board.falls) eggAt(f.color, f.x, f.y, 1, f.rot, -R)
    for (const p of board.pops) {
      if (p.t < 0) {
        eggAt(p.color, p.x, p.y)
        continue
      }
      const k = Math.min(1, p.t / 0.9)
      const s = R * 0.96 * (1 - k * 0.5)
      const sep = k * R * 1.5
      const t = topPools[p.color].get()
      t.scaling.setAll(s)
      t.position.set(wx(p.x - sep * 0.4 * p.dir), wy(p.y - sep), -R * 0.5)
      t.rotation.set(0, 0, k * 1.3 * p.dir)
      const b = botPools[p.color].get()
      b.scaling.setAll(s)
      b.position.set(wx(p.x + sep * 0.3 * p.dir), wy(p.y + sep * 1.2), -R * 0.5)
      b.rotation.set(0, 0, -k * 0.8 * p.dir)
    }
    for (const ch of board.chicks) {
      const n = chicks.get()
      const s = R * (0.55 + Math.min(0.2, ch.t * 0.4))
      n.scaling.setAll(s)
      n.position.set(wx(ch.x), wy(ch.y), -R * 1.5)
      n.rotation.set(0, ch.flip * 0.3, Math.sin(ch.t * 30) * 0.15)
    }
    if (board.shot) eggAt(board.shot.color, board.shot.x, board.shot.y, 1, 0, -R * 0.2)
    const ready = !board.shot && !board.over
    if (ready) eggAt(board.current, board.shooterX, board.shooterY - R * 0.1, 1 + board.swapAnim * 0.2, Math.sin(board.time * 2) * 0.05, -R * 0.5)
    if (!board.over) eggAt(board.next, board.nextX, board.shooterY + R * 0.15, 0.7, 0, -R * 0.5)
    const dots = board.aimDots()
    dots.forEach((d, i) => {
      const m = dotPools[board.current].get()
      const k = 1 - i / (dots.length + 6)
      m.scaling.setAll(R * (board.aiming ? 0.42 : 0.32) * k)
      m.position.set(wx(d.x), wy(d.y), -R * 0.3)
    })
    for (const p of [...eggPools, ...topPools, ...botPools, ...dotPools]) p.end()
    chicks.end()

    // Mũi tên theo hướng ngắm; mắt bạn chim nhìn theo.
    const dx = Math.cos(board.aimAngle)
    const dy = -Math.sin(board.aimAngle)
    arrow.rotation.z = Math.atan2(-dx, dy)
    arrow.setEnabled(ready && board.enabled)
    swapIcon.setEnabled(ready && board.enabled)
    pupils.forEach((p, i) => {
      p.position.x = (i ? 0.34 : -0.34) + dx * 0.1
      p.position.y = 0.28 + dy * 0.1
    })
    bird.position.y = wy(board.shooterY + R * 0.15) + Math.sin(board.time * 3) * R * 0.05
    birdWing.rotation.z = -0.5 + Math.sin(board.time * 6) * 0.15
    clouds.forEach((cl, i) => {
      const span = W + R * 8
      const x = ((i * 0.29 + 0.1) * span + board.time * R * (0.25 + i * 0.07)) % span
      cl.position.x = wx(x - R * 3)
      cl.position.y = wy(H * (0.12 + i * 0.16))
    })
    dashMat.alpha = board.danger ? 0.5 + 0.5 * Math.sin(board.time * 8) : 0.6
  }

  // ---------- Chạm ----------
  const local = (e: PointerEvent) => {
    const rect = canvas.getBoundingClientRect()
    return { x: e.clientX - rect.left, y: e.clientY - rect.top }
  }
  const onDown = (e: PointerEvent) => {
    const p = local(e)
    if (board.pointerDown(p.x, p.y)) canvas.setPointerCapture?.(e.pointerId)
  }
  const onMove = (e: PointerEvent) => {
    const p = local(e)
    board.pointerMove(p.x, p.y)
  }
  const onUp = (e: PointerEvent) => {
    const p = local(e)
    board.pointerUp(p.x, p.y)
  }
  const onCancel = () => board.pointerCancel()
  canvas.addEventListener('pointerdown', onDown)
  canvas.addEventListener('pointermove', onMove)
  canvas.addEventListener('pointerup', onUp)
  canvas.addEventListener('pointercancel', onCancel)

  // ---------- Bàn phím (máy tính): ← → ngắm, phím cách bắn ----------
  const held = { left: false, right: false }
  const applyTurn = () => {
    board.keyTurn = (held.right ? 1 : 0) - (held.left ? 1 : 0)
  }
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      if (!board.enabled || board.over) return
      e.preventDefault()
      if (e.key === 'ArrowLeft') held.left = true
      else held.right = true
      applyTurn()
    } else if (e.code === 'Space' || e.key === ' ') {
      if (e.repeat) {
        if (board.enabled && !board.over) e.preventDefault()
        return
      }
      if (board.keyFire()) e.preventDefault()
    }
  }
  const onKeyUp = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft') held.left = false
    else if (e.key === 'ArrowRight') held.right = false
    else return
    applyTurn()
  }
  const onBlur = () => {
    held.left = held.right = false
    applyTurn()
  }
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  window.addEventListener('blur', onBlur)

  relayout()
  const ro = new ResizeObserver(() => {
    engine.resize()
    relayout()
  })
  ro.observe(canvas)

  // Đợi ảnh, mô hình, shader (tối đa READY_TIMEOUT_MS) rồi mới hiện cảnh.
  await Promise.race([
    Promise.all([scene.whenReadyAsync(), propsReady]),
    new Promise((r) => window.setTimeout(r, READY_TIMEOUT_MS)),
  ])

  engine.runRenderLoop(() => {
    const dt = Math.min(0.05, engine.getDeltaTime() / 1000)
    board.update(dt)
    sync()
    scene.render()
  })

  let disposed = false
  return {
    newBoard: (lv) => board.newBoard(lv),
    setEnabled: (on) => board.setEnabled(on),
    relayout: () => relayout(),
    destroy: () => {
      if (disposed) return
      disposed = true
      ro.disconnect()
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('pointercancel', onCancel)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
      engine.stopRenderLoop()
      scene.dispose()
      engine.dispose()
    },
  }
}
