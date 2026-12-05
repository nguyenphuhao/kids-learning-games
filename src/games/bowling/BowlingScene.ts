// Cảnh bowling dựng bằng Babylon.js, vật lý Havok. Chỉ được tải khi mở trò "Lăn bóng bowling".
//   - Đường lăn ngoài vườn: bầu trời và ánh sáng lấy từ ảnh 360° chụp trời thật (IBL), mặt cỏ và đường lăn
//     vân gỗ dùng chất liệu PBR (ảnh Poly Haven, CC0, dùng chung với demo Babylon trong public/assets/demo-babylon/).
//   - Ki bowling: mặt tròn xoay (lathe) theo dáng ki thật, sơn trắng bóng có hai sọc đỏ ở cổ.
//   - Hai bên đường lăn có thanh chắn (như làn chơi cho trẻ em) nên bóng không rơi xuống rãnh.
//   - Ném hai bước, tự chạy: mũi tên trên đường lăn tự lắc qua lại, bé chạm để chốt hướng; rồi lực tự chạy lên
//     xuống (mũi tên dài ra ngắn lại, thanh lực ở BowlingGame đọc power()), bé chạm để chốt lực và bóng lăn.
//   - Lăn xong, đợi ki nằm yên rồi đếm số ki đổ trong lần lăn này và báo về (onResult). reset() xếp lại đủ 10 ki
//     (đầu frame mới); nextBall() dọn ki đã đổ, dựng lại các ki còn đứng ngay chỗ cũ (lần lăn thứ hai, như máy
//     xếp ki thật). Luật tính điểm 10 frame nằm ở scoring.ts.
//   - Tải nhanh: ảnh dùng bản thu nhỏ trong public/assets/bowling/ (trời dùng sky.env lọc sẵn), tải song song với file vật lý Havok (wasm);
//     ảnh nào lỗi hoặc chậm thì sau READY_TIMEOUT_MS vẫn vẽ cảnh, không đợi mãi.

import HavokPhysics from '@babylonjs/havok'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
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
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder'
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder'
import { CreateLathe } from '@babylonjs/core/Meshes/Builders/latheBuilder'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import { PhysicsShapeType } from '@babylonjs/core/Physics/v2/IPhysicsEnginePlugin'
import { PhysicsAggregate } from '@babylonjs/core/Physics/v2/physicsAggregate'
import '@babylonjs/core/Physics/joinedPhysicsEngineComponent'
// Các phần Babylon cần nạp trước (side effect) khi import từng file: tia chạm, vật liệu mặc định.
import '@babylonjs/core/Culling/ray'
import '@babylonjs/core/Materials/standardMaterial'
import { HavokPlugin } from '@babylonjs/core/Physics/v2/Plugins/havokPlugin'
import { Scene } from '@babylonjs/core/scene'
import { sfxPop } from '../../audio/sfx'
import { havokWasmUrl, loadHavokWasm } from './havokWasm'

const ASSETS = `${import.meta.env.BASE_URL}assets/bowling`
/** Đợi ảnh và shader tối đa chừng này rồi vẽ cảnh luôn (ảnh tải xong sau sẽ tự hiện). */
const READY_TIMEOUT_MS = 6000
const GRAVITY = new Vector3(0, -9.81, 0)

// Kích thước theo mét, gần với sân bowling thật nhưng đường lăn ngắn hơn (khoảng 8 m thay vì 18 m).
const LANE_W = 1.06
const LANE_START = -2.2 // đầu đường (chỗ đứng)
const HEAD_Z = 8 // ki đầu
const PIN_SPACING = 0.3048
const ROW_DZ = 0.264
const DECK_END = HEAD_Z + 3 * ROW_DZ + 0.55 // hết sàn đặt ki
const BACK_Z = DECK_END + 0.9 // vách sau
const BALL_R = 0.12 // to hơn bóng thật (0,109 m) một chút cho dễ trúng
const BALL_START = new Vector3(0, BALL_R + 0.002, 0.2)
const MAX_AIM = 0.075 // góc lệch tối đa (radian)
const AIM_PERIOD = 2.6 // giây cho mũi tên lắc một vòng (trái → phải → trái)
const POWER_PERIOD = 1.8 // giây cho lực chạy một vòng (yếu → mạnh → yếu)
const MIN_SPEED = 4.5 // m/s khi lực 0
const MAX_SPEED = 9.5 // m/s khi lực đầy

export type BowlingHandle = {
  /** Xếp lại đủ 10 ki, đặt bóng về chỗ, cho phép lăn tiếp. */
  reset: () => void
  /** Lần lăn tiếp trong cùng frame: dọn ki đã đổ, dựng lại ki còn đứng, đặt bóng về chỗ. */
  nextBall: () => void
  /** Cho phép hoặc chặn lăn bóng (ví dụ khi đang hiện màn hình hoàn thành). */
  setEnabled: (on: boolean) => void
  /** Lực đang chạy (0–1) ở bước chọn lực, để vẽ thanh lực. */
  power: () => number
  destroy: () => void
}

export type BowlingEvents = {
  /** Bóng vừa được lăn đi. */
  onRoll: () => void
  /** Đổi bước ném: 'aim' mũi tên đang lắc (chạm để chốt hướng), 'power' lực đang chạy (chạm để ném). */
  onAimStep?: (step: 'aim' | 'power') => void
  /** Ki đã nằm yên: số ki đổ trong lần lăn này (0 tới số ki đang đứng). */
  onResult: (down: number) => void
  /** Bước đang làm khi dựng cảnh, để màn hình chờ hiện tiến độ: đợi vật lý (wasm), rồi dựng cảnh, ảnh, shader. */
  onStage?: (stage: 'physics' | 'scene') => void
}

// Dáng ki (bán kính, độ cao), theo số đo ki thật: cao 38,1 cm, bụng to nhất 12,1 cm ở độ cao 11,4 cm.
const PIN_PROFILE: [number, number][] = [
  [0, 0],
  [0.026, 0],
  [0.036, 0.015],
  [0.047, 0.04],
  [0.056, 0.075],
  [0.0605, 0.114],
  [0.058, 0.15],
  [0.05, 0.185],
  [0.036, 0.22],
  [0.025, 0.25],
  [0.0225, 0.265],
  [0.024, 0.285],
  [0.029, 0.31],
  [0.032, 0.335],
  [0.03, 0.355],
  [0.022, 0.372],
  [0.01, 0.38],
  [0, 0.381],
]
// Hai sọc đỏ ở cổ ki (khoảng độ cao).
const PIN_STRIPES: [number, number][] = [
  [0.247, 0.259],
  [0.27, 0.282],
]

/** Làm mịn dáng ki: chèn điểm theo đường cong Catmull-Rom để mặt ki tròn trịa và sọc có mép gọn. */
function smoothProfile(points: [number, number][], steps: number): Vector3[] {
  const out: Vector3[] = []
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)]
    const p1 = points[i]
    const p2 = points[i + 1]
    const p3 = points[Math.min(points.length - 1, i + 2)]
    for (let s = 0; s < steps; s++) {
      const t = s / steps
      const t2 = t * t
      const t3 = t2 * t
      const f = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3)
      out.push(new Vector3(Math.max(0, f(p0[0], p1[0], p2[0], p3[0])), f(p0[1], p1[1], p2[1], p3[1]), 0))
    }
  }
  const last = points[points.length - 1]
  out.push(new Vector3(last[0], last[1], 0))
  return out
}

export async function createBowling(canvas: HTMLCanvasElement, events: BowlingEvents): Promise<BowlingHandle> {
  // Mất WebGL giữa chừng (iPhone, iPad thiếu bộ nhớ đồ hoạ…) thì Babylon tự dựng lại khi trình duyệt trả WebGL,
  // nên không coi là lỗi. Lỗi thật khi dựng cảnh thì giải phóng WebGL rồi báo ra để trò hiện nút "Thử lại".
  const engine = new Engine(canvas, true, { stencil: false, preserveDrawingBuffer: false }, false)
  try {
    return await buildScene(engine, canvas, events)
  } catch (e) {
    engine.dispose()
    throw e
  }
}

/** Khởi tạo Havok: dùng file wasm BowlingGame đã tải trước; lỗi thì để Havok tự tải như cách cũ. */
function initHavok() {
  return loadHavokWasm()
    .then((wasmBinary) => HavokPhysics({ wasmBinary }))
    .catch((e) => {
      console.warn('Bowling: Havok từ wasm tải trước lỗi, thử tải lại', e)
      return HavokPhysics({ locateFile: () => havokWasmUrl })
    })
}

async function buildScene(engine: Engine, canvas: HTMLCanvasElement, events: BowlingEvents): Promise<BowlingHandle> {
  // File vật lý (wasm, nặng nhất) đã được BowlingGame bắt đầu tải; khởi tạo song song với ảnh bên dưới.
  const havokReady = initHavok()
  // Nét trên màn hình sắc nét nhưng không quá nặng: tối đa 2 điểm ảnh thật cho mỗi điểm CSS.
  engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, 2))

  const scene = new Scene(engine)
  scene.clearColor = new Color4(0.75, 0.85, 0.95, 1)

  // Ánh sáng ảnh trời thật (IBL) và màu kiểu phim (ACES).
  // Ánh sáng trời dùng file .env đã lọc sẵn (tạo từ ảnh .hdr bằng Babylon trên máy tính), không bắt máy lọc ảnh
  // số thực lúc mở trò: iPad lọc không xong thì mọi vật liệu PBR không bao giờ "sẵn sàng", cảnh chỉ còn màu nền xanh.
  scene.environmentTexture = CubeTexture.CreateFromPrefilteredData(`${ASSETS}/sky.env`, scene)
  scene.environmentIntensity = 0.85
  const ip = scene.imageProcessingConfiguration
  ip.toneMappingEnabled = true
  ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES
  ip.exposure = 1.1
  ip.contrast = 1.12

  const dome = new PhotoDome('sky', `${ASSETS}/sky.jpg`, { resolution: 32, size: 400 }, scene)
  dome.mesh.applyFog = false
  dome.mesh.isPickable = false
  // Xoay bầu trời để phía có nắng nằm sau lưng người chơi, phía trước là trời xanh.
  dome.mesh.rotation.y = Math.PI * 0.9

  scene.fogMode = Scene.FOGMODE_EXP2
  scene.fogDensity = 0.008
  scene.fogColor = new Color3(0.8, 0.86, 0.93)

  // Camera đứng sau bóng, nhìn dọc đường lăn; khi bóng lăn thì đi theo bóng.
  const camera = new FreeCamera('cam', new Vector3(0, 0.9, -2.3), scene)
  camera.minZ = 0.05
  camera.inputs.clear()
  const camHome = { y: 0.9, z: -2.3 }
  const camLook = new Vector3(0, 0.05, 6)
  camera.setTarget(camLook)
  const fitFov = () => {
    // Màn hình dọc: mở rộng góc nhìn để thấy đủ đường lăn và ki.
    const aspect = engine.getRenderWidth() / engine.getRenderHeight()
    camera.fov = aspect < 1 ? Math.min(1.1, 0.62 / Math.max(aspect, 0.45)) : 0.62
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

  // Không dùng DefaultRenderingPipeline (HDR, loá sáng, FXAA): nó tạo nhiều ảnh toàn màn hình rất tốn bộ nhớ đồ hoạ,
  // làm iPad mất WebGL ngay lúc mở trò, rồi bộ làm mờ của nó lỗi ("e.toFixed"). Màu kiểu phim (ACES) ở trên vẫn
  // áp trong shader của vật liệu; khử răng cưa dùng sẵn của canvas (Engine tạo với antialias).

  const pbrTex = (name: string, u: number, v: number) => {
    const load = (part: string) => {
      const t = new Texture(`${ASSETS}/${name}-${part}.jpg`, scene)
      t.uScale = u
      t.vScale = v
      return t
    }
    return { color: load('color'), normal: load('normal'), arm: load('arm') }
  }
  const pbr = (name: string, tex: ReturnType<typeof pbrTex>) => {
    const m = new PBRMaterial(name, scene)
    m.albedoTexture = tex.color
    m.bumpTexture = tex.normal
    m.metallicTexture = tex.arm
    m.useAmbientOcclusionFromMetallicTextureRed = true
    m.useRoughnessFromMetallicTextureGreen = true
    m.useMetallnessFromMetallicTextureBlue = true
    m.metallic = 1
    m.roughness = 1
    return m
  }

  // Tạo hết ảnh chất liệu trước để trình duyệt tải song song với wasm, rồi mới đợi vật lý.
  const grassTex = pbrTex('grass', 70, 70)
  const laneTex = pbrTex('wood', 1.2, 10)
  const darkWoodTex = pbrTex('wood', 2, 1)
  events.onStage?.('physics')
  const havok = await havokReady
  events.onStage?.('scene')
  scene.enablePhysics(GRAVITY, new HavokPlugin(true, havok))

  // Mặt cỏ quanh đường lăn.
  const grass = pbr('grass', grassTex)
  grass.albedoColor = new Color3(1, 1.05, 0.9)
  const ground = CreateGround('ground', { width: 400, height: 400, subdivisions: 2 }, scene)
  ground.position.y = -0.12
  ground.material = grass
  ground.receiveShadows = true
  ground.isPickable = false
  new PhysicsAggregate(ground, PhysicsShapeType.BOX, { mass: 0, friction: 0.9, restitution: 0.2 }, scene)

  // Đường lăn gỗ đánh bóng (lớp phủ bóng như sàn bowling thật).
  const laneLen = DECK_END - LANE_START
  const lane = CreateBox('lane', { width: LANE_W, height: 0.12, depth: laneLen }, scene)
  lane.position.set(0, -0.06, LANE_START + laneLen / 2)
  const laneMat = pbr('laneWood', laneTex)
  laneMat.roughness = 0.6
  laneMat.albedoColor = new Color3(0.92, 0.66, 0.4)
  laneMat.clearCoat.isEnabled = true
  laneMat.clearCoat.intensity = 0.45
  laneMat.clearCoat.roughness = 0.12
  lane.material = laneMat
  lane.receiveShadows = true
  lane.isPickable = false
  new PhysicsAggregate(lane, PhysicsShapeType.BOX, { mass: 0, friction: 0.08, restitution: 0.05 }, scene)

  // Vạch phạm lỗi, chấm và mũi tên ngắm vẽ lên một lớp trong suốt phủ trên mặt gỗ.
  {
    const texW = 256
    const texH = 2048
    const decal = new DynamicTexture('laneDecal', { width: texW, height: texH }, scene, true)
    decal.hasAlpha = true
    const ctx = decal.getContext() as CanvasRenderingContext2D
    ctx.clearRect(0, 0, texW, texH)
    // Ảnh vẽ từ đầu đường (dưới cùng ảnh) tới hết sàn đặt ki (trên cùng ảnh).
    const zToY = (z: number) => texH - ((z - LANE_START) / laneLen) * texH
    const xToX = (x: number) => (x / LANE_W + 0.5) * texW
    ctx.fillStyle = 'rgba(25, 25, 40, 0.85)'
    ctx.fillRect(0, zToY(0) - 3, texW, 6) // vạch phạm lỗi
    // Chấm ngắm trước vạch.
    ctx.fillStyle = 'rgba(40, 40, 60, 0.75)'
    for (const x of [-0.39, -0.26, -0.13, 0, 0.13, 0.26, 0.39]) {
      ctx.beginPath()
      ctx.arc(xToX(x), zToY(-0.9), 4, 0, Math.PI * 2)
      ctx.fill()
    }
    // Bảy mũi tên ngắm, xếp hình chữ V.
    const arrows = [-0.39, -0.26, -0.13, 0, 0.13, 0.26, 0.39]
    arrows.forEach((x, i) => {
      const z = 3.4 + Math.abs(i - 3) * 0.25
      const cx = xToX(x)
      const cy = zToY(z)
      ctx.fillStyle = i === 3 ? 'rgba(220, 50, 40, 0.9)' : 'rgba(40, 40, 60, 0.8)'
      ctx.beginPath()
      ctx.moveTo(cx, cy - 26)
      ctx.lineTo(cx + 7, cy + 14)
      ctx.lineTo(cx - 7, cy + 14)
      ctx.closePath()
      ctx.fill()
    })
    // Chấm đặt ki.
    ctx.fillStyle = 'rgba(30, 30, 45, 0.55)'
    for (let row = 0; row < 4; row++) {
      for (let i = 0; i <= row; i++) {
        ctx.beginPath()
        ctx.arc(xToX((i - row / 2) * PIN_SPACING), zToY(HEAD_Z + row * ROW_DZ), 6, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    decal.update()
    const decalMesh = CreateGround('laneDecal', { width: LANE_W, height: laneLen }, scene)
    decalMesh.position.set(0, 0.0015, LANE_START + laneLen / 2)
    const dm = new PBRMaterial('laneDecal', scene)
    dm.albedoTexture = decal
    dm.useAlphaFromAlbedoTexture = true
    dm.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHABLEND
    dm.metallic = 0
    dm.roughness = 0.4
    decalMesh.material = dm
    decalMesh.receiveShadows = true
    decalMesh.isPickable = false
  }

  // Thanh chắn hai bên (mềm, sơn nhiều màu như làn chơi cho trẻ em).
  const bumperColors = [new Color3(0.85, 0.12, 0.1), new Color3(0.95, 0.6, 0.02), new Color3(0.08, 0.35, 0.85), new Color3(0.12, 0.6, 0.18)]
  const bumperMats = bumperColors.map((c, i) => {
    const m = new PBRMaterial(`bumper${i}`, scene)
    m.albedoColor = c
    m.metallic = 0
    m.roughness = 0.6
    return m
  })
  const segLen = 1
  const segCount = Math.ceil((DECK_END - LANE_START) / segLen)
  for (const side of [-1, 1]) {
    for (let i = 0; i < segCount; i++) {
      const z0 = LANE_START + i * segLen
      const len = Math.min(segLen, DECK_END - z0)
      const seg = CreateBox(`bumper${side}-${i}`, { width: 0.09, height: 0.13, depth: len - 0.01 }, scene)
      seg.position.set(side * (LANE_W / 2 + 0.045), 0.065, z0 + len / 2)
      seg.material = bumperMats[i % bumperMats.length]
      seg.isPickable = false
      shadows.addShadowCaster(seg)
      seg.receiveShadows = true
      new PhysicsAggregate(seg, PhysicsShapeType.BOX, { mass: 0, friction: 0.1, restitution: 0.55 }, scene)
    }
  }

  // Vách sau và hai vách bên chỗ đặt ki (gỗ sơn tối) để ki không văng ra cỏ.
  const darkWood = pbr('darkWood', darkWoodTex)
  darkWood.albedoColor = new Color3(0.35, 0.22, 0.16)
  darkWood.roughness = 0.8
  const pitFloor = CreateBox('pit', { width: LANE_W + 0.6, height: 0.1, depth: BACK_Z - DECK_END }, scene)
  pitFloor.position.set(0, -0.2, (DECK_END + BACK_Z) / 2)
  pitFloor.material = darkWood
  pitFloor.isPickable = false
  pitFloor.receiveShadows = true
  new PhysicsAggregate(pitFloor, PhysicsShapeType.BOX, { mass: 0, friction: 0.8, restitution: 0.1 }, scene)
  const back = CreateBox('back', { width: LANE_W + 0.8, height: 1.1, depth: 0.12 }, scene)
  back.position.set(0, 0.35, BACK_Z)
  back.material = darkWood
  back.isPickable = false
  back.receiveShadows = true
  new PhysicsAggregate(back, PhysicsShapeType.BOX, { mass: 0, friction: 0.5, restitution: 0.15 }, scene)
  for (const side of [-1, 1]) {
    const wallLen = BACK_Z - (HEAD_Z - 0.6)
    const wall = CreateBox(`kick${side}`, { width: 0.1, height: 0.75, depth: wallLen }, scene)
    wall.position.set(side * (LANE_W / 2 + 0.15), 0.17, (HEAD_Z - 0.6 + BACK_Z) / 2)
    wall.material = darkWood
    wall.isPickable = false
    wall.receiveShadows = true
    shadows.addShadowCaster(wall)
    new PhysicsAggregate(wall, PhysicsShapeType.BOX, { mass: 0, friction: 0.4, restitution: 0.3 }, scene)
  }
  // Tấm diềm phía trên chỗ đặt ki: sơn sọc màu và ngôi sao cho vui mắt.
  {
    const tex = new DynamicTexture('mask', { width: 1024, height: 256 }, scene, true)
    const ctx = tex.getContext() as CanvasRenderingContext2D
    const cols = ['#e53935', '#fdd835', '#1e88e5', '#43a047', '#8e24aa', '#fb8c00']
    cols.forEach((c, i) => {
      ctx.fillStyle = c
      ctx.fillRect((i * 1024) / cols.length, 0, 1024 / cols.length + 1, 256)
    })
    ctx.fillStyle = '#ffffff'
    const star = (cx: number, cy: number, r: number) => {
      ctx.beginPath()
      for (let k = 0; k < 10; k++) {
        const a = -Math.PI / 2 + (k * Math.PI) / 5
        const rr = k % 2 === 0 ? r : r * 0.45
        ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr)
      }
      ctx.closePath()
      ctx.fill()
    }
    cols.forEach((_, i) => star(((i + 0.5) * 1024) / cols.length, 128, 62))
    tex.update()
    const mask = CreateBox('maskPanel', { width: LANE_W + 0.8, height: 0.42, depth: 0.08 }, scene)
    mask.position.set(0, 1.12, HEAD_Z + 0.55)
    const mm = new PBRMaterial('mask', scene)
    mm.albedoTexture = tex
    mm.metallic = 0
    mm.roughness = 0.5
    mask.material = mm
    mask.isPickable = false
    shadows.addShadowCaster(mask)
    for (const side of [-1, 1]) {
      const post = CreateBox(`post${side}`, { width: 0.1, height: 1.4, depth: 0.1 }, scene)
      post.position.set(side * (LANE_W / 2 + 0.35), 0.58, HEAD_Z + 0.55)
      post.material = darkWood
      post.isPickable = false
      shadows.addShadowCaster(post)
    }
  }

  // Ki: trắng bóng, hai sọc đỏ ở cổ (màu đỉnh).
  const pinShape = smoothProfile(PIN_PROFILE, 6)
  const pinTemplate = CreateLathe('pinTemplate', { shape: pinShape, tessellation: 40, cap: 0 }, scene)
  {
    const pos = pinTemplate.getVerticesData(VertexBuffer.PositionKind)!
    const colors: number[] = []
    for (let i = 0; i < pos.length; i += 3) {
      const y = pos[i + 1]
      const red = PIN_STRIPES.some(([a, b]) => y >= a && y <= b)
      if (red) colors.push(0.85, 0.08, 0.08, 1)
      else colors.push(1, 1, 1, 1)
    }
    pinTemplate.setVerticesData(VertexBuffer.ColorKind, colors)
  }
  pinTemplate.setEnabled(false)
  // Khối va chạm của ki: cùng dáng nhưng ít đỉnh (khối lồi dựng từ lưới dày đặc làm ki tự đổ).
  const pinHull = CreateLathe('pinHull', { shape: PIN_PROFILE.map(([r, y]) => new Vector3(r, y, 0)), tessellation: 12, cap: 0 }, scene)
  pinHull.setEnabled(false)
  const pinMat = new PBRMaterial('pin', scene)
  pinMat.albedoColor = new Color3(0.95, 0.95, 0.93)
  pinMat.metallic = 0
  pinMat.roughness = 0.3
  pinMat.clearCoat.isEnabled = true
  pinMat.clearCoat.intensity = 1
  pinMat.clearCoat.roughness = 0.05
  pinTemplate.material = pinMat

  // Âm thanh ki va nhau (giới hạn nhịp để không ồn).
  let lastKnock = 0
  const knock = () => {
    const now = performance.now()
    if (now - lastKnock < 70) return
    lastKnock = now
    sfxPop()
  }

  type Pin = { mesh: Mesh; agg: PhysicsAggregate; home: Vector3; index: number }
  let pins: Pin[] = []
  /** Dựng ki ở các chỗ `standing` (theo thứ tự 0–9 từ ki đầu); bỏ trống thì đủ 10 ki. */
  const rackPins = (standing?: number[]) => {
    pins.forEach((p) => {
      p.agg.dispose()
      p.mesh.dispose()
    })
    pins = []
    let index = -1
    for (let row = 0; row < 4; row++) {
      for (let i = 0; i <= row; i++) {
        index++
        if (standing && !standing.includes(index)) continue
        const mesh = pinTemplate.clone(`pin${index}`)
        mesh.setEnabled(true)
        mesh.position.set((i - row / 2) * PIN_SPACING, 0.001, HEAD_Z + row * ROW_DZ)
        mesh.isPickable = false
        shadows.addShadowCaster(mesh)
        mesh.receiveShadows = true
        const agg = new PhysicsAggregate(mesh, PhysicsShapeType.CONVEX_HULL, { mass: 1.5, friction: 0.45, restitution: 0.45, mesh: pinHull }, scene)
        agg.body.setCollisionCallbackEnabled(true)
        agg.body.getCollisionObservable().add((ev) => {
          if (ev.impulse > 0.5) knock()
        })
        pins.push({ mesh, agg, home: mesh.position.clone(), index })
      }
    }
  }

  // Bóng bowling: nhựa bóng vân xoáy, ba lỗ ngón tay.
  const ballTex = new DynamicTexture('ballTex', { width: 1024, height: 512 }, scene, true)
  {
    const ctx = ballTex.getContext() as CanvasRenderingContext2D
    const grad = ctx.createLinearGradient(0, 0, 1024, 512)
    grad.addColorStop(0, '#1e3cc8')
    grad.addColorStop(0.5, '#7b2fd0')
    grad.addColorStop(1, '#1e88e5')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 1024, 512)
    // Vân xoáy nhẹ.
    let seed = 7
    const rnd = () => {
      seed = (seed * 16807) % 2147483647
      return seed / 2147483647
    }
    ctx.lineCap = 'round'
    for (let k = 0; k < 70; k++) {
      ctx.strokeStyle = ['rgba(255,255,255,0.18)', 'rgba(255,105,180,0.28)', 'rgba(120,220,255,0.3)'][k % 3]
      ctx.lineWidth = 4 + rnd() * 14
      ctx.beginPath()
      const x = rnd() * 1024
      const y = 60 + rnd() * 392
      ctx.moveTo(x, y)
      ctx.bezierCurveTo(x + 80 - rnd() * 160, y + 60 - rnd() * 120, x + 160 - rnd() * 320, y + 80 - rnd() * 160, x + 220 - rnd() * 440, y + 40 - rnd() * 80)
      ctx.stroke()
    }
    // Ba lỗ ngón tay (vẽ tối, có viền sáng).
    const hole = (x: number, y: number, r: number) => {
      ctx.fillStyle = '#0b0b18'
      ctx.beginPath()
      ctx.ellipse(x, y, r, r * 1.9, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'
      ctx.lineWidth = 3
      ctx.stroke()
    }
    hole(500, 120, 13)
    hole(540, 120, 13)
    hole(520, 175, 15)
    ballTex.update()
  }
  const ballMat = new PBRMaterial('ball', scene)
  ballMat.albedoTexture = ballTex
  ballMat.metallic = 0
  ballMat.roughness = 0.3
  ballMat.clearCoat.isEnabled = true
  ballMat.clearCoat.intensity = 1
  ballMat.clearCoat.roughness = 0.04

  let ball: { mesh: Mesh; agg: PhysicsAggregate } | null = null
  const placeBall = () => {
    if (ball) {
      ball.agg.dispose()
      ball.mesh.dispose()
    }
    const mesh = CreateSphere('ball', { diameter: BALL_R * 2, segments: 32 }, scene)
    mesh.position.copyFrom(BALL_START)
    mesh.rotation.set(-0.5, 0.3, 0)
    mesh.material = ballMat
    mesh.isPickable = false
    shadows.addShadowCaster(mesh)
    const agg = new PhysicsAggregate(mesh, PhysicsShapeType.SPHERE, { mass: 6, friction: 0.15, restitution: 0.1 }, scene)
    agg.body.setLinearDamping(0.02)
    agg.body.setAngularDamping(0.05)
    ball = { mesh, agg }
  }

  // Mũi tên chỉ hướng lăn, nằm trên đường lăn trước bóng.
  const arrowTex = new DynamicTexture('arrowTex', { width: 128, height: 512 }, scene, true)
  arrowTex.hasAlpha = true
  {
    const ctx = arrowTex.getContext() as CanvasRenderingContext2D
    ctx.clearRect(0, 0, 128, 512)
    const grad = ctx.createLinearGradient(0, 512, 0, 0)
    grad.addColorStop(0, 'rgba(255, 213, 79, 0)')
    grad.addColorStop(0.35, 'rgba(255, 213, 79, 0.85)')
    grad.addColorStop(1, 'rgba(255, 152, 0, 1)')
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.moveTo(64, 0)
    ctx.lineTo(124, 120)
    ctx.lineTo(84, 120)
    ctx.lineTo(84, 512)
    ctx.lineTo(44, 512)
    ctx.lineTo(44, 120)
    ctx.lineTo(4, 120)
    ctx.closePath()
    ctx.fill()
    arrowTex.update()
  }
  const arrowLen = 1.6
  const arrow = CreateGround('aim', { width: 0.32, height: arrowLen }, scene)
  // Gốc mũi tên đặt ngay trước bóng: dời hình theo trục z để xoay quanh gốc.
  arrow.setPivotPoint(new Vector3(0, 0, -arrowLen / 2))
  arrow.position.set(0, 0.004, BALL_START.z + BALL_R + 0.1 + arrowLen / 2)
  const am = new PBRMaterial('aim', scene)
  am.albedoTexture = arrowTex
  am.useAlphaFromAlbedoTexture = true
  am.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHABLEND
  am.emissiveColor = new Color3(0.9, 0.6, 0.1)
  am.metallic = 0
  am.roughness = 0.6
  arrow.material = am
  arrow.isPickable = false

  // Trạng thái lượt lăn.
  let enabled = true
  let phase: 'ready' | 'rolling' | 'settling' | 'done' = 'ready'
  let rollStart = 0
  let settleStart = 0
  let aim = 0
  arrow.rotation.y = aim

  const roll = (angle: number, speed: number) => {
    if (!ball || phase !== 'ready' || !enabled) return
    phase = 'rolling'
    rollStart = performance.now()
    arrow.setEnabled(false)
    arrow.scaling.z = 1
    const dir = new Vector3(Math.sin(angle), 0, Math.cos(angle))
    ball.agg.body.setLinearVelocity(dir.scale(speed))
    // Bóng lăn (không trượt): quay quanh trục nằm ngang vuông góc với hướng lăn.
    ball.agg.body.setAngularVelocity(new Vector3(dir.z, 0, -dir.x).scale(speed / BALL_R))
    events.onRoll()
  }

  // Ném hai bước: chạm lần đầu chốt hướng (mũi tên đang lắc), chạm lần hai chốt lực (đang chạy) và lăn bóng.
  // Chỉ tính là chạm khi ngón tay không kéo xa (kéo, vuốt thì bỏ qua).
  let aimStep: 'aim' | 'power' = 'aim'
  let aimT = 0
  let powerT = 0
  let power = 0
  let down: { id: number; x: number; y: number } | null = null
  const setAimStep = (step: 'aim' | 'power') => {
    aimStep = step
    if (step === 'aim') aimT = 0
    else powerT = 0
    events.onAimStep?.(step)
  }
  const onDown = (e: PointerEvent) => {
    if (phase !== 'ready' || !enabled || down) return
    down = { id: e.pointerId, x: e.clientX, y: e.clientY }
  }
  const onUp = (e: PointerEvent) => {
    if (!down || e.pointerId !== down.id) return
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y)
    down = null
    if (moved > 30 || phase !== 'ready' || !enabled) return
    if (aimStep === 'aim') setAimStep('power')
    else roll(aim, MIN_SPEED + power * (MAX_SPEED - MIN_SPEED))
  }
  const onCancel = () => {
    down = null
  }
  canvas.addEventListener('pointerdown', onDown)
  canvas.addEventListener('pointerup', onUp)
  canvas.addEventListener('pointercancel', onCancel)

  const isDown = (p: Pin) => {
    const m = p.mesh
    const up = Vector3.TransformNormal(Vector3.Up(), m.getWorldMatrix())
    const moved = Math.hypot(m.position.x - p.home.x, m.position.z - p.home.z)
    return up.y < 0.85 || moved > 0.15 || m.position.y < -0.05
  }
  const countDown = () => pins.filter(isDown).length

  const pinsResting = () =>
    pins.every((p) => p.agg.body.getLinearVelocity().length() < 0.05 && p.agg.body.getAngularVelocity().length() < 0.3)

  // Theo dõi lượt lăn và di chuyển camera mỗi khung hình.
  const camPos = camera.position.clone()
  const camTarget = camLook.clone()
  scene.onBeforeRenderObservable.add(() => {
    const dt = Math.min(0.05, engine.getDeltaTime() / 1000)
    const now = performance.now()
    let wantZ = camHome.z
    let wantY = camHome.y
    const wantTarget = camLook.clone()
    if (ball && (phase === 'rolling' || phase === 'settling')) {
      const bp = ball.mesh.position
      wantZ = Math.min(bp.z - 1.7, HEAD_Z - 3.4)
      wantY = phase === 'settling' ? 0.95 : 0.7
      wantTarget.set(bp.x * 0.3, 0.12, Math.max(camLook.z, Math.min(HEAD_Z + 0.4, bp.z + 6)))
    } else if (phase === 'done') {
      wantZ = HEAD_Z - 3.4
      wantY = 0.95
      wantTarget.set(0, 0.12, HEAD_Z + 0.4)
    }
    const k = 1 - Math.exp(-dt * 3.2)
    camPos.x += (0 - camPos.x) * k
    camPos.y += (wantY - camPos.y) * k
    camPos.z += (wantZ - camPos.z) * k
    camTarget.x += (wantTarget.x - camTarget.x) * k
    camTarget.y += (wantTarget.y - camTarget.y) * k
    camTarget.z += (wantTarget.z - camTarget.z) * k
    camera.position.copyFrom(camPos)
    camera.setTarget(camTarget)

    // Bước ném: mũi tên lắc qua lại (chọn hướng), rồi dài ra ngắn lại theo lực (chọn lực).
    if (phase === 'ready' && enabled) {
      if (aimStep === 'aim') {
        aimT += dt
        aim = MAX_AIM * Math.sin((aimT / AIM_PERIOD) * Math.PI * 2)
        arrow.rotation.y = aim
      } else {
        powerT += dt
        const u = (powerT / POWER_PERIOD) % 1
        power = u < 0.5 ? u * 2 : 2 - u * 2
        arrow.scaling.z = 0.45 + power * 0.9
      }
    }

    if (!ball) return
    const bp = ball.mesh.position
    if (phase === 'rolling') {
      const elapsed = now - rollStart
      const slow = ball.agg.body.getLinearVelocity().length() < 0.25
      if (elapsed > 600 && (bp.z > DECK_END || bp.y < -0.1 || slow || elapsed > 7000)) {
        phase = 'settling'
        settleStart = now
      }
    } else if (phase === 'settling') {
      const t = now - settleStart
      if ((t > 1200 && pinsResting()) || t > 4000) {
        phase = 'done'
        events.onResult(countDown())
      }
    }
  })

  rackPins()
  placeBall()
  // Đợi ảnh và shader sẵn sàng, nhưng không quá READY_TIMEOUT_MS (ảnh lỗi mạng thì scene không bao giờ "sẵn sàng").
  await Promise.race([scene.whenReadyAsync().catch(() => {}), new Promise((r) => window.setTimeout(r, READY_TIMEOUT_MS))])

  engine.runRenderLoop(() => scene.render())
  const onResize = () => {
    engine.resize()
    fitFov()
  }
  window.addEventListener('resize', onResize)

  const ready = () => {
    placeBall()
    aim = 0
    power = 0
    arrow.rotation.y = 0
    arrow.scaling.z = 1
    arrow.setEnabled(true)
    phase = 'ready'
    setAimStep('aim')
  }

  return {
    reset: () => {
      rackPins()
      ready()
    },
    nextBall: () => {
      rackPins(pins.filter((p) => !isDown(p)).map((p) => p.index))
      ready()
    },
    setEnabled: (on: boolean) => {
      enabled = on
    },
    power: () => (aimStep === 'power' && phase === 'ready' ? power : 0),
    destroy: () => {
      window.removeEventListener('resize', onResize)
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('pointercancel', onCancel)
      engine.stopRenderLoop()
      scene.dispose()
      engine.dispose()
    },
  }
}
