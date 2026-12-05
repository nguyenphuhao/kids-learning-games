// Cảnh ném bóng rổ dựng bằng Babylon.js, vật lý Havok. Chỉ được tải khi mở trò "Ném bóng rổ".
//   - Sân bóng rổ ngoài vườn: bầu trời và ánh sáng lấy từ ảnh 360° chụp trời thật (IBL; ảnh trời, ảnh cỏ của Poly Haven,
//     CC0, dùng chung bản thu nhỏ của trò bowling trong public/assets/bowling/, ánh sáng là sky.env lọc sẵn), mặt sân nhựa đường
//     (asphalt của trò Thời tiết vui, public/assets/weather/) sơn màu và kẻ vạch.
//   - Cột rổ thấp hơn rổ thật (vành cao 2,6 m thay vì 3,05 m), vành to hơn một chút cho bé dễ ném vào.
//   - Kéo ngược như ná thun để ném: kéo xuống càng xa càng mạnh, kéo lệch sang một bên thì bóng bay lệch về bên kia.
//     Đang kéo có chấm vẽ cả đường bay (xanh lá khi sẽ vào rổ) và thanh lực có vùng vừa đẹp (BasketballGame vẽ).
//     Chạm (không kéo) thì ném thẳng, lực vừa phải (lệch ngẫu nhiên một chút).
//   - Bóng mới hiện lại trên tay ngay sau mỗi lần ném nên bé ném liên tục được. Bóng rơi qua vành từ trên xuống
//     thì tính một quả vào rổ (onScore), lưới rung lên.

import HavokPhysics from '@babylonjs/havok'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Engine } from '@babylonjs/core/Engines/engine'
import { PhotoDome } from '@babylonjs/core/Helpers/photoDome'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent'
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration'
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { CubeTexture } from '@babylonjs/core/Materials/Textures/cubeTexture'
import '@babylonjs/core/Materials/Textures/Loaders/envTextureLoader'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder'
import { CreateLathe } from '@babylonjs/core/Meshes/Builders/latheBuilder'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder'
import '@babylonjs/core/Meshes/instancedMesh'
import { PhysicsShapeType } from '@babylonjs/core/Physics/v2/IPhysicsEnginePlugin'
import { PhysicsAggregate } from '@babylonjs/core/Physics/v2/physicsAggregate'
import '@babylonjs/core/Physics/joinedPhysicsEngineComponent'
// Các phần Babylon cần nạp trước (side effect) khi import từng file: tia chạm, vật liệu mặc định.
import '@babylonjs/core/Culling/ray'
import '@babylonjs/core/Materials/standardMaterial'
import { HavokPlugin } from '@babylonjs/core/Physics/v2/Plugins/havokPlugin'
import { Scene } from '@babylonjs/core/scene'
import { sfxBump, sfxPop } from '../../audio/sfx'
// Dùng chung bộ tải trước file vật lý Havok (wasm) của trò bowling.
import { havokWasmUrl, loadHavokWasm } from '../bowling/havokWasm'

const BASE = import.meta.env.BASE_URL
// Ảnh trời (sky.env lọc sẵn, sky.jpg), ảnh cỏ: dùng chung bản thu nhỏ của trò bowling.
const SKY = `${BASE}assets/bowling`
/** Đợi ảnh và shader tối đa chừng này rồi vẽ cảnh luôn (ảnh tải xong sau sẽ tự hiện). */
const READY_TIMEOUT_MS = 6000
const G = 9.81

// Kích thước theo mét. Bé đứng ở gốc toạ độ, nhìn về phía +z.
const RIM_Y = 2.6 // độ cao vành rổ
const RIM_Z = 4 // khoảng cách từ chỗ ném tới tâm vành
const RIM_R = 0.26 // bán kính trong của vành (rổ thật 0,23 m)
const RIM_TUBE = 0.012
const BALL_R = 0.115
const BOARD_Z = RIM_Z + RIM_R + 0.16 // mặt bảng rổ
const HAND = new Vector3(0, 1.15, 0.15) // chỗ bóng nằm trên tay
const APEX = RIM_Y + 0.85 // độ cao đỉnh đường bay chuẩn
const MAX_AIM = 0.16 // góc lệch trái/phải tối đa (radian)
// Lực ném: power = 1 là vừa tới rổ. Kéo xuống thêm một phần chiều cao màn hình thì lực tăng PULL_GAIN lần phần đó
// (lực vừa đẹp khi kéo khoảng 1/5 màn hình).
const MIN_POWER = 0.55
const MAX_POWER = 1.5
const PULL_GAIN = 2.1
const MIN_PULL = 0.035 // kéo ít hơn chừng này (so với chiều cao màn hình) thì không ném
const MAX_BALLS = 7

export type BasketballHandle = {
  /** Cho phép hoặc chặn ném bóng (ví dụ khi hết giờ). */
  setEnabled: (on: boolean) => void
  /** Dọn hết bóng trên sân, đặt bóng mới lên tay. */
  reset: () => void
  destroy: () => void
}

export type BasketballEvents = {
  /** Bé vừa ném một quả. */
  onThrow: () => void
  /** Một quả vừa rơi vào rổ. */
  onScore: () => void
  /** Đang chuyển sang bước tải: khởi động vật lý, dựng cảnh (cho màn hình tải). */
  onStage?: (stage: 'physics' | 'scene') => void
  /** Đang kéo ngắm (null khi thôi kéo): lực 0–1, vùng lực vừa đẹp, bóng có vào không, góc lệch (radian). */
  onAim?: (aim: AimState | null) => void
}

export type AimState = { power: number; zone: [number, number]; good: boolean; angle: number }

/** Vận tốc ném chuẩn để bóng từ `from` rơi đúng `to`, đi qua đỉnh cao APEX. */
function idealVelocity(from: Vector3, to: Vector3): Vector3 {
  const up = Math.max(0.3, APEX - from.y)
  const vy = Math.sqrt(2 * G * up)
  const t = vy / G + Math.sqrt((2 * Math.max(0.05, APEX - to.y)) / G)
  return new Vector3((to.x - from.x) / t, vy, (to.z - from.z) / t)
}

export async function createBasketball(canvas: HTMLCanvasElement, events: BasketballEvents): Promise<BasketballHandle> {
  // Lỗi khi dựng cảnh thì giải phóng WebGL rồi báo ra để trò tự thử lại hoặc hiện nút "Thử lại".
  const engine = new Engine(canvas, true, { stencil: false, preserveDrawingBuffer: false }, false)
  try {
    return await buildScene(engine, canvas, events)
  } catch (e) {
    engine.dispose()
    throw e
  }
}

/** Khởi tạo Havok: dùng file wasm đã tải trước (BasketballGame bắt đầu tải khi mở trò); lỗi thì để Havok tự tải. */
function initHavok() {
  return loadHavokWasm()
    .then((wasmBinary) => HavokPhysics({ wasmBinary }))
    .catch((e) => {
      console.warn('Basketball: Havok từ wasm tải trước lỗi, thử tải lại', e)
      return HavokPhysics({ locateFile: () => havokWasmUrl })
    })
}

async function buildScene(engine: Engine, canvas: HTMLCanvasElement, events: BasketballEvents): Promise<BasketballHandle> {
  // Nét vừa đủ, nhẹ cho máy yếu: tối đa 1,5 điểm ảnh thật cho mỗi điểm CSS.
  engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, 1.5))

  const scene = new Scene(engine)
  scene.clearColor = new Color4(0.75, 0.85, 0.95, 1)

  // Tải nhanh, không treo máy:
  //   - Vật lý Havok (file wasm) tải song song với ảnh trời, ảnh cỏ: các ảnh được tạo ngay dưới đây, trước khi chờ Havok.
  //   - Ánh sáng trời dùng file .env đã lọc sẵn thay vì giải mã và lọc ảnh .hdr ngay trên máy (đứng hình vài giây
  //     trên điện thoại; iPad có khi lọc không xong, cảnh chỉ còn màu nền).
  //   - Mặt cỏ ở xa chỉ cần ảnh màu, không tải ảnh pháp tuyến và ảnh arm.
  //   - Không dùng DefaultRenderingPipeline (HDR, loá sáng, FXAA): nhiều ảnh toàn màn hình, tốn bộ nhớ đồ hoạ, làm
  //     iPad mất WebGL (xem trò bowling). Màu ACES vẫn áp trong shader; khử răng cưa dùng của canvas.
  const havokReady = initHavok()

  // Ánh sáng ảnh trời thật (IBL) và màu kiểu phim (ACES).
  scene.environmentTexture = CubeTexture.CreateFromPrefilteredData(`${SKY}/sky.env`, scene)
  scene.environmentIntensity = 0.85
  const ip = scene.imageProcessingConfiguration
  ip.toneMappingEnabled = true
  ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES
  ip.exposure = 1.1
  ip.contrast = 1.12

  const dome = new PhotoDome('sky', `${SKY}/sky.jpg`, { resolution: 32, size: 400 }, scene)
  dome.mesh.applyFog = false
  dome.mesh.isPickable = false
  dome.mesh.rotation.y = Math.PI * 0.9

  // Mặt cỏ quanh sân.
  {
    const color = new Texture(`${SKY}/grass-color.jpg`, scene)
    color.uScale = 90
    color.vScale = 90
    const grass = new PBRMaterial('grass', scene)
    grass.albedoTexture = color
    grass.metallic = 0
    grass.roughness = 1
    grass.albedoColor = new Color3(0.95, 1, 0.85)
    const ground = CreateGround('ground', { width: 400, height: 400, subdivisions: 2 }, scene)
    ground.position.y = -0.02
    ground.material = grass
    ground.receiveShadows = true
    ground.isPickable = false
  }

  events.onStage?.('physics')
  const havok = await havokReady
  events.onStage?.('scene')
  scene.enablePhysics(new Vector3(0, -G, 0), new HavokPlugin(true, havok))
  // Máy chậm (khung hình dài) thì chia một bước vật lý thành nhiều bước nhỏ ≤ 1/60 giây. Một bước dài làm bóng rơi
  // sớm hơn đường bay tính trước (ném chuẩn vẫn trượt) và có thể xuyên qua vành.
  {
    const physics = scene.getPhysicsEngine() as unknown as { _step: (delta: number) => void }
    const step = physics._step.bind(physics)
    physics._step = (delta: number) => {
      const total = Math.min(Math.max(delta, 1 / 240), 0.1)
      const n = Math.ceil(total / (1 / 60) - 1e-6)
      for (let i = 0; i < n; i++) step(total / n)
    }
  }

  scene.fogMode = Scene.FOGMODE_EXP2
  scene.fogDensity = 0.008
  scene.fogColor = new Color3(0.8, 0.86, 0.93)

  // Camera cố định sau lưng bé, ngang tầm mắt người lớn, nhìn lên rổ.
  // Lệch sang phải một chút để thấy rõ đường cong của đường bay khi ngắm (đứng ngay sau lưng thì đường bay dồn thành một vạch).
  const camera = new FreeCamera('cam', new Vector3(0.55, 1.6, -1.7), scene)
  camera.minZ = 0.05
  camera.inputs.clear()
  camera.setTarget(new Vector3(0.05, 1.95, RIM_Z))
  const fitFov = () => {
    // Màn hình dọc: mở rộng góc nhìn để thấy cả bảng rổ và bóng trên tay.
    const aspect = engine.getRenderWidth() / engine.getRenderHeight()
    camera.fov = aspect < 1 ? Math.min(1.25, 0.8 / Math.max(aspect, 0.45)) : 0.8
  }
  fitFov()

  const sun = new DirectionalLight('sun', new Vector3(-0.35, -1, 0.45).normalize(), scene)
  sun.position = new Vector3(6, 18, -4)
  sun.intensity = 3.6
  sun.diffuse = new Color3(1, 0.96, 0.88)
  const shadows = new ShadowGenerator(1024, sun)
  shadows.usePercentageCloserFiltering = true
  shadows.filteringQuality = ShadowGenerator.QUALITY_MEDIUM
  shadows.bias = 0.0015
  shadows.normalBias = 0.01
  sun.shadowMinZ = 1
  sun.shadowMaxZ = 40

  // Mặt sân: nhựa đường sơn xanh, vạch trắng (nửa sân có vùng cấm địa, vòng ném phạt, đường ba điểm).
  const COURT_W = 10
  const COURT_D = 10
  const COURT_Z0 = -3.5 // mép sân phía sau lưng bé
  {
    const size = 1024
    const tex = new DynamicTexture('courtTex', { width: size, height: size }, scene, true)
    const ctx = tex.getContext() as CanvasRenderingContext2D
    ctx.fillStyle = '#2f6db5'
    ctx.fillRect(0, 0, size, size)
    // Mét → điểm ảnh. Trên ảnh, phía trên là cuối sân (dưới rổ).
    const px = (m: number) => (m / COURT_W) * size
    const X = (x: number) => size / 2 + px(x)
    const Y = (z: number) => size - px(z - COURT_Z0)
    const baseZ = BOARD_Z + 1.0 // đường cuối sân, sau bảng rổ
    // Nền vùng cấm địa màu cam.
    ctx.fillStyle = '#e8743b'
    ctx.fillRect(X(-1.2), Y(baseZ), px(2.4), Y(RIM_Z - 1.8) - Y(baseZ))
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'
    ctx.lineWidth = px(0.06)
    ctx.strokeRect(X(-1.2), Y(baseZ), px(2.4), Y(RIM_Z - 1.8) - Y(baseZ))
    // Vòng ném phạt.
    ctx.beginPath()
    ctx.arc(X(0), Y(RIM_Z - 1.8), px(1.2), 0, Math.PI * 2)
    ctx.stroke()
    // Đường ba điểm (thu gọn cho vừa sân).
    ctx.beginPath()
    ctx.arc(X(0), Y(RIM_Z), px(4.2), Math.PI * 0.02, Math.PI * 0.98)
    ctx.stroke()
    // Đường cuối sân và vạch giữa sân.
    ctx.beginPath()
    ctx.moveTo(X(-COURT_W / 2), Y(baseZ))
    ctx.lineTo(X(COURT_W / 2), Y(baseZ))
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(X(0), Y(COURT_Z0), px(1.4), Math.PI, Math.PI * 2)
    ctx.stroke()
    tex.update()
    // Vân nhựa đường từ ảnh chụp thật, chồng lên lớp sơn khi tải xong.
    const img = new Image()
    img.onload = () => {
      ctx.globalCompositeOperation = 'multiply'
      ctx.globalAlpha = 0.85
      const tile = size / 4
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) ctx.drawImage(img, i * tile, j * tile, tile, tile)
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = 1
      tex.update()
    }
    img.src = `${BASE}assets/weather/asphalt.jpg`

    const court = CreateBox('court', { width: COURT_W, height: 0.1, depth: COURT_D }, scene)
    court.position.set(0, -0.05, COURT_Z0 + COURT_D / 2)
    const cm = new PBRMaterial('court', scene)
    cm.albedoTexture = tex
    cm.metallic = 0
    cm.roughness = 0.85
    court.material = cm
    court.receiveShadows = true
    court.isPickable = false
    new PhysicsAggregate(court, PhysicsShapeType.BOX, { mass: 0, friction: 0.7, restitution: 0.75 }, scene)
    // Mặt cỏ cũng có vật lý (bóng lăn ra ngoài sân).
    const field = CreateBox('field', { width: 60, height: 0.1, depth: 60 }, scene)
    field.position.set(0, -0.07, 0)
    field.isVisible = false
    field.isPickable = false
    new PhysicsAggregate(field, PhysicsShapeType.BOX, { mass: 0, friction: 0.9, restitution: 0.5 }, scene)
  }

  // Cột rổ: trụ thép sơn xám đậm, tay đỡ, bảng rổ trong suốt có viền và ô vuông đỏ, vành cam, lưới trắng.
  const steel = new PBRMaterial('steel', scene)
  steel.albedoColor = new Color3(0.18, 0.2, 0.24)
  steel.metallic = 0.6
  steel.roughness = 0.45
  {
    const poleZ = BOARD_Z + 0.9
    const pole = CreateCylinder('pole', { diameter: 0.16, height: RIM_Y + 0.9, tessellation: 24 }, scene)
    pole.position.set(0, (RIM_Y + 0.9) / 2, poleZ)
    pole.material = steel
    pole.isPickable = false
    shadows.addShadowCaster(pole)
    new PhysicsAggregate(pole, PhysicsShapeType.CYLINDER, { mass: 0, friction: 0.5, restitution: 0.4 }, scene)
    const arm = CreateBox('arm', { width: 0.1, height: 0.1, depth: poleZ - BOARD_Z }, scene)
    arm.position.set(0, RIM_Y + 0.35, (poleZ + BOARD_Z) / 2 + 0.03)
    arm.material = steel
    arm.isPickable = false
    shadows.addShadowCaster(arm)
    // Đế cột có đệm mềm màu cam.
    const pad = CreateBox('pad', { width: 0.5, height: 1.2, depth: 0.5 }, scene)
    pad.position.set(0, 0.6, poleZ)
    const padMat = new PBRMaterial('pad', scene)
    padMat.albedoColor = new Color3(0.95, 0.45, 0.1)
    padMat.metallic = 0
    padMat.roughness = 0.7
    pad.material = padMat
    pad.isPickable = false
    shadows.addShadowCaster(pad)
    pad.receiveShadows = true
  }

  // Bảng rổ.
  const BOARD_W = 1.8
  const BOARD_H = 1.05
  const boardY = RIM_Y - 0.15 + BOARD_H / 2
  {
    const tex = new DynamicTexture('boardTex', { width: 512, height: 300 }, scene, true)
    tex.hasAlpha = true
    const ctx = tex.getContext() as CanvasRenderingContext2D
    ctx.clearRect(0, 0, 512, 300)
    ctx.fillStyle = 'rgba(235, 245, 255, 0.55)'
    ctx.fillRect(0, 0, 512, 300)
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 14
    ctx.strokeRect(7, 7, 498, 286)
    // Ô vuông ngắm phía trên vành.
    ctx.strokeStyle = '#e53935'
    ctx.lineWidth = 10
    const sq = { w: (0.59 / BOARD_W) * 512, h: (0.45 / BOARD_H) * 300 }
    ctx.strokeRect(256 - sq.w / 2, 300 - (0.15 / BOARD_H) * 300 - sq.h, sq.w, sq.h)
    tex.update()
    const board = CreateBox('board', { width: BOARD_W, height: BOARD_H, depth: 0.04 }, scene)
    board.position.set(0, boardY, BOARD_Z + 0.02)
    const bm = new PBRMaterial('board', scene)
    bm.albedoTexture = tex
    bm.useAlphaFromAlbedoTexture = true
    bm.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHABLEND
    bm.metallic = 0
    bm.roughness = 0.08
    bm.backFaceCulling = false
    board.material = bm
    board.isPickable = false
    new PhysicsAggregate(board, PhysicsShapeType.BOX, { mass: 0, friction: 0.3, restitution: 0.55 }, scene)
  }

  // Vành rổ: hình xuyến (để nhìn) và một vòng 20 quả cầu nhỏ (để va chạm, ổn định hơn khối lưới).
  const rimMat = new PBRMaterial('rim', scene)
  rimMat.albedoColor = new Color3(0.95, 0.3, 0.05)
  rimMat.metallic = 0.5
  rimMat.roughness = 0.35
  {
    const rim = CreateTorus('rim', { diameter: 2 * (RIM_R + RIM_TUBE), thickness: RIM_TUBE * 2, tessellation: 48 }, scene)
    rim.position.set(0, RIM_Y, RIM_Z)
    rim.material = rimMat
    rim.isPickable = false
    shadows.addShadowCaster(rim)
    const bracket = CreateBox('bracket', { width: 0.12, height: 0.03, depth: BOARD_Z - (RIM_Z + RIM_R) }, scene)
    bracket.position.set(0, RIM_Y, (BOARD_Z + RIM_Z + RIM_R) / 2)
    bracket.material = rimMat
    bracket.isPickable = false
    const n = 20
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2
      const s = CreateSphere(`rimHit${i}`, { diameter: RIM_TUBE * 3, segments: 4 }, scene)
      s.position.set(Math.sin(a) * (RIM_R + RIM_TUBE), RIM_Y, RIM_Z + Math.cos(a) * (RIM_R + RIM_TUBE))
      s.isVisible = false
      s.isPickable = false
      const agg = new PhysicsAggregate(s, PhysicsShapeType.SPHERE, { mass: 0, friction: 0.3, restitution: 0.5 }, scene)
      agg.body.setCollisionCallbackEnabled(true)
    }
  }

  // Lưới: mặt tròn xoay thu nhỏ dần xuống dưới, phủ ảnh lưới mắt cáo trong suốt. Chỉ để nhìn, không có vật lý.
  const NET_H = 0.42
  const net = (() => {
    const tex = new DynamicTexture('netTex', { width: 512, height: 256 }, scene, true)
    tex.hasAlpha = true
    const ctx = tex.getContext() as CanvasRenderingContext2D
    ctx.clearRect(0, 0, 512, 256)
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'
    ctx.lineWidth = 4
    const cells = 12
    const cw = 512 / cells
    const rows = 3
    const rh = 256 / rows
    for (let r = 0; r < rows; r++) {
      for (let i = -1; i <= cells; i++) {
        ctx.beginPath()
        ctx.moveTo(i * cw, r * rh)
        ctx.lineTo((i + 1) * cw, (r + 1) * rh)
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo((i + 1) * cw, r * rh)
        ctx.lineTo(i * cw, (r + 1) * rh)
        ctx.stroke()
      }
    }
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.moveTo(0, 3)
    ctx.lineTo(512, 3)
    ctx.stroke()
    tex.update()
    tex.wrapU = Texture.WRAP_ADDRESSMODE
    tex.wrapV = Texture.CLAMP_ADDRESSMODE
    const shape = [
      new Vector3(RIM_R + 0.005, 0, 0),
      new Vector3(RIM_R * 0.92, -NET_H * 0.35, 0),
      new Vector3(RIM_R * 0.72, -NET_H * 0.75, 0),
      new Vector3(RIM_R * 0.62, -NET_H, 0),
    ]
    const mesh = CreateLathe('net', { shape, tessellation: 32, cap: 0, sideOrientation: 2 }, scene)
    mesh.position.set(0, RIM_Y, RIM_Z)
    const m = new PBRMaterial('net', scene)
    m.albedoTexture = tex
    m.useAlphaFromAlbedoTexture = true
    m.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHATEST
    m.alphaCutOff = 0.4
    m.metallic = 0
    m.roughness = 0.9
    m.backFaceCulling = false
    mesh.material = m
    mesh.isPickable = false
    shadows.addShadowCaster(mesh)
    return mesh
  })()

  // Bóng rổ: da cam sần, đường may đen.
  const ballTex = new DynamicTexture('ballTex', { width: 1024, height: 512 }, scene, true)
  {
    const ctx = ballTex.getContext() as CanvasRenderingContext2D
    ctx.fillStyle = '#e8641c'
    ctx.fillRect(0, 0, 1024, 512)
    // Hạt sần trên da bóng.
    let seed = 11
    const rnd = () => {
      seed = (seed * 16807) % 2147483647
      return seed / 2147483647
    }
    for (let k = 0; k < 9000; k++) {
      ctx.fillStyle = rnd() < 0.5 ? 'rgba(120,40,0,0.18)' : 'rgba(255,170,90,0.18)'
      ctx.fillRect(rnd() * 1024, rnd() * 512, 2, 2)
    }
    ctx.strokeStyle = '#1b1310'
    ctx.lineWidth = 10
    // Đường xích đạo và đường kinh tuyến (trên ảnh trải phẳng: một đường ngang, hai đường dọc).
    ctx.beginPath()
    ctx.moveTo(0, 256)
    ctx.lineTo(1024, 256)
    ctx.stroke()
    for (const x of [256, 768]) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, 512)
      ctx.stroke()
    }
    // Hai đường cong hai bên.
    for (const cx of [0, 512, 1024]) {
      ctx.beginPath()
      ctx.ellipse(cx, 256, 150, 256, 0, 0, Math.PI * 2)
      ctx.stroke()
    }
    ballTex.update()
  }
  const ballMat = new PBRMaterial('ball', scene)
  ballMat.albedoTexture = ballTex
  ballMat.metallic = 0
  ballMat.roughness = 0.62

  // Âm thanh chạm vành, chạm bảng (giới hạn nhịp để không ồn).
  let lastKnock = 0
  const knock = (hard: boolean) => {
    const now = performance.now()
    if (now - lastKnock < 90) return
    lastKnock = now
    if (hard) sfxBump()
    else sfxPop()
  }

  type Ball = { mesh: Mesh; agg: PhysicsAggregate | null; born: number; thrown: boolean; scored: boolean; prev: Vector3 }
  let balls: Ball[] = []
  let held: Ball | null = null
  const removeBall = (b: Ball) => {
    b.agg?.dispose()
    b.mesh.dispose()
    balls = balls.filter((x) => x !== b)
  }
  const spawnHeld = () => {
    const mesh = CreateSphere('ball', { diameter: BALL_R * 2, segments: 32 }, scene)
    mesh.position.copyFrom(HAND)
    mesh.rotation.set(0.3, Math.random() * 6, 0.2)
    mesh.material = ballMat
    mesh.isPickable = false
    mesh.scaling.setAll(0.01)
    shadows.addShadowCaster(mesh)
    const b: Ball = { mesh, agg: null, born: performance.now(), thrown: false, scored: false, prev: HAND.clone() }
    balls.push(b)
    held = b
    // Bỏ bớt bóng cũ nhất trên sân.
    const loose = balls.filter((x) => x.thrown)
    if (loose.length >= MAX_BALLS) removeBall(loose[0])
  }

  // Chấm vẽ cả đường bay khi đang kéo: xanh lá khi bóng sẽ vào rổ, vàng khi chưa.
  const DOTS = 16
  const makeDots = (name: string, color: Color3) => {
    const m = new PBRMaterial(name, scene)
    m.albedoColor = color
    m.emissiveColor = color.scale(0.85)
    m.metallic = 0
    m.roughness = 0.5
    m.alpha = 0.9
    const tpl = CreateSphere(name, { diameter: 0.055, segments: 8 }, scene)
    tpl.material = m
    tpl.isPickable = false
    tpl.setEnabled(false)
    return Array.from({ length: DOTS }, (_, i) => {
      const d = tpl.createInstance(`${name}${i}`)
      d.isPickable = false
      d.setEnabled(false)
      return d
    })
  }
  const goodDots = makeDots('dotGood', new Color3(0.3, 1, 0.35))
  const tryDots = makeDots('dotTry', new Color3(1, 0.82, 0.25))
  const allDots = [...goodDots, ...tryDots]

  /** Lúc tâm bóng rơi qua mặt vành (đường bay không va chạm), hoặc null nếu bóng không lên tới vành. */
  const rimCrossTime = (v: Vector3) => {
    const disc = v.y * v.y - 2 * G * (RIM_Y - HAND.y)
    if (disc < 0) return null
    return (v.y + Math.sqrt(disc)) / G
  }
  /**
   * Bóng có lọt sạch vào rổ không: tâm bóng rơi qua mặt vành ở bên trong vành, và trên đường bay tới đó bóng không
   * chạm vành (ống tròn quanh vòng vành) hay bảng rổ. Cú chạm vành rồi lọt vẫn được điểm nhưng không báo trước là vào.
   */
  const willScore = (v: Vector3) => {
    const tc = rimCrossTime(v)
    if (tc === null) return false
    const at = (t: number) => [HAND.x + v.x * t, HAND.y + v.y * t - 0.5 * G * t * t, HAND.z + v.z * t]
    const [cx, , cz] = at(tc)
    if (Math.hypot(cx, cz - RIM_Z) > RIM_R - BALL_R * 0.5) return false
    const clear = BALL_R + RIM_TUBE + 0.006
    for (let t = Math.max(0, tc - 0.3); t <= tc + 0.12; t += 0.004) {
      const [x, y, z] = at(t)
      const ring = Math.hypot(x, z - RIM_Z) - (RIM_R + RIM_TUBE)
      if (Math.hypot(ring, y - RIM_Y) < clear) return false
      if (z + BALL_R > BOARD_Z && Math.abs(x) < 0.9 && y > RIM_Y - 0.2) return false
    }
    return true
  }
  const showDots = (v: Vector3 | null) => {
    allDots.forEach((d) => d.setEnabled(false))
    if (!v) return
    const good = willScore(v)
    const set = good ? goodDots : tryDots
    // Vẽ tới lúc bóng rơi qua mặt vành (không lên tới vành thì vẽ tới khi rơi xuống ngang tay).
    const tEnd = rimCrossTime(v) ?? (2 * v.y) / G
    set.forEach((d, i) => {
      const t = ((i + 1) / DOTS) * tEnd
      d.position.set(HAND.x + v.x * t, HAND.y + v.y * t - 0.5 * G * t * t, HAND.z + v.z * t)
      d.scaling.setAll(1 - i * 0.025)
      d.setEnabled(true)
    })
  }

  // Lực và hướng ném → vận tốc. power = 1 là vừa đúng tới rổ; gần đúng thì được kéo về đúng một chút cho dễ.
  const velocityFor = (power: number, angle: number) => {
    let p = power
    if (Math.abs(p - 1) < 0.3) p = 1 + (p - 1) * 0.25
    let a = angle
    if (Math.abs(a) < 0.09) a *= 0.3
    const dist = (RIM_Z - HAND.z) * p
    const target = new Vector3(HAND.x + Math.sin(a) * dist, RIM_Y + 0.02, HAND.z + Math.cos(a) * dist)
    return idealVelocity(HAND, target)
  }

  // Vùng lực "vừa đẹp" trên thanh lực (0–1), khi ném thẳng: tính sẵn bằng cách thử từng mức lực.
  const powerZone = (() => {
    let lo = 1
    let hi = 0
    for (let i = 0; i <= 200; i++) {
      const p = MIN_POWER + ((MAX_POWER - MIN_POWER) * i) / 200
      if (willScore(velocityFor(p, 0))) {
        const f = i / 200
        lo = Math.min(lo, f)
        hi = Math.max(hi, f)
      }
    }
    return hi >= lo ? ([lo, hi] as [number, number]) : ([0.45, 0.55] as [number, number])
  })()

  let enabled = true
  const throwBall = (v: Vector3) => {
    if (!held || !enabled) return
    const b = held
    held = null
    b.mesh.scaling.setAll(1)
    b.mesh.position.copyFrom(HAND)
    const agg = new PhysicsAggregate(b.mesh, PhysicsShapeType.SPHERE, { mass: 0.6, friction: 0.6, restitution: 0.72 }, scene)
    agg.body.setLinearDamping(0)
    agg.body.setAngularDamping(0.3)
    agg.body.setLinearVelocity(v)
    // Xoáy ngược như ném bóng rổ thật.
    const side = new Vector3(v.z, 0, -v.x).normalize()
    agg.body.setAngularVelocity(side.scale(-8))
    agg.body.setCollisionCallbackEnabled(true)
    agg.body.getCollisionObservable().add((ev) => {
      if (ev.impulse < 0.15) return
      const other = ev.collidedAgainst?.transformNode?.name ?? ''
      if (other.startsWith('rimHit')) knock(true)
      else if (other === 'board' || other === 'pole') knock(true)
      else if (ev.impulse > 0.6) knock(false)
    })
    b.agg = agg
    b.thrown = true
    b.born = performance.now() // tính tuổi bóng từ lúc ném, để bóng cầm lâu trên tay không bị dọn ngay khi vừa ném
    b.prev.copyFrom(HAND)
    events.onThrow()
    window.setTimeout(() => {
      if (!held && enabled) spawnHeld()
    }, 380)
  }

  // Kéo ngược như ná thun: đặt ngón tay xuống (chỗ nào cũng được), kéo xuống để lấy lực, kéo lệch sang một bên thì
  // bóng bay lệch về bên kia. Trong lúc kéo: bóng lùi theo tay, chấm vẽ cả đường bay, thanh lực (onAim). Thả tay là
  // ném; kéo quá ít thì huỷ. Chạm nhanh (không kéo) thì ném thẳng, lực ngẫu nhiên.
  let drag: { id: number; x: number; y: number } | null = null
  const aimOffset = new Vector3(0, 0, 0)
  const fromPull = (dx: number, dy: number) => {
    const h = canvas.getBoundingClientRect().height || 600
    const pull = Math.max(0, dy) / h
    const power = Math.max(MIN_POWER, Math.min(MAX_POWER, MIN_POWER + pull * PULL_GAIN))
    const angle = Math.max(-MAX_AIM, Math.min(MAX_AIM, Math.atan2(-dx, Math.max(dy, h * 0.05)) * 0.5))
    return { power, angle, pull }
  }
  const aimAt = (e: PointerEvent) => {
    if (!drag) return null
    const dx = e.clientX - drag.x
    const dy = e.clientY - drag.y
    return { dx, dy, ...fromPull(dx, dy) }
  }
  const clearAim = () => {
    showDots(null)
    aimOffset.setAll(0)
    events.onAim?.(null)
  }
  const onDown = (e: PointerEvent) => {
    if (!enabled || drag) return
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
    canvas.setPointerCapture?.(e.pointerId)
  }
  const onMove = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return
    const a = aimAt(e)!
    if (a.pull < MIN_PULL || !held) {
      clearAim()
      return
    }
    const v = velocityFor(a.power, a.angle)
    showDots(v)
    // Bóng lùi xuống và lệch theo ngón tay một chút, như kéo dây ná.
    const k = Math.min(1, (a.power - MIN_POWER) / (MAX_POWER - MIN_POWER))
    aimOffset.set(-Math.sin(a.angle) * 0.25 * k, -0.18 * k, -0.12 * k)
    events.onAim?.({ power: (a.power - MIN_POWER) / (MAX_POWER - MIN_POWER), zone: powerZone, good: willScore(v), angle: a.angle })
  }
  const onUp = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return
    const a = aimAt(e)!
    drag = null
    clearAim()
    if (Math.hypot(a.dx, a.dy) < 14) {
      throwBall(velocityFor(0.72 + Math.random() * 0.42, (Math.random() - 0.5) * 0.1))
      return
    }
    if (a.pull < MIN_PULL) return // kéo quá ít (hoặc kéo lên): huỷ, không ném
    throwBall(velocityFor(a.power, a.angle))
  }
  const onCancel = () => {
    drag = null
    clearAim()
  }
  canvas.addEventListener('pointerdown', onDown)
  canvas.addEventListener('pointermove', onMove)
  canvas.addEventListener('pointerup', onUp)
  canvas.addEventListener('pointercancel', onCancel)

  // Lưới rung khi bóng vào: kéo dài rồi co lại.
  let swishAt = -1
  const scoreBall = (b: Ball) => {
    b.scored = true
    swishAt = performance.now()
    events.onScore()
  }

  scene.onBeforeRenderObservable.add(() => {
    const now = performance.now()
    // Bóng mới phồng lên trên tay, lắc nhẹ như đang cầm.
    if (held) {
      const k = Math.min(1, (now - held.born) / 220)
      held.mesh.scaling.setAll(0.01 + 0.99 * k * (2 - k))
      held.mesh.position.set(HAND.x + aimOffset.x, HAND.y + aimOffset.y + Math.sin(now / 380) * 0.015, HAND.z + aimOffset.z)
    }
    // Lưới.
    if (swishAt >= 0) {
      const t = (now - swishAt) / 600
      if (t >= 1) {
        swishAt = -1
        net.scaling.set(1, 1, 1)
      } else {
        const s = Math.sin(t * Math.PI * 3) * (1 - t)
        net.scaling.set(1 - s * 0.08, 1 + s * 0.35, 1 - s * 0.08)
      }
    }
    for (const b of [...balls]) {
      if (!b.thrown) continue
      const p = b.mesh.position
      // Tâm bóng đi qua mặt vành từ trên xuống, nằm gọn trong vành: vào rổ. Lấy đúng điểm đi qua mặt vành (nội suy
      // giữa hai khung hình): máy chậm thì giữa hai khung hình bóng đi được cả chục phân, vị trí khung hình sau đã ra
      // ngoài vành dù bóng lọt rổ.
      if (!b.scored && b.prev.y > RIM_Y && p.y <= RIM_Y) {
        const f = (b.prev.y - RIM_Y) / (b.prev.y - p.y)
        const x = b.prev.x + (p.x - b.prev.x) * f
        const z = b.prev.z + (p.z - b.prev.z) * f
        if (Math.hypot(x, z - RIM_Z) < RIM_R - BALL_R * 0.25) scoreBall(b)
      }
      b.prev.copyFrom(p)
      if (now - b.born > 9000 || p.y < -2 || Math.abs(p.x) > 25 || Math.abs(p.z) > 25) removeBall(b)
    }
  })

  spawnHeld()
  // Dựng sẵn shader của các chấm ngắm (đặt dưới đất) để lần vuốt đầu tiên không bị khựng.
  allDots.forEach((d) => {
    d.position.set(0, -5, 0)
    d.setEnabled(true)
  })
  // Đợi ảnh và shader sẵn sàng, nhưng không quá READY_TIMEOUT_MS (ảnh lỗi mạng thì scene không bao giờ "sẵn sàng").
  await Promise.race([scene.whenReadyAsync().catch(() => {}), new Promise((r) => window.setTimeout(r, READY_TIMEOUT_MS))])
  scene.render()
  showDots(null)

  engine.runRenderLoop(() => scene.render())
  const onResize = () => {
    engine.resize()
    fitFov()
  }
  window.addEventListener('resize', onResize)

  return {
    setEnabled: (on: boolean) => {
      enabled = on
      if (!on) {
        drag = null
        clearAim()
      } else if (!held) spawnHeld()
    },
    reset: () => {
      for (const b of [...balls]) removeBall(b)
      held = null
      spawnHeld()
    },
    destroy: () => {
      window.removeEventListener('resize', onResize)
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('pointercancel', onCancel)
      engine.stopRenderLoop()
      scene.dispose()
      engine.dispose()
    },
  }
}
