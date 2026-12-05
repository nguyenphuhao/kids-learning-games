// Cảnh 3D (Babylon.js) của trò "Phi thuyền bắn thiên thạch". Chỉ tải khi mở trò.
//
// Thế giới chơi tính theo một máy quay gốc đứng yên ở gốc toạ độ, nhìn theo trục +z (hệ toạ độ tay trái mặc định
// của Babylon: x sang phải, y lên trên): thiên thạch sinh ra, phi thuyền đứng theo toạ độ màn hình của máy quay
// gốc. Phi thuyền của bé ở dưới giữa màn hình. Nút đổi góc nhìn (setView) chỉ dời máy quay thật:
//   top     (mặc định) trên cao phía sau, nhìn xuống thấy cả thân phi thuyền, máy quay bám theo phi thuyền;
//   back    sau đuôi (máy quay gốc);
//   cockpit trong buồng lái (ẩn phi thuyền), nhìn thẳng ra trước.
// Chạm, ngắm đạn tính theo máy quay thật (chiếu điểm lên màn hình), nên góc nhìn nào cũng bắn trúng. Bụi sao (vệt trắng nhỏ) bay ngược
// lại tạo cảm giác đang bay trong vũ trụ.
//
// Mỗi màn (startStage) có hai phần:
//   1. Đàn thiên thạch bay từ xa lại gần rồi lướt qua mép màn hình. Bắn vỡ đủ số thiên thạch thì sang phần 2.
//   2. Còi báo, trùm cuối (một phi thuyền lớn) bay tới, lượn qua lại và thả bom đỏ bay về phía phi thuyền của bé.
//      Bom bắn vỡ được; bom chạm phi thuyền thì phi thuyền rung, loé đỏ (không bị thua). Bắn hết máu trùm thì trùm
//      nổ tung, qua màn.
// Vật phẩm (quả cầu phát sáng có hình loại đạn) rơi ra từ thiên thạch vỡ, hoặc tự bay tới khi lâu chưa có.
// Bắn trúng vật phẩm thì đổi đạn trong một lúc:
//   laser  (mặc định) một tia xanh;
//   triple ba tia xanh lá, bắn cùng lúc vào mục tiêu và hai mục tiêu gần nhất;
//   plasma quả cầu lửa cam, sát thương lớn, nổ lan ra xung quanh;
//   zap    tia sét tím, trúng ngay, lan sang vài mục tiêu gần đó;
//   spread đạn chùm vàng, mỗi lần bắn 7 viên xoè hình quạt, viên nào chạm vật nào thì vỡ vật đó.
//
// Điều khiển: chạm (hoặc giữ ngón tay) lên màn hình. Phi thuyền trượt về phía ngón tay và bắn vào mục tiêu gần
// ngón tay nhất (tính theo vị trí trên màn hình, có khoảng dư cho ngón tay nhỏ); không có mục tiêu thì bắn về
// chỗ chạm. Giữ ngón tay thì bắn liên tục.
//
// Cảnh báo cho React (onEvent): tiến độ màn, máu trùm, loại đạn đang dùng, qua màn.
//
// Tài nguyên trong public/assets/space/ (xem LICENSE.txt): phi thuyền và trùm của Quaternius (CC0), ảnh chất liệu
// đá của Poly Haven (CC0). Nền trời sao, tinh vân, hành tinh vẽ bằng code (DynamicTexture).

import { Engine } from '@babylonjs/core/Engines/engine'
import { Constants } from '@babylonjs/core/Engines/constants'
import { Scene } from '@babylonjs/core/scene'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Camera } from '@babylonjs/core/Cameras/camera'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration'
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { CubeTexture } from '@babylonjs/core/Materials/Textures/cubeTexture'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { CreateIcoSphereVertexData } from '@babylonjs/core/Meshes/Builders/icoSphereBuilder'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder'
import { GlowLayer } from '@babylonjs/core/Layers/glowLayer'
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem'
import type { AssetContainer } from '@babylonjs/core/assetContainer'
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader'
import { registerBuiltInLoaders } from '@babylonjs/loaders/dynamic'
// Các phần Babylon cần nạp trước (side effect) khi import từng file.
import '@babylonjs/core/Layers/effectLayerSceneComponent'
import '@babylonjs/core/Particles/particleSystemComponent'
import '@babylonjs/core/Rendering/outlineRenderer'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import { sfxAlarm, sfxBoom, sfxBump, sfxChime, sfxLaser, sfxPlasma, sfxPop, sfxPowerUp, sfxZap } from '../../audio/sfx'

export type Weapon = 'laser' | 'triple' | 'plasma' | 'zap' | 'spread'
export type View = 'back' | 'top' | 'cockpit'

export const WEAPON_COLORS: Record<Weapon, string> = {
  laser: '#4dd0e1',
  triple: '#66bb6a',
  plasma: '#ff9800',
  zap: '#ba68c8',
  spread: '#fbc02d',
}

export const STAGE_COUNT = 5
/** Số mẫu phi thuyền bé chọn được (assets/space/ship1.glb … ship6.glb, ảnh nhỏ ship1.png …). */
export const SHIP_COUNT = 6

export type SpaceEvent =
  /** Phần thiên thạch: đã bắn vỡ bao nhiêu / cần bao nhiêu. */
  | { type: 'progress'; kills: number; need: number }
  /** Trùm đang tới (còi báo). */
  | { type: 'bossIncoming' }
  /** Máu trùm còn lại. */
  | { type: 'boss'; hp: number; max: number }
  /** Đổi đạn. seconds: thời gian dùng được (0 với laser mặc định). */
  | { type: 'weapon'; weapon: Weapon; seconds: number }
  | { type: 'stageClear'; stage: number }

type Kind = 'rock' | 'boss' | 'bomb' | 'item'

export type SpaceHandle = {
  startStage: (stage: number) => void
  /** Phần bên trái / phía trên màn hình bị thẻ che (px), để thiên thạch không bay dưới thẻ. */
  setInsets: (left: number, top: number) => void
  setView: (view: View) => void
  /** Đổi mẫu phi thuyền (1…SHIP_COUNT). Xong khi mô hình mới đã hiện. */
  setShip: (ship: number) => Promise<void>
  /** Dừng / chạy tiếp (khi bé đang chọn phi thuyền). */
  setPaused: (paused: boolean) => void
  destroy: () => void
  /** Mục tiêu trên màn hình (cho kiểm thử). */
  debugTargets: () => { kind: Kind; x: number; y: number; r: number }[]
  /** Chỉ để thử: đổi đạn ngay. */
  debugWeapon: (w: Weapon) => void
}

/** Thông số từng màn (0…4): càng về sau càng nhiều thiên thạch, trùm càng trâu, thả bom càng nhanh. */
const STAGES = [
  { rocks: 4, need: 8, duration: 18, bossHp: 30, bombEvery: 4.2, nebula: ['120,60,200', '40,120,220'], planet: ['#f6c17a', '#c8743a'] },
  { rocks: 5, need: 10, duration: 16, bossHp: 42, bombEvery: 3.8, nebula: ['40,160,200', '40,200,140'], planet: ['#9be7ff', '#1e88e5'] },
  { rocks: 5, need: 12, duration: 15, bossHp: 54, bombEvery: 3.4, nebula: ['220,70,120', '160,60,200'], planet: ['#f8bbd0', '#ad1457'] },
  { rocks: 6, need: 13, duration: 14, bossHp: 66, bombEvery: 3, nebula: ['220,140,40', '200,60,60'], planet: ['#c5e1a5', '#558b2f'] },
  { rocks: 6, need: 15, duration: 13, bossHp: 80, bombEvery: 2.6, nebula: ['200,40,60', '90,40,200'], planet: ['#e0e0e0', '#5e35b1'] },
]

const WEAPON_SECONDS = 12
const FIRE_EVERY: Record<Weapon, number> = { laser: 0.13, triple: 0.2, plasma: 0.3, zap: 0.26, spread: 0.24 }
const DAMAGE: Record<Weapon, number> = { laser: 1, triple: 1, plasma: 3, zap: 2, spread: 1 }

/** Khoảng cách xa nhất / gần nhất của thiên thạch tới máy quay. */
const FAR = 50
const NEAR = 7
const SHIP_DIST = 11
const SHIP_NY = -0.62
/** Góc nhìn trên cao: máy quay cao TOP_H, lùi TOP_D sau phi thuyền; phi thuyền nằm ngang để thấy rõ mặt trên thân. */
const TOP_H = 5
const TOP_D = 6.5
const SHIP_PITCH_TOP = 0
const BOSS_DIST = 34
const BOSS_WIDTH = 13

type Target = {
  kind: Kind
  node: TransformNode
  /** Bán kính để trúng (đơn vị cảnh). */
  radius: () => number
  hp: number
  alive: boolean
}

type Rock = Target & {
  kind: 'rock'
  mesh: Mesh
  r: number
  from: { x: number; y: number }
  to: { x: number; y: number }
  t: number
  speed: number
  spin: Vector3
  appear: number
  shake: number
  leaving: number
}

type Item = Target & { kind: 'item'; weapon: Weapon; orb: Mesh; icon: Mesh; from: { x: number; y: number }; t: number }
type Bomb = Target & { kind: 'bomb'; mesh: Mesh; start: Vector3; t: number; duration: number }

type Boss = Target & {
  kind: 'boss'
  max: number
  enter: number
  time: number
  nextBomb: number
  flash: number
  dying: number
  meshes: AbstractMesh[]
}

type Shot = { mesh: Mesh; target: Target | null; dir: Vector3; speed: number; life: number; weapon: Weapon }
type Chunk = { mesh: Mesh; vel: Vector3; spin: Vector3; life: number }
type Bolt = { meshes: Mesh[]; life: number }

const hex = (h: string) => Color3.FromHexString(h).toLinearSpace()

function rand(a: number, b: number) {
  return a + Math.random() * (b - a)
}

/** Biểu tượng loại đạn (vẽ trên canvas 2D, tâm cx, cy, cỡ r): dùng cho vật phẩm trong cảnh. */
function drawWeaponIcon(ctx: CanvasRenderingContext2D, weapon: Weapon, cx: number, cy: number, r: number) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = '#fff'
  ctx.fillStyle = '#fff'
  if (weapon === 'triple') {
    ctx.lineWidth = r * 0.2
    for (const a of [-0.45, 0, 0.45]) {
      ctx.beginPath()
      ctx.moveTo(0, r * 0.7)
      ctx.lineTo(Math.sin(a) * r, r * 0.7 - Math.cos(a) * r * 1.4)
      ctx.stroke()
    }
  } else if (weapon === 'spread') {
    for (let i = -3; i <= 3; i++) {
      const a = i * 0.24
      ctx.beginPath()
      ctx.arc(Math.sin(a) * r * 0.85, r * 0.55 - Math.cos(a) * r * 1.2, r * 0.17, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.beginPath()
    ctx.arc(0, r * 0.6, r * 0.22, 0, Math.PI * 2)
    ctx.fill()
  } else if (weapon === 'plasma') {
    ctx.beginPath()
    ctx.arc(0, r * 0.1, r * 0.55, 0, Math.PI * 2)
    ctx.fill()
    ctx.lineWidth = r * 0.14
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2
      ctx.beginPath()
      ctx.moveTo(Math.cos(a) * r * 0.75, r * 0.1 + Math.sin(a) * r * 0.75)
      ctx.lineTo(Math.cos(a) * r * 0.98, r * 0.1 + Math.sin(a) * r * 0.98)
      ctx.stroke()
    }
  } else if (weapon === 'zap') {
    ctx.beginPath()
    ctx.moveTo(r * 0.2, -r)
    ctx.lineTo(-r * 0.5, r * 0.1)
    ctx.lineTo(0, r * 0.1)
    ctx.lineTo(-r * 0.2, r)
    ctx.lineTo(r * 0.5, -r * 0.15)
    ctx.lineTo(0, -r * 0.15)
    ctx.closePath()
    ctx.fill()
  } else {
    ctx.lineWidth = r * 0.28
    ctx.beginPath()
    ctx.moveTo(0, r * 0.8)
    ctx.lineTo(0, -r * 0.8)
    ctx.stroke()
  }
  ctx.restore()
}

/** Hòn đá: khối cầu nhiều mặt, đẩy lồi lõm bằng tổng vài sóng theo các hướng ngẫu nhiên, có vài hố. */
function rockVertexData(seed: number): VertexData {
  const vd = CreateIcoSphereVertexData({ radius: 1, subdivisions: 4 })
  const pos = vd.positions as number[]
  let s = seed
  const rnd = () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647
  }
  const waves = Array.from({ length: 7 }, (_, i) => {
    const d = new Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize()
    return { d, f: 1.5 + rnd() * (i < 3 ? 1.5 : 5), a: i < 3 ? 0.12 : 0.04, p: rnd() * 6.28 }
  })
  const squash = new Vector3(0.85 + rnd() * 0.3, 0.75 + rnd() * 0.25, 0.85 + rnd() * 0.3)
  const craters = Array.from({ length: 4 }, () => ({ d: new Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), r: 0.25 + rnd() * 0.2 }))
  for (let i = 0; i < pos.length; i += 3) {
    const v = new Vector3(pos[i], pos[i + 1], pos[i + 2]).normalize()
    let k = 1
    for (const w of waves) k += Math.sin(Vector3.Dot(v, w.d) * w.f * 3 + w.p) * w.a
    for (const c of craters) {
      const dist = Vector3.Distance(v, c.d)
      if (dist < c.r) k -= 0.1 * (1 - (dist / c.r) ** 2)
    }
    pos[i] = v.x * k * squash.x
    pos[i + 1] = v.y * k * squash.y
    pos[i + 2] = v.z * k * squash.z
  }
  const normals: number[] = []
  VertexData.ComputeNormals(pos, vd.indices!, normals)
  vd.normals = normals
  return vd
}

export type SpaceSceneOptions = {
  /** File đã tải trước (đường dẫn trong public/ → blob URL, xem spaceAssets.ts); thiếu thì tải theo đường dẫn. */
  urls?: Map<string, string>
  /** Báo bước đang làm cho màn hình tải: khởi động engine, dựng cảnh (mô hình, shader). */
  onStage?: (stage: 'start' | 'scene') => void
  /** Mẫu phi thuyền của bé (1…SHIP_COUNT, file assets/space/ship<n>.glb). */
  ship?: number
}

export async function createSpaceScene(host: HTMLDivElement, onEvent: (e: SpaceEvent) => void, opts: SpaceSceneOptions = {}): Promise<SpaceHandle> {
  opts.onStage?.('start')
  const fileUrl = (path: string) => opts.urls?.get(path) ?? `${import.meta.env.BASE_URL}${path}`
  const canvas = document.createElement('canvas')
  canvas.style.width = '100%'
  canvas.style.height = '100%'
  canvas.style.touchAction = 'none'
  canvas.style.outline = 'none'
  canvas.style.display = 'block'
  host.appendChild(canvas)

  const engine = new Engine(canvas, true, { stencil: true, preserveDrawingBuffer: false, alpha: false }, false)
  engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, 2))
  const scene = new Scene(engine)
  scene.clearColor = new Color4(0.02, 0.02, 0.08, 1)
  scene.skipPointerMovePicking = true
  const ip = scene.imageProcessingConfiguration
  ip.toneMappingEnabled = true
  ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES
  ip.exposure = 1.15
  ip.contrast = 1.15

  // Ánh sáng phụ từ ảnh trời HDR (dùng lại của trò Thời tiết vui) cho phi thuyền có phản chiếu nhẹ.
  // File .env lọc sẵn (tạo từ sky-light.hdr), không lọc ảnh HDR lúc tải: iPad lọc không xong thì vật liệu PBR không bao
  // giờ sẵn sàng (xem AGENTS.md).
  scene.environmentTexture = CubeTexture.CreateFromPrefilteredData(fileUrl('assets/weather/sky-light.env'), scene, '.env')
  scene.environmentIntensity = 0.35

  const camera = new FreeCamera('cam', Vector3.Zero(), scene)
  camera.setTarget(new Vector3(0, 0, 1))
  camera.minZ = 0.5
  camera.maxZ = 1200
  camera.inputs.clear()
  camera.fovMode = Camera.FOVMODE_VERTICAL_FIXED

  // Mặt trời (ánh vàng từ trên phải), ánh xanh từ dưới hắt lên.
  const sun = new DirectionalLight('sun', new Vector3(-0.6, -0.5, 0.65).normalize(), scene)
  sun.intensity = 3.2
  sun.diffuse = new Color3(1, 0.94, 0.85)
  const fillLight = new HemisphericLight('fill', new Vector3(0.2, 1, -0.3), scene)
  fillLight.intensity = 0.55
  fillLight.diffuse = new Color3(0.75, 0.8, 1)
  fillLight.groundColor = new Color3(0.25, 0.15, 0.45)

  const glow = new GlowLayer('glow', scene, { blurKernelSize: 48 })
  glow.intensity = 0.9

  // ---------- Bố cục màn hình ----------

  let left = 0
  let top = 0
  const aspect = () => engine.getRenderWidth() / Math.max(1, engine.getRenderHeight())
  // Góc nhìn dọc của máy quay gốc (màn dọc giữ cố định góc ngang 1,15 rad, màn ngang góc dọc 0,9 rad). Thế giới chơi
  // tính theo góc này; máy quay thật có thể mở rộng hơn ở góc nhìn trên cao.
  let baseTanV = Math.tan(0.45)
  const tanV = () => baseTanV
  /** Điểm cách máy quay `d` theo hướng của điểm màn hình chuẩn hoá (nx, ny). */
  const along = (nx: number, ny: number, d: number) => {
    const v = new Vector3(nx * tanV() * aspect(), ny * tanV(), 1)
    return v.scale(d / v.length())
  }
  const minNx = () => -1 + (2 * left) / Math.max(1, host.clientWidth) + 0.18
  const MIN_NY = -0.35
  const maxNy = () => Math.max(MIN_NY + 0.3, Math.min(0.45, 1 - (2 * top) / Math.max(1, host.clientHeight) - 0.16))

  function resize() {
    engine.resize()
    // Màn dọc: giữ góc nhìn ngang đủ rộng để phi thuyền và thiên thạch không bị cắt.
    baseTanV = aspect() < 1 ? Math.tan(0.575) / aspect() : Math.tan(0.45)
  }
  const ro = new ResizeObserver(resize)
  ro.observe(host)
  resize()

  /** Toạ độ màn hình chuẩn hoá (-1…1) của một điểm theo máy quay gốc (dùng cho chỗ sinh thiên thạch, vật phẩm). */
  const baseNorm = (p: Vector3) => ({ x: p.x / Math.max(0.1, p.z) / (tanV() * aspect()), y: p.y / Math.max(0.1, p.z) / tanV() })
  /** Toạ độ màn hình (px CSS) của một điểm trong cảnh, theo máy quay thật (góc nhìn đang chọn). Sau lưng máy quay thì
      trả về chỗ thật xa ngoài màn hình. */
  const toScreen = (p: Vector3) => {
    const w = host.clientWidth
    const h = host.clientHeight
    const view = camera.getViewMatrix()
    const depth = Vector3.TransformCoordinates(p, view).z
    if (depth < 1) return { x: -1e5, y: -1e5, depth: 1 }
    const s = Vector3.Project(p, Matrix.IdentityReadOnly, view.multiply(camera.getProjectionMatrix()), camera.viewport.toGlobal(w, h))
    return { x: s.x, y: s.y, depth }
  }
  const screenRadius = (t: Target, depth = toScreen(t.node.position).depth) => ((t.radius() / depth) * host.clientHeight) / 2 / Math.tan(camera.fov / 2)
  /** Hướng (trong cảnh) từ máy quay qua một điểm trên màn hình (px CSS). */
  const rayDir = (px: number, py: number) => {
    const far = Vector3.Unproject(new Vector3(px, py, 1), host.clientWidth, host.clientHeight, Matrix.IdentityReadOnly, camera.getViewMatrix(), camera.getProjectionMatrix())
    return far.subtract(camera.position).normalize()
  }

  // ---------- Góc nhìn ----------

  let view: View = 'top'
  const camPos = new Vector3(0, 0, 0)
  const camTarget = new Vector3(0, 0, 50)

  // ---------- Bầu trời: sao, tinh vân, hành tinh (đổi màu theo màn) ----------

  const skyTex = new DynamicTexture('skyTex', { width: 2048, height: 1024 }, scene, true)
  const paintSky = (stage: number) => {
    const ctx = skyTex.getContext() as unknown as CanvasRenderingContext2D
    ctx.fillStyle = '#05061a'
    ctx.fillRect(0, 0, 2048, 1024)
    const blob = (x: number, y: number, r: number, c: string) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r)
      g.addColorStop(0, c)
      g.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = g
      ctx.fillRect(x - r, y - r, r * 2, r * 2)
    }
    const [c1, c2] = STAGES[stage].nebula
    for (let i = 0; i < 26; i++) blob(rand(500, 1550), rand(250, 800), rand(120, 340), `rgba(${i % 2 ? c1 : c2},${i % 3 ? 0.15 : 0.09})`)
    for (let i = 0; i < 3500; i++) {
      const b = Math.random()
      ctx.fillStyle = `rgba(255,255,255,${0.25 + b * 0.75})`
      const s = b > 0.97 ? 2.4 : b > 0.85 ? 1.6 : 1
      ctx.fillRect(Math.random() * 2048, Math.random() * 1024, s, s)
    }
    for (let i = 0; i < 40; i++) blob(Math.random() * 2048, Math.random() * 1024, rand(4, 9), 'rgba(200,220,255,0.7)')
    skyTex.update()
  }
  const sky = CreateSphere('sky', { diameter: 1000, segments: 24, sideOrientation: Mesh.BACKSIDE }, scene)
  const skyMat = new StandardMaterial('skyMat', scene)
  skyMat.emissiveTexture = skyTex
  skyMat.disableLighting = true
  skyMat.backFaceCulling = false
  sky.material = skyMat
  sky.infiniteDistance = true
  sky.isPickable = false
  sky.rotation.y = Math.PI / 2
  glow.addExcludedMesh(sky)

  const planetTex = new DynamicTexture('planetTex', { width: 512, height: 256 }, scene, true)
  const paintPlanet = (stage: number) => {
    const ctx = planetTex.getContext() as unknown as CanvasRenderingContext2D
    const [a, b] = STAGES[stage].planet
    const g = ctx.createLinearGradient(0, 0, 0, 256)
    for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, i % 2 ? a : b)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 512, 256)
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = `rgba(${Math.random() > 0.5 ? '255,255,255' : '0,0,0'},0.1)`
      ctx.fillRect(0, Math.random() * 256, 512, rand(2, 8))
    }
    planetTex.update()
  }
  const planet = CreateSphere('planet', { diameter: 2, segments: 48 }, scene)
  const planetMat = new PBRMaterial('planetMat', scene)
  planetMat.albedoTexture = planetTex
  planetMat.roughness = 0.9
  planetMat.metallic = 0
  planet.material = planetMat
  planet.scaling.setAll(70)
  planet.rotation.z = 0.35
  planet.isPickable = false
  const ring = CreateTorus('ring', { diameter: 3.4, thickness: 0.5, tessellation: 96 }, scene)
  ring.scaling.y = 0.02
  const ringMat = new PBRMaterial('ringMat', scene)
  ringMat.albedoColor = hex('#f3d9b1')
  ringMat.alpha = 0.6
  ringMat.roughness = 1
  ringMat.metallic = 0
  ring.material = ringMat
  ring.parent = planet
  ring.rotation.x = 0.35
  ring.isPickable = false
  glow.addExcludedMesh(planet)
  glow.addExcludedMesh(ring)
  const placePlanet = (stage: number) => {
    const spots = [
      [0.75, 0.55],
      [-0.7, 0.5],
      [0.8, -0.1],
      [-0.75, 0.1],
      [0.6, 0.6],
    ]
    planet.position = along(spots[stage][0], spots[stage][1], 420)
    ring.isVisible = stage % 2 === 0
  }

  // ---------- Bụi sao bay ngược lại ----------

  const DUST = 260
  const dust = CreateBox('dust', { width: 0.05, height: 0.05, depth: 1.4 }, scene)
  const dustMat = new StandardMaterial('dustMat', scene)
  dustMat.emissiveColor = new Color3(0.8, 0.88, 1)
  dustMat.disableLighting = true
  dust.material = dustMat
  dust.isPickable = false
  glow.addExcludedMesh(dust)
  const dustPos = Array.from({ length: DUST }, () => new Vector3(rand(-40, 40), rand(-25, 25), rand(5, 160)))
  const dustMatrices = new Float32Array(DUST * 16)
  const tmpM = new Matrix()
  const writeDust = () => {
    dustPos.forEach((p, i) => {
      Matrix.TranslationToRef(p.x, p.y, p.z, tmpM)
      tmpM.copyToArray(dustMatrices, i * 16)
    })
    dust.thinInstanceSetBuffer('matrix', dustMatrices, 16, false)
  }
  writeDust()

  // ---------- Vật liệu ----------

  const rockColorTex = new Texture(fileUrl('assets/space/rock-color.jpg'), scene)
  const rockNormalTex = new Texture(fileUrl('assets/space/rock-normal.jpg'), scene)
  const rockArmTex = new Texture(fileUrl('assets/space/rock-arm.jpg'), scene)
  // Đá có vài màu tự nhiên: xám, nâu, đỏ gạch, xám xanh, vàng đất.
  const rockMats = ['#8a8790', '#9a7a5c', '#a0584a', '#6f8296', '#b49a74'].map((c, i) => {
    const m = new PBRMaterial(`rock-${i}`, scene)
    m.albedoTexture = rockColorTex
    m.albedoColor = hex(c)
    m.bumpTexture = rockNormalTex
    m.metallicTexture = rockArmTex
    m.useAmbientOcclusionFromMetallicTextureRed = true
    m.useRoughnessFromMetallicTextureGreen = true
    m.useMetallnessFromMetallicTextureBlue = true
    return m
  })
  const rockShapes = Array.from({ length: 5 }, (_, i) => rockVertexData(1234 + i * 7919))

  const flareTex = new DynamicTexture('flare', { width: 64, height: 64 }, scene, false)
  {
    const ctx = flareTex.getContext() as unknown as CanvasRenderingContext2D
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
    g.addColorStop(0, 'rgba(255,255,255,1)')
    g.addColorStop(0.3, 'rgba(255,255,255,0.8)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 64, 64)
    flareTex.hasAlpha = true
    flareTex.update()
  }
  const glowMat = (name: string, color: string, alpha = 1) => {
    const m = new StandardMaterial(name, scene)
    m.emissiveColor = Color3.FromHexString(color)
    m.disableLighting = true
    m.alpha = alpha
    return m
  }
  const shotMats: Record<Weapon, StandardMaterial> = {
    laser: glowMat('shot-laser', '#5ff4ff'),
    triple: glowMat('shot-triple', '#7dff8a'),
    plasma: glowMat('shot-plasma', '#ffa726'),
    zap: glowMat('shot-zap', '#e1a6ff'),
    spread: glowMat('shot-spread', '#ffe066'),
  }
  const bombMat = glowMat('bombMat', '#ff3d3d')

  // Vật phẩm: quả cầu phát sáng theo màu loại đạn, trước mặt có tấm hình loại đạn.
  const itemMats = new Map<Weapon, { orb: StandardMaterial; icon: StandardMaterial }>()
  const itemIp = new ImageProcessingConfiguration()
  itemIp.toneMappingEnabled = false
  itemIp.applyByPostProcess = false
  const itemMaterial = (w: Weapon) => {
    let m = itemMats.get(w)
    if (m) return m
    const orb = glowMat(`orb-${w}`, WEAPON_COLORS[w], 0.55)
    const tex = new DynamicTexture(`icon-${w}`, { width: 256, height: 256 }, scene, true)
    tex.hasAlpha = true
    const ctx = tex.getContext() as unknown as CanvasRenderingContext2D
    ctx.clearRect(0, 0, 256, 256)
    ctx.shadowColor = 'rgba(0,0,0,0.7)'
    ctx.shadowBlur = 14
    drawWeaponIcon(ctx, w, 128, 128, 70)
    tex.update()
    const icon = new StandardMaterial(`iconMat-${w}`, scene)
    icon.diffuseTexture = tex
    icon.emissiveTexture = tex
    icon.useAlphaFromDiffuseTexture = true
    icon.disableLighting = true
    icon.imageProcessingConfiguration = itemIp
    m = { orb, icon }
    itemMats.set(w, m)
    return m
  }

  // ---------- Phi thuyền của bé ----------

  registerBuiltInLoaders()
  opts.onStage?.('scene')
  const loadModel = (file: string) => LoadAssetContainerAsync(fileUrl(`assets/space/${file}`), scene, { pluginExtension: '.glb' })

  const shipNode = new TransformNode('ship', scene)
  const shipBank = new TransformNode('shipBank', scene)
  shipBank.parent = shipNode
  let shipLen = 3
  let shipMeshes: AbstractMesh[] = []
  let shipContainer: AssetContainer | null = null
  const flameMat = glowMat('flameMat', '#66c2ff', 0.85)
  const flames = [-0.35, 0.35].map((x) => {
    const f = CreateCylinder('flame', { diameterTop: 0.34, diameterBottom: 0, height: 1.2, tessellation: 12 }, scene)
    f.material = flameMat
    f.rotation.x = Math.PI / 2
    f.position.x = x
    f.parent = shipBank
    f.isPickable = false
    return f
  })
  let shipLoad = 0
  async function loadShip(n: number) {
    const my = ++shipLoad
    const c = await loadModel(`ship${n}.glb`)
    if (my !== shipLoad || scene.isDisposed) {
      c.dispose()
      return
    }
    shipContainer?.dispose()
    shipContainer = c
    c.addAllToScene()
    const root = c.meshes[0]
    // Đo khung bao khi mô hình còn ở gốc toạ độ (chưa gắn vào phi thuyền đang bay), rồi mới gắn vào.
    const { min, max } = root.getHierarchyBoundingVectors(true)
    const ext = max.subtract(min)
    const scale = 4 / Math.max(ext.x, ext.z)
    root.scaling.scaleInPlace(scale)
    root.position.subtractInPlace(min.add(max).scale(0.5 * scale))
    root.parent = shipBank
    shipLen = ext.z * scale
    shipMeshes = c.meshes.filter((m) => m.getTotalVertices() > 0)
    for (const m of c.meshes) m.isPickable = false
    for (const m of shipMeshes) m.overlayColor = new Color3(1, 0.2, 0.2)
    for (const f of flames) f.position.z = -shipLen / 2 - 0.45
  }
  try {
    await loadShip(Math.max(1, Math.min(SHIP_COUNT, opts.ship ?? 1)))
  } catch {
    // Không tải được mô hình: vẫn chơi được, chỉ thiếu phi thuyền.
    for (const f of flames) f.position.z = -shipLen / 2 - 0.45
  }
  const ship = { nx: 0, tnx: 0, bank: 0, recoil: 0, hurt: 0 }
  const shipPos = () => along(ship.nx, SHIP_NY, SHIP_DIST)

  // ---------- Trạng thái màn ----------

  let stage = 0
  let phase: 'wave' | 'warning' | 'boss' | 'clear' = 'wave'
  let kills = 0
  let phaseTime = 0
  let rocks: Rock[] = []
  let items: Item[] = []
  let bombs: Bomb[] = []
  let shots: Shot[] = []
  let chunks: Chunk[] = []
  let bolts: Bolt[] = []
  let boss: Boss | null = null
  let weapon: Weapon = 'laser'
  let weaponLeft = 0
  let sinceItem = 0
  const bossModels = new Map<number, Promise<AssetContainer | null>>()
  const bossModel = (s: number) => {
    let p = bossModels.get(s)
    if (!p) {
      p = loadModel(`boss${s + 1}.glb`).catch(() => null)
      bossModels.set(s, p)
    }
    return p
  }

  const cfg = () => STAGES[stage]
  const activeRocks = () => rocks.filter((r) => r.alive && r.leaving === 0)
  const distAt = (t: number) => FAR * (NEAR / FAR) ** t

  // ---------- Thiên thạch ----------

  function freeSpot(t: number) {
    let best = { x: 0, y: 0 }
    let bestD = -1
    for (let i = 0; i < 16; i++) {
      const x = rand(minNx(), 0.82)
      const y = rand(MIN_NY, maxNy())
      const d = Math.min(9, ...activeRocks().filter((o) => Math.abs(o.t - t) < 0.35).map((o) => Math.hypot(o.from.x - x, o.from.y - y)))
      if (d > bestD) {
        bestD = d
        best = { x, y }
      }
    }
    return best
  }

  /** Lúc tới gần thì lướt ra mép màn hình (lệch ra xa tâm, xuống dưới). */
  const outward = (p: { x: number; y: number }) => ({ x: p.x * 1.9 + Math.sign(p.x || 1) * 0.25, y: p.y * 1.9 - 0.35 })

  function placeRock(rock: Rock) {
    // Bay thẳng lại gần, khoảng cách giảm theo hàm mũ (to dần đều trên màn hình); đoạn cuối lướt ra mép.
    const k = Math.max(0, (rock.t - 0.55) / 0.45) ** 2
    const nx = rock.from.x + (rock.to.x - rock.from.x) * k
    const ny = rock.from.y + (rock.to.y - rock.from.y) * k
    const p = along(nx, ny, distAt(rock.t))
    const shake = rock.shake > 0 ? Math.sin(rock.shake * 70) * 0.25 * (rock.shake / 0.4) : 0
    rock.node.position.set(p.x + shake, p.y, p.z)
    const s = rock.r * easeOutBack(Math.min(1, rock.appear)) * (rock.leaving > 0 ? rock.leaving / 0.4 : 1)
    rock.mesh.scaling.setAll(Math.max(0.001, s))
  }

  function makeRock(t: number, appear: number): Rock {
    const node = new TransformNode('rockHolder', scene)
    const mesh = new Mesh('rock', scene)
    rockShapes[Math.floor(Math.random() * rockShapes.length)].applyToMesh(mesh)
    mesh.parent = node
    mesh.material = rockMats[Math.floor(Math.random() * rockMats.length)]
    mesh.rotationQuaternion = Quaternion.RotationYawPitchRoll(rand(0, 6.28), rand(0, 6.28), rand(0, 6.28))
    mesh.overlayColor = new Color3(1, 1, 1)
    mesh.isPickable = false
    glow.addExcludedMesh(mesh)
    // Đá to cần bắn hai phát.
    const big = Math.random() < 0.3
    const r = (big ? rand(2.2, 2.5) : rand(1.5, 1.9)) * (aspect() < 1 ? 1.2 : 1)
    const from = freeSpot(t)
    const rock: Rock = {
      kind: 'rock',
      node,
      mesh,
      r,
      hp: big ? 2 : 1,
      alive: true,
      radius: () => mesh.scaling.x,
      from,
      to: outward(from),
      t,
      speed: (1 / cfg().duration) * rand(0.85, 1.15),
      spin: new Vector3(rand(-0.6, 0.6), rand(-0.6, 0.6), rand(-0.6, 0.6)),
      appear,
      shake: 0,
      leaving: 0,
    }
    placeRock(rock)
    return rock
  }

  const wantedRocks = () => (phase === 'wave' ? cfg().rocks : phase === 'boss' ? 2 : 0)

  function fillRocks(inView: boolean) {
    while (activeRocks().length < wantedRocks()) rocks.push(makeRock(inView ? rand(0.08, 0.45) : 0, inView ? 0 : 0.4))
  }

  function disposeRock(rock: Rock) {
    rock.alive = false
    rock.mesh.dispose()
    rock.node.dispose()
  }

  // ---------- Vật phẩm ----------

  function spawnItem(at?: Vector3) {
    if (items.some((i) => i.alive)) return
    const choices = (['triple', 'plasma', 'zap', 'spread'] as Weapon[]).filter((w) => w !== weapon)
    const w = choices[Math.floor(Math.random() * choices.length)]
    const node = new TransformNode('item', scene)
    const m = itemMaterial(w)
    const orb = CreateSphere('orb', { diameter: 2, segments: 16 }, scene)
    orb.material = m.orb
    orb.parent = node
    orb.isPickable = false
    const icon = CreatePlane('itemIcon', { size: 1.6 }, scene)
    icon.material = m.icon
    icon.billboardMode = Mesh.BILLBOARDMODE_ALL
    icon.parent = node
    icon.isPickable = false
    icon.renderingGroupId = 1
    glow.addExcludedMesh(icon)
    // Từ chỗ thiên thạch vỡ (hoặc ngẫu nhiên phía xa), bay chậm lại gần như thiên thạch.
    let from = { x: rand(minNx(), 0.8), y: rand(MIN_NY, maxNy()) }
    let t = 0
    if (at) {
      from = baseNorm(at)
      t = Math.log(at.length() / FAR) / Math.log(NEAR / FAR)
    }
    items.push({ kind: 'item', node, weapon: w, orb, icon, hp: 1, alive: true, radius: () => 1.3, from, t: Math.max(0, Math.min(0.7, t)) })
    sinceItem = 0
  }

  function disposeItem(item: Item) {
    item.alive = false
    item.orb.dispose()
    item.icon.dispose()
    item.node.dispose()
  }

  function setWeapon(w: Weapon) {
    weapon = w
    weaponLeft = w === 'laser' ? 0 : WEAPON_SECONDS
    onEvent({ type: 'weapon', weapon: w, seconds: weaponLeft })
  }

  // ---------- Hiệu ứng nổ ----------

  const chunkData = rockVertexData(42)

  function sparks(pos: Vector3, color: Color3, count: number, power: number, size: number) {
    const ps = new ParticleSystem('sparks', count, scene)
    ps.particleTexture = flareTex
    ps.emitter = pos.clone()
    ps.minEmitBox = ps.maxEmitBox = Vector3.Zero()
    ps.color1 = new Color4(1, 0.9, 0.5, 1)
    ps.color2 = new Color4(color.r, color.g, color.b, 1)
    ps.colorDead = new Color4(0.3, 0.1, 0, 0)
    ps.minSize = 0.25 * size
    ps.maxSize = 0.9 * size
    ps.minLifeTime = 0.3
    ps.maxLifeTime = 0.8
    ps.minEmitPower = power * 0.4
    ps.maxEmitPower = power
    ps.direction1 = new Vector3(-1, -1, -1)
    ps.direction2 = new Vector3(1, 1, 1)
    ps.blendMode = ParticleSystem.BLENDMODE_ADD
    ps.manualEmitCount = count
    ps.targetStopDuration = 0.2
    ps.disposeOnStop = true
    ps.start()
  }

  /** Chớp sáng: tấm ảnh loá luôn quay về máy quay, to ra rồi mờ đi. */
  function flash(pos: Vector3, size: number, color = new Color3(1, 0.8, 0.5), duration = 0.45) {
    const f = CreatePlane('flash', { size: 1 }, scene)
    const fm = new StandardMaterial('flashMat', scene)
    fm.diffuseTexture = flareTex
    fm.emissiveColor = color
    fm.useAlphaFromDiffuseTexture = true
    fm.disableLighting = true
    fm.alphaMode = Constants.ALPHA_ADD
    f.material = fm
    f.billboardMode = Mesh.BILLBOARDMODE_ALL
    f.position.copyFrom(pos)
    f.isPickable = false
    let life = 0
    const obs = scene.onBeforeRenderObservable.add(() => {
      life += engine.getDeltaTime() / 1000
      f.scaling.setAll(size * (1 + (life / duration) * 3))
      fm.alpha = Math.max(0, 1 - life / duration)
      if (life > duration) {
        scene.onBeforeRenderObservable.remove(obs)
        f.dispose()
        fm.dispose()
      }
    })
  }

  function explodeRock(rock: Rock) {
    const pos = rock.node.position.clone()
    sparks(pos, new Color3(1, 0.5, 0.2), 120, 15, 1)
    flash(pos, rock.mesh.scaling.x * 2)
    for (let i = 0; i < 8; i++) {
      const m = new Mesh('chunk', scene)
      chunkData.applyToMesh(m)
      m.material = rock.mesh.material
      m.position.copyFrom(pos)
      m.scaling.setAll(rock.r * rand(0.18, 0.32))
      m.isPickable = false
      const dir = new Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize()
      chunks.push({ mesh: m, vel: dir.scale(rand(5, 11)), spin: new Vector3(rand(-6, 6), rand(-6, 6), rand(-6, 6)), life: 1.1 })
    }
    sfxBoom()
  }

  // ---------- Trúng mục tiêu ----------

  function damage(target: Target, amount: number) {
    if (!target.alive) return
    if (target.kind === 'item') {
      const item = target as Item
      flash(item.node.position, 3, Color3.FromHexString(WEAPON_COLORS[item.weapon]))
      disposeItem(item)
      setWeapon(item.weapon)
      sfxPowerUp()
      return
    }
    if (target.kind === 'bomb') {
      const bomb = target as Bomb
      bomb.alive = false
      sparks(bomb.node.position, new Color3(1, 0.2, 0.2), 50, 8, 0.7)
      bomb.node.dispose()
      sfxPop()
      return
    }
    if (target.kind === 'rock') {
      const rock = target as Rock
      rock.hp -= amount
      if (rock.hp > 0) {
        rock.shake = 0.4
        sparks(rock.node.position, new Color3(1, 0.7, 0.3), 30, 8, 0.6)
        sfxPop()
        return
      }
      const pos = rock.node.position.clone()
      explodeRock(rock)
      disposeRock(rock)
      if (phase === 'wave') {
        kills++
        onEvent({ type: 'progress', kills, need: cfg().need })
        if (kills >= cfg().need) startWarning()
      }
      // Thỉnh thoảng rơi ra vật phẩm.
      if (phase !== 'clear' && (Math.random() < 0.2 || sinceItem > 12)) spawnItem(pos)
      return
    }
    const b = target as Boss
    if (b.enter < 1 || b.dying > 0) return
    b.hp = Math.max(0, b.hp - amount)
    b.flash = 0.12
    onEvent({ type: 'boss', hp: b.hp, max: b.max })
    if (b.hp <= 0) {
      b.dying = 0.001
      sfxBoom()
    }
  }

  // ---------- Trùm ----------

  function startWarning() {
    phase = 'warning'
    phaseTime = 0
    for (const r of activeRocks()) r.speed *= 4
    sfxAlarm()
    onEvent({ type: 'bossIncoming' })
    bossModel(stage)
  }

  async function spawnBoss() {
    const forStage = stage
    const container = await bossModel(forStage)
    if (forStage !== stage || phase !== 'boss') return
    const node = new TransformNode('boss', scene)
    const turn = new TransformNode('bossTurn', scene)
    turn.parent = node
    // Mô hình mũi hướng +z: quay lại cho mũi hướng về phía bé, chúc xuống một chút để thấy lưng.
    turn.rotation.y = Math.PI
    turn.rotation.x = -0.35
    let meshes: AbstractMesh[] = []
    if (container) {
      const inst = container.instantiateModelsToScene((n) => n, false)
      const root = inst.rootNodes[0] as TransformNode
      root.parent = turn
      const { min, max } = root.getHierarchyBoundingVectors(true)
      const ext = max.subtract(min)
      const scale = BOSS_WIDTH / Math.max(ext.x, ext.z)
      root.scaling.scaleInPlace(scale)
      root.position.subtractInPlace(min.add(max).scale(0.5 * scale))
      meshes = root.getChildMeshes(false)
      for (const m of meshes) {
        m.isPickable = false
        m.overlayColor = new Color3(1, 1, 1)
      }
    }
    const max = cfg().bossHp
    boss = { kind: 'boss', node, hp: max, max, alive: true, radius: () => BOSS_WIDTH * 0.42, enter: 0, time: 0, nextBomb: 2.5, flash: 0, dying: 0, meshes }
    placeBoss(boss)
    onEvent({ type: 'boss', hp: max, max })
  }

  function placeBoss(b: Boss) {
    const e = easeOutCubic(Math.min(1, b.enter))
    const span = Math.max(0.15, (0.82 - minNx()) / 2 - 0.15)
    const mid = (minNx() + 0.82) / 2
    const nx = mid + Math.sin(b.time * 0.45) * span
    const ny = Math.min(maxNy() - 0.05, 0.22) + Math.sin(b.time * 0.9) * 0.05
    b.node.position.copyFrom(along(nx, ny, BOSS_DIST + (1 - e) * 90))
    b.node.rotation.z = Math.cos(b.time * 0.45) * -0.2
  }

  function dropBomb(b: Boss) {
    const node = new TransformNode('bomb', scene)
    const mesh = CreateSphere('bombOrb', { diameter: 1.4, segments: 12 }, scene)
    mesh.material = bombMat
    mesh.parent = node
    mesh.isPickable = false
    node.position.copyFrom(b.node.position.add(new Vector3(rand(-3, 3), -1.5, -2)))
    bombs.push({ kind: 'bomb', node, mesh, hp: 1, alive: true, radius: () => 1.1, start: node.position.clone(), t: 0, duration: 4.5 })
  }

  function updateBoss(b: Boss, dt: number) {
    b.time += dt
    b.enter += dt / 3
    b.flash = Math.max(0, b.flash - dt)
    for (const m of b.meshes) {
      m.renderOverlay = b.flash > 0
      m.overlayAlpha = 0.7
    }
    if (b.dying > 0) {
      b.dying += dt
      // Nổ liên tiếp khắp thân trùm, trùm chao đảo rơi xuống, rồi nổ lớn và biến mất.
      if (Math.random() < dt * 9) {
        const p = b.node.position.add(new Vector3(rand(-5, 5), rand(-1.5, 1.5), rand(-3, 1)))
        sparks(p, new Color3(1, 0.5, 0.2), 80, 14, 1.4)
        flash(p, 4)
        if (Math.random() < 0.5) sfxBoom()
      }
      b.node.position.y -= dt * 1.2
      b.node.rotation.z += dt * 0.6
      if (b.dying > 1.6) {
        flash(b.node.position, 16, new Color3(1, 0.9, 0.7), 0.8)
        sparks(b.node.position, new Color3(1, 0.6, 0.2), 300, 30, 3)
        sfxBoom()
        b.alive = false
        b.node.dispose(false, true)
        boss = null
        stageClear()
      }
      return
    }
    placeBoss(b)
    if (b.enter >= 1) {
      b.nextBomb -= dt
      if (b.nextBomb <= 0) {
        b.nextBomb = cfg().bombEvery * rand(0.8, 1.2)
        dropBomb(b)
      }
    }
  }

  function stageClear() {
    phase = 'clear'
    phaseTime = 0
    for (const bm of bombs) bm.node.dispose()
    bombs = []
    for (const r of activeRocks()) r.speed *= 4
    for (const it of items) disposeItem(it)
    items = []
    sfxChime()
    onEvent({ type: 'stageClear', stage })
  }

  // ---------- Bắn ----------

  const targets = (): Target[] => [
    ...items.filter((i) => i.alive),
    ...bombs.filter((b) => b.alive),
    ...activeRocks().filter((r) => r.appear > 0.5),
    ...(boss && boss.alive && boss.enter >= 1 && boss.dying === 0 ? [boss] : []),
  ]

  /** Mục tiêu gần ngón tay nhất trên màn hình (ưu tiên vật phẩm, bom). */
  function pickTarget(px: number, py: number): Target | null {
    let best: Target | null = null
    let bestD = Infinity
    for (const t of targets()) {
      const s = toScreen(t.node.position)
      const bonus = t.kind === 'item' || t.kind === 'bomb' ? 30 : 0
      const d = Math.hypot(s.x - px, s.y - py) - screenRadius(t, s.depth) - bonus
      if (d < 40 && d < bestD) {
        best = t
        bestD = d
      }
    }
    return best
  }

  /** Mục tiêu khác gần một điểm (cho đạn ba tia, tia sét lan, cầu lửa nổ lan). */
  function nearby(from: Vector3, exclude: Target[], count: number, maxDist: number) {
    return targets()
      .filter((t) => !exclude.includes(t) && t.kind !== 'item')
      .map((t) => ({ t, d: Vector3.Distance(t.node.position, from) }))
      .filter((x) => x.d < maxDist)
      .sort((a, b) => a.d - b.d)
      .slice(0, count)
      .map((x) => x.t)
  }

  function shoot(target: Target | null, aim: Vector3, w: Weapon, offset = 0, dir?: Vector3) {
    const start = shipPos().add(new Vector3(offset, 0.2, shipLen / 2))
    const to = target ? target.node.position : aim
    const plasma = w === 'plasma'
    const mesh = plasma
      ? CreateSphere('plasma', { diameter: 1.7, segments: 12 }, scene)
      : w === 'spread'
        ? CreateSphere('spread', { diameter: 0.75, segments: 8 }, scene)
        : CreateCylinder('laser', { diameter: 0.36, height: 3, tessellation: 8 }, scene)
    mesh.material = shotMats[w]
    mesh.isPickable = false
    mesh.position.copyFrom(start)
    shots.push({ mesh, target, dir: (dir ?? to.subtract(start)).normalize(), speed: plasma ? 48 : 70, life: 2.2, weapon: w })
  }

  /** Tia sét: các đoạn gấp khúc nối từ phi thuyền qua từng mục tiêu, trúng ngay. */
  function zap(first: Target | null, aim: Vector3) {
    const chain: Target[] = first ? [first, ...nearby(first.node.position, [first], 3, 16)] : []
    const points = [shipPos().add(new Vector3(0, 0.3, shipLen / 2)), ...(chain.length ? chain.map((t) => t.node.position.clone()) : [aim])]
    const meshes: Mesh[] = []
    for (let i = 0; i + 1 < points.length; i++) {
      const a = points[i]
      const b = points[i + 1]
      let prev = a
      const n = 6
      for (let k = 1; k <= n; k++) {
        const p = Vector3.Lerp(a, b, k / n)
        if (k < n) p.addInPlace(new Vector3(rand(-0.6, 0.6), rand(-0.6, 0.6), rand(-0.6, 0.6)))
        const seg = p.subtract(prev)
        const len = seg.length()
        const m = CreateCylinder('bolt', { diameter: 0.3, height: 1, tessellation: 6 }, scene)
        m.material = shotMats.zap
        m.isPickable = false
        m.scaling.y = len
        m.position.copyFrom(prev.add(seg.scale(0.5)))
        m.rotationQuaternion = quatFromY(seg.scale(1 / len))
        meshes.push(m)
        prev = p
      }
    }
    bolts.push({ meshes, life: 0.22 })
    for (const t of chain) {
      flash(t.node.position, 2.5, new Color3(0.85, 0.6, 1), 0.3)
      damage(t, DAMAGE.zap)
    }
    sfxZap()
  }

  let cooldown = 0
  function fire(px: number, py: number) {
    if (phase === 'clear') return
    const target = pickTarget(px, py)
    // Điểm ngắm: theo tia từ máy quay qua chỗ chạm. Phi thuyền trượt tới đó (trong buồng lái thì đứng giữa).
    const aim = camera.position.add(rayDir(px, py).scale(60))
    if (view !== 'cockpit') ship.tnx = Math.max(minNx() - 0.05, Math.min(0.75, baseNorm(aim).x))
    ship.recoil = 1
    if (weapon === 'zap') return zap(target, aim)
    if (weapon === 'triple') {
      const others = target ? nearby(target.node.position, [target], 2, 25) : []
      shoot(target, aim, 'triple', 0)
      shoot(others[0] ?? null, aim.add(new Vector3(-6, 0, 0)), 'triple', -0.8)
      shoot(others[1] ?? null, aim.add(new Vector3(6, 0, 0)), 'triple', 0.8)
      sfxLaser()
      return
    }
    if (weapon === 'spread') {
      // 7 viên xoè hình quạt quanh hướng ngắm; viên giữa bám theo mục tiêu.
      const start = shipPos()
      const base = (target ? target.node.position : aim).subtract(start).normalize()
      for (let i = -3; i <= 3; i++) {
        const a = i * 0.13
        const d = new Vector3(base.x * Math.cos(a) + base.z * Math.sin(a), base.y, -base.x * Math.sin(a) + base.z * Math.cos(a))
        shoot(i === 0 ? target : null, aim, 'spread', i * 0.25, d)
      }
      sfxLaser()
      return
    }
    shoot(target, aim, weapon)
    if (weapon === 'plasma') sfxPlasma()
    else sfxLaser()
  }

  // Chạm để bắn; giữ ngón tay (hoặc chuột) thì bắn liên tục về phía ngón tay.
  let holding: { id: number; x: number; y: number } | null = null
  const local = (ev: PointerEvent) => {
    const rect = canvas.getBoundingClientRect()
    return { x: ev.clientX - rect.left, y: ev.clientY - rect.top }
  }
  const onDown = (ev: PointerEvent) => {
    const p = local(ev)
    holding = { id: ev.pointerId, ...p }
    canvas.setPointerCapture?.(ev.pointerId)
    if (cooldown <= 0.05) {
      fire(p.x, p.y)
      cooldown = FIRE_EVERY[weapon]
    }
  }
  const onMove = (ev: PointerEvent) => {
    if (holding && holding.id === ev.pointerId) Object.assign(holding, local(ev))
  }
  const onUp = (ev: PointerEvent) => {
    if (holding && holding.id === ev.pointerId) holding = null
  }
  canvas.addEventListener('pointerdown', onDown)
  canvas.addEventListener('pointermove', onMove)
  canvas.addEventListener('pointerup', onUp)
  canvas.addEventListener('pointercancel', onUp)

  // ---------- Vòng lặp ----------

  let time = 0
  let paused = false
  scene.onBeforeRenderObservable.add(() => {
    if (paused) return
    const dt = Math.min(0.05, engine.getDeltaTime() / 1000)
    time += dt
    phaseTime += dt
    sinceItem += dt
    cooldown -= dt
    if (holding && cooldown <= 0) {
      fire(holding.x, holding.y)
      cooldown = FIRE_EVERY[weapon]
    }
    if (weaponLeft > 0) {
      weaponLeft -= dt
      if (weaponLeft <= 0) setWeapon('laser')
    }

    for (const p of dustPos) {
      p.z -= 22 * dt
      if (p.z < 2) {
        p.z += 158
        p.x = rand(-40, 40)
        p.y = rand(-25, 25)
      }
    }
    writeDust()
    planet.rotation.y += dt * 0.02

    // Phi thuyền: trượt tới chỗ cần tới, nghiêng cánh theo hướng bay, nhún nhẹ; trúng bom thì rung.
    // Qua màn: vọt lên phía trước, lộn một vòng rồi quay lại.
    const prev = ship.nx
    ship.nx += (ship.tnx - ship.nx) * Math.min(1, dt * 3.5)
    const vel = (ship.nx - prev) / Math.max(dt, 1e-3)
    ship.bank += (-vel * 0.9 - ship.bank) * Math.min(1, dt * 6)
    ship.recoil = Math.max(0, ship.recoil - dt * 4)
    ship.hurt = Math.max(0, ship.hurt - dt)
    const sp = shipPos()
    const hurtShake = ship.hurt > 0 ? Math.sin(time * 60) * 0.25 * ship.hurt : 0
    const clearing = phase === 'clear'
    const dash = clearing ? Math.sin(Math.min(1, phaseTime / 2.4) * Math.PI) * 6 : 0
    shipNode.position.set(sp.x + hurtShake, sp.y + Math.sin(time * 1.6) * 0.12 + dash * 0.15, sp.z - ship.recoil * 0.3 + dash)
    shipNode.rotation.set(view === 'top' ? SHIP_PITCH_TOP : 0.32, ship.nx * 0.25, 0)
    shipBank.rotation.z = Math.max(-0.7, Math.min(0.7, ship.bank)) + (clearing ? easeOutCubic(Math.min(1, phaseTime / 1.4)) * Math.PI * 2 : 0)
    // Máy quay: lướt êm tới chỗ của góc nhìn đang chọn.
    const np = shipNode.position
    // Trên cao: phi thuyền ở dưới (góc a dưới tầm ngang), thiên thạch xa ở trên (đến góc b trên tầm ngang). Góc nhìn
    // mở rộng nếu cần để thấy cả hai, rồi nhìn xuống sao cho phi thuyền ở nửa dưới màn hình.
    const baseHalf = Math.atan(tanV())
    let half = baseHalf
    let lookDown = 0
    if (view === 'top') {
      const a = Math.atan2(TOP_H, TOP_D)
      const b = Math.atan(0.45 * tanV()) * 0.6
      // Chừa mép dưới rộng hơn cho thân và lửa phi thuyền.
      const below = 0.2
      const above = 0.05
      half = Math.max(baseHalf, (a + b + below + above) / 2)
      lookDown = Math.max(a - half + below, Math.min(half - above - b, a - 0.6 * half))
    }
    const want =
      view === 'top'
        ? {
            pos: new Vector3(np.x * 0.6, np.y + TOP_H, np.z - TOP_D),
            at: new Vector3(np.x * 0.6, np.y + TOP_H - Math.sin(lookDown) * 30, np.z - TOP_D + Math.cos(lookDown) * 30),
          }
        : view === 'cockpit'
          ? { pos: new Vector3(np.x + hurtShake, np.y + 0.6, np.z + 1.5), at: new Vector3(np.x * 0.5, np.y + 4, np.z + 45) }
          : { pos: Vector3.Zero(), at: new Vector3(0, 0, 50) }
    const k = Math.min(1, dt * 4)
    camPos.addInPlace(want.pos.subtract(camPos).scale(k))
    camTarget.addInPlace(want.at.subtract(camTarget).scale(k))
    camera.position.copyFrom(camPos)
    camera.setTarget(camTarget)
    camera.fov += (2 * half - camera.fov) * k
    shipNode.setEnabled(view !== 'cockpit')
    for (const m of shipMeshes) {
      m.renderOverlay = ship.hurt > 0
      m.overlayAlpha = ship.hurt
    }
    const fl = (1 + Math.sin(time * 40) * 0.12 + Math.random() * 0.1) * (clearing ? 1.6 : 1)
    for (const f of flames) f.scaling.y = fl

    // Thiên thạch.
    for (const r of rocks) {
      if (!r.alive) continue
      r.t += r.speed * dt
      r.appear = Math.min(1, r.appear + dt * 2.2)
      r.shake = Math.max(0, r.shake - dt)
      r.mesh.renderOverlay = r.shake > 0
      r.mesh.overlayAlpha = r.shake
      if (r.leaving > 0) {
        r.leaving -= dt
        if (r.leaving <= 0) {
          disposeRock(r)
          continue
        }
      }
      const q = Quaternion.RotationYawPitchRoll(r.spin.y * dt, r.spin.x * dt, r.spin.z * dt)
      r.mesh.rotationQuaternion = q.multiply(r.mesh.rotationQuaternion!)
      if (r.t >= 1) {
        disposeRock(r)
        continue
      }
      placeRock(r)
    }
    rocks = rocks.filter((r) => r.alive)
    fillRocks(false)

    // Vật phẩm: lâu chưa có thì tự bay tới một cái.
    if (sinceItem > 16 && (phase === 'wave' || phase === 'boss')) spawnItem()
    for (const it of items) {
      if (!it.alive) continue
      it.t += dt / 14
      const k = Math.max(0, (it.t - 0.55) / 0.45) ** 2
      const to = outward(it.from)
      it.node.position.copyFrom(along(it.from.x + (to.x - it.from.x) * k, it.from.y + (to.y - it.from.y) * k, distAt(it.t)))
      it.orb.scaling.setAll(1 + Math.sin(time * 6) * 0.08)
      if (it.t >= 1) disposeItem(it)
    }
    items = items.filter((i) => i.alive)

    // Phần trùm.
    if (phase === 'warning' && phaseTime > 2.6) {
      phase = 'boss'
      phaseTime = 0
      spawnBoss()
      spawnItem()
    }
    if (boss) updateBoss(boss, dt)
    for (const bm of bombs) {
      if (!bm.alive) continue
      bm.t += dt / bm.duration
      const target = shipPos().add(new Vector3(0, 0.4, 0))
      bm.node.position.copyFrom(Vector3.Lerp(bm.start, target, bm.t))
      bm.mesh.scaling.setAll(1 + Math.sin(time * 12) * 0.12)
      if (bm.t >= 1) {
        bm.alive = false
        bm.node.dispose()
        flash(target, 3, new Color3(1, 0.3, 0.3), 0.3)
        ship.hurt = 0.6
        sfxBump()
      }
    }
    bombs = bombs.filter((b) => b.alive)

    // Đạn bay theo mục tiêu.
    for (const s of shots) {
      s.life -= dt
      const t = s.target
      if (t && t.alive) s.dir = t.node.position.subtract(s.mesh.position).normalize()
      s.mesh.position.addInPlace(s.dir.scale(s.speed * dt))
      if (s.weapon !== 'plasma') s.mesh.rotationQuaternion = quatFromY(s.dir)
      // Đạn không nhắm sẵn (đạn chùm, bắn trượt) chạm vật nào thì trúng vật đó.
      if (!t || !t.alive) {
        const hit = targets().find((o) => Vector3.Distance(s.mesh.position, o.node.position) < o.radius() * 0.9 + 0.4)
        if (hit) s.target = hit
      }
      if (s.target && s.target.alive && Vector3.Distance(s.mesh.position, s.target.node.position) < s.target.radius() * 0.9 + 0.4) {
        const t = s.target
        s.life = 0
        if (s.weapon === 'plasma') {
          const pos = t.node.position.clone()
          flash(pos, 4, new Color3(1, 0.6, 0.2), 0.5)
          sparks(pos, new Color3(1, 0.5, 0.1), 90, 14, 1.2)
          // Nổ lan: thiên thạch, bom quanh đó cũng trúng.
          const around = nearby(pos, [t], 6, 8).filter((o) => o.kind !== 'boss')
          damage(t, DAMAGE.plasma)
          for (const o of around) damage(o, 2)
        } else {
          damage(t, DAMAGE[s.weapon])
        }
      }
      if (s.life <= 0) s.mesh.dispose()
    }
    shots = shots.filter((s) => s.life > 0)

    for (const b of bolts) {
      b.life -= dt
      if (b.life <= 0) for (const m of b.meshes) m.dispose()
    }
    bolts = bolts.filter((b) => b.life > 0)

    for (const c of chunks) {
      c.life -= dt
      c.mesh.position.addInPlace(c.vel.scale(dt))
      c.mesh.rotation.addInPlace(c.spin.scale(dt))
      c.mesh.scaling.scaleInPlace(1 - dt * 0.9)
      if (c.life <= 0) c.mesh.dispose()
    }
    chunks = chunks.filter((c) => c.life > 0)
  })

  function startStage(s: number) {
    stage = Math.max(0, Math.min(STAGE_COUNT - 1, s))
    phase = 'wave'
    phaseTime = 0
    kills = 0
    sinceItem = 0
    for (const r of activeRocks()) r.leaving = 0.4
    for (const it of items) disposeItem(it)
    items = []
    for (const bm of bombs) bm.node.dispose()
    bombs = []
    if (boss) boss.node.dispose(false, true)
    boss = null
    paintSky(stage)
    paintPlanet(stage)
    placePlanet(stage)
    setWeapon('laser')
    onEvent({ type: 'progress', kills: 0, need: cfg().need })
    fillRocks(true)
    // Tải trước mô hình trùm của màn này.
    bossModel(stage)
  }

  engine.runRenderLoop(() => scene.render())
  // Đợi shader, ảnh sẵn sàng rồi mới báo xong (màn hình tải còn hiện tới lúc đó).
  // Vẽ sẵn trời, hành tinh (ảnh vẽ bằng code chỉ sẵn sàng sau lần vẽ đầu; startStage vẽ lại theo màn).
  paintSky(0)
  paintPlanet(0)
  await scene.whenReadyAsync()

  return {
    startStage,
    setView(v) {
      view = v
      if (v === 'cockpit') ship.tnx = 0
    },
    async setShip(n) {
      await loadShip(Math.max(1, Math.min(SHIP_COUNT, n)))
      await scene.whenReadyAsync()
    },
    setPaused(p) {
      paused = p
      if (p) holding = null
    },
    setInsets(l, t) {
      if (Math.abs(l - left) < 2 && Math.abs(t - top) < 2) return
      left = l
      top = t
      ship.tnx = Math.max(ship.tnx, minNx() - 0.05)
      // Thiên thạch đang nằm dưới thẻ thì dời sang phần còn trống.
      for (const r of activeRocks()) {
        if (r.from.x < minNx()) r.from.x = rand(minNx(), 0.82)
        if (r.from.y > maxNy()) r.from.y = rand(MIN_NY, maxNy())
        r.to = outward(r.from)
      }
    },
    destroy() {
      ro.disconnect()
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('pointercancel', onUp)
      engine.stopRenderLoop()
      scene.dispose()
      engine.dispose()
      canvas.remove()
    },
    debugWeapon(w) {
      setWeapon(w)
    },
    debugTargets() {
      return targets().map((t) => {
        const s = toScreen(t.node.position)
        return { kind: t.kind, x: s.x, y: s.y, r: screenRadius(t, s.depth) }
      })
    },
  }
}

function easeOutBack(t: number) {
  const c = 1.7
  return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2
}

function easeOutCubic(t: number) {
  return 1 - (1 - t) ** 3
}

const UP = new Vector3(0, 1, 0)
function quatFromY(dir: Vector3) {
  const axis = Vector3.Cross(UP, dir)
  const len = axis.length()
  if (len < 1e-5) return Quaternion.Identity()
  return Quaternion.RotationAxis(axis.scale(1 / len), Math.acos(Math.max(-1, Math.min(1, Vector3.Dot(UP, dir)))))
}
