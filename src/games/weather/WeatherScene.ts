// Cảnh 3D (Babylon.js) của trò "Thời tiết vui": phong cảnh tự nhiên, mềm mại — bầu trời chuyển màu, biển có sóng,
// bãi cát, đồi cỏ có hồ, sông nhỏ, cây, hoa, dãy núi phía sau. Chỉ tải khi mở trò.
//
// Không có nút: bé chạm thẳng vào vật để thấy hiện tượng.
//   - Mặt trời: bật/tắt nắng. Có nắng và trời ấm thì nước biển bốc hơi (hạt trắng bay lên).
//   - Biển: có nắng thì bốc thêm một chùm hơi nước ngay chỗ chạm.
//   - Hơi nước lên cao gom lại thành mây; mây càng nhiều nước càng to và càng xám.
//   - Mây: đủ to thì mưa (trời lạnh thì thành tuyết); mây đen thật đầy thì sấm chớp rồi mưa.
//     Mây đầy nước quá thì tự đổ mưa.
//   - Cây: bật/tắt gió (cây nghiêng, mây bay sang phải; mây gặp núi thì lên cao, lạnh đi, đổ mưa).
//     Có gió thì các vệt gió trắng mờ (đường lượn sóng, có cái cuộn xoáy ở đuôi) bay từ biển vào đất liền.
//   - Núi: trời lạnh / ấm. Lạnh thì mưa thành tuyết, tuyết phủ trắng núi và đất; ấm có nắng thì tuyết tan.
//   - Hoa, hồ: nảy nhẹ và nghe một câu giải thích.
//   - Thành phố nhỏ bên phải (nhà cao tầng, nhà mái dốc, đường có xe chạy, người đi bộ): chạm vào nhà thì bật/tắt
//     đèn. Trời mưa thì đường ướt, người mở ô; tuyết thì mái nhà phủ trắng.
//   - Bến cảng: cầu tàu gỗ, tàu cá, thuyền buồm, hải đăng. Chạm tàu cá: kéo còi, ra khơi thả lưới, về bến dỡ
//     thùng cá. Chạm thuyền buồm: giương buồm đi một vòng (có gió chạy nhanh, buồm căng). Có bão thì tàu về bến.
//     Chạm hải đăng: đèn quét sáng; ban đêm hải đăng tự quét.
//   - Ngày – đêm: bắt đầu ở một buổi ngẫu nhiên, trời tự chuyển; chạm mặt trời tua tới đêm, chạm trăng tua tới sáng.
//     Đêm có trăng, sao, phố tự lên đèn.
//   - Thú rừng (hươu, thỏ, cáo, gấu, chim) đi lại trong rừng, chim bay. Mưa / tuyết thì thú chạy vào trú dưới
//     gốc cây, chim đậu trên ngọn cây; trời lạnh có tuyết thì gấu về hang ở chân núi; tạnh thì ra chơi lại.
//     Chạm vào con nào thì con đó nhảy lên và nghe một câu về cách con vật sống.
//   - Khi có mây mưa, một lớp mây xám phủ rộng trên đất liền và mưa (tuyết) rơi khắp rừng, đồi và thành phố.
//   - Mưa làm hồ dâng lên, hoa lớn lên, nước theo sông chảy ra biển. Mưa có nắng thì có cầu vồng.
// Vật nào chạm vào cũng có vòng sáng lan ra và nảy nhẹ. Bàn tay nhỏ gợi ý vật nên chạm tiếp khi bé chờ lâu.
// Vuốt trên cảnh để xoay máy quay quanh cảnh (trái/phải tới 75°, lên/xuống 3°–45°); chạm nhẹ là chạm vật.
// Chụm / mở hai ngón tay (máy tính: lăn chuột) để zoom: phóng tới tầm mắt người đứng trên đồi cỏ, nhìn ngang ra
// biển, núi, thành phố; ở tầm mắt vuốt để quay đầu nhìn quanh (cả phía sau) và ngước lên thấy mây, mưa quanh mình.
// Cảnh báo sự kiện cho React (onEvent) để hiện chữ và đọc lời giải thích.
//
// Ghi chú kỹ thuật (Babylon.js):
//   - Cảnh dùng hệ toạ độ tay phải (scene.useRightHandedSystem) để toạ độ, góc quay giống bản vẽ ban đầu:
//     y hướng lên, biển ở bên trái (x âm), núi phía sau (z âm), máy quay nhìn từ z dương.
//   - Màu viết bằng mã hex sRGB, đổi sang không gian tuyến tính cho vật liệu PBR (lin()).
//   - Mỗi khối dùng chung một Geometry (như BufferGeometry dùng chung), mỗi vật một Mesh.
//   - Hơi nước, tuyết, sao, tia nước cá voi: tấm vuông luôn quay về máy quay, vẽ bằng shader riêng (dots).
//     Mưa: một LinesMesh nhiều đoạn thẳng, cập nhật vị trí mỗi khung hình.
//   - Cho cảnh trông thật hơn mà vẫn nhẹ (khoảng 0,75 MB ảnh trong public/assets/weather/, Poly Haven, CC0):
//     ánh sáng từ ảnh trời HDR thu nhỏ, lọc sẵn thành sky-light.env (IBL, độ sáng theo giờ trong ngày; nền trời vẫn tự vẽ để đổi thời tiết),
//     ảnh chất liệu chụp thật phủ lên mặt đất (cỏ, cát, đá theo vùng) và mặt đường (terrainDetail.ts),
//     mặt nước có gợn sóng nhỏ (ảnh pháp tuyến vẽ bằng code) và phản chiếu bầu trời, loá sáng (bloom) cho chỗ
//     rất sáng như mặt trời, đèn. Các vật vẫn dựng từ hình khối.

import { Constants } from '@babylonjs/core/Engines/constants'
import { Engine } from '@babylonjs/core/Engines/engine'
import { Scene } from '@babylonjs/core/scene'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent'
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration'
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { MultiMaterial } from '@babylonjs/core/Materials/multiMaterial'
import { Effect } from '@babylonjs/core/Materials/effect'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { CubeTexture } from '@babylonjs/core/Materials/Textures/cubeTexture'
import { DefaultRenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline'
import { TerrainDetailPlugin } from './terrainDetail'
import { WEATHER_ASSETS } from './weatherAssets'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Matrix, Quaternion, Vector2, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { Geometry } from '@babylonjs/core/Meshes/geometry'
import { SubMesh } from '@babylonjs/core/Meshes/subMesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { LinesMesh } from '@babylonjs/core/Meshes/linesMesh'
import type { Node } from '@babylonjs/core/node'
import type { Material } from '@babylonjs/core/Materials/material'
import type { Ray } from '@babylonjs/core/Culling/ray'
import { CreateBoxVertexData } from '@babylonjs/core/Meshes/Builders/boxBuilder'
import { CreateCylinderVertexData } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { CreateGroundVertexData } from '@babylonjs/core/Meshes/Builders/groundBuilder'
import { CreateIcoSphereVertexData } from '@babylonjs/core/Meshes/Builders/icoSphereBuilder'
import { CreateLineSystem, CreateLines } from '@babylonjs/core/Meshes/Builders/linesBuilder'
import { CreatePlaneVertexData } from '@babylonjs/core/Meshes/Builders/planeBuilder'
import { CreateSphereVertexData } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
// Các phần Babylon cần nạp trước (side effect) khi import từng file: tia chạm, thin instance, vật liệu mặc định.
import '@babylonjs/core/Culling/ray'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import '@babylonjs/core/Materials/standardMaterial'
import { sfxOutput } from '../../audio/audio'
import { sfxPop } from '../../audio/sfx'

export type WeatherEvent =
  | 'evaporate'
  | 'sunOff'
  | 'sunrise'
  | 'boatGo'
  | 'boatFish'
  | 'boatBack'
  | 'boatStorm'
  | 'sail'
  | 'sailCalm'
  | 'lighthouse'
  | 'sunset'
  | 'night'
  | 'moon'
  | 'needSun'
  | 'cloud'
  | 'cloudFull'
  | 'cloudSmall'
  | 'rain'
  | 'snow'
  | 'rainbow'
  | 'lightning'
  | 'grow'
  | 'river'
  | 'melt'
  | 'mountain'
  | 'cold'
  | 'warm'
  | 'wind'
  | 'calm'
  | 'flower'
  | 'lake'
  | 'cityOn'
  | 'cityOff'
  | 'umbrella'
  | 'deer'
  | 'rabbit'
  | 'fox'
  | 'bear'
  | 'bird'
  | 'animalsHide'
  | 'animalsOut'
  | 'bearCave'
  | 'fish'
  | 'duck'
  | 'butterfly'
  | 'car'
  | 'carWet'
  | 'walker'
  | 'chimney'
  | 'whale'
  | 'plane'
  | 'balloon'
  | 'flock'

/** ready: xong khi mọi ảnh, shader của cảnh đã sẵn sàng (để ẩn màn hình chờ). */
export type WeatherHandle = { destroy: () => void; ready: Promise<void> }

// ---------- Bố cục ----------

const SHORE_X = -3 // bờ biển (mặt nước ở y = 0)
const LAKE = { x: 2, z: 1.5 }
const RIVER_Z = 1.5
const PEAKS = [
  { x: 8.5, z: -5, h: 6.5, s: 2.6 },
  { x: 12.5, z: -3, h: 4.8, s: 2.1 },
  { x: 16, z: -9, h: 8, s: 3.4 },
  { x: 4.5, z: -10, h: 4, s: 2.8 },
]
const MOUNTAIN_X = 10.5
// Thành phố: khu đất phẳng phía trước bên phải, con đường chạy ngang qua (theo trục x) ở z = ROAD_Z.
const CITY = { x0: 10.8, x1: 21.8, z0: 3, z1: 10.6, y: 0.65 }
const ROAD_Z = 7.6
const ROAD_X0 = -2.2 // đường bắt đầu từ bãi cát
const ROAD_X1 = 34
const CLOUD_Y = 7.5
const MAX_CLOUDS = 3
const WRAP_X = 24 // mây bay qua cả thành phố rồi mới vòng lại
const MOUNTAIN_TAP_Y = 1.8 // chạm mặt đất cao hơn mức này là chạm núi

const VAPOR_POOL = 160
const RAIN_POOL = 2600
const SNOW_POOL = 1400
const GRASS_COUNT = 1400

// Cường độ đèn so với bản three.js (đo trên ảnh chụp: cùng thang, giữ nguyên số cũ).
const LIGHT_K = 1

type Cloud = {
  group: TransformNode
  meshes: Mesh[]
  material: PBRMaterial
  water: number // 0…1
  shown: number // kích thước đang hiện (đuổi theo water cho mượt)
  raining: number // giây mưa còn lại
  storm: boolean
  fade: number // 1: hiện hẳn; giảm dần khi tan hết nước
  bounce: number
}

type Drop = { x: number; y: number; z: number; vy: number; vx: number; alive: boolean; life: number; w: number }

const rand = (a: number, b: number) => a + Math.random() * (b - a)
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const degToRad = (d: number) => (d * Math.PI) / 180
const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}

/** Màu hex sRGB → Color3 tuyến tính (cho vật liệu PBR, đèn, sương mù). */
const lin = (hex: number) => new Color3(((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255).toLinearSpace(true)
/** Màu hex sRGB giữ nguyên (cho LinesMesh: vẽ thẳng ra màn hình). */
const srgb = (hex: number) => new Color3(((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255)
/** c ← c + (to − c)·t (như THREE.Color.lerp). */
const lerpC = (c: Color3, to: Color3, t: number) => {
  c.r += (to.r - c.r) * t
  c.g += (to.g - c.g) * t
  c.b += (to.b - c.b) * t
  return c
}

/** Khoảng cách từ điểm tới tia (điểm ở sau gốc tia thì tính tới gốc tia). */
function rayDist(ray: Ray, p: Vector3): number {
  const o = ray.origin
  const d = ray.direction
  const vx = p.x - o.x
  const vy = p.y - o.y
  const vz = p.z - o.z
  const t = vx * d.x + vy * d.y + vz * d.z
  if (t < 0) return Math.hypot(vx, vy, vz)
  return Math.hypot(vx - d.x * t, vy - d.y * t, vz - d.z * t)
}

// ---------- Địa hình ----------

/** Độ sâu lòng hồ (0 ở ngoài, 1 ở giữa). */
const lakeBowl = (x: number, z: number) => Math.exp(-(((x - LAKE.x) / 2.8) ** 2 + ((z - LAKE.z) / 2.2) ** 2) * 1.6)
/** Lòng sông từ hồ ra biển. */
const riverBed = (x: number, z: number) => (x > SHORE_X - 1 && x < LAKE.x ? Math.exp(-(((z - RIVER_Z) / 0.45) ** 2)) * smooth(SHORE_X - 1, SHORE_X + 0.5, x) : 0)
/** Mức thuộc khu thành phố (1 ở trong, 0 ở ngoài, mép chuyển mềm). */
const cityZone = (x: number, z: number) => smooth(CITY.x0 - 1, CITY.x0 + 0.5, x) * (1 - smooth(CITY.x1 - 0.5, CITY.x1 + 1, x)) * smooth(CITY.z0 - 1, CITY.z0 + 0.3, z) * (1 - smooth(CITY.z1 - 0.3, CITY.z1 + 1, z))
/** Gần mặt đường. */
const nearRoad = (x: number, z: number, pad = 0.9) => x > ROAD_X0 - 0.5 && Math.abs(z - ROAD_Z) < pad
const mountainH = (x: number, z: number) => PEAKS.reduce((h, p) => Math.max(h, p.h * Math.exp(-((x - p.x) ** 2 + ((z - p.z) * 1.15) ** 2) / (2 * p.s * p.s))), 0)

/** Độ cao mặt đất tại (x, z). Bên trái bờ biển chìm dưới nước. */
function groundHeight(x: number, z: number): number {
  const land = smooth(SHORE_X - 1.5, SHORE_X + 2, x) // 0 dưới biển → 1 trên đất
  const keep = 1 - Math.max(lakeBowl(x, z), riverBed(x, z))
  const hills = (Math.sin(x * 0.45 + z * 0.3) * 0.28 + Math.sin(z * 0.62 - x * 0.2) * 0.22 + Math.sin(x * 1.3 + z * 1.1) * 0.06) * keep
  const back = smooth(-4, -16, z) * 1.2 // đất nhô dần lên phía sau
  let h = -0.9 + land * 1.5 + land * (hills + back)
  h -= lakeBowl(x, z) * 0.55 * land
  h -= riverBed(x, z) * 0.55 * land
  h += mountainH(x, z) * land
  const city = cityZone(x, z)
  return h + (CITY.y - h) * city
}

// ---------- Hình vẽ trên canvas (làm texture) ----------

function softDotCanvas(inner: string, outer: string, size = 64): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  grad.addColorStop(0, inner)
  grad.addColorStop(0.4, inner)
  grad.addColorStop(1, outer)
  g.fillStyle = grad
  g.fillRect(0, 0, size, size)
  return c
}

/** Bàn tay gợi ý chạm (vẽ bằng emoji trên canvas). */
function handCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  g.font = '96px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.shadowColor = 'rgba(0,0,0,0.35)'
  g.shadowBlur = 8
  g.fillText('👆', 64, 70)
  return c
}

// ---------- Khối tự dựng (theo đúng công thức của three.js để hình giống bản cũ) ----------
// three.js coi tam giác ngược chiều kim đồng hồ là mặt trước; Babylon (cả khi dùng hệ tay phải) coi chiều ngược lại.
// Các hàm dưới viết theo công thức three.js rồi đảo chiều tam giác bằng babylonWinding() trước khi trả về.

/** Đảo chiều mọi tam giác (đổi đỉnh thứ hai và thứ ba). */
function babylonWinding(vd: VertexData): VertexData {
  const idx = vd.indices!
  for (let i = 0; i < idx.length; i += 3) {
    const t = idx[i + 1]
    idx[i + 1] = idx[i + 2]
    idx[i + 2] = t
  }
  return vd
}

/** Một phần mặt cầu (như THREE.SphereGeometry với phi / theta). */
function sphereSegmentData(r: number, wSeg: number, hSeg: number, phiStart: number, phiLen: number, thetaStart: number, thetaLen: number): VertexData {
  const pos: number[] = []
  const nor: number[] = []
  const uvs: number[] = []
  const idx: number[] = []
  const grid: number[][] = []
  const thetaEnd = Math.min(thetaStart + thetaLen, Math.PI)
  let k = 0
  for (let iy = 0; iy <= hSeg; iy++) {
    const row: number[] = []
    const v = iy / hSeg
    for (let ix = 0; ix <= wSeg; ix++) {
      const u = ix / wSeg
      const x = -r * Math.cos(phiStart + u * phiLen) * Math.sin(thetaStart + v * thetaLen)
      const y = r * Math.cos(thetaStart + v * thetaLen)
      const z = r * Math.sin(phiStart + u * phiLen) * Math.sin(thetaStart + v * thetaLen)
      pos.push(x, y, z)
      const l = Math.hypot(x, y, z) || 1
      nor.push(x / l, y / l, z / l)
      uvs.push(u, 1 - v)
      row.push(k++)
    }
    grid.push(row)
  }
  for (let iy = 0; iy < hSeg; iy++)
    for (let ix = 0; ix < wSeg; ix++) {
      const a = grid[iy][ix + 1]
      const b = grid[iy][ix]
      const c = grid[iy + 1][ix]
      const d = grid[iy + 1][ix + 1]
      if (iy !== 0 || thetaStart > 0) idx.push(a, b, d)
      if (iy !== hSeg - 1 || thetaEnd < Math.PI) idx.push(b, c, d)
    }
  return babylonWinding(Object.assign(new VertexData(), { positions: pos, normals: nor, uvs, indices: idx }))
}

/** Một cung ống tròn (như THREE.TorusGeometry với arc), nằm trong mặt phẳng XY. */
function torusArcData(R: number, tube: number, radialSeg: number, tubularSeg: number, arc: number): VertexData {
  const pos: number[] = []
  const nor: number[] = []
  const uvs: number[] = []
  const idx: number[] = []
  for (let j = 0; j <= radialSeg; j++)
    for (let i = 0; i <= tubularSeg; i++) {
      const u = (i / tubularSeg) * arc
      const v = (j / radialSeg) * Math.PI * 2
      const x = (R + tube * Math.cos(v)) * Math.cos(u)
      const y = (R + tube * Math.cos(v)) * Math.sin(u)
      const z = tube * Math.sin(v)
      pos.push(x, y, z)
      const nx = x - R * Math.cos(u)
      const ny = y - R * Math.sin(u)
      const l = Math.hypot(nx, ny, z) || 1
      nor.push(nx / l, ny / l, z / l)
      uvs.push(i / tubularSeg, j / radialSeg)
    }
  for (let j = 1; j <= radialSeg; j++)
    for (let i = 1; i <= tubularSeg; i++) {
      const a = (tubularSeg + 1) * j + i - 1
      const b = (tubularSeg + 1) * (j - 1) + i - 1
      const c = (tubularSeg + 1) * (j - 1) + i
      const d = (tubularSeg + 1) * j + i
      idx.push(a, b, d, b, c, d)
    }
  return babylonWinding(Object.assign(new VertexData(), { positions: pos, normals: nor, uvs, indices: idx }))
}

/** Hình quạt / hình tròn phẳng trong mặt phẳng XY, mặt nhìn về +z (như THREE.CircleGeometry). */
function circleData(r: number, seg: number, thetaStart = 0, thetaLen = Math.PI * 2): VertexData {
  const pos = [0, 0, 0]
  const nor = [0, 0, 1]
  const uvs = [0.5, 0.5]
  const idx: number[] = []
  for (let s = 0; s <= seg; s++) {
    const a = thetaStart + (s / seg) * thetaLen
    pos.push(r * Math.cos(a), r * Math.sin(a), 0)
    nor.push(0, 0, 1)
    uvs.push((Math.cos(a) + 1) / 2, (Math.sin(a) + 1) / 2)
  }
  for (let i = 1; i <= seg; i++) idx.push(i, i + 1, 0)
  return babylonWinding(Object.assign(new VertexData(), { positions: pos, normals: nor, uvs, indices: idx }))
}

/** Vòng tròn phẳng (như THREE.RingGeometry), trong mặt phẳng XY. */
function ringData(inner: number, outer: number, seg: number): VertexData {
  const pos: number[] = []
  const nor: number[] = []
  const uvs: number[] = []
  const idx: number[] = []
  for (let j = 0; j <= 1; j++) {
    const r = j ? outer : inner
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2
      pos.push(r * Math.cos(a), r * Math.sin(a), 0)
      nor.push(0, 0, 1)
      uvs.push(i / seg, j)
    }
  }
  for (let i = 0; i < seg; i++) {
    const a = i
    const b = i + seg + 1
    const c = i + seg + 2
    const d = i + 1
    idx.push(a, b, d, b, c, d)
  }
  return babylonWinding(Object.assign(new VertexData(), { positions: pos, normals: nor, uvs, indices: idx }))
}

type P3 = [number, number, number]
/** Khối nhiều mặt phẳng: mỗi mặt một đa giác lồi, tự quay chiều tam giác cho mặt hướng ra ngoài (ra xa tâm). */
function facesData(faces: P3[][], center: P3): VertexData {
  const pos: number[] = []
  const nor: number[] = []
  const idx: number[] = []
  for (const face of faces) {
    let pts = face
    const [a, b, c] = pts
    let nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1])
    let ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2])
    let nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    const mid = pts.reduce((m, p) => [m[0] + p[0] / pts.length, m[1] + p[1] / pts.length, m[2] + p[2] / pts.length] as P3, [0, 0, 0] as P3)
    if (nx * (mid[0] - center[0]) + ny * (mid[1] - center[1]) + nz * (mid[2] - center[2]) < 0) {
      pts = [...pts].reverse()
      nx = -nx
      ny = -ny
      nz = -nz
    }
    const l = Math.hypot(nx, ny, nz) || 1
    const base = pos.length / 3
    for (const p of pts) {
      pos.push(...p)
      nor.push(nx / l, ny / l, nz / l)
    }
    for (let i = 1; i < pts.length - 1; i++) idx.push(base, base + i, base + i + 1)
  }
  return babylonWinding(Object.assign(new VertexData(), { positions: pos, normals: nor, indices: idx }))
}

/** Thân tàu: hình nhìn ngang (mũi nhọn về +x) đùn theo bề ngang, tâm bề ngang ở z = 0. */
function hullData(len: number, h: number, w: number): VertexData {
  const shape: [number, number][] = [
    [-len / 2, h],
    [len / 2 + 0.2, h],
    [len / 2 - 0.15, 0],
    [-len / 2 + 0.1, 0],
  ].map(([x, y]) => [x, y - 0.15])
  const z0 = -w / 2
  const z1 = w / 2
  const faces: P3[][] = [shape.map(([x, y]) => [x, y, z1] as P3), shape.map(([x, y]) => [x, y, z0] as P3)]
  for (let i = 0; i < shape.length; i++) {
    const [ax, ay] = shape[i]
    const [bx, by] = shape[(i + 1) % shape.length]
    faces.push([
      [ax, ay, z0],
      [bx, by, z0],
      [bx, by, z1],
      [ax, ay, z1],
    ])
  }
  const cx = shape.reduce((s, p) => s + p[0], 0) / shape.length
  const cy = shape.reduce((s, p) => s + p[1], 0) / shape.length
  return facesData(faces, [cx, cy, 0])
}

const transformed = (vd: VertexData, m: Matrix) => {
  vd.transform(m)
  return vd
}

// ---------- Shader riêng: bầu trời và hạt (chấm luôn quay về máy quay) ----------

Effect.ShadersStore['wtSkyVertexShader'] = `precision highp float;
attribute vec3 position;
uniform mat4 worldViewProjection;
varying vec3 vPos;
void main(void) { vPos = position; gl_Position = worldViewProjection * vec4(position, 1.0); }`
// Như bản cũ: màu trời (tuyến tính) ghi thẳng ra màn hình, không qua chỉnh tông màu.
Effect.ShadersStore['wtSkyFragmentShader'] = `precision highp float;
uniform vec3 top;
uniform vec3 horizon;
varying vec3 vPos;
void main(void) { float h = smoothstep(0.0, 0.7, normalize(vPos).y); gl_FragColor = vec4(mix(horizon, top, pow(h, 0.7)), 1.0); }`

// Chấm: mỗi hạt là 4 đỉnh cùng tâm (position), uv cho biết góc nào. size: cạnh theo đơn vị thế giới;
// pixelSize > 0: cạnh theo điểm ảnh, không đổi theo khoảng cách (sao).
Effect.ShadersStore['wtDotsVertexShader'] = `precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 view;
uniform mat4 projection;
uniform float size;
uniform float pixelSize;
uniform vec2 viewport;
varying vec2 vUV;
varying float vDist;
void main(void) {
  vec4 mv = view * vec4(position, 1.0);
  vec2 c = uv - 0.5;
  vUV = uv;
  vDist = length(mv.xyz);
  if (pixelSize > 0.0) {
    vec4 clip = projection * mv;
    clip.xy += c * pixelSize * 2.0 / viewport * clip.w;
    gl_Position = clip;
  } else {
    mv.xy += c * size;
    gl_Position = projection * mv;
  }
}`
Effect.ShadersStore['wtDotsFragmentShader'] = `precision highp float;
varying vec2 vUV;
varying float vDist;
uniform vec3 color;
uniform float opacity;
uniform sampler2D tex;
uniform vec3 fogColor;
uniform vec2 fogRange;
uniform float useFog;
void main(void) {
  vec4 c = vec4(color, opacity) * texture2D(tex, vUV);
  if (useFog > 0.5) c.rgb = mix(c.rgb, fogColor, smoothstep(fogRange.x, fogRange.y, vDist));
  if (c.a < 0.004) discard;
  gl_FragColor = c;
}`

export function createWeatherScene(host: HTMLElement, onEvent: (e: WeatherEvent) => void): WeatherHandle {
  const state = { cold: false, wind: false }

  const canvas = document.createElement('canvas')
  canvas.style.width = '100%'
  canvas.style.height = '100%'
  canvas.style.touchAction = 'none'
  canvas.style.outline = 'none'
  host.appendChild(canvas)
  const engine = new Engine(canvas, true, { stencil: false, preserveDrawingBuffer: false, alpha: false }, false)
  engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, 2))

  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  scene.clearColor = new Color4(0.56, 0.83, 1, 1)
  scene.skipPointerMovePicking = true
  const ip = scene.imageProcessingConfiguration
  ip.toneMappingEnabled = true
  ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES
  ip.exposure = 1.05
  // Sương mù như bản cũ (three.js: độ mờ = smoothstep(30, 105, khoảng cách)). Babylon tính 1 − ((cuối − d)/(cuối − đầu))^2,2
  // cho vật liệu PBR, nên chọn đầu 45, cuối 115 để đường cong gần giống (lệch dưới 0,08).
  scene.fogMode = Scene.FOGMODE_LINEAR
  scene.fogStart = 45
  scene.fogEnd = 115
  scene.fogColor = lin(0xcfeaff)
  // Ánh sáng và phản chiếu từ ảnh trời thật (HDR), chỉ dùng làm nguồn sáng, không vẽ làm nền.
  // Dùng file .env đã lọc sẵn (tạo từ sky-light.hdr), không lọc ảnh HDR lúc tải: trên iPad lọc có thể không xong
  // và vật liệu PBR không bao giờ sẵn sàng (xem AGENTS.md).
  const ASSETS = WEATHER_ASSETS
  scene.environmentTexture = CubeTexture.CreateFromPrefilteredData(`${ASSETS}/sky-light.env`, scene)
  scene.environmentIntensity = 0.5

  const camera = new FreeCamera('cam', new Vector3(0, 5, 20), scene)
  camera.fov = degToRad(42)
  camera.minZ = 0.1
  camera.maxZ = 400
  camera.inputs.clear()
  // Loá sáng nhẹ cho chỗ rất sáng (mặt trời, đèn phố, đèn hải đăng). Chỉnh màu (ACES) vẫn làm trong từng vật liệu
  // như trước nên nền trời, hơi nước giữ nguyên màu.
  const fx = new DefaultRenderingPipeline('fx', false, scene, [camera])
  fx.imageProcessingEnabled = false
  ip.isEnabled = true // tắt chỉnh màu ở pipeline cũng tắt luôn ở vật liệu, nên bật lại
  fx.samples = 4
  fx.bloomEnabled = true
  fx.bloomThreshold = 0.95
  fx.bloomWeight = 0.25
  fx.bloomKernel = 48
  fx.bloomScale = 0.5

  // ---------- Vật liệu, khối dùng chung ----------

  let uid = 0
  const name = (p: string) => `${p}${uid++}`
  type SoftOpts = {
    roughness?: number
    metalness?: number
    map?: Texture
    emissiveMap?: Texture
    emissive?: number
    emissiveIntensity?: number
    transparent?: boolean
    opacity?: number
    depthWrite?: boolean
    double?: boolean
    wireframe?: boolean
  }
  /** Vật liệu lì, mềm (như MeshStandardMaterial). */
  const soft = (color: number | Color3, o: SoftOpts = {}) => {
    const m = new PBRMaterial(name('soft'), scene)
    m.albedoColor = typeof color === 'number' ? lin(color) : color.clone()
    m.metallic = o.metalness ?? 0
    m.roughness = o.roughness ?? 0.85
    m.useSpecularOverAlpha = false
    m.useRadianceOverAlpha = false
    if (o.map) m.albedoTexture = o.map
    if (o.emissive !== undefined) m.emissiveColor = lin(o.emissive)
    if (o.emissiveMap) m.emissiveTexture = o.emissiveMap
    m.emissiveIntensity = o.emissiveIntensity ?? 1
    if (o.transparent) {
      m.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHABLEND
      m.alpha = o.opacity ?? 1
    }
    if (o.depthWrite === false) m.disableDepthWrite = true
    if (o.double) {
      m.backFaceCulling = false
      m.twoSidedLighting = true
    }
    if (o.wireframe) m.wireframe = true
    return m
  }
  type BasicOpts = { transparent?: boolean; opacity?: number; depthWrite?: boolean; fog?: boolean; double?: boolean; additive?: boolean; map?: Texture; depthTest?: boolean }
  /** Vật liệu không chịu ánh sáng (như MeshBasicMaterial / SpriteMaterial). */
  const basic = (color: number | Color3, o: BasicOpts = {}) => {
    const m = soft(color, { transparent: o.transparent, opacity: o.opacity, depthWrite: o.depthWrite, double: o.double })
    m.unlit = true
    if (o.fog === false) m.fogEnabled = false
    if (o.additive) m.alphaMode = Constants.ALPHA_ADD
    if (o.depthTest === false) m.depthFunction = Constants.ALWAYS
    if (o.map) {
      m.albedoTexture = o.map
      o.map.hasAlpha = true
      m.useAlphaFromAlbedoTexture = true
    }
    return m
  }
  /** Texture từ canvas đã vẽ sẵn. */
  const canvasTex = (cv: HTMLCanvasElement, wrap = false) => {
    const t = new DynamicTexture(name('tex'), cv, scene, true)
    t.update()
    if (wrap) {
      t.wrapU = Texture.WRAP_ADDRESSMODE
      t.wrapV = Texture.WRAP_ADDRESSMODE
    }
    return t
  }
  const geo = (vd: VertexData) => new Geometry(name('geo'), scene, vd, false)
  /** Mesh dùng chung khối hình g. */
  const mk = (g: Geometry, mat: Material | null, parent?: Node | null) => {
    const m = new Mesh(name('mesh'), scene)
    g.applyToMesh(m)
    m.material = mat
    if (parent) m.parent = parent
    return m
  }
  const group = (parent?: Node | null) => {
    const t = new TransformNode(name('grp'), scene)
    if (parent) t.parent = parent
    return t
  }
  const setKind = (n: Node, kind: string) => {
    n.metadata = { ...(n.metadata ?? {}), kind }
  }
  const show = (n: Node, v: boolean) => {
    if (n.isEnabled(false) !== v) n.setEnabled(v)
  }
  const shown = (n: Node) => n.isEnabled(false)

  // ---------- Ánh sáng ----------

  const hemi = new HemisphericLight('hemi', new Vector3(0, 1, 0), scene)
  hemi.diffuse = lin(0xdff2ff)
  hemi.groundColor = lin(0x6b8f4e)
  hemi.specular = Color3.Black()
  hemi.intensity = 1.3 * LIGHT_K
  const SUN_TARGET = new Vector3(2, 0, -2)
  const sunLight = new DirectionalLight('sun', new Vector3(16, -22, -12).normalize(), scene)
  sunLight.position = new Vector3(-14, 22, 10)
  sunLight.diffuse = lin(0xfff0d2)
  sunLight.specular = sunLight.diffuse
  sunLight.intensity = 2.4 * LIGHT_K
  sunLight.autoUpdateExtends = false
  sunLight.autoCalcShadowZBounds = false
  sunLight.orthoLeft = -24
  sunLight.orthoRight = 24
  sunLight.orthoTop = 18
  sunLight.orthoBottom = -18
  sunLight.shadowMinZ = 1
  sunLight.shadowMaxZ = 80
  const shadows = new ShadowGenerator(2048, sunLight)
  shadows.usePercentageCloserFiltering = true
  shadows.filteringQuality = ShadowGenerator.QUALITY_MEDIUM
  shadows.bias = 0.0008
  shadows.normalBias = 0.03
  const cast = <T extends Mesh>(m: T): T => {
    shadows.addShadowCaster(m, false)
    return m
  }

  // ---------- Bầu trời: vòm chuyển màu từ chân trời lên đỉnh ----------

  const skyTop = lin(0x3d9cf0)
  const skyHor = lin(0xcfeaff)
  const skyMat = new ShaderMaterial('sky', scene, { vertex: 'wtSky', fragment: 'wtSky' }, { attributes: ['position'], uniforms: ['worldViewProjection', 'top', 'horizon'] })
  skyMat.backFaceCulling = false
  skyMat.disableDepthWrite = true
  const sky = mk(geo(CreateSphereVertexData({ diameter: 400, segments: 16 })), skyMat)
  sky.isPickable = false
  sky.applyFog = false

  // ---------- Mặt đất ----------

  const GX0 = -8
  // Mặt đất trải rộng ra xa (sương mù che dần) để xoay cảnh không thấy mép.
  const GX1 = 64
  const GZ0 = -90
  const GZ1 = 60
  const groundVD = CreateGroundVertexData({ width: GX1 - GX0, height: GZ1 - GZ0, subdivisionsX: 220, subdivisionsY: 360 })
  const gPos = groundVD.positions as number[]
  const vCount = gPos.length / 3
  const baseColors = new Float32Array(vCount * 3)
  const heights = new Float32Array(vCount)
  const grassA = lin(0x6cbf4a)
  const grassB = lin(0x4ea53e)
  const grassC = lin(0x8fcf5a)
  const sand = lin(0xf0d898)
  const wetSand = lin(0xc9b27a)
  const rock = lin(0x8d8a80)
  const rockDark = lin(0x6f6c66)
  const dirt = lin(0x9a7b52)
  const seabedColor = lin(0x1f6a8f)
  const pavement = lin(0xcfcac0)
  const c = new Color3()
  // Bản đồ trộn ảnh chất liệu (R = cát, G = đá, còn lại là cỏ), mỗi ô 0,25 m.
  const SPLAT_W = (GX1 - GX0) * 4
  const SPLAT_H = (GZ1 - GZ0) * 4
  const splat = new Uint8Array(SPLAT_W * SPLAT_H * 4)
  for (let j = 0; j < SPLAT_H; j++) {
    for (let i = 0; i < SPLAT_W; i++) {
      const x = GX0 + (i + 0.5) / 4
      const z = GZ0 + (j + 0.5) / 4
      const beach = 1 - smooth(SHORE_X + 0.6, SHORE_X + 2.2, x)
      const rocky = smooth(1.4, 3.2, mountainH(x, z)) * (1 - beach)
      const k = (j * SPLAT_W + i) * 4
      splat[k] = Math.round(beach * 255)
      splat[k + 1] = Math.round(rocky * 255)
      splat[k + 2] = Math.round(smooth(0.5, 0.95, cityZone(x, z)) * 255) // sân phố: chi tiết nhẹ hơn
      splat[k + 3] = 255
    }
  }
  for (let i = 0; i < vCount; i++) {
    const x = gPos[i * 3] + (GX0 + GX1) / 2
    const z = gPos[i * 3 + 2] + (GZ0 + GZ1) / 2
    const h = groundHeight(x, z)
    gPos[i * 3] = x
    gPos[i * 3 + 1] = h
    gPos[i * 3 + 2] = z
    heights[i] = h
    const n = Math.sin(x * 2.1 + z * 1.3) * 0.5 + Math.sin(x * 0.7 - z * 2.3) * 0.5
    lerpC(c.copyFrom(grassA), n > 0 ? grassC : grassB, Math.abs(n) * 0.4)
    // Cát ở bờ biển, đá trên núi, đất ở lòng hồ / sông.
    const beach = 1 - smooth(SHORE_X + 0.6, SHORE_X + 2.2, x)
    lerpC(c, h < 0.05 ? wetSand : sand, beach)
    const m = mountainH(x, z)
    lerpC(c, n > 0 ? rock : rockDark, smooth(1.4, 3.2, m) * 0.9)
    lerpC(c, dirt, Math.max(lakeBowl(x, z), riverBed(x, z)) * 0.5 * (1 - beach))
    lerpC(c, seabedColor, smooth(-0.3, -0.85, h)) // đáy biển cùng màu tấm đáy biển phía xa
    lerpC(c, pavement, smooth(0.5, 0.95, cityZone(x, z)) * 0.85) // vỉa hè, sân trong thành phố
    baseColors[i * 3] = c.r
    baseColors[i * 3 + 1] = c.g
    baseColors[i * 3 + 2] = c.b
  }
  /** Tính lại pháp tuyến; giữ chiều hướng lên trên cho mặt đất / mặt nước. */
  const computeNormals = (pos: ArrayLike<number>, idx: ArrayLike<number>, nor: number[] | Float32Array) => {
    VertexData.ComputeNormals(pos, idx, nor)
    if (nor[1] < 0) for (let i = 0; i < nor.length; i++) nor[i] = -nor[i]
  }
  computeNormals(gPos, groundVD.indices!, groundVD.normals as number[])
  const groundColors = new Float32Array(vCount * 4)
  for (let i = 0; i < vCount; i++) {
    groundColors[i * 4] = baseColors[i * 3]
    groundColors[i * 4 + 1] = baseColors[i * 3 + 1]
    groundColors[i * 4 + 2] = baseColors[i * 3 + 2]
    groundColors[i * 4 + 3] = 1
  }
  groundVD.colors = groundColors
  const ground = new Mesh('ground', scene)
  groundVD.applyToMesh(ground, true)
  ground.material = soft(0xffffff, { roughness: 0.95 })
  const photo = (file: string) => new Texture(`${ASSETS}/${file}`, scene, false, true, Texture.TRILINEAR_SAMPLINGMODE)
  const splatTex = RawTexture.CreateRGBATexture(splat, SPLAT_W, SPLAT_H, scene, false, false, Texture.BILINEAR_SAMPLINGMODE)
  splatTex.wrapU = splatTex.wrapV = Texture.CLAMP_ADDRESSMODE
  const groundDetail = new TerrainDetailPlugin(ground.material, {
    kind: 'ground',
    albedo: photo('ground-albedo.jpg'),
    normal1: photo('ground-normal-1.jpg'),
    normal2: photo('ground-normal-2.jpg'),
    splat: splatTex,
    rect: [GX0, GZ0, GX1, GZ1],
  })
  groundDetail.tile = [0.7, 0.4, 0.2, 0]
  groundDetail.albedoStrength = 1.6
  ground.receiveShadows = true
  cast(ground)

  // ---------- Biển: mặt nước nhấp nhô ----------

  // Mặt biển chỉ trải tới gần bờ, không lan vào dưới đồi (lòng hồ thấp hơn mặt biển sẽ lộ nước biển).
  // Mép xa của biển trùng mép xa của đất (z = GZ0) để chân trời liền một đường.
  const seaVD = CreateGroundVertexData({ width: 200, height: 190, subdivisionsX: 100, subdivisionsY: 90 })
  const sPos = Float32Array.from(seaVD.positions as number[])
  const sCount = sPos.length / 3
  for (let i = 0; i < sCount; i++) {
    sPos[i * 3] += SHORE_X + 1.5 - 100
    sPos[i * 3 + 2] += GZ0 + 95
  }
  const seaIdx = seaVD.indices!
  const seaNor = new Float32Array(sCount * 3)
  seaVD.positions = sPos
  computeNormals(sPos, seaIdx, seaNor)
  seaVD.normals = seaNor
  // Đáy biển: phẳng, rộng, nằm dưới mặt nước để nhìn xuyên nước không thấy khoảng trống.
  const seabed = mk(geo(CreateGroundVertexData({ width: 200, height: 190 })), soft(0x1f6a8f, { roughness: 1 }))
  seabed.position.set(SHORE_X - 98.5, -0.95, GZ0 + 95)
  seabed.isPickable = false
  const seaBase = Float32Array.from({ length: sCount * 2 }, (_, k) => (k % 2 === 0 ? sPos[(k >> 1) * 3] : sPos[(k >> 1) * 3 + 2]))
  const seaMat = soft(0x2b8fd6, { roughness: 0.08, metalness: 0.02, transparent: true, opacity: 0.88 })
  // Gợn sóng nhỏ: ảnh pháp tuyến lặp liền mép, tạo từ tổng các sóng sin có tần số nguyên.
  const waterNormalTex = (() => {
    const N = 256
    const cv = document.createElement('canvas')
    cv.width = cv.height = N
    const g = cv.getContext('2d')!
    const img = g.createImageData(N, N)
    // Bộ sóng cố định (không dùng Math.random để không đổi chuỗi ngẫu nhiên của phần còn lại).
    const waves = [[3, 1], [-2, 3], [5, 2], [-4, 5], [1, 6], [-6, 2], [2, 7], [7, 4], [-3, 8], [-7, 6], [4, 3], [-1, 2]].map(([kx, ky], i) => ({
      kx,
      ky,
      p: i * 2.39996,
      a: 1 / Math.hypot(kx, ky),
    }))
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        let dx = 0
        let dy = 0
        for (const w of waves) {
          const c = Math.cos(((w.kx * x + w.ky * y) / N) * Math.PI * 2 + w.p) * w.a
          dx += c * w.kx
          dy += c * w.ky
        }
        const k = (y * N + x) * 4
        img.data[k] = 128 + clamp(dx * 9, -127, 127)
        img.data[k + 1] = 128 + clamp(dy * 9, -127, 127)
        img.data[k + 2] = 255
        img.data[k + 3] = 255
      }
    }
    g.putImageData(img, 0, 0)
    return canvasTex(cv, true)
  })()
  const waterPlugins: TerrainDetailPlugin[] = []
  const waterRipples = (m: PBRMaterial, strength: number) => {
    m.useRadianceOverAlpha = true
    m.useSpecularOverAlpha = true
    const pl = new TerrainDetailPlugin(m, { kind: 'water', normal: waterNormalTex })
    pl.tile = [0.12, 0.12, 0, 0]
    pl.bumpStrength = strength
    waterPlugins.push(pl)
  }
  waterRipples(seaMat, 0.35)
  const sea = new Mesh('sea', scene)
  seaVD.applyToMesh(sea, true)
  sea.material = seaMat
  sea.receiveShadows = true

  // ---------- Hồ và sông ----------

  const waterMat = soft(0x3a9be0, { roughness: 0.08, transparent: true, opacity: 0.9 })
  waterRipples(waterMat, 0.2)
  const lake = mk(geo(circleData(4.2, 48)), waterMat)
  lake.rotation.x = -Math.PI / 2
  lake.position.set(LAKE.x, 0, LAKE.z)
  lake.receiveShadows = true

  const riverTexCanvas = document.createElement('canvas')
  riverTexCanvas.width = 64
  riverTexCanvas.height = 16
  {
    const g = riverTexCanvas.getContext('2d')!
    g.fillStyle = '#3a9be0'
    g.fillRect(0, 0, 64, 16)
    g.fillStyle = 'rgba(200,235,255,0.7)'
    for (let x = 0; x < 64; x += 16) g.fillRect(x, 3 + (x % 32 === 0 ? 0 : 6), 7, 2)
  }
  const riverTex = canvasTex(riverTexCanvas, true)
  riverTex.uScale = 5
  riverTex.vScale = 1
  const riverMat = soft(0xffffff, { map: riverTex, roughness: 0.15, transparent: true, opacity: 0 })
  const riverLen = LAKE.x - SHORE_X + 1.5
  const river = mk(geo(CreateGroundVertexData({ width: riverLen, height: 1.1 })), riverMat)
  river.position.set((LAKE.x + SHORE_X - 1.5) / 2, 0.12, RIVER_Z)

  // ---------- Cỏ: các cọng nhỏ rải trên đồi ----------

  const grassMesh = mk(geo(transformed(CreateCylinderVertexData({ diameterTop: 0, diameterBottom: 0.12, height: 0.38, tessellation: 4 }), Matrix.Translation(0, 0.19, 0))), soft(0xffffff, { roughness: 1 }))
  grassMesh.isPickable = false
  {
    const grassTint = [0x4f9e35, 0x63b443, 0x7cc24f, 0x3f8a2f].map((x) => lin(x))
    const mats: number[] = []
    const cols: number[] = []
    const mtx = new Matrix()
    const q = new Quaternion()
    const sc = new Vector3()
    const tr = new Vector3()
    for (let i = 0, placed = 0; placed < GRASS_COUNT && i < GRASS_COUNT * 20; i++) {
      const x = rand(SHORE_X + 1.5, 20)
      const z = rand(-12, 8)
      const h = groundHeight(x, z)
      if (h < 0.35 || mountainH(x, z) > 1.5 || lakeBowl(x, z) > 0.06 || riverBed(x, z) > 0.3) continue
      if (cityZone(x, z) > 0.2 || nearRoad(x, z)) continue
      tr.set(x, h - 0.02, z)
      const rx = rand(-0.25, 0.25)
      const ry = rand(0, Math.PI)
      const rz = rand(-0.25, 0.25)
      Quaternion.RotationYawPitchRollToRef(ry, rx, rz, q)
      sc.setAll(rand(0.7, 1.4))
      Matrix.ComposeToRef(sc, q, tr, mtx)
      mats.push(...mtx.toArray())
      const t = grassTint[placed % grassTint.length]
      cols.push(t.r, t.g, t.b, 1)
      placed++
    }
    grassMesh.thinInstanceSetBuffer('matrix', new Float32Array(mats), 16, true)
    grassMesh.thinInstanceSetBuffer('color', new Float32Array(cols), 4, true)
  }

  // ---------- Cây ----------

  type Tree = { group: TransformNode; top: TransformNode; base: number; shake: number }
  const trees: Tree[] = []
  const trunkMat = soft(0x7b5233)
  const leafMats = [soft(0x3e9b3f), soft(0x52ad45), soft(0x2f8136), soft(0x67b84a)]
  const trunkGeo = geo(transformed(CreateCylinderVertexData({ diameterTop: 0.32, diameterBottom: 0.48, height: 1.6, tessellation: 10 }), Matrix.Translation(0, 0.8, 0)))
  const crownGeo = geo(CreateIcoSphereVertexData({ radius: 1, subdivisions: 4, flat: false }))
  const pineGeo = geo(CreateCylinderVertexData({ diameterTop: 0, diameterBottom: 2, height: 1.8, tessellation: 14 }))
  const TREES: [number, number, number, 'round' | 'pine'][] = [
    [-0.8, -3.2, 1, 'round'],
    [3.8, -4.6, 1.15, 'round'],
    [5.6, 3.6, 0.95, 'round'],
    [-0.4, 5.2, 0.85, 'round'],
    [7.4, 11.4, 1, 'round'], // đứng lệch sang phải để không che hồ
    [6.2, -1.2, 0.8, 'pine'],
    [1.5, -7.5, 1.1, 'pine'],
    [10.2, 1.5, 0.9, 'pine'],
    [22.8, 2.2, 1.2, 'pine'],
    [23.4, 9.2, 1, 'round'],
  ]
  for (const [x, z, s, kind] of TREES) {
    const g = group()
    const top = group(g)
    top.position.y = 0.2
    cast(mk(trunkGeo, trunkMat, top))
    if (kind === 'round') {
      for (const [px, py, pz, r] of [
        [0, 2.2, 0, 1.05],
        [-0.6, 1.8, 0.2, 0.75],
        [0.6, 1.9, -0.1, 0.8],
        [0.1, 2.8, 0.1, 0.7],
      ]) {
        const m = cast(mk(crownGeo, leafMats[Math.floor(Math.random() * leafMats.length)], top))
        m.position.set(px, py, pz)
        m.scaling.setAll(r)
      }
    } else {
      for (const [py, r] of [
        [1.8, 1.0],
        [2.6, 0.78],
        [3.3, 0.55],
      ]) {
        const m = cast(mk(pineGeo, leafMats[2], top))
        m.position.y = py
        m.scaling.setAll(r)
      }
    }
    g.position.set(x, groundHeight(x, z) - 0.1, z)
    g.scaling.setAll(s * 0.85)
    setKind(g, 'tree')
    trees.push({ group: g, top, base: s * 0.85, shake: 0 })
  }

  // ---------- Hoa ----------

  type Flower = { group: TransformNode; bounce: number }
  const flowers: Flower[] = []
  const stemGeo = geo(transformed(CreateCylinderVertexData({ diameterTop: 0.07, diameterBottom: 0.08, height: 0.6, tessellation: 6 }), Matrix.Translation(0, 0.3, 0)))
  const petalGeo = geo(CreateSphereVertexData({ diameter: 0.22, segments: 8 }))
  const centerGeo = geo(CreateSphereVertexData({ diameter: 0.18, segments: 8 }))
  const stemMat = soft(0x2e7d32)
  const centerMat = soft(0xffd54f)
  const petalMats = [0xff6f91, 0xff9f43, 0xb388ff, 0xffffff, 0xff5252, 0xffe066].map((x) => soft(x, { roughness: 0.6 }))
  for (let i = 0, tries = 0; flowers.length < 22 && tries < 2000; tries++) {
    const x = rand(-0.5, 9)
    const z = rand(-3, 7)
    const h = groundHeight(x, z)
    if (h < 0.4 || lakeBowl(x, z) > 0.12 || riverBed(x, z) > 0.1 || mountainH(x, z) > 0.8) continue
    if (TREES.some(([tx, tz]) => Math.hypot(tx - x, tz - z) < 1.3)) continue
    if (nearRoad(x, z, 1.1)) continue
    const f = group()
    mk(stemGeo, stemMat, f)
    const center = mk(centerGeo, centerMat, f)
    center.position.y = 0.62
    const pm = petalMats[i++ % petalMats.length]
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2
      const p = mk(petalGeo, pm, f)
      p.position.set(Math.cos(a) * 0.14, 0.62, Math.sin(a) * 0.14)
      p.scaling.set(1, 0.55, 1)
    }
    f.position.set(x, h - 0.03, z)
    f.scaling.setAll(0.001)
    setKind(f, 'flower')
    flowers.push({ group: f, bounce: 0 })
  }

  // ---------- Thành phố ----------

  const cityLights = { on: false, amount: 0 }
  type Building = { group: TransformNode; bounce: number; height: number }
  const buildings: Building[] = []
  const lightMats: PBRMaterial[] = [] // cửa sổ, đèn xe: sáng theo đèn thành phố
  const roofMats: PBRMaterial[] = [] // mái dốc: trắng dần khi có tuyết
  const snowCaps: Mesh[] = [] // lớp tuyết trên mái bằng
  const snowCapMat = soft(0xffffff, { roughness: 0.9 })

  /** Mặt tường có lưới cửa sổ: map (tường sáng, kính tối) và emissiveMap (chỉ kính sáng). */
  function windowTextures(cols: number, rows: number): [Texture, Texture] {
    const make = (wall: string, glass: string) => {
      const cv = document.createElement('canvas')
      cv.width = cols * 16
      cv.height = rows * 16
      const g = cv.getContext('2d')!
      g.fillStyle = wall
      g.fillRect(0, 0, cv.width, cv.height)
      g.fillStyle = glass
      for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) g.fillRect(k * 16 + 4, r * 16 + 4, 8, 9)
      return canvasTex(cv)
    }
    return [make('#ffffff', '#5d6f84'), make('#000000', '#ffffff')]
  }

  /** Hộp có mặt trên / dưới dùng vật liệu riêng (như mảng vật liệu của THREE.BoxGeometry). */
  function boxTwoMats(w: number, h: number, d: number, side: Material, topMat: Material) {
    const m = new Mesh(name('box'), scene)
    CreateBoxVertexData({ width: w, height: h, depth: d }).applyToMesh(m)
    const multi = new MultiMaterial(name('multi'), scene)
    multi.subMaterials.push(side, topMat)
    m.material = multi
    m.subMeshes = []
    // Mặt hộp của Babylon theo thứ tự: +z, −z, +x, −x (bốn mặt bên), +y, −y (trên, dưới).
    new SubMesh(0, 0, 24, 0, 24, m)
    new SubMesh(1, 0, 24, 24, 12, m)
    return m
  }

  const BUILDINGS: [number, number, number, number, number, number, 'flat' | 'pitched'][] = [
    [12.3, 4.6, 1.6, 1.5, 2.4, 0xf6c27a, 'flat'],
    [14.3, 4.2, 1.4, 1.4, 3.8, 0x9fc8e8, 'flat'],
    [16.2, 4.8, 1.8, 1.5, 2.0, 0xf4a6a6, 'flat'],
    [18.3, 4.3, 1.5, 1.5, 3.1, 0xb7dba0, 'flat'],
    [20.3, 4.9, 1.6, 1.4, 1.6, 0xd9c1ef, 'flat'],
    [12.9, 9.5, 1.3, 1.2, 1.0, 0xfff3d6, 'pitched'],
    [15.4, 9.7, 1.3, 1.2, 1.1, 0xffe0b2, 'pitched'],
    [17.9, 9.4, 1.3, 1.2, 1.0, 0xe3f2fd, 'pitched'],
    [20.3, 9.6, 1.2, 1.1, 0.9, 0xffccbc, 'pitched'],
  ]
  const roofGeo = geo(transformed(CreateCylinderVertexData({ diameterTop: 0, diameterBottom: 2, height: 1, tessellation: 4 }), Matrix.RotationY(Math.PI / 4)))
  const ROOF = lin(0xd9534f)
  for (const [x, z, w, d, h, color, roof] of BUILDINGS) {
    const g = group()
    const [map, glow] = windowTextures(Math.max(2, Math.round(w * 1.8)), Math.max(1, Math.round(h * 1.7)))
    const wall = soft(color, { map, emissiveMap: glow, emissive: 0xffd36b, emissiveIntensity: 0, roughness: 0.8 })
    lightMats.push(wall)
    const top = soft(lin(color).scale(0.8), { roughness: 0.9 })
    const body = cast(boxTwoMats(w, h, d, wall, top))
    body.parent = g
    body.position.y = h / 2
    body.receiveShadows = true
    if (roof === 'pitched') {
      const roofMat = soft(0xd9534f, { roughness: 0.7 })
      roofMats.push(roofMat)
      const r = cast(mk(roofGeo, roofMat, g))
      r.scaling.set(Math.max(w, d) * 0.78, 0.8, Math.max(w, d) * 0.78)
      r.position.y = h + 0.4
    } else {
      const cap = mk(geo(CreateBoxVertexData({ width: w + 0.06, height: 0.16, depth: d + 0.06 })), snowCapMat, g)
      cap.position.y = h + 0.08
      cap.scaling.y = 0.001
      show(cap, false)
      snowCaps.push(cap)
    }
    g.position.set(x, CITY.y - 0.02, z)
    setKind(g, 'building')
    buildings.push({ group: g, bounce: 0, height: h })
  }

  // Đường: dải nhựa bám theo mặt đất, có vạch giữa; ướt thì sẫm và bóng hơn.
  const ROAD_W = 1.4
  const roadLen = ROAD_X1 - ROAD_X0
  const roadVD = CreateGroundVertexData({ width: roadLen, height: ROAD_W, subdivisionsX: Math.round(roadLen * 2), subdivisionsY: 2 })
  {
    const p = roadVD.positions as number[]
    for (let i = 0; i < p.length; i += 3) {
      p[i] += (ROAD_X0 + ROAD_X1) / 2
      p[i + 2] += ROAD_Z
      p[i + 1] = groundHeight(p[i], p[i + 2]) + 0.05
    }
    computeNormals(p, roadVD.indices!, roadVD.normals as number[])
  }
  const lineCanvas = document.createElement('canvas')
  lineCanvas.width = 64
  lineCanvas.height = 16
  const lg = lineCanvas.getContext('2d')!
  lg.fillStyle = '#ffffff'
  lg.fillRect(0, 0, 64, 16)
  lg.fillStyle = '#f5f0dc'
  lg.fillRect(4, 7, 30, 2)
  const roadTex = canvasTex(lineCanvas, true)
  roadTex.uScale = roadLen / 1.6
  const ROAD_DRY = lin(0x6d6d72)
  const ROAD_WET = lin(0x3d4350)
  const roadMat = soft(ROAD_DRY, { map: roadTex, roughness: 0.9 })
  new TerrainDetailPlugin(roadMat, { kind: 'road', asphalt: photo('asphalt.jpg') })
  const road = mk(geo(roadVD), roadMat)
  road.receiveShadows = true
  road.isPickable = false

  // Xe chạy hai chiều; tới đầu đường thì thu nhỏ biến mất rồi hiện lại ở đầu kia.
  type Car = { group: TransformNode; x: number; dir: 1 | -1; speed: number; z: number }
  const cars: Car[] = []
  const wheelGeo = geo(transformed(CreateCylinderVertexData({ diameter: 0.24, height: 0.08, tessellation: 12 }), Matrix.RotationX(Math.PI / 2)))
  const wheelMat = soft(0x2b2b2b)
  const glassMat = soft(0xbfe3f5, { roughness: 0.2 })
  const headMat = soft(0xfff6d0, { emissive: 0xfff2b0, emissiveIntensity: 0 })
  lightMats.push(headMat)
  const carBodyGeo = geo(CreateBoxVertexData({ width: 0.95, height: 0.3, depth: 0.46 }))
  const carCabGeo = geo(CreateBoxVertexData({ width: 0.5, height: 0.26, depth: 0.42 }))
  const headGeo = geo(CreateSphereVertexData({ diameter: 0.1, segments: 6 }))
  for (const [x, dir, color, speed] of [
    [2, 1, 0xff5a5f, 2.2],
    [16, 1, 0x3fa7ff, 1.8],
    [9, -1, 0xffc93c, 2],
    [25, -1, 0x7ed957, 2.4],
  ] as [number, 1 | -1, number, number][]) {
    const g = group()
    const inner = group(g)
    const bodyM = cast(mk(carBodyGeo, soft(color, { roughness: 0.4 }), inner))
    bodyM.position.y = 0.27
    const cab = mk(carCabGeo, glassMat, inner)
    cab.position.set(-0.05, 0.53, 0)
    for (const [wx, wz] of [
      [0.3, 0.22],
      [-0.3, 0.22],
      [0.3, -0.22],
      [-0.3, -0.22],
    ]) {
      const wh = mk(wheelGeo, wheelMat, inner)
      wh.position.set(wx, 0.12, wz)
    }
    for (const hz of [0.13, -0.13]) {
      const hl = mk(headGeo, headMat, inner)
      hl.position.set(0.48, 0.3, hz)
    }
    inner.rotation.y = dir === 1 ? 0 : Math.PI
    setKind(g, 'building')
    const z = ROAD_Z + (dir === 1 ? 0.33 : -0.33)
    cars.push({ group: g, x, dir, speed, z })
  }

  // Người đi bộ trên vỉa hè; trời mưa thì mở ô.
  type Walker = { group: TransformNode; umbrella: TransformNode; x: number; z: number; dir: 1 | -1; speed: number }
  const walkers: Walker[] = []
  const personBodyGeo = geo(transformed(CreateCylinderVertexData({ diameterTop: 0.2, diameterBottom: 0.28, height: 0.42, tessellation: 10 }), Matrix.Translation(0, 0.21, 0)))
  const headGeoP = geo(CreateSphereVertexData({ diameter: 0.22, segments: 10 }))
  const skinMat = soft(0xf2c9a0)
  const canopyGeo = geo(sphereSegmentData(0.42, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2.4))
  const stickGeo = geo(transformed(CreateCylinderVertexData({ diameter: 0.03, height: 0.5, tessellation: 6 }), Matrix.Translation(0, 0.25, 0)))
  const stickMat = soft(0x444444)
  for (const [x, z, dir, shirt, umb] of [
    [12, 6.55, 1, 0xe74c3c, 0xffd23f],
    [17.5, 6.55, -1, 0x3498db, 0xff6fb5],
    [14.5, 8.7, -1, 0x27ae60, 0x6ec6ff],
    [19.5, 8.7, 1, 0x9b59b6, 0xff8a3d],
  ] as [number, number, 1 | -1, number, number][]) {
    const g = group()
    cast(mk(personBodyGeo, soft(shirt), g))
    const head = mk(headGeoP, skinMat, g)
    head.position.y = 0.53
    const umbrella = group(g)
    mk(stickGeo, stickMat, umbrella)
    const canopy = cast(mk(canopyGeo, soft(umb, { roughness: 0.6, double: true }), umbrella))
    canopy.position.y = 0.42
    umbrella.position.set(0.04, 0.42, 0)
    umbrella.scaling.setAll(0.001)
    setKind(g, 'building')
    walkers.push({ group: g, umbrella, x, z, dir, speed: 0.45 + Math.random() * 0.2 })
  }
  let umbrellaAmount = 0
  let roadWet = 0
  let umbrellaAnnounced = false

  // ---------- Thú rừng ----------

  type AnimalKind = 'deer' | 'rabbit' | 'fox' | 'bear'
  type Animal = {
    kind: AnimalKind
    group: TransformNode
    legs: TransformNode[]
    x: number
    z: number
    tx: number
    tz: number
    heading: number
    speed: number
    size: number
    jump: number
    pause: number
    phase: number
    mode: 'wander' | 'shelter' | 'cave' | 'inCave'
    arrived: boolean
  }
  const animals: Animal[] = []
  const blackMat = soft(0x1d1d1d, { roughness: 0.4 })
  const whiteMat = soft(0xfaf7f0)
  const ballGeo = geo(CreateSphereVertexData({ diameter: 2, segments: 12 }))
  const legGeo = geo(transformed(CreateCylinderVertexData({ diameterTop: 2, diameterBottom: 1.7, height: 1, tessellation: 8 }), Matrix.Translation(0, -0.5, 0))) // trục quay ở đầu trên chân
  const coneGeo = geo(CreateCylinderVertexData({ diameterTop: 0, diameterBottom: 2, height: 1, tessellation: 10 }))

  const ball = (parent: Node, mat: Material, x: number, y: number, z: number, sx: number, sy = sx, sz = sx) => {
    const m = cast(mk(ballGeo, mat, parent))
    m.position.set(x, y, z)
    m.scaling.set(sx, sy, sz)
    return m
  }
  const cone = (parent: Node, mat: Material, x: number, y: number, z: number, r: number, h: number, rx = 0, rz = 0) => {
    const m = cast(mk(coneGeo, mat, parent))
    m.position.set(x, y, z)
    m.scaling.set(r, h, r)
    m.rotation.set(rx, 0, rz)
    return m
  }
  /** Bốn chân (trục quay ở hông) — xoay quanh z để bước. */
  const fourLegs = (parent: Node, mat: Material, hipY: number, dx: number, dz: number, len: number, r: number) =>
    [
      [dx, dz],
      [-dx, -dz],
      [dx, -dz],
      [-dx, dz],
    ].map(([lx, lz]) => {
      const leg = cast(mk(legGeo, mat, parent))
      leg.position.set(lx, hipY, lz)
      leg.scaling.set(r, len, r)
      return leg as TransformNode
    })
  /** Hai mắt đen nhỏ ở hai bên đầu. */
  const eyes = (parent: Node, x: number, y: number, z: number, r: number) => {
    ball(parent, blackMat, x, y, z, r)
    ball(parent, blackMat, x, y, -z, r)
  }

  // Mô hình đều quay mặt về +x, chân chạm đất ở y = 0.
  function makeDeer(): [TransformNode, TransformNode[]] {
    const g = group()
    const fur = soft(0xb5773d)
    const dark = soft(0x7a4f27)
    ball(g, fur, 0, 0.78, 0, 0.5, 0.3, 0.26)
    const legs = fourLegs(g, dark, 0.62, 0.3, 0.13, 0.62, 0.05)
    const neck = cast(mk(legGeo, fur, g))
    neck.position.set(0.36, 0.86, 0)
    neck.scaling.set(0.09, -0.42, 0.09)
    neck.rotation.z = -0.55
    ball(g, fur, 0.6, 1.2, 0, 0.19, 0.14, 0.13)
    ball(g, blackMat, 0.78, 1.17, 0, 0.035)
    eyes(g, 0.68, 1.25, 0.09, 0.025)
    cone(g, fur, 0.5, 1.33, 0.1, 0.05, 0.14, 0.5, 0.4)
    cone(g, fur, 0.5, 1.33, -0.1, 0.05, 0.14, -0.5, 0.4)
    for (const sz of [0.06, -0.06]) {
      const antler = mk(legGeo, dark, g)
      antler.position.set(0.56, 1.32, sz)
      antler.scaling.set(0.018, -0.26, 0.018)
      antler.rotation.set(sz > 0 ? -0.35 : 0.35, 0, 0.3)
    }
    ball(g, whiteMat, -0.5, 0.88, 0, 0.07)
    return [g, legs]
  }
  function makeRabbit(color: number): [TransformNode, TransformNode[]] {
    const g = group()
    const fur = soft(color)
    const pink = soft(0xffb3c1)
    ball(g, fur, 0, 0.24, 0, 0.27, 0.23, 0.21)
    ball(g, fur, 0.24, 0.43, 0, 0.16)
    for (const sz of [0.06, -0.06]) {
      ball(g, fur, 0.2, 0.68, sz, 0.045, 0.16, 0.06)
      ball(g, pink, 0.215, 0.68, sz, 0.02, 0.12, 0.035)
    }
    eyes(g, 0.36, 0.47, 0.08, 0.025)
    ball(g, pink, 0.4, 0.42, 0, 0.025)
    ball(g, whiteMat, -0.27, 0.28, 0, 0.07)
    const legs = [ball(g, fur, 0.14, 0.05, 0.1, 0.07, 0.05, 0.05), ball(g, fur, 0.14, 0.05, -0.1, 0.07, 0.05, 0.05)]
    return [g, legs]
  }
  function makeFox(): [TransformNode, TransformNode[]] {
    const g = group()
    const fur = soft(0xe8742a)
    const dark = soft(0x3a2a20)
    ball(g, fur, 0, 0.46, 0, 0.4, 0.19, 0.17)
    ball(g, whiteMat, 0.18, 0.4, 0, 0.18, 0.12, 0.12)
    const legs = fourLegs(g, dark, 0.38, 0.24, 0.09, 0.38, 0.04)
    ball(g, fur, 0.44, 0.62, 0, 0.17, 0.14, 0.15)
    cone(g, whiteMat, 0.62, 0.58, 0, 0.07, 0.2, 0, -Math.PI / 2)
    ball(g, blackMat, 0.72, 0.58, 0, 0.03)
    eyes(g, 0.56, 0.68, 0.08, 0.022)
    cone(g, fur, 0.4, 0.8, 0.08, 0.06, 0.16, 0.25, 0)
    cone(g, fur, 0.4, 0.8, -0.08, 0.06, 0.16, -0.25, 0)
    const tail = ball(g, fur, -0.55, 0.52, 0, 0.3, 0.11, 0.11)
    tail.rotation.z = 0.45
    ball(g, whiteMat, -0.8, 0.64, 0, 0.09, 0.07, 0.07)
    return [g, legs]
  }
  function makeBear(): [TransformNode, TransformNode[]] {
    const g = group()
    const fur = soft(0x6b4423)
    const muzzle = soft(0xb58a5e)
    ball(g, fur, 0, 0.72, 0, 0.58, 0.44, 0.42)
    const legs = fourLegs(g, fur, 0.5, 0.32, 0.22, 0.5, 0.13)
    ball(g, fur, 0.6, 1.0, 0, 0.29)
    ball(g, fur, 0.55, 1.25, 0.17, 0.09)
    ball(g, fur, 0.55, 1.25, -0.17, 0.09)
    ball(g, muzzle, 0.84, 0.94, 0, 0.12, 0.09, 0.1)
    ball(g, blackMat, 0.95, 0.97, 0, 0.04)
    eyes(g, 0.8, 1.08, 0.12, 0.03)
    return [g, legs]
  }

  /** Chỗ thú được đi: đồi cỏ, tránh hồ, sông, núi cao, đường và thành phố. */
  function okSpot(x: number, z: number) {
    const h = groundHeight(x, z)
    return h > 0.4 && lakeBowl(x, z) < 0.12 && riverBed(x, z) < 0.1 && mountainH(x, z) < 0.7 && !nearRoad(x, z, 1.2) && cityZone(x, z) < 0.05
  }
  function wanderTarget(a: Animal) {
    for (let i = 0; i < 40; i++) {
      const x = clamp(a.x + rand(-3.5, 3.5), -0.8, 10.2)
      const z = clamp(a.z + rand(-3, 3), -6, 6.6)
      if (okSpot(x, z)) {
        a.tx = x
        a.tz = z
        return
      }
    }
    a.tx = a.x
    a.tz = a.z
  }
  const ANIMALS: [AnimalKind, number, number, number, number, number?][] = [
    ['deer', 4.5, -2.5, 1.1, 0.75],
    ['rabbit', 1.5, 4.5, 0.75, 1.1, 0xf2efe9],
    ['rabbit', 7.5, 3.2, 0.7, 1.1, 0xb9a48c],
    ['fox', 0.5, -1.5, 1.0, 1.0],
    ['bear', 8.5, 0.8, 1.0, 0.55],
  ]
  for (const [kind, x, z, size, speed, color] of ANIMALS) {
    const [g, legs] = kind === 'deer' ? makeDeer() : kind === 'rabbit' ? makeRabbit(color ?? 0xffffff) : kind === 'fox' ? makeFox() : makeBear()
    setKind(g, 'animal')
    g.scaling.setAll(size)
    const a: Animal = { kind, group: g, legs, x, z, tx: x, tz: z, heading: rand(0, Math.PI * 2), speed, size, jump: 0, pause: rand(0, 2), phase: rand(0, 10), mode: 'wander', arrived: true }
    animals.push(a)
  }

  // Chim: bay vòng trên rừng, vỗ cánh; mưa thì về đậu trên ngọn cây.
  type Bird = { group: TransformNode; wings: TransformNode[]; pos: Vector3; angle: number; radius: number; h: number; cx: number; cz: number; dir: 1 | -1; jump: number; heading: number }
  const birds: Bird[] = []
  for (const [color, cx, cz, radius, h, dir] of [
    [0x3f9cff, 3.5, -1, 4.5, 5.2, 1],
    [0xff5a5f, 5.5, 1.5, 3.2, 4.4, -1],
  ] as [number, number, number, number, number, 1 | -1][]) {
    const g = group()
    const mat = soft(color)
    ball(g, mat, 0, 0, 0, 0.17, 0.12, 0.12)
    ball(g, mat, 0.15, 0.08, 0, 0.09)
    cone(g, soft(0xffb020), 0.26, 0.07, 0, 0.035, 0.1, 0, -Math.PI / 2)
    eyes(g, 0.2, 0.11, 0.06, 0.015)
    cone(g, mat, -0.2, 0.02, 0, 0.06, 0.16, 0, Math.PI / 2)
    const wings = [1, -1].map((side) => {
      const pivot = group(g)
      pivot.position.set(0, 0.05, side * 0.08)
      ball(pivot, mat, 0, 0, side * 0.16, 0.11, 0.02, 0.17)
      return pivot
    })
    setKind(g, 'animal')
    g.scaling.setAll(1.2)
    const angle = rand(0, Math.PI * 2)
    birds.push({ group: g, wings, pos: new Vector3(cx + Math.cos(angle) * radius, h, cz + Math.sin(angle) * radius), angle, radius, h, cx, cz, dir, jump: 0, heading: 0 })
  }

  // Hang gấu ở chân núi trước mặt.
  const CAVE = new Vector3(8.2, groundHeight(8.2, -1.25) - 0.05, -1.25)
  const caveGroup = group()
  const caveHole = mk(geo(circleData(0.62, 24, 0, Math.PI)), soft(0x231c18, { roughness: 1 }), caveGroup)
  caveHole.position.z = 0.02
  cast(mk(geo(torusArcData(0.66, 0.15, 8, 18, Math.PI)), soft(0x8a847a, { roughness: 1 }), caveGroup))
  caveGroup.position.copyFrom(CAVE)
  caveGroup.rotation.x = -0.25
  const CAVE_MOUTH = { x: CAVE.x, z: CAVE.z + 0.7 }
  let wasSheltering = false
  let hideAnnounced = false

  // ---------- Bến cảng: cầu tàu, tàu cá, thuyền buồm, hải đăng ----------

  /** Độ cao mặt biển (sóng) tại (x, z) — dùng chung cho mặt nước và tàu. */
  const seaWave = (x: number, z: number) =>
    Math.sin(x * 0.5 + clock * 1.6) * 0.07 + Math.sin(z * 0.7 + x * 0.3 + clock * 1.1) * 0.05 + (state.wind ? Math.sin(x * 1.3 - clock * 3) * 0.05 : 0)

  const PIER = { x0: SHORE_X + 0.4, x1: SHORE_X - 4.4, z: 3.6, w: 1.3, y: 0.42 }
  const woodMat = soft(0xa0703f, { roughness: 0.9 })
  const woodDark = soft(0x6e4a28, { roughness: 0.9 })
  const pierGroup = group()
  const deck = cast(mk(geo(CreateBoxVertexData({ width: PIER.x0 - PIER.x1, height: 0.14, depth: PIER.w })), woodMat, pierGroup))
  deck.position.set((PIER.x0 + PIER.x1) / 2, PIER.y, PIER.z)
  deck.receiveShadows = true
  const postGeo = geo(CreateCylinderVertexData({ diameter: 0.16, height: 1.6, tessellation: 8 }))
  for (let x = PIER.x1 + 0.2; x < PIER.x0; x += 1.1)
    for (const dz of [-PIER.w / 2 + 0.08, PIER.w / 2 - 0.08]) {
      const post = mk(postGeo, woodDark, pierGroup)
      post.position.set(x, PIER.y - 0.6, PIER.z + dz)
    }
  // Thùng cá dỡ lên cầu tàu (hiện dần theo số chuyến).
  const crates: Mesh[] = []
  const crateGeo = geo(CreateBoxVertexData({ width: 0.34, height: 0.24, depth: 0.34 }))
  for (let i = 0; i < 4; i++) {
    const cr = cast(mk(crateGeo, soft(0x5b8fd1)))
    cr.position.set(PIER.x0 - 0.5 - (i % 2) * 0.42, PIER.y + 0.19 + Math.floor(i / 2) * 0.25, PIER.z + 0.3)
    show(cr, false)
    crates.push(cr)
  }
  let cratesShown = 0

  type Boat = {
    kind: 'fish' | 'sail'
    group: TransformNode
    x: number
    z: number
    heading: number
    dock: { x: number; z: number; heading: number }
    route: { x: number; z: number }[]
    mode: 'docked' | 'out' | 'fishing' | 'return'
    wait: number
    bounce: number
    extra: TransformNode // lưới (tàu cá) / buồm (thuyền buồm)
  }
  const boats: Boat[] = []

  // Tàu cá.
  {
    const g = group()
    cast(mk(geo(hullData(2, 0.55, 0.85)), soft(0xd94848, { roughness: 0.6 }), g))
    const stripe = mk(geo(CreateBoxVertexData({ width: 2.05, height: 0.08, depth: 0.87 })), whiteMat, g)
    stripe.position.set(0.05, 0.3, 0)
    const cabin = cast(mk(geo(CreateBoxVertexData({ size: 0.6, height: 0.5 })), whiteMat, g))
    cabin.position.set(-0.4, 0.65, 0)
    const roof = mk(geo(CreateBoxVertexData({ width: 0.72, height: 0.08, depth: 0.72 })), soft(0x2f6fd1), g)
    roof.position.set(-0.4, 0.94, 0)
    const mast = mk(geo(CreateCylinderVertexData({ diameter: 0.06, height: 1.1, tessellation: 6 })), woodDark, g)
    mast.position.set(0.35, 0.95, 0)
    const net = mk(geo(sphereSegmentData(0.7, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)), soft(0x2e8b57, { transparent: true, opacity: 0.55, wireframe: true }), g)
    net.position.set(-1.4, 0.1, 0)
    show(net, false)
    setKind(g, 'boat')
    const dock = { x: PIER.x1 + 1.6, z: PIER.z - 1.05, heading: Math.PI } // mũi quay ra biển
    boats.push({ kind: 'fish', group: g, x: dock.x, z: dock.z, heading: dock.heading, dock, route: [], mode: 'docked', wait: 0, bounce: 0, extra: net })
  }
  // Thuyền buồm.
  {
    const g = group()
    cast(mk(geo(hullData(1.5, 0.4, 0.6)), whiteMat, g))
    const mast = mk(geo(CreateCylinderVertexData({ diameter: 0.06, height: 2.1, tessellation: 6 })), woodDark, g)
    mast.position.set(0.1, 1.25, 0)
    const sail = cast(
      mk(
        geo(
          facesData(
            [
              [
                [0, 0, 0],
                [0, 1.7, 0],
                [-1.05, 0, 0],
              ],
            ],
            [0, 0.5, -1],
          ),
        ),
        soft(0xffb020, { double: true, roughness: 0.8 }),
        g,
      ),
    )
    sail.position.set(0.06, 0.35, 0)
    const flag = mk(geo(CreatePlaneVertexData({ width: 0.3, height: 0.16 })), soft(0xff4d6d, { double: true }), g)
    flag.position.set(-0.05, 2.25, 0)
    setKind(g, 'boat')
    const dock = { x: PIER.x1 + 1.3, z: PIER.z + 1.0, heading: Math.PI }
    boats.push({ kind: 'sail', group: g, x: dock.x, z: dock.z, heading: dock.heading, dock, route: [], mode: 'docked', wait: 0, bounce: 0, extra: sail })
  }

  // Hải đăng trên mỏm đá ngoài khơi.
  const LIGHTHOUSE = new Vector3(SHORE_X - 5.5, 0, -4.5)
  const lighthouse = group()
  const lhRock = cast(mk(geo(CreateIcoSphereVertexData({ radius: 1, subdivisions: 2, flat: true })), soft(0x8a847a, { roughness: 1 }), lighthouse))
  lhRock.scaling.set(1.5, 0.7, 1.3)
  lhRock.position.y = -0.1
  lhRock.receiveShadows = true
  const towerGeo = geo(CreateCylinderVertexData({ diameterTop: 0.64, diameterBottom: 0.92, height: 0.85, tessellation: 16 }))
  const redMat = soft(0xd93636)
  for (let i = 0; i < 3; i++) {
    const band = cast(mk(towerGeo, i % 2 ? redMat : whiteMat, lighthouse))
    band.scaling.set(1 - i * 0.12, 1, 1 - i * 0.12)
    band.position.y = 0.75 + i * 0.85
  }
  const lampMat = soft(0xfff3b0, { emissive: 0xffe066, emissiveIntensity: 0.3 })
  const lamp = mk(geo(CreateCylinderVertexData({ diameter: 0.52, height: 0.4, tessellation: 12 })), lampMat, lighthouse)
  lamp.position.y = 3.15
  const lhCap = mk(geo(CreateCylinderVertexData({ diameterTop: 0, diameterBottom: 0.72, height: 0.4, tessellation: 12 })), redMat, lighthouse)
  lhCap.position.y = 3.55
  // Chùm sáng: nón hở hai đầu, đỉnh nón ở đèn, loe ra theo +x.
  const beamVD = transformed(
    CreateCylinderVertexData({ diameterTop: 0, diameterBottom: 2.2, height: 14, tessellation: 20, cap: Mesh.NO_CAP }),
    Matrix.Translation(0, -7, 0).multiply(Matrix.RotationZ(Math.PI / 2)),
  )
  const beamMat = basic(0xfff0a0, { transparent: true, opacity: 0, depthWrite: false, additive: true, double: true })
  const beam = mk(geo(beamVD), beamMat, lighthouse)
  beam.position.y = 3.15
  beam.isPickable = false
  lighthouse.position.copyFrom(LIGHTHOUSE)
  setKind(lighthouse, 'lighthouse')
  let beamTime = 0

  /** Còi tàu: hai nốt trầm kéo dài (tổng hợp bằng Web Audio). */
  function horn() {
    const o = sfxOutput()
    if (!o || o.ctx.state !== 'running') return
    const { ctx, out } = o
    const t = ctx.currentTime
    const g = ctx.createGain()
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = 900
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.35, t + 0.08)
    g.gain.setValueAtTime(0.35, t + 0.75)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1)
    for (const fr of [155, 196]) {
      const osc = ctx.createOscillator()
      osc.type = 'sawtooth'
      osc.frequency.value = fr
      osc.connect(f)
      osc.start(t)
      osc.stop(t + 1.15)
    }
    f.connect(g).connect(out)
  }

  const FISH_SPOTS = [
    { x: SHORE_X - 7.5, z: -8.5 },
    { x: SHORE_X - 8, z: 0.5 },
    { x: SHORE_X - 3.5, z: -9 },
  ]
  function sendBoat(b: Boat) {
    if (b.kind === 'fish') {
      const spot = FISH_SPOTS[Math.floor(Math.random() * FISH_SPOTS.length)]
      b.route = [{ x: b.dock.x - 2.5, z: b.dock.z - 0.5 }, spot]
      b.mode = 'out'
      horn()
      say('boatGo', 0)
    } else {
      const cx = SHORE_X - 8.5
      const cz = -1.5
      const r = 2.8
      b.route = [{ x: b.dock.x - 2.5, z: b.dock.z + 0.3 }]
      for (let i = 0; i <= 8; i++) {
        const a = Math.PI * 0.5 + (i / 8) * Math.PI * 2
        b.route.push({ x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r })
      }
      b.route.push({ x: b.dock.x - 2.5, z: b.dock.z + 0.3 }, { x: b.dock.x, z: b.dock.z })
      b.mode = 'out'
      say(state.wind ? 'sail' : 'sailCalm', 0)
    }
  }
  function returnBoat(b: Boat) {
    b.route = [
      { x: b.dock.x - 2.5, z: b.dock.z },
      { x: b.dock.x, z: b.dock.z },
    ]
    b.mode = 'return'
  }

  // ---------- Thêm tương tác: cá và vịt ở hồ, bướm, xe bấm còi, người vẫy tay, khói ống khói ----------

  /** Tiếng kêu ngắn tổng hợp (vịt kêu, còi xe): vài nốt nối nhau. */
  function beep(type: OscillatorType, notes: [number, number, number][], vol = 0.18, cutoff = 2400) {
    const o = sfxOutput()
    if (!o || o.ctx.state !== 'running') return
    const { ctx, out } = o
    const t0 = ctx.currentTime
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = cutoff
    f.connect(out)
    for (const [freq, start, len] of notes) {
      const g = ctx.createGain()
      g.gain.setValueAtTime(0.0001, t0 + start)
      g.gain.exponentialRampToValueAtTime(vol, t0 + start + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + start + len)
      const osc = ctx.createOscillator()
      osc.type = type
      osc.frequency.setValueAtTime(freq, t0 + start)
      osc.frequency.exponentialRampToValueAtTime(freq * 0.8, t0 + start + len)
      osc.connect(g).connect(f)
      osc.start(t0 + start)
      osc.stop(t0 + start + len + 0.05)
    }
  }
  const quack = () =>
    beep(
      'sawtooth',
      [
        [620, 0, 0.14],
        [560, 0.18, 0.16],
      ],
      0.12,
      1500,
    )
  const honk = () =>
    beep(
      'square',
      [
        [440, 0, 0.12],
        [440, 0.18, 0.16],
      ],
      0.1,
      1800,
    )

  // Cá: nhảy vọt lên khỏi mặt hồ rồi lặn xuống.
  const fishMat = soft(0xff8c42, { roughness: 0.5 })
  const fish = group()
  const fishInner = group(fish)
  ball(fishInner, fishMat, 0, 0, 0, 0.3, 0.16, 0.12)
  cone(fishInner, fishMat, -0.36, 0, 0, 0.12, 0.2, 0, Math.PI / 2)
  eyes(fishInner, 0.2, 0.05, 0.06, 0.02)
  show(fish, false)
  const fishJump = { t: 1, x: 0, z: 0, dx: 0, dz: 0 }
  function jumpFish() {
    const a = rand(0, Math.PI * 2)
    const r = rand(0, 0.6)
    const dir = rand(0, Math.PI * 2)
    fishJump.t = 0
    fishJump.x = LAKE.x + Math.cos(a) * r - Math.cos(dir) * 0.55
    fishJump.z = LAKE.z + Math.sin(a) * r - Math.sin(dir) * 0.55
    fishJump.dx = Math.cos(dir) * 1.1
    fishJump.dz = Math.sin(dir) * 1.1
    fish.rotation.y = Math.atan2(-fishJump.dz, fishJump.dx)
    show(fish, true)
  }

  // Vịt mẹ và vịt con bơi vòng quanh hồ.
  type Duck = { group: TransformNode; a: number; r: number; size: number; bounce: number }
  const ducks: Duck[] = []
  for (const [color, a, size] of [
    [0xfaf7f0, 0, 1],
    [0xffd54f, -0.45, 0.6],
  ] as [number, number, number][]) {
    const g = group()
    const mat = soft(color)
    ball(g, mat, 0, 0.12, 0, 0.3, 0.18, 0.22)
    ball(g, mat, 0.22, 0.36, 0, 0.13)
    cone(g, soft(0xff9800), 0.38, 0.34, 0, 0.05, 0.14, 0, -Math.PI / 2)
    eyes(g, 0.3, 0.4, 0.07, 0.018)
    cone(g, mat, -0.3, 0.2, 0, 0.08, 0.14, 0, Math.PI / 2.6)
    g.scaling.setAll(size * 1.3)
    ducks.push({ group: g, a, r: 1, size, bounce: 0 })
  }

  // Bướm: bay lên từ bông hoa bé chạm, lượn vài vòng rồi đậu lại.
  type Butterfly = { group: TransformNode; wings: TransformNode[]; life: number; flower: Vector3; seed: number }
  const butterflies: Butterfly[] = []
  const wingGeo = geo(circleData(0.2, 12))
  for (const color of [0xff6fb5, 0xffd23f, 0x6ec6ff, 0xb388ff, 0xff8a3d, 0x7ed957]) {
    const g = group()
    const mat = soft(color, { double: true, roughness: 0.6 })
    ball(g, blackMat, 0, 0, 0, 0.12, 0.03, 0.03)
    const wings = [1, -1].map((side) => {
      const pivot = group(g)
      const w = mk(wingGeo, mat, pivot)
      w.rotation.x = -Math.PI / 2
      w.position.z = side * 0.18
      return pivot
    })
    show(g, false)
    butterflies.push({ group: g, wings, life: 0, flower: new Vector3(), seed: rand(0, 10) })
  }
  const BUTTERFLY_LIFE = 9
  function releaseButterflies(at: Vector3) {
    let n = 0
    for (const b of butterflies) {
      if (b.life > 0 || n >= 3) continue
      b.life = BUTTERFLY_LIFE
      b.flower.copyFrom(at)
      b.seed = rand(0, 10)
      show(b.group, true)
      n++
    }
    return n > 0
  }

  // Xe: bé chạm thì bấm còi và nảy lên; người đi bộ: dừng lại, quay ra vẫy tay.
  const carState = cars.map(() => ({ hop: 0 }))
  cars.forEach((cr) => setKind(cr.group, 'car'))
  const armGeo = geo(transformed(CreateCylinderVertexData({ diameter: 0.06, height: 0.28, tessellation: 6 }), Matrix.Translation(0, -0.14, 0)))
  const walkerState = walkers.map((w) => {
    setKind(w.group, 'walker')
    const arms = [1, -1].map((side) => {
      const pivot = group(w.group)
      pivot.position.set(0, 0.4, side * 0.13)
      mk(armGeo, skinMat, pivot)
      return pivot
    })
    return { arms, wave: 0 }
  })

  // Ống khói trên các nhà mái dốc: trời lạnh thì nhả khói (nhà đốt lò sưởi).
  type Puff = { mesh: Mesh; mat: PBRMaterial; life: number; x: number; y: number; z: number }
  type Chimney = { top: Vector3; timer: number; puffs: Puff[] }
  const chimneys: Chimney[] = []
  const chimneyGeo = geo(CreateBoxVertexData({ width: 0.2, height: 0.7, depth: 0.2 }))
  const chimneyMat = soft(0x9c4a3a, { roughness: 0.9 })
  BUILDINGS.forEach(([x, z, w, d, h, , roofKind], i) => {
    if (roofKind !== 'pitched') return
    const ch = cast(mk(chimneyGeo, chimneyMat, buildings[i].group))
    ch.position.set(w * 0.22, h + 0.55, -d * 0.15)
    const puffs: Puff[] = []
    for (let k = 0; k < 6; k++) {
      const mat = soft(0xe8e8e8, { transparent: true, opacity: 0, depthWrite: false, roughness: 1 })
      const mesh = mk(ballGeo, mat)
      mesh.isPickable = false
      show(mesh, false)
      puffs.push({ mesh, mat, life: 0, x: 0, y: 0, z: 0 })
    }
    chimneys.push({ top: new Vector3(x + w * 0.22, CITY.y + h + 0.95, z - d * 0.15), timer: rand(0, 0.6), puffs })
  })

  // ---------- Sự kiện ngẫu nhiên: cá voi, máy bay, khinh khí cầu, đàn chim ----------

  type Visitor = { group: TransformNode; active: boolean; t: number; x: number; y: number; tap: number }
  const visitor = (g: TransformNode): Visitor => {
    show(g, false)
    return { group: g, active: false, t: 0, x: 0, y: 0, tap: 0 }
  }

  // Cá voi ngoi lên giữa biển, phun vòi nước.
  const whaleMat = soft(0x3d5a78, { roughness: 0.5 })
  const whaleG = group()
  ball(whaleG, whaleMat, 0, 0, 0, 1.5, 0.55, 0.6)
  cone(whaleG, whaleMat, -1.6, 0.3, 0, 0.35, 0.5, 0, Math.PI / 2.4)
  eyes(whaleG, 1.05, 0.15, 0.4, 0.06)
  const whale = visitor(whaleG)

  // Hạt vẽ bằng shader chấm (xem đầu file). Ẩn một hạt: đưa nó xuống y = -100 (dưới đất).
  const whiteTex = (() => {
    const cv = document.createElement('canvas')
    cv.width = cv.height = 4
    const g = cv.getContext('2d')!
    g.fillStyle = '#ffffff'
    g.fillRect(0, 0, 4, 4)
    return canvasTex(cv)
  })()
  const fogGamma = new Color3()
  const dotSets: { mat: ShaderMaterial; fog: boolean }[] = []
  /** n chấm: pos (x, y, z mỗi chấm) để ghi vào, flush() để đẩy lên GPU. size theo kiểu PointsMaterial của three.js. */
  const makeDots = (n: number, o: { size?: number; pixel?: number; tex?: Texture; color: Color3; opacity: number; fog?: boolean }) => {
    const pos = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) pos[i * 3 + 1] = -100
    const quad = new Float32Array(n * 12)
    const uvs = new Float32Array(n * 8)
    const idx = new Uint32Array(n * 6)
    for (let i = 0; i < n; i++) {
      uvs.set([0, 0, 1, 0, 1, 1, 0, 1], i * 8)
      idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6)
    }
    const mesh = new Mesh(name('dots'), scene)
    const vd = new VertexData()
    vd.positions = quad
    vd.uvs = uvs
    vd.indices = idx
    vd.applyToMesh(mesh, true)
    mesh.isPickable = false
    mesh.alwaysSelectAsActiveMesh = true
    const mat = new ShaderMaterial(
      name('dotsMat'),
      scene,
      { vertex: 'wtDots', fragment: 'wtDots' },
      { attributes: ['position', 'uv'], uniforms: ['view', 'projection', 'size', 'pixelSize', 'viewport', 'color', 'opacity', 'fogColor', 'fogRange', 'useFog'], samplers: ['tex'], needAlphaBlending: true },
    )
    mat.backFaceCulling = false
    mat.disableDepthWrite = true
    mat.setTexture('tex', o.tex ?? whiteTex)
    // three.js: chấm rộng size·(nửa chiều cao màn hình)/(độ sâu) điểm ảnh ⇒ cạnh theo thế giới = size·tan(fov/2).
    mat.setFloat('size', (o.size ?? 0) * Math.tan(camera.fov / 2))
    mat.setFloat('pixelSize', o.pixel ?? 0)
    mat.setColor3('color', o.color)
    mat.setFloat('opacity', o.opacity)
    mat.setFloat('useFog', o.fog === false ? 0 : 1)
    mat.setVector2('fogRange', new Vector2(30, 105)) // như sương mù của bản cũ
    mesh.material = mat
    dotSets.push({ mat, fog: o.fog !== false })
    const flush = () => {
      for (let i = 0; i < n; i++) {
        const x = pos[i * 3]
        const y = pos[i * 3 + 1]
        const z = pos[i * 3 + 2]
        const b = i * 12
        quad[b] = quad[b + 3] = quad[b + 6] = quad[b + 9] = x
        quad[b + 1] = quad[b + 4] = quad[b + 7] = quad[b + 10] = y
        quad[b + 2] = quad[b + 5] = quad[b + 8] = quad[b + 11] = z
      }
      mesh.updateVerticesData(VertexBuffer.PositionKind, quad, false, false)
    }
    flush()
    return { pos, flush, mesh, mat }
  }

  const SPOUT_N = 36
  const spoutP = makeDots(SPOUT_N, { size: 0.22, color: srgb(0xe8f6ff), opacity: 0.85 })
  const spoutPos = spoutP.pos
  const spoutVel = new Float32Array(SPOUT_N * 3)
  show(spoutP.mesh, false)
  let spoutTime = 0
  function startSpout() {
    spoutTime = 2.2
    show(spoutP.mesh, true)
    for (let i = 0; i < SPOUT_N; i++) spoutPos[i * 3 + 1] = -100
  }

  // Máy bay bay ngang trời; ban đêm có đèn nháy.
  const planeG = group()
  const planeWhite = soft(0xf4f6f8, { roughness: 0.4 })
  const planeBlue = soft(0x2f6fd0, { roughness: 0.4 })
  ball(planeG, planeWhite, 0, 0, 0, 1.1, 0.2, 0.2)
  ball(planeG, planeBlue, 0, 0, 0, 0.3, 0.04, 1.2)
  ball(planeG, planeBlue, -0.95, 0.25, 0, 0.18, 0.25, 0.03)
  ball(planeG, planeBlue, -0.95, 0.05, 0, 0.15, 0.03, 0.4)
  const blink = mk(ballGeo, basic(0xff3b30, { fog: false }), planeG)
  blink.scaling.setAll(0.09)
  blink.position.set(0, 0.22, 0)
  planeG.scaling.setAll(1.3)
  const plane = visitor(planeG)

  // Khinh khí cầu sọc màu trôi chậm, có gió thì trôi nhanh hơn.
  const balloonCanvas = document.createElement('canvas')
  balloonCanvas.width = 128
  balloonCanvas.height = 8
  {
    const g = balloonCanvas.getContext('2d')!
    const cols = ['#ff5a5f', '#ffd23f', '#3fa7ff', '#7ed957']
    for (let k = 0; k < 8; k++) {
      g.fillStyle = cols[k % cols.length]
      g.fillRect(k * 16, 0, 16, 8)
    }
  }
  const balloonTex = canvasTex(balloonCanvas)
  const balloonG = group()
  const envelope = cast(mk(geo(sphereSegmentData(1, 24, 16, 0, Math.PI * 2, 0, Math.PI)), soft(0xffffff, { map: balloonTex, roughness: 0.7 }), balloonG))
  envelope.scaling.set(1, 1.15, 1)
  cone(balloonG, soft(0xffd23f), 0, -1.05, 0, 0.55, 0.5, Math.PI)
  const basket = mk(geo(CreateBoxVertexData({ size: 0.42, height: 0.32 })), soft(0x8d5a2b, { roughness: 0.9 }), balloonG)
  basket.position.y = -1.75
  const flameMat = basic(0xffa030, { transparent: true, opacity: 0, fog: false })
  const flame = mk(ballGeo, flameMat, balloonG)
  flame.scaling.set(0.12, 0.25, 0.12)
  flame.position.y = -1.35
  const balloon = visitor(balloonG)

  // Đàn chim bay thành hình chữ V.
  const flockG = group()
  const flockWings: TransformNode[] = []
  const flockMat = soft(0x45465a)
  for (let k = 0; k < 7; k++) {
    const row = Math.ceil(k / 2)
    const side = k === 0 ? 0 : k % 2 ? 1 : -1
    const bird = group(flockG)
    bird.position.set(-row * 0.8, 0, side * row * 0.7)
    ball(bird, flockMat, 0, 0, 0, 0.18, 0.08, 0.08)
    for (const s of [1, -1]) {
      const pivot = group(bird)
      ball(pivot, flockMat, 0, 0, s * 0.2, 0.1, 0.015, 0.22)
      flockWings.push(pivot)
    }
  }
  flockG.scaling.setAll(1.3)
  const flock = visitor(flockG)

  const SKY_X0 = -20
  const SKY_X1 = 42
  let eventTimer = rand(10, 20)
  let rainTimer = rand(40, 80)
  function startVisitor(kind: 'whale' | 'plane' | 'balloon' | 'flock') {
    if (kind === 'whale') {
      whale.active = true
      whale.t = 0
      whale.x = rand(SHORE_X - 12, SHORE_X - 6)
      whale.y = rand(-7, 1)
      whale.group.rotation.y = Math.random() < 0.5 ? 0.3 : Math.PI - 0.3
    } else {
      const v = kind === 'plane' ? plane : kind === 'balloon' ? balloon : flock
      v.active = true
      v.t = 0
      v.x = SKY_X0
      v.y = kind === 'plane' ? 11 : kind === 'balloon' ? 8.8 : 9.4
    }
  }
  function randomEvent() {
    const options: ('whale' | 'plane' | 'balloon' | 'flock')[] = []
    const stormy = clouds.some((cl) => cl.raining > 0)
    if (!whale.active) options.push('whale')
    if (!plane.active) options.push('plane')
    if (!balloon.active && !stormy && sunAmount > 0.4) options.push('balloon')
    if (!flock.active && !stormy && sunAmount > 0.3) options.push('flock')
    if (options.length) startVisitor(options[Math.floor(Math.random() * options.length)])
  }

  /** Hồ: cá nhảy lên; hồ đóng băng thì chỉ nói về hồ. */
  function tapLake() {
    if (snowCover * 1.5 < 0.5) {
      jumpFish()
      say('fish', 0)
    } else say('lake', 0)
  }

  /** Chạm các vật nhỏ bằng vùng chạm nới rộng; trả về true nếu đã xử lý. */
  function tapExtras(ray: Ray): boolean {
    const p = new Vector3()
    if (whale.active && rayDist(ray, p.set(whale.x, whale.group.position.y + 0.3, whale.y)) < 2) {
      startSpout()
      showRipple(p, 2)
      sfxPop()
      say('whale', 0)
      return true
    }
    if (plane.active && rayDist(ray, plane.group.position) < 2.2) {
      plane.tap = 1
      showRipple(plane.group.position, 2)
      sfxPop()
      say('plane', 0)
      return true
    }
    if (balloon.active && rayDist(ray, p.set(balloon.group.position.x, balloon.group.position.y - 0.5, balloon.group.position.z)) < 2) {
      balloon.tap = 2
      showRipple(balloon.group.position, 2.2)
      sfxPop()
      say('balloon', 0)
      return true
    }
    if (flock.active && rayDist(ray, p.set(flock.group.position.x - 1.5, flock.group.position.y, flock.group.position.z)) < 2.5) {
      flock.tap = 2
      showRipple(p, 2.2)
      sfxPop()
      say('flock', 0)
      return true
    }
    for (const d of ducks) {
      if (!shown(d.group)) continue
      if (rayDist(ray, p.set(d.group.position.x, d.group.position.y + 0.3, d.group.position.z)) < 0.5 + 0.3 * d.size) {
        d.bounce = 0.6
        showRipple(p, 0.9)
        quack()
        say('duck', 0)
        return true
      }
    }
    if (rayDist(ray, p.set(LAKE.x, lake.position.y, LAKE.z)) < 0.8) {
      showRipple(p, 1.2)
      sfxPop()
      tapLake()
      return true
    }
    for (let i = 0; i < walkers.length; i++) {
      const w = walkers[i]
      if (rayDist(ray, p.set(w.group.position.x, w.group.position.y + 0.35, w.group.position.z)) < 0.5) {
        tried.add('city')
        walkerState[i].wave = 2.5
        showRipple(p, 0.8)
        sfxPop()
        say('walker', 0)
        return true
      }
    }
    for (let i = 0; i < cars.length; i++) {
      const cr = cars[i]
      if (cr.group.scaling.x < 0.5) continue
      if (rayDist(ray, p.set(cr.group.position.x, cr.group.position.y + 0.3, cr.group.position.z)) < 0.6) {
        tried.add('city')
        carState[i].hop = 0.5
        showRipple(p, 0.9)
        honk()
        say(roadWet > 0.3 ? 'carWet' : 'car', 0)
        return true
      }
    }
    // Hoa nhỏ nên cũng nới vùng chạm quanh bông hoa.
    let bestF: Flower | null = null
    let bestD = 0.5
    for (const f of flowers) {
      if (f.group.scaling.x < 0.2) continue
      const d = rayDist(ray, p.set(f.group.position.x, f.group.position.y + 0.62 * f.group.scaling.y, f.group.position.z))
      if (d < bestD) {
        bestD = d
        bestF = f
      }
    }
    if (bestF) {
      bestF.bounce = 0.6
      showRipple(bestF.group.position, 0.8)
      sfxPop()
      say(releaseButterflies(bestF.group.position) ? 'butterfly' : 'flower', 0)
      return true
    }
    return false
  }

  /** Cập nhật mọi thứ ở phần này mỗi khung hình. */
  function updateExtras(dt: number) {
    // Cá nhảy.
    const lakeY = lake.position.y
    if (fishJump.t < 1) {
      fishJump.t = Math.min(1, fishJump.t + dt / 1.1)
      const t = fishJump.t
      fish.position.set(fishJump.x + fishJump.dx * t, lakeY - 0.15 + Math.sin(Math.PI * t) * 1.3, fishJump.z + fishJump.dz * t)
      fishInner.rotation.z = Math.cos(Math.PI * t) * 0.9
      if (t >= 1) {
        show(fish, false)
        fish.position.y = lakeY + 0.02
        showRipple(fish.position, 0.7)
      }
    }

    // Vịt: bơi vòng; hồ đóng băng thì lên bờ trốn rét (ẩn đi).
    const frozen = clamp01(snowCover * 1.5)
    for (const d of ducks) {
      d.a += dt * 0.22
      d.bounce = Math.max(0, d.bounce - dt)
      // Bơi theo vòng bầu dục nằm gọn trong lòng hồ.
      const x = LAKE.x + Math.cos(d.a) * 1.5 * d.r
      const z = LAKE.z + Math.sin(d.a) * 1.1 * d.r
      const tx = -Math.sin(d.a) * 1.5
      const tz = Math.cos(d.a) * 1.1
      const hop = d.bounce > 0 ? Math.sin(Math.PI * (1 - d.bounce / 0.6)) * 0.35 : 0
      d.group.position.set(x, lakeY - 0.04 + Math.sin(clock * 2.5 + d.a * 3) * 0.02 + hop, z)
      d.group.rotation.y = Math.atan2(-tz, tx)
      d.group.rotation.z = d.bounce > 0 ? Math.sin(d.bounce * 25) * 0.2 : 0
      const s = d.size * 1.3 * (1 - smooth(0.4, 0.7, frozen))
      show(d.group, s > 0.02)
      d.group.scaling.setAll(Math.max(0.001, s))
    }

    // Bướm: lượn quanh bông hoa, cuối đời thì sà xuống đậu rồi biến mất.
    for (const b of butterflies) {
      if (b.life <= 0) continue
      b.life -= dt
      const age = BUTTERFLY_LIFE - b.life
      const up = smooth(0, 1.5, age) * (1 - smooth(BUTTERFLY_LIFE - 2, BUTTERFLY_LIFE - 0.3, age))
      const a = age * 1.6 + b.seed
      b.group.position.set(b.flower.x + Math.sin(a) * 1.3 * up, b.flower.y + 0.7 + up * (1.2 + Math.sin(a * 1.7) * 0.4), b.flower.z + Math.cos(a * 0.8) * 1.1 * up)
      b.group.rotation.y = -a
      const flap = Math.sin(clock * 28 + b.seed) * 0.9 * (up > 0.05 ? 1 : 0.3)
      b.wings[0].rotation.x = -flap
      b.wings[1].rotation.x = flap
      if (b.life <= 0) show(b.group, false)
    }

    // Xe nảy khi bấm còi.
    cars.forEach((cr, i) => {
      const st = carState[i]
      st.hop = Math.max(0, st.hop - dt)
      if (st.hop > 0) cr.group.position.y += Math.sin(Math.PI * (1 - st.hop / 0.5)) * 0.3
    })

    // Người đi bộ: vung tay khi đi; được chạm thì dừng, quay ra vẫy tay và nhảy nhẹ.
    walkers.forEach((w, i) => {
      const st = walkerState[i]
      if (st.wave > 0) {
        st.wave -= dt
        const dx = camera.position.x - w.x
        const dz = camera.position.z - w.z
        w.group.rotation.y = Math.atan2(-dz, dx)
        st.arms[0].rotation.set(-2.5 + Math.sin(clock * 14) * 0.4, 0, 0)
        st.arms[1].rotation.set(0, 0, 0)
        const age = 2.5 - st.wave
        if (age < 0.5) w.group.position.y += Math.sin(Math.PI * (age / 0.5)) * 0.25
      } else {
        const swing = Math.sin(clock * 7 + i) * 0.5
        st.arms[0].rotation.set(0, 0, swing)
        st.arms[1].rotation.set(0, 0, -swing)
      }
    })

    // Khói ống khói khi trời lạnh.
    const smoky = state.cold
    if (smoky) say('chimney', 60)
    for (const ch of chimneys) {
      ch.timer -= dt
      if (smoky && ch.timer <= 0) {
        ch.timer = rand(0.45, 0.7)
        const puff = ch.puffs.find((pf) => pf.life <= 0)
        if (puff) {
          puff.life = 3
          puff.x = ch.top.x
          puff.y = ch.top.y
          puff.z = ch.top.z
          show(puff.mesh, true)
        }
      }
      for (const pf of ch.puffs) {
        if (pf.life <= 0) continue
        pf.life -= dt
        const age = 3 - pf.life
        pf.y += dt * 0.8
        pf.x += dt * (0.15 + (state.wind ? 1 : 0))
        pf.mesh.position.set(pf.x + Math.sin(age * 2) * 0.08, pf.y, pf.z)
        pf.mesh.scaling.setAll(0.14 + age * 0.13)
        pf.mat.alpha = 0.65 * smooth(0, 0.3, age) * (1 - age / 3)
        if (pf.life <= 0) show(pf.mesh, false)
      }
    }

    // Sự kiện ngẫu nhiên.
    eventTimer -= dt
    if (eventTimer <= 0) {
      eventTimer = rand(25, 50)
      randomEvent()
    }

    // Cá voi: ngoi lên, phun nước, rồi lặn.
    if (whale.active) {
      whale.t += dt
      const WHALE_TIME = 9
      const rise = smooth(0, 1.5, whale.t) * (1 - smooth(WHALE_TIME - 1.5, WHALE_TIME, whale.t))
      const sea0 = seaWave(whale.x, whale.y)
      show(whale.group, rise > 0.01)
      whale.group.position.set(whale.x, sea0 - 0.75 + rise * 0.7, whale.y)
      if (whale.t > 1.6 && whale.t - dt <= 1.6) startSpout()
      if (whale.t >= WHALE_TIME) {
        whale.active = false
        show(whale.group, false)
      }
    }
    if (spoutTime > 0) {
      spoutTime -= dt
      const tx = whale.x + 0.6
      const ty = whale.group.position.y + 0.5
      const tz = whale.y
      for (let i = 0; i < SPOUT_N; i++) {
        if (spoutPos[i * 3 + 1] < ty - 0.3 && spoutTime > 0.6) {
          spoutPos[i * 3] = tx
          spoutPos[i * 3 + 1] = ty
          spoutPos[i * 3 + 2] = tz
          spoutVel[i * 3] = rand(-0.5, 0.5)
          spoutVel[i * 3 + 1] = rand(3, 4.5)
          spoutVel[i * 3 + 2] = rand(-0.5, 0.5)
          continue
        }
        spoutVel[i * 3 + 1] -= 9 * dt
        spoutPos[i * 3] += spoutVel[i * 3] * dt
        spoutPos[i * 3 + 1] += spoutVel[i * 3 + 1] * dt
        spoutPos[i * 3 + 2] += spoutVel[i * 3 + 2] * dt
      }
      spoutP.flush()
      if (spoutTime <= 0) show(spoutP.mesh, false)
    }

    // Máy bay, khinh khí cầu, đàn chim bay ngang trời rồi đi mất.
    if (plane.active) {
      plane.x += dt * 5
      plane.tap = Math.max(0, plane.tap - dt)
      show(plane.group, true)
      plane.group.position.set(plane.x, plane.y + Math.sin(clock) * 0.15, -18)
      plane.group.rotation.x = Math.sin(plane.tap * Math.PI * 2) * 0.5 // chạm: lắc cánh chào
      show(blink, Math.sin(clock * 6) > 0.3)
      if (plane.x > SKY_X1 + 10) {
        plane.active = false
        show(plane.group, false)
      }
    }
    if (balloon.active) {
      balloon.x += dt * (state.wind ? 2 : 0.8)
      balloon.tap = Math.max(0, balloon.tap - dt)
      if (balloon.tap > 0) balloon.y = Math.min(10.5, balloon.y + dt * 0.8)
      else balloon.y += (8.8 - balloon.y) * dt * 0.05
      flameMat.alpha = balloon.tap > 0 ? 0.6 + Math.random() * 0.4 : 0
      show(balloon.group, true)
      balloon.group.position.set(balloon.x, balloon.y + Math.sin(clock * 0.8) * 0.2, -9)
      if (balloon.x > SKY_X1) {
        balloon.active = false
        show(balloon.group, false)
      }
    }
    if (flock.active) {
      flock.tap = Math.max(0, flock.tap - dt)
      flock.x += dt * (3.2 + flock.tap * 1.5)
      show(flock.group, true)
      flock.group.position.set(flock.x, flock.y + Math.sin(clock * 1.2) * 0.25, -12)
      const flap = Math.sin(clock * (flock.tap > 0 ? 22 : 11)) * 0.7
      flockWings.forEach((w, k) => (w.rotation.x = k % 2 ? flap : -flap))
      if (flock.x > SKY_X1 + 6) {
        flock.active = false
        show(flock.group, false)
      }
    }
  }

  // ---------- Mặt trời ----------

  const SUN_BRIGHT = lin(0xffd54a)
  const SUN_SETTING = lin(0xff8a3d)
  const SUNSET_LIGHT = lin(0xffa060)
  const SUN_LIGHT = lin(0xfff0d2)
  const MOON_LIGHT = lin(0x9fb6ff)
  const quadGeo = geo(CreatePlaneVertexData({ size: 1 }))
  /** Tấm vuông luôn quay về máy quay (như THREE.Sprite). */
  const sprite = (mat: Material, parent?: Node) => {
    const m = mk(quadGeo, mat, parent)
    mat.backFaceCulling = false
    m.billboardMode = Mesh.BILLBOARDMODE_ALL
    m.isPickable = false
    return m
  }
  const sunGroup = group()
  const sunMat = basic(0xffd54a, { fog: false })
  const glowMat = basic(0xffffff, { map: canvasTex(softDotCanvas('rgba(255,236,150,0.9)', 'rgba(255,210,90,0)')), transparent: true, depthWrite: false, fog: false })
  const haloMat = basic(0xffffff, { map: canvasTex(softDotCanvas('rgba(255,250,220,0.35)', 'rgba(255,240,180,0)')), transparent: true, depthWrite: false, fog: false })
  const halo = sprite(haloMat, sunGroup)
  halo.scaling.setAll(16)
  const glow = sprite(glowMat, sunGroup)
  glow.scaling.setAll(9)
  const sunCore = mk(geo(CreateSphereVertexData({ diameter: 3, segments: 20 })), sunMat, sunGroup)
  // Vẽ quầng trước, lõi sau (cùng là vật trong suốt / không ghi độ sâu).
  halo.alphaIndex = 0
  glow.alphaIndex = 1
  for (const m of [halo, glow, sunCore]) m.applyFog = false
  sunGroup.position.set(5, 12.5, -18)
  setKind(sunGroup, 'sun')
  let sunBounce = 0

  // ---------- Ngày – đêm: mặt trăng, sao ----------
  // dayT: 0 mặt trời mọc, 0,25 trưa, 0,5 lặn, 0,75 nửa đêm. Mỗi lần mở trò bắt đầu ở một buổi ngẫu nhiên,
  // rồi trời tự chuyển dần (DAY_SECONDS giây một vòng). Chạm mặt trời thì tua nhanh tới đêm, chạm trăng thì tới sáng.
  const DAY_SECONDS = 300
  let dayT = [0.04, 0.16, 0.3, 0.44, 0.7][Math.floor(Math.random() * 5)]
  let dayGoal: number | null = null // đích khi đang tua nhanh
  /** Vị trí trên cung trời: mọc bên trái (phía biển), lên cao giữa trời, lặn bên phải (sau núi). */
  const skyArc = (t: number, out: Vector3) => {
    const a = t * Math.PI * 2
    // Xa phía sau biển (z = -60): lúc thấp mặt trời chìm dần sau đường chân trời.
    return out.set(5 - Math.cos(a) * 42, -3 + Math.sin(a) * 19, -60)
  }
  const moonGroup = group()
  const moonMat = basic(0xf4f1de, { fog: false })
  const moonCore = mk(geo(CreateSphereVertexData({ diameter: 2.2, segments: 18 })), moonMat, moonGroup)
  const moonGlowMat = basic(0xffffff, { map: canvasTex(softDotCanvas('rgba(220,230,255,0.55)', 'rgba(200,215,255,0)')), transparent: true, depthWrite: false, fog: false })
  const moonGlow = sprite(moonGlowMat, moonGroup)
  moonGlow.scaling.setAll(7)
  moonCore.applyFog = false
  moonGlow.applyFog = false
  setKind(moonGroup, 'moon')
  moonGroup.scaling.setAll(2.2)
  const STAR_COUNT = 420
  const starP = makeDots(STAR_COUNT, { pixel: 1.3 * Math.min(window.devicePixelRatio || 1, 2), color: new Color3(1, 1, 1), opacity: 0, fog: false })
  for (let i = 0; i < STAR_COUNT; i++) {
    const az = Math.random() * Math.PI * 2
    const el = Math.asin(Math.random() * 0.95 + 0.05)
    starP.pos[i * 3] = Math.cos(el) * Math.cos(az) * 170
    starP.pos[i * 3 + 1] = Math.sin(el) * 170
    starP.pos[i * 3 + 2] = Math.cos(el) * Math.sin(az) * 170
  }
  starP.flush()
  let nightAmount = 0
  let wasNight: boolean | null = null

  // ---------- Cầu vồng ----------

  const rainbow = group()
  const rainbowColors = [0xff4b3e, 0xff9a3c, 0xffd93d, 0x5ccb5f, 0x3fa7ff, 0x5b5fd6, 0xa45be0]
  const rainbowMats = rainbowColors.map((col) => basic(col, { transparent: true, opacity: 0, depthWrite: false, fog: false }))
  rainbowMats.forEach((m, i) => {
    const r = mk(geo(torusArcData(10 - i * 0.32, 0.17, 8, 80, Math.PI)), m, rainbow)
    r.applyFog = false
    r.isPickable = false
  })
  rainbow.position.set(4, -0.5, -14)
  show(rainbow, false)
  let rainbowAmount = 0

  // ---------- Hạt: hơi nước, mưa, tuyết ----------

  const vaporP = makeDots(VAPOR_POOL, { size: 0.75, tex: canvasTex(softDotCanvas('rgba(255,255,255,0.9)', 'rgba(255,255,255,0)')), color: new Color3(1, 1, 1), opacity: 0.8 })
  const snowP = makeDots(SNOW_POOL, { size: 0.32, tex: canvasTex(softDotCanvas('rgba(255,255,255,1)', 'rgba(255,255,255,0)')), color: new Color3(1, 1, 1), opacity: 1 })

  // Mưa: mỗi giọt một đoạn thẳng (2 điểm, 6 số trong rainPos).
  const rainPos = new Float32Array(RAIN_POOL * 6)
  for (let i = 0; i < RAIN_POOL * 2; i++) rainPos[i * 3 + 1] = -100
  const rainLines = CreateLineSystem(
    'rain',
    {
      lines: Array.from({ length: RAIN_POOL }, () => [new Vector3(0, -100, 0), new Vector3(0, -100, 0)]),
      updatable: true,
    },
    scene,
  )
  rainLines.color = srgb(0x9fd0ff)
  rainLines.alpha = 0.75
  rainLines.isPickable = false
  rainLines.alwaysSelectAsActiveMesh = true

  const newDrops = (n: number): Drop[] => Array.from({ length: n }, () => ({ x: 0, y: -100, z: 0, vy: 0, vx: 0, alive: false, life: 0, w: 1 }))
  const vapors = newDrops(VAPOR_POOL)
  const rains = newDrops(RAIN_POOL)
  const snows = newDrops(SNOW_POOL)

  // ---------- Mây: nhiều cụm bông tròn ----------

  const puffGeo = geo(CreateIcoSphereVertexData({ radius: 1, subdivisions: 4, flat: false }))
  const clouds: Cloud[] = []
  const WHITE = new Color3(1, 1, 1)
  const GREY = lin(0xaab3bf)
  const DARK = lin(0x535b67)
  const PUFFS: [number, number, number, number][] = [
    [0, 0.1, 0, 1.15],
    [-1.25, -0.15, 0.15, 0.85],
    [1.3, -0.1, 0, 0.9],
    [-0.55, 0.55, -0.25, 0.8],
    [0.7, 0.5, 0.2, 0.78],
    [0, -0.3, 0.6, 0.75],
    [-2.0, -0.35, -0.1, 0.6],
    [2.05, -0.3, 0.1, 0.62],
    [0.2, 0.15, -0.7, 0.85],
  ]

  function makeCloud(x: number): Cloud {
    const g = group()
    const material = soft(0xffffff, { roughness: 1, transparent: true, opacity: 1, emissive: 0xffffff, emissiveIntensity: 0.12 })
    const meshes: Mesh[] = []
    for (const [px, py, pz, s] of PUFFS) {
      const m = cast(mk(puffGeo, material, g))
      m.position.set(px, py, pz)
      m.scaling.set(s, s * 0.82, s)
      meshes.push(m)
    }
    g.position.set(x, CLOUD_Y + rand(-0.5, 0.7), rand(-3, 0))
    g.scaling.setAll(0.01)
    setKind(g, 'cloud')
    const cl: Cloud = { group: g, meshes, material, water: 0.05, shown: 0, raining: 0, storm: false, fade: 1, bounce: 0 }
    clouds.push(cl)
    return cl
  }

  function removeCloud(cl: Cloud) {
    cl.meshes.forEach((m) => shadows.removeShadowCaster(m, false))
    cl.group.dispose()
    cl.material.dispose()
    clouds.splice(clouds.indexOf(cl), 1)
  }

  function cloudNear(x: number, range: number): Cloud | null {
    let best: Cloud | null = null
    let d = range
    for (const cl of clouds) {
      const dd = Math.abs(cl.group.position.x - x)
      if (dd < d && cl.raining <= 0 && cl.water < 1) {
        d = dd
        best = cl
      }
    }
    return best
  }

  const cloudScale = (s: number) => 0.55 + s * 1.05

  // Lớp mây phủ: các cụm mây xám trải trên đất liền, hiện ra khi có mây đang mưa để mưa phủ cả rừng và phố.
  const OVERCAST = lin(0xa9b2bd)
  const OVERCAST_STORM = lin(0x737b86)
  const overcastMat = soft(0xa9b2bd, { roughness: 1, transparent: true, opacity: 0, emissive: 0xffffff, emissiveIntensity: 0.18 })
  const overcast: { group: TransformNode; base: number; y: number }[] = []
  for (let i = 0; i < 8; i++) {
    const g = group()
    for (const [px, py, pz, s] of PUFFS) {
      const m = mk(puffGeo, overcastMat, g)
      m.position.set(px, py, pz)
      m.scaling.set(s, s * 0.7, s)
      m.isPickable = false
    }
    const base = rand(0.95, 1.25)
    const y = CLOUD_Y + rand(1.2, 2.2)
    g.position.set(SHORE_X + 0.5 + i * ((CITY.x1 + 1 - SHORE_X) / 7), y, i % 2 ? rand(4, 8) : rand(-5, -1))
    g.scaling.setAll(0.001)
    show(g, false)
    overcast.push({ group: g, base, y })
  }
  let overcastAmount = 0
  let areaDropAcc = 0

  // ---------- Vệt gió: dải trắng mờ lượn sóng bay theo chiều gió ----------

  /** Dải mỏng dọc theo đường lượn sóng (có thể cuộn một vòng ở cuối), mờ dần ở hai đầu. */
  function windRibbon(len: number, amp: number, curl: boolean): Geometry {
    const pts: [number, number][] = []
    const N = 40
    for (let i = 0; i <= N; i++) {
      const t = i / N
      pts.push([t * len, Math.sin(t * Math.PI * 2) * amp])
    }
    if (curl) {
      const end = pts[pts.length - 1]
      const r = amp * 1.3 + 0.12
      const cx = end[0]
      const cy = end[1] + r
      for (let i = 1; i <= 24; i++) {
        const a = -Math.PI / 2 + (i / 24) * Math.PI * 1.6
        pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r])
      }
    }
    const pos: number[] = []
    const nor: number[] = []
    const col: number[] = []
    const idx: number[] = []
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)]
      const b = pts[Math.min(pts.length - 1, i + 1)]
      const dx = b[0] - a[0]
      const dy = b[1] - a[1]
      const l = Math.hypot(dx, dy) || 1
      const t = i / (pts.length - 1)
      const w = 0.05 * Math.sin(Math.PI * t) + 0.012
      const nx = (-dy / l) * w
      const ny = (dx / l) * w
      pos.push(pts[i][0] + nx, pts[i][1] + ny, 0, pts[i][0] - nx, pts[i][1] - ny, 0)
      nor.push(0, 0, 1, 0, 0, 1)
      const alpha = Math.sin(Math.PI * t) ** 0.7
      col.push(1, 1, 1, alpha, 1, 1, 1, alpha)
      if (i > 0) {
        const k = i * 2
        idx.push(k - 2, k - 1, k, k - 1, k + 1, k)
      }
    }
    return geo(babylonWinding(Object.assign(new VertexData(), { positions: pos, normals: nor, colors: col, indices: idx })))
  }
  const windGeos = [windRibbon(3.2, 0.22, false), windRibbon(2.6, 0.3, true), windRibbon(3.8, 0.16, false), windRibbon(2.8, 0.26, true)]
  type Gust = { mesh: Mesh; mat: PBRMaterial; life: number; span: number; speed: number; alive: boolean }
  const gusts: Gust[] = []
  for (let i = 0; i < 16; i++) {
    const mat = basic(0xffffff, { transparent: true, opacity: 0, depthWrite: false, double: true })
    const mesh = mk(windGeos[i % windGeos.length], mat)
    mesh.hasVertexAlpha = true
    mesh.isPickable = false
    mesh.alphaIndex = 2
    show(mesh, false)
    gusts.push({ mesh, mat, life: 0, span: 1, speed: 4, alive: false })
  }
  let windShown = 0
  let gustTimer = 0
  function spawnGust() {
    const g = gusts.find((x) => !x.alive)
    if (!g) return
    const x = rand(SHORE_X - 8, 19)
    const z = rand(-5, 10)
    g.alive = true
    g.life = 0
    g.span = rand(2.2, 3.4)
    g.speed = rand(3.5, 5)
    g.mesh.position.set(x, Math.max(0, groundHeight(x, z)) + rand(1.2, 3.6), z)
    g.mesh.scaling.setAll(rand(0.85, 1.25))
    show(g.mesh, true)
  }

  // ---------- Tia chớp ----------

  const BOLT = srgb(0xfff7b0)
  const BOLT_GLOW = srgb(0xfff176)
  let bolt: LinesMesh | null = null
  let boltGlow: LinesMesh | null = null
  let boltTime = 0
  let flash = 0

  function strike(cl: Cloud) {
    const pts: Vector3[] = []
    let x = cl.group.position.x
    const z = cl.group.position.z + 0.8
    const bottom = Math.max(0, groundHeight(x, z))
    for (let y = cl.group.position.y - 0.6; y > bottom; y -= rand(0.5, 0.9)) {
      pts.push(new Vector3(x, y, z))
      x += rand(-0.55, 0.55)
    }
    pts.push(new Vector3(x, bottom, z))
    bolt?.dispose()
    boltGlow?.dispose()
    bolt = CreateLines('bolt', { points: pts }, scene)
    bolt.color = BOLT
    bolt.isPickable = false
    boltGlow = CreateLines('boltGlow', { points: pts }, scene)
    boltGlow.color = BOLT_GLOW
    boltGlow.alpha = 0.4
    boltGlow.scaling.set(1.01, 1, 1.01)
    boltGlow.isPickable = false
    boltTime = 0.45
    flash = 1
    thunder()
  }

  function thunder() {
    const o = sfxOutput()
    if (!o || o.ctx.state !== 'running') return
    const { ctx, out } = o
    const len = Math.floor(ctx.sampleRate * 2.2)
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const data = buf.getChannelData(0)
    let last = 0
    for (let i = 0; i < len; i++) {
      last = (last + 0.04 * (Math.random() * 2 - 1)) / 1.04 // tiếng ồn "nâu", trầm
      data[i] = last * 3.5
    }
    const src = ctx.createBufferSource()
    src.buffer = buf
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 500
    const g = ctx.createGain()
    const t = ctx.currentTime
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(1.2, t + 0.05)
    g.gain.exponentialRampToValueAtTime(0.4, t + 0.6)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.1)
    src.connect(filter).connect(g).connect(out)
    src.start(t)
  }

  // ---------- Vòng sáng khi chạm ----------

  const rippleMat = basic(0xffffff, { transparent: true, opacity: 0, depthWrite: false, double: true, fog: false })
  const ripple = mk(geo(ringData(0.5, 0.62, 48)), rippleMat)
  ripple.billboardMode = Mesh.BILLBOARDMODE_ALL
  ripple.applyFog = false
  ripple.isPickable = false
  show(ripple, false)
  let rippleTime = 0
  let rippleSize = 1
  function showRipple(p: Vector3, size: number) {
    ripple.position.copyFrom(p)
    rippleSize = size
    show(ripple, true)
    rippleTime = 0.6
  }

  // ---------- Bàn tay gợi ý ----------

  // Vẽ sau cùng, đè lên mọi vật (nhóm vẽ 1: Babylon xoá độ sâu trước khi vẽ nhóm này).
  const handMat = basic(0xffffff, { map: canvasTex(handCanvas()), transparent: true, opacity: 0, depthWrite: false, fog: false })
  const hand = sprite(handMat)
  hand.scaling.setAll(1.6)
  hand.renderingGroupId = 1
  hand.applyFog = false
  const tried = new Set<string>()
  let idle = 0

  // ---------- Sự kiện cho React ----------

  const lastSaid = new Map<WeatherEvent, number>()
  let clock = 0
  function say(e: WeatherEvent, gap = 12) {
    const t = lastSaid.get(e)
    if (gap > 0 && t !== undefined && clock - t < gap) return
    lastSaid.set(e, clock)
    onEvent(e)
  }

  // ---------- Trạng thái mô phỏng ----------

  let snowCover = 0
  let lakeLevel = 0.3
  let growth = 0.4 // đầu trò đã có ít hoa nở
  let vaporTimer = 0
  let evaporating = false
  let grewAnnounced = false
  let riverAnnounced = false

  function startRain(cl: Cloud, storm: boolean) {
    cl.raining = 3 + cl.water * 3
    cl.storm = storm
    if (storm) {
      strike(cl)
      say('lightning', 4)
    } else if (state.cold) say('snow', 8)
    else say('rain', 8)
  }

  function spawnVapor(x: number, z: number) {
    const v = vapors.find((p) => !p.alive)
    if (!v) return
    v.alive = true
    v.x = x
    v.z = z
    v.y = 0.1
    v.vy = rand(1.2, 1.9)
    v.vx = rand(-0.15, 0.15)
  }

  function spawnDrop(cl: Cloud) {
    const pool = state.cold ? snows : rains
    const d = pool.find((p) => !p.alive)
    if (!d) return
    const s = cloudScale(cl.shown)
    d.alive = true
    d.x = cl.group.position.x + rand(-1.8, 1.8) * s
    d.z = cl.group.position.z + rand(-0.9, 0.9) * s
    d.y = cl.group.position.y - 0.4 * s
    d.vy = state.cold ? rand(0.9, 1.4) : rand(10, 13)
    d.vx = state.wind ? (state.cold ? 1.4 : 1) : 0
    d.w = 1
  }

  /** Giọt mưa / bông tuyết rơi từ lớp mây phủ, rải khắp đất liền từ bờ biển tới hết thành phố. */
  function spawnAreaDrop() {
    const pool = state.cold ? snows : rains
    const d = pool.find((p) => !p.alive)
    if (!d) return
    d.alive = true
    d.x = rand(SHORE_X - 1.5, CITY.x1 + 2)
    d.z = rand(-8, 12)
    d.y = CLOUD_Y + rand(0, 1.4)
    d.vy = state.cold ? rand(0.9, 1.4) : rand(10, 13)
    d.vx = state.wind ? (state.cold ? 1.4 : 1) : 0
    d.w = 0.15 // mưa diện rộng làm hồ đầy / hoa lớn chậm hơn mưa ngay dưới mây
  }

  const surfaceY = (x: number, z: number) => Math.max(x < SHORE_X + 1 ? 0 : -10, groundHeight(x, z))

  function land(x: number, snow: boolean, w: number) {
    if (x < SHORE_X) return
    if (snow) snowCover = clamp01(snowCover + 0.0016 * w)
    else {
      lakeLevel = clamp01(lakeLevel + 0.001 * w)
      growth = clamp01(growth + 0.0009 * w)
    }
  }

  // ---------- Chạm vật ----------

  /** Tua nhanh thời gian tới đích (luôn đi tới, qua hoàng hôn hoặc bình minh). */
  const fastForward = (goal: number) => {
    dayGoal = goal
  }
  const tapSun = () => {
    sunBounce = 0.6
    fastForward(0.62)
    say('sunset', 0)
  }
  const tapMoon = () => {
    fastForward(0.02)
    say('moon', 0)
  }
  const toggleWind = (t: Tree) => {
    state.wind = !state.wind
    t.shake = 1
    say(state.wind ? 'wind' : 'calm', 0)
  }
  const toggleCold = () => {
    state.cold = !state.cold
    say(state.cold ? 'cold' : 'warm', 0)
  }

  /** Các vật chạm được bằng tia (cây, hoa, nhà, mây, hồ, sông, đất, biển). */
  const tapTargets = (): Set<Node> => new Set<Node>([...clouds.map((cl) => cl.group), ...trees.map((t) => t.group), ...flowers.map((f) => f.group), ...buildings.map((b) => b.group), lake, river, ground, sea])

  function kindOf(o: Node | null): { kind: string; root: Node } | null {
    for (let x = o; x; x = x.parent) if (x.metadata?.kind) return { kind: x.metadata.kind as string, root: x }
    return null
  }

  const onTap = (ev: PointerEvent) => {
    const rect = canvas.getBoundingClientRect()
    const ray = scene.createPickingRay(ev.clientX - rect.left, ev.clientY - rect.top, Matrix.Identity(), camera)
    idle = 0

    // Vật nhỏ (vịt, xe, người, cá voi, máy bay…) xét trước mây vì vùng chạm nhỏ hơn.
    if (tapExtras(ray)) return

    // Mây: vùng chạm nới rộng (so khoảng cách tia tới tâm mây) để bé nhỏ chạm dễ.
    let hitCloud: Cloud | null = null
    let best = Infinity
    for (const cl of clouds) {
      const r = 1.9 * cloudScale(Math.max(0.3, cl.shown)) + 0.3
      const d = rayDist(ray, cl.group.position)
      if (d < r && d < best) {
        best = d
        hitCloud = cl
      }
    }
    if (hitCloud) {
      tried.add('cloud')
      showRipple(hitCloud.group.position, cloudScale(hitCloud.shown) * 2)
      if (hitCloud.raining > 0) return
      hitCloud.bounce = 0.5
      sfxPop()
      if (hitCloud.water >= 0.85 && !state.cold) startRain(hitCloud, true)
      else if (hitCloud.water >= 0.35) startRain(hitCloud, false)
      else say('cloudSmall', 0)
      return
    }
    // Bến cảng: tàu, hải đăng (vùng chạm nới rộng).
    {
      let hitBoat: Boat | null = null
      let bestB = Infinity
      const cv = new Vector3()
      for (const b of boats) {
        const d = rayDist(ray, cv.set(b.x, 0.5, b.z))
        if (d < 1.3 && d < bestB) {
          bestB = d
          hitBoat = b
        }
      }
      if (hitBoat) {
        tried.add('boat')
        hitBoat.bounce = 0.6
        showRipple(cv.set(hitBoat.x, 0.2, hitBoat.z), 1.4)
        sfxPop()
        if (hitBoat.mode === 'docked') sendBoat(hitBoat)
        else if (hitBoat.kind === 'fish') {
          horn()
          say(hitBoat.mode === 'fishing' ? 'boatFish' : 'boatGo', 0)
        } else say(state.wind ? 'sail' : 'sailCalm', 0)
        return
      }
      if (rayDist(ray, cv.set(LIGHTHOUSE.x, 1.8, LIGHTHOUSE.z)) < 1.4) {
        tried.add('lighthouse')
        beamTime = 9
        showRipple(cv, 1.5)
        sfxPop()
        say('lighthouse', 0)
        return
      }
    }
    // Thú rừng: vùng chạm nới rộng quanh thân để bé dễ chạm trúng.
    {
      let hitA: Animal | null = null
      let hitB: Bird | null = null
      let bestA = Infinity
      const center = new Vector3()
      for (const a of animals) {
        if (!shown(a.group)) continue
        center.set(a.x, a.group.position.y + 0.5 * a.size, a.z)
        const d = rayDist(ray, center)
        if (d < 0.45 * a.size + 0.3 && d < bestA) {
          bestA = d
          hitA = a
        }
      }
      for (const b of birds) {
        const d = rayDist(ray, b.group.position)
        if (d < 0.7 && d < bestA) {
          bestA = d
          hitB = b
          hitA = null
        }
      }
      if (hitA || hitB) {
        tried.add('animal')
        sfxPop()
        if (hitA) {
          hitA.jump = 0.6
          showRipple(hitA.group.position, 0.9 * hitA.size)
          say(hitA.kind, 0)
        } else if (hitB) {
          hitB.jump = 0.6
          showRipple(hitB.group.position, 0.7)
          say('bird', 0)
        }
        return
      }
      const bear = animals.find((a) => a.kind === 'bear')
      if (bear?.mode === 'inCave' && rayDist(ray, CAVE) < 1) {
        showRipple(CAVE, 1)
        sfxPop()
        say('bearCave', 0)
        return
      }
    }
    // Mặt trời cũng có vùng chạm nới rộng.
    if (shown(sunGroup) && sunGroup.position.y > 0 && rayDist(ray, sunGroup.position) < 6.5) {
      tried.add('sun')
      showRipple(sunGroup.position, 6)
      sfxPop()
      tapSun()
      return
    }
    if (shown(moonGroup) && moonGroup.position.y > 0 && rayDist(ray, moonGroup.position) < 5.5) {
      tried.add('sun')
      showRipple(moonGroup.position, 5)
      sfxPop()
      tapMoon()
      return
    }

    const targets = tapTargets()
    const inTargets = (m: Node) => {
      for (let x: Node | null = m; x; x = x.parent) if (targets.has(x)) return true
      return false
    }
    const hits = (scene.multiPickWithRay(ray, (m) => inTargets(m)) ?? []).filter((h) => h.hit && h.pickedMesh && h.pickedPoint).sort((a, b) => a.distance - b.distance)
    for (const h of hits) {
      const obj = h.pickedMesh!
      const point = h.pickedPoint!
      const k = kindOf(obj)
      if (k?.kind === 'tree') {
        tried.add('tree')
        showRipple(point, 1.4)
        sfxPop()
        toggleWind(trees.find((t) => t.group === k.root)!)
        return
      }
      if (k?.kind === 'building') {
        tried.add('city')
        const b = buildings.find((x) => x.group === k.root)
        if (b) b.bounce = 0.5
        showRipple(point, 1.2)
        sfxPop()
        cityLights.on = !cityLights.on
        say(cityLights.on ? 'cityOn' : 'cityOff', 0)
        return
      }
      if (k?.kind === 'flower') {
        const f = flowers.find((x) => x.group === k.root)!
        if (f.group.scaling.x < 0.2) continue // hoa chưa mọc: chạm xuyên xuống đất
        f.bounce = 0.6
        showRipple(point, 0.8)
        sfxPop()
        say(releaseButterflies(f.group.position) ? 'butterfly' : 'flower', 0)
        return
      }
      if (obj === lake) {
        if (point.y < lake.position.y - 0.01) continue
        showRipple(point, 1.2)
        sfxPop()
        tapLake()
        return
      }
      if (obj === river) {
        showRipple(point, 1)
        sfxPop()
        say('river', 0)
        return
      }
      if (obj === sea) {
        showRipple(point, 1.2)
        if (sunAmount < 0.3) {
          say('needSun', 0)
          return
        }
        for (let i = 0; i < 8; i++) spawnVapor(point.x + rand(-0.7, 0.7), point.z + rand(-0.7, 0.7))
        say('evaporate', 0)
        return
      }
      if (obj === ground) {
        if (point.y > MOUNTAIN_TAP_Y && mountainH(point.x, point.z) > 1) {
          tried.add('mountain')
          showRipple(point, 1.6)
          sfxPop()
          toggleCold()
        } else if (point.y < 0) continue // dưới mặt biển: để tia gặp mặt nước
        else showRipple(point, 0.8)
        return
      }
    }
  }

  // ---------- Vuốt xoay ----------

  const DRAG_PX = 10
  let drag: { id: number; x: number; y: number; lastX: number; lastY: number; moved: boolean } | null = null
  // Các ngón tay đang chạm, để nhận chụm / mở hai ngón (zoom).
  const pointers = new Map<number, { x: number; y: number }>()
  let pinch: { d0: number; z0: number } | null = null
  const pinchDist = () => {
    const [a, b] = [...pointers.values()]
    return Math.hypot(a.x - b.x, a.y - b.y)
  }
  const onPointerDown = (ev: PointerEvent) => {
    pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY })
    canvas.setPointerCapture(ev.pointerId)
    if (pointers.size === 2) {
      pinch = { d0: Math.max(1, pinchDist()), z0: zoomGoal }
      if (drag) drag.moved = true // đang chụm thì không tính là chạm vật
      return
    }
    if (drag) return
    drag = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, lastX: ev.clientX, lastY: ev.clientY, moved: false }
  }
  const onPointerMove = (ev: PointerEvent) => {
    const pt = pointers.get(ev.pointerId)
    if (pt) {
      pt.x = ev.clientX
      pt.y = ev.clientY
    }
    if (pinch && pointers.size >= 2) {
      idle = 0
      zoomGoal = clamp01(pinch.z0 + (pinchDist() - pinch.d0) / 260)
      return
    }
    if (!drag || ev.pointerId !== drag.id) return
    if (!drag.moved && Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) < DRAG_PX) return
    drag.moved = true
    idle = 0
    const k = Math.PI / Math.max(300, canvas.clientWidth)
    yawGoal -= (ev.clientX - drag.lastX) * k
    pitchGoal += (ev.clientY - drag.lastY) * k
    clampView()
    drag.lastX = ev.clientX
    drag.lastY = ev.clientY
  }
  const onPointerUp = (ev: PointerEvent) => {
    pointers.delete(ev.pointerId)
    if (pointers.size < 2 && pinch) {
      pinch = null
      // Ngón còn lại tiếp tục vuốt xoay từ chỗ nó đang đứng, không giật.
      const rest = drag && pointers.get(drag.id)
      if (drag && rest) {
        drag.lastX = rest.x
        drag.lastY = rest.y
      }
    }
    if (!drag || ev.pointerId !== drag.id) return
    const tapped = !drag.moved && ev.type === 'pointerup'
    drag = null
    if (tapped) onTap(ev)
  }
  canvas.addEventListener('pointerdown', onPointerDown)
  canvas.addEventListener('pointermove', onPointerMove)
  canvas.addEventListener('pointerup', onPointerUp)
  canvas.addEventListener('pointercancel', onPointerUp)
  const onWheel = (ev: WheelEvent) => {
    ev.preventDefault()
    idle = 0
    zoomGoal = clamp01(zoomGoal - ev.deltaY * 0.0012)
  }
  canvas.addEventListener('wheel', onWheel, { passive: false })

  // ---------- Máy quay ----------

  // Toàn cảnh: máy quay quay quanh BASE_TARGET ở khoảng cách baseDist. Zoom hết cỡ: đứng ở EYE (tầm mắt người,
  // trên đồi cỏ giữa hồ và thành phố), máy quay gần như trùng mắt nên vuốt là quay đầu nhìn quanh.
  const BASE_TARGET = new Vector3(7, 3.4, 1.5)
  const TARGET = new Vector3()
  const EYE = new Vector3(8.4, groundHeight(8.4, 6.2) + 1.6, 6.2) // chỗ trống gần đường, thấy biển, núi, phố
  const EYE_DIST = 0.6
  const YAW_MAX = degToRad(75)
  const PITCH_MIN = degToRad(3)
  const PITCH_MAX = degToRad(45)
  const EYE_PITCH_MIN = degToRad(-40) // ngước lên nhìn mây
  const EYE_PITCH_MAX = degToRad(35)
  const PITCH_START = degToRad(13)
  let baseDist = 22
  let yaw = 0
  let pitch = PITCH_START
  let yawGoal = 0
  let pitchGoal = PITCH_START
  let zoom = 0 // 0: toàn cảnh, 1: tầm mắt
  let zoomGoal = 0

  /** Khoảng cách máy quay theo zoom (đổi theo cấp số nhân cho cảm giác phóng đều) và mức "đã vào tầm mắt" 0…1. */
  const zoomDist = () => baseDist * Math.pow(EYE_DIST / baseDist, zoom)
  const eyeness = () => clamp01((baseDist - zoomDist()) / (baseDist - EYE_DIST))

  /** Giới hạn góc nhìn theo mức zoom: ở tầm mắt được quay đầu cả vòng và ngước lên trời. */
  function clampView() {
    const t = eyeness()
    pitchGoal = clamp(pitchGoal, lerp(PITCH_MIN, EYE_PITCH_MIN, t), lerp(PITCH_MAX, EYE_PITCH_MAX, t))
    if (t < 0.9) {
      const lim = lerp(YAW_MAX, Math.PI, t / 0.9)
      // Lùi ra khi đang quay ngoảnh sau: đưa góc về khoảng -π…π trước khi kẹp để máy quay quay về đường ngắn nhất.
      if (Math.abs(yawGoal) > Math.PI) {
        const wrap = Math.round(yawGoal / (Math.PI * 2)) * Math.PI * 2
        yawGoal -= wrap
        yaw -= wrap
      }
      yawGoal = clamp(yawGoal, -lim, lim)
    }
  }

  function placeCamera() {
    const d = zoomDist()
    Vector3.LerpToRef(BASE_TARGET, EYE, eyeness(), TARGET)
    const flat = d * Math.cos(pitch)
    camera.position.set(TARGET.x + flat * Math.sin(yaw), TARGET.y + d * Math.sin(pitch), TARGET.z + flat * Math.cos(yaw))
    // Không để máy quay chui xuống đất hay xuống biển khi zoom và ngước lên.
    const floor = Math.max(0, groundHeight(camera.position.x, camera.position.z)) + 0.45
    if (camera.position.y < floor) camera.position.y = floor
    camera.setTarget(TARGET)
  }

  let pitchSet = false
  function resize() {
    const w = host.clientWidth || 1
    const h = host.clientHeight || 1
    engine.resize()
    const aspect = w / h
    // Màn dọc thì lùi máy quay xa hơn để vẫn thấy biển, đồng cỏ và núi.
    if (aspect < 1) BASE_TARGET.set(6.5, 4.2, 2.5)
    else BASE_TARGET.set(5.6, 3.2, 2)
    const needHalfWidth = aspect < 1 ? 9.5 : 17
    baseDist = Math.min(60, Math.max(20, needHalfWidth / (Math.tan(camera.fov / 2) * aspect)))
    // Màn dọc: lần đầu nhìn từ cao hơn để mặt đất trải dài kín màn, không chừa khoảng cỏ trống lớn ở dưới.
    if (!pitchSet) {
      pitchSet = true
      pitch = pitchGoal = aspect < 1 ? degToRad(19) : PITCH_START
    }
    placeCamera()
  }
  const ro = new ResizeObserver(resize)
  ro.observe(host)
  resize()

  makeCloud(-5)

  // ---------- Vòng lặp ----------

  const skyTopDay = lin(0x3d9cf0)
  const skyHorDay = lin(0xcfeaff)
  const skyTopGrey = lin(0x7d8b99)
  const skyHorGrey = lin(0xc4ccd4)
  const skyTopCold = lin(0x8fb6d8)
  const skyHorCold = lin(0xeef5fb)
  const skyStorm = lin(0x3f4652)
  const skyTopNight = lin(0x0b1433)
  const skyHorNight = lin(0x24345e)
  const skyTopDusk = lin(0x6a5a9e)
  const skyHorDusk = lin(0xffa76b)
  const SEA_NIGHT = lin(0x0f2a48)
  const NIGHT_SKY_LIGHT = lin(0x5a6fb0)
  const SKY_LIGHT = lin(0xdff2ff)
  const SEA_DAY = lin(0x2b8fd6)
  const SEA_GREY = lin(0x4f7896)
  const WATER = lin(0x3a9be0)
  const ICE = lin(0xe3f4ff)
  const SNOW = new Color3(1, 1, 1)
  const FROST = lin(0xa9b8a0)
  const tmp = new Color3()
  const tmp2 = new Color3()
  let sunAmount = 0
  let coldAmount = 0
  let paintedSnow = -1
  let paintedCold = -1
  const handTarget = new Vector3()
  const lastDrawn = { w: 0, h: 0 }

  let last = performance.now()
  const tick = () => {
    const now = performance.now()
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
    last = now
    clock += dt
    idle += dt

    const ease = Math.min(1, dt * 8)
    if (Math.abs(zoomGoal - zoom) > 1e-4) {
      zoom += (zoomGoal - zoom) * Math.min(1, dt * 6)
      // Đang zoom thì góc nhìn dần về tư thế tự nhiên: toàn cảnh nhìn chếch xuống, tầm mắt nhìn ngang.
      const natural = lerp(PITCH_START, degToRad(3), eyeness())
      pitchGoal += (natural - pitchGoal) * Math.min(1, dt * 4)
      clampView()
    }
    if (Math.abs(yawGoal - yaw) > 1e-4 || Math.abs(pitchGoal - pitch) > 1e-4 || Math.abs(zoomGoal - zoom) > 1e-4) {
      yaw += (yawGoal - yaw) * ease
      pitch += (pitchGoal - pitch) * ease
      placeCamera()
    }

    // Thời gian trong ngày: trôi chậm, hoặc tua nhanh khi bé chạm mặt trời / mặt trăng.
    if (dayGoal !== null) {
      const left = (dayGoal - dayT + 1) % 1
      const step = dt * 0.16
      if (left <= step || left > 0.98) {
        dayT = dayGoal
        dayGoal = null
      } else dayT = (dayT + step) % 1
    } else dayT = (dayT + dt / DAY_SECONDS) % 1
    skyArc(dayT, sunGroup.position)
    skyArc((dayT + 0.5) % 1, moonGroup.position)
    const sunHeight = Math.sin(dayT * Math.PI * 2) // 1 trưa, -1 nửa đêm
    sunAmount = smooth(-0.05, 0.3, sunHeight) // độ sáng ban ngày
    nightAmount = 1 - smooth(-0.25, 0.05, sunHeight)
    const twilight = Math.exp(-((sunHeight / 0.22) ** 2)) // bình minh / hoàng hôn
    show(sunGroup, sunHeight > -0.12)
    show(moonGroup, sunHeight < 0.12)
    starP.mat.setFloat('opacity', nightAmount * 0.9)
    moonGlowMat.alpha = 0.4 + nightAmount * 0.6
    const isNight = sunHeight < -0.08
    if (wasNight !== null && isNight !== wasNight) {
      if (isNight) {
        cityLights.on = true
        say('night', 0)
      } else {
        cityLights.on = false
        say('sunrise', 0)
      }
    } else if (wasNight === null && isNight) cityLights.on = true
    wasNight = isNight
    // Ánh sáng chính đi theo mặt trời; ban đêm là ánh trăng xanh nhạt.
    if (sunHeight > -0.05) {
      // Hướng sáng chiếu từ phía trước cảnh (không ngược sáng): sáng sớm từ trái, trưa trên cao, chiều từ phải.
      const a = dayT * Math.PI * 2
      sunLight.position.set(-Math.cos(a) * 14, 8 + Math.max(0, sunHeight) * 16, 10).addInPlace(SUN_TARGET)
      lerpC(sunLight.diffuse.copyFrom(SUN_LIGHT), SUNSET_LIGHT, twilight * 0.8)
    } else {
      const a = (dayT + 0.5) * Math.PI * 2
      sunLight.position.set(-Math.cos(a) * 14, 8 + Math.max(0, -sunHeight) * 16, 10).addInPlace(SUN_TARGET)
      sunLight.diffuse.copyFrom(MOON_LIGHT)
    }
    SUN_TARGET.subtractToRef(sunLight.position, sunLight.direction)
    sunLight.direction.normalize()
    coldAmount += ((state.cold ? 1 : 0) - coldAmount) * Math.min(1, dt * 2)

    // Mặt trời: nắng thì sáng rực, có quầng; tắt nắng thì nhạt, nhỏ lại. Chạm vào thì nảy.
    sunBounce = Math.max(0, sunBounce - dt)
    const pulse = 1 + Math.sin(clock * 2) * 0.04
    sunGroup.scaling.setAll(2.2 * pulse * (1 + twilight * 0.25) * (1 + Math.sin(sunBounce * 18) * sunBounce * 0.35))
    lerpC(sunMat.albedoColor.copyFrom(SUN_BRIGHT), SUN_SETTING, twilight)
    glowMat.alpha = 0.6 + sunAmount * 0.4
    haloMat.alpha = sunAmount
    sunLight.intensity = (0.7 + sunAmount * 1.85 + twilight * 0.3) * LIGHT_K

    // Biển: sóng nhấp nhô.
    for (let i = 0; i < sCount; i++) sPos[i * 3 + 1] = seaWave(seaBase[i * 2], seaBase[i * 2 + 1])
    computeNormals(sPos, seaIdx, seaNor)
    sea.updateVerticesData(VertexBuffer.PositionKind, sPos, false, false)
    sea.updateVerticesData(VertexBuffer.NormalKind, seaNor, false, false)

    // Bốc hơi.
    const rate = sunAmount * (1 - coldAmount * 0.65)
    if (rate > 0.3) {
      vaporTimer += dt * rate * 3.5 // mây đầy chậm hơn để trời không mưa mãi
      while (vaporTimer > 1) {
        vaporTimer -= 1
        spawnVapor(rand(SHORE_X - 7, SHORE_X - 0.8), rand(-4, 3))
      }
      if (!evaporating) evaporating = true
    } else evaporating = false

    for (let i = 0; i < VAPOR_POOL; i++) {
      const v = vapors[i]
      if (v.alive) {
        v.y += v.vy * dt
        v.x += (v.vx + (state.wind ? 0.7 : 0)) * dt + Math.sin(clock * 3 + i) * dt * 0.2
        if (v.y >= CLOUD_Y - 0.8) {
          v.alive = false
          let cl = cloudNear(v.x, 3.6)
          if (!cl && clouds.length < MAX_CLOUDS && v.x < SHORE_X + 3) {
            cl = makeCloud(v.x)
            say('cloud', 20)
          }
          if (cl) {
            const before = cl.water
            cl.water = Math.min(1, cl.water + 0.035)
            if (before < 0.35 && cl.water >= 0.35) say('cloud', 20)
            if (before < 0.85 && cl.water >= 0.85) say('cloudFull', 15)
          }
        }
      }
      vaporP.pos[i * 3] = v.alive ? v.x : 0
      vaporP.pos[i * 3 + 1] = v.alive ? v.y : -100
      vaporP.pos[i * 3 + 2] = v.z
    }
    vaporP.flush()

    // Mây.
    for (const cl of [...clouds]) {
      if (state.wind) cl.group.position.x += dt * 1.2
      if (cl.group.position.x > WRAP_X) cl.group.position.x = -WRAP_X
      const nearMountain = Math.abs(cl.group.position.x - MOUNTAIN_X) < 2.4
      const targetY = CLOUD_Y + (nearMountain ? 1.5 : 0)
      cl.group.position.y += (targetY - cl.group.position.y) * Math.min(1, dt)
      if (cl.raining <= 0) {
        if (nearMountain && cl.water >= 0.45) {
          startRain(cl, false)
          say('mountain', 15)
        }
      }
      if (cl.raining > 0) {
        cl.raining -= dt
        cl.water = Math.max(0, cl.water - dt * 0.12)
        const n = state.cold ? 2.5 : 12
        for (let k = 0; k < Math.ceil(n * dt * 60 * 0.25); k++) spawnDrop(cl)
        if (cl.storm && Math.random() < dt * 0.5) strike(cl)
        if (cl.water <= 0.02) cl.raining = 0
      }
      if (cl.raining <= 0) cl.storm = false

      cl.shown += (cl.water - cl.shown) * Math.min(1, dt * 2)
      cl.bounce = Math.max(0, cl.bounce - dt)
      const s = cloudScale(cl.shown) * (1 + Math.sin(cl.bounce * 22) * cl.bounce * 0.3)
      if (cl.water <= 0.03 && cl.raining <= 0 && clouds.length > 1) cl.fade -= dt * 0.6
      else cl.fade = Math.min(1, cl.fade + dt)
      cl.group.scaling.setAll(s * Math.max(0.01, cl.fade))
      cl.group.position.y += Math.sin(clock * 0.8 + cl.group.position.x) * dt * 0.08
      cl.material.alpha = clamp01(cl.fade)
      if (cl.shown < 0.5) lerpC(tmp.copyFrom(WHITE), GREY, cl.shown / 0.5)
      else lerpC(tmp.copyFrom(GREY), DARK, (cl.shown - 0.5) / 0.5)
      cl.material.albedoColor.copyFrom(tmp)
      cl.material.emissiveIntensity = 0.12 * (1 - cl.shown) * (1 - nightAmount)
      if (cl.fade <= 0) removeCloud(cl)
    }

    // Lớp mây phủ và mưa diện rộng.
    const anyRain = clouds.some((cl) => cl.raining > 0)
    overcastAmount += ((anyRain ? 1 : 0) - overcastAmount) * Math.min(1, dt * (anyRain ? 1.2 : 0.4))
    overcastMat.alpha = overcastAmount * 0.88
    overcastMat.albedoColor.copyFrom(clouds.some((cl) => cl.storm) ? OVERCAST_STORM : OVERCAST)
    overcast.forEach((o, i) => {
      show(o.group, overcastAmount > 0.01)
      o.group.scaling.setAll(Math.max(0.001, o.base * (0.4 + overcastAmount * 0.6)))
      o.group.position.y = o.y + Math.sin(clock * 0.6 + i) * 0.15
      if (state.wind) {
        o.group.position.x += dt * 0.6
        if (o.group.position.x > CITY.x1 + 3) o.group.position.x = SHORE_X - 1
      }
    })
    if (anyRain && overcastAmount > 0.3) {
      const perSec = state.cold ? 120 : 1000 // giọt rơi ~0,7 s, bông tuyết ~6 s: luôn có vài trăm hạt trên không
      areaDropAcc += perSec * overcastAmount * dt
      for (; areaDropAcc >= 1; areaDropAcc--) spawnAreaDrop()
    }

    // Mưa.
    let anyDrop = false
    for (let i = 0; i < RAIN_POOL; i++) {
      const d = rains[i]
      const o = i * 6
      if (d.alive) {
        d.y -= d.vy * dt
        d.x += d.vx * dt
        if (d.y <= surfaceY(d.x, d.z)) {
          d.alive = false
          land(d.x, false, d.w)
        }
      }
      if (d.alive) {
        anyDrop = true
        rainPos[o] = d.x
        rainPos[o + 1] = d.y
        rainPos[o + 2] = d.z
        rainPos[o + 3] = d.x - d.vx * 0.04
        rainPos[o + 4] = d.y + 0.45
        rainPos[o + 5] = d.z
      } else {
        rainPos[o + 1] = rainPos[o + 4] = -100
      }
    }
    // Không có giọt nào thì khỏi đẩy dữ liệu lên GPU mỗi khung hình.
    if (anyDrop || shown(rainLines)) rainLines.updateVerticesData(VertexBuffer.PositionKind, rainPos, false, false)
    show(rainLines, anyDrop)

    // Tuyết.
    for (let i = 0; i < SNOW_POOL; i++) {
      const d = snows[i]
      if (d.alive) {
        d.y -= d.vy * dt
        d.x += (d.vx + Math.sin(clock * 2 + i) * 0.5) * dt
        if (d.y <= surfaceY(d.x, d.z) + 0.05) {
          d.alive = false
          land(d.x, true, d.w)
        }
      }
      snowP.pos[i * 3] = d.alive ? d.x : 0
      snowP.pos[i * 3 + 1] = d.alive ? d.y : -100
      snowP.pos[i * 3 + 2] = d.z
    }
    snowP.flush()

    // Tuyết tan khi trời ấm và có nắng.
    if (!state.cold && snowCover > 0) {
      const before = snowCover
      snowCover = clamp01(snowCover - dt * 0.06 * (0.3 + sunAmount))
      lakeLevel = clamp01(lakeLevel + (before - snowCover) * 0.5)
      if (before > 0.25) say('melt', 25)
    }

    // Tô lại màu đất khi tuyết / lạnh đổi đáng kể: tuyết phủ từ đỉnh núi xuống, cỏ úa khi lạnh.
    if (Math.abs(snowCover - paintedSnow) > 0.01 || Math.abs(coldAmount - paintedCold) > 0.02) {
      paintedSnow = snowCover
      paintedCold = coldAmount
      for (let i = 0; i < vCount; i++) {
        tmp2.set(baseColors[i * 3], baseColors[i * 3 + 1], baseColors[i * 3 + 2])
        const h = heights[i]
        if (h > 0.1) lerpC(tmp2, FROST, coldAmount * 0.35)
        const snowLine = 7 - snowCover * 7.5 // tuyết xuống thấp dần
        const sAmt = h > 0.05 ? smooth(snowLine, snowLine + 1, h) * clamp01(snowCover * 3) : 0
        lerpC(tmp2, SNOW, sAmt * 0.95)
        groundColors[i * 4] = tmp2.r
        groundColors[i * 4 + 1] = tmp2.g
        groundColors[i * 4 + 2] = tmp2.b
      }
      ground.updateVerticesData(VertexBuffer.ColorKind, groundColors, false, false)
      grassMesh.scaling.y = Math.max(0.05, 1 - clamp01(snowCover * 1.6))
    }

    // Hồ dâng lên khi mưa, chảy ra biển qua sông.
    const flowing = lakeLevel > 0.3
    if (flowing) lakeLevel = Math.max(0.15, lakeLevel - dt * 0.012)
    if (flowing && !riverAnnounced && lakeLevel > 0.45) {
      riverAnnounced = true
      say('river', 30)
    }
    if (!flowing) riverAnnounced = false
    lake.position.y = groundHeight(LAKE.x, LAKE.z) + 0.05 + lakeLevel * 0.45
    const frozen = clamp01(snowCover * 1.5)
    lerpC(waterMat.albedoColor.copyFrom(WATER), ICE, frozen)
    riverMat.alpha += ((flowing ? 0.95 : 0) - riverMat.alpha) * Math.min(1, dt * 1.5)
    riverTex.uOffset += dt * 0.5
    show(river, riverMat.alpha > 0.02)

    // Cây lắc khi có gió hoặc khi bé chạm; lớn hơn chút khi được tưới.
    trees.forEach((t, i) => {
      t.shake = Math.max(0, t.shake - dt * 1.2)
      t.group.scaling.setAll(t.base * (1 + growth * 0.2))
      const sway = (state.wind ? Math.sin(clock * 3 + i) * 0.06 + 0.06 : 0) + Math.sin(clock * 18) * t.shake * 0.12
      t.top.rotation.z = -sway
    })
    flowers.forEach((f, i) => {
      const own = clamp01(growth * 1.6 - (i / flowers.length) * 0.6)
      const target = state.cold && snowCover > 0.4 ? 0.001 : Math.max(0.001, own)
      f.bounce = Math.max(0, f.bounce - dt)
      const s = f.group.scaling.x + (target - f.group.scaling.x) * Math.min(1, dt * 2)
      f.group.scaling.set(s, s * (1 + Math.sin(f.bounce * 20) * f.bounce * 0.4), s)
      f.group.rotation.z = state.wind ? Math.sin(clock * 4 + i) * 0.15 : 0
    })
    if (growth > 0.55 && !grewAnnounced) {
      grewAnnounced = true
      say('grow', 30)
    }

    // Cầu vồng.
    const rainingNow = clouds.some((cl) => cl.raining > 0) && !state.cold
    const wantRainbow = rainingNow && sunAmount > 0.6 ? 1 : 0
    const beforeRb = rainbowAmount
    rainbowAmount += (wantRainbow - rainbowAmount) * Math.min(1, dt * (wantRainbow ? 0.8 : 0.4))
    if (beforeRb < 0.5 && rainbowAmount >= 0.5) say('rainbow', 15)
    rainbowMats.forEach((m) => (m.alpha = rainbowAmount * 0.55))
    show(rainbow, rainbowAmount > 0.01)

    // Thành phố: đèn, đường ướt, ô, tuyết trên mái, xe và người di chuyển.
    const fallingSnow = clouds.some((cl) => cl.raining > 0) && state.cold
    cityLights.amount += ((cityLights.on ? 1 : 0) - cityLights.amount) * Math.min(1, dt * 4)
    const dim = Math.max(1 - sunAmount, rainingNow ? 0.6 : 0)
    lightMats.forEach((m) => (m.emissiveIntensity = cityLights.amount * (0.9 + dim * 0.9)))
    roadWet = rainingNow ? Math.min(1, roadWet + dt * 0.5) : Math.max(0, roadWet - dt * (0.03 + sunAmount * 0.08))
    lerpC(roadMat.albedoColor.copyFrom(ROAD_DRY), ROAD_WET, roadWet)
    roadMat.roughness = 0.9 - roadWet * 0.65
    const wantUmb = rainingNow || fallingSnow ? 1 : 0
    umbrellaAmount += (wantUmb - umbrellaAmount) * Math.min(1, dt * 2.5)
    if (wantUmb && umbrellaAmount > 0.5 && !umbrellaAnnounced) {
      umbrellaAnnounced = true
      say('umbrella', 40)
    }
    const roofSnow = clamp01(snowCover * 3)
    roofMats.forEach((m) => lerpC(m.albedoColor.copyFrom(ROOF), WHITE, roofSnow * 0.9))
    snowCaps.forEach((cap) => {
      show(cap, roofSnow > 0.02)
      cap.scaling.y = Math.max(0.001, roofSnow)
    })
    buildings.forEach((b) => {
      b.bounce = Math.max(0, b.bounce - dt)
      const k = 1 + Math.sin(b.bounce * 22) * b.bounce * 0.12
      b.group.scaling.set(1 / Math.sqrt(k), k, 1 / Math.sqrt(k))
    })
    cars.forEach((car) => {
      car.x += car.dir * car.speed * dt * (1 - roadWet * 0.35)
      if (car.dir === 1 && car.x > ROAD_X1 - 0.5) car.x = ROAD_X0 + 0.5
      if (car.dir === -1 && car.x < ROAD_X0 + 0.5) car.x = ROAD_X1 - 0.5
      const edge = Math.min(car.x - ROAD_X0, ROAD_X1 - car.x)
      car.group.scaling.setAll(smooth(0.5, 2, edge))
      car.group.position.set(car.x, groundHeight(car.x, car.z) + 0.05, car.z)
    })
    walkers.forEach((w, i) => {
      w.x += w.dir * w.speed * dt * (1 - umbrellaAmount * 0.3)
      if (w.x > CITY.x1 - 1) w.dir = -1
      if (w.x < CITY.x0 + 0.6) w.dir = 1
      w.group.position.set(w.x, CITY.y + Math.abs(Math.sin(clock * 7 + i)) * 0.05, w.z)
      w.group.rotation.y = w.dir === 1 ? 0 : Math.PI
      w.umbrella.scaling.setAll(Math.max(0.001, umbrellaAmount))
    })

    updateExtras(dt)

    // Trời không mưa mãi: thỉnh thoảng đám mây lớn nhất mới tự đổ mưa (bé chạm mây thì mưa ngay).
    rainTimer -= dt
    if (rainTimer <= 0) {
      rainTimer = rand(45, 90)
      const big = clouds.filter((cl) => cl.raining <= 0 && cl.water >= 0.6).sort((a, b) => b.water - a.water)[0]
      if (big && Math.random() < 0.5) startRain(big, !state.cold && big.water >= 0.9 && Math.random() < 0.4)
    }

    // Bến cảng: tàu chạy theo lộ trình; có bão thì về bến; hải đăng quét ban đêm hoặc khi bé chạm.
    const stormNow = clouds.some((cl) => cl.storm && cl.raining > 0)
    for (const b of boats) {
      if (stormNow && (b.mode === 'out' || b.mode === 'fishing')) {
        returnBoat(b)
        say('boatStorm', 20)
      }
      if (b.mode === 'fishing') {
        b.wait -= dt
        if (b.wait <= 0) returnBoat(b)
      } else if (b.mode !== 'docked') {
        const wp = b.route[0]
        const dx = wp.x - b.x
        const dz = wp.z - b.z
        const dd = Math.hypot(dx, dz)
        const speed = b.kind === 'sail' ? (state.wind ? 2.6 : 1.1) : 2
        if (dd < 0.15) {
          b.route.shift()
          if (b.route.length === 0) {
            if (b.mode === 'out' && b.kind === 'fish') {
              b.mode = 'fishing'
              b.wait = 6
              say('boatFish', 0)
            } else {
              // Về tới bến.
              b.mode = 'docked'
              b.x = b.dock.x
              b.z = b.dock.z
              if (b.kind === 'fish') {
                if (cratesShown < crates.length) show(crates[cratesShown++], true)
                say('boatBack', 0)
              }
            }
          }
        } else {
          const step = Math.min(dd, speed * dt)
          b.x += (dx / dd) * step
          b.z += (dz / dd) * step
          let turn = Math.atan2(-dz, dx) - b.heading
          turn = Math.atan2(Math.sin(turn), Math.cos(turn))
          b.heading += turn * Math.min(1, dt * 3)
        }
      }
      if (b.mode === 'docked') {
        let turn = b.dock.heading - b.heading
        turn = Math.atan2(Math.sin(turn), Math.cos(turn))
        b.heading += turn * Math.min(1, dt * 2)
      }
      b.bounce = Math.max(0, b.bounce - dt)
      const leap = Math.sin(b.bounce * 16) * b.bounce * 0.25
      b.group.position.set(b.x, seaWave(b.x, b.z) + leap, b.z)
      b.group.rotation.set(Math.sin(clock * 1.7 + b.x) * 0.05, b.heading, Math.sin(clock * 1.3 + b.z) * 0.04)
      if (b.kind === 'fish') show(b.extra, b.mode === 'fishing')
      else {
        const full = state.wind && b.mode !== 'docked' ? 1 : 0.55
        b.extra.scaling.x += (full - b.extra.scaling.x) * Math.min(1, dt * 3)
      }
    }
    beamTime = Math.max(0, beamTime - dt)
    const beamOn = Math.max(nightAmount, clamp01(beamTime))
    beamMat.alpha = beamOn * 0.28
    show(beam, beamOn > 0.01)
    beam.rotation.y = clock * 1.4
    lampMat.emissiveIntensity = 0.3 + beamOn * 1.6

    // Thú rừng: mưa / tuyết thì vào trú, lạnh có tuyết thì gấu về hang, tạnh thì ra chơi.
    const shelterNow = rainingNow || fallingSnow
    const bearSleeps = state.cold && (fallingSnow || snowCover > 0.15)
    const shelterTrees = trees.filter((t) => t.group.position.x < CITY.x0 - 0.5)
    if (wasSheltering && !shelterNow) {
      hideAnnounced = false
      say('animalsOut', 30)
    }
    wasSheltering = shelterNow
    for (const a of animals) {
      if (a.kind === 'bear' && bearSleeps && a.mode !== 'cave' && a.mode !== 'inCave') {
        a.mode = 'cave'
        a.tx = CAVE_MOUTH.x
        a.tz = CAVE_MOUTH.z
        a.arrived = false
      } else if (a.kind === 'bear' && !state.cold && (a.mode === 'cave' || a.mode === 'inCave')) {
        a.mode = 'wander'
        show(a.group, true)
        a.x = CAVE_MOUTH.x
        a.z = CAVE_MOUTH.z
        wanderTarget(a)
        a.arrived = false
      } else if (shelterNow && a.mode === 'wander') {
        a.mode = 'shelter'
        let best = shelterTrees[0]
        for (const t of shelterTrees) if (Math.hypot(t.group.position.x - a.x, t.group.position.z - a.z) < Math.hypot(best.group.position.x - a.x, best.group.position.z - a.z)) best = t
        const ang = rand(-0.9, 0.9) + Math.PI / 2
        a.tx = best.group.position.x + Math.cos(ang) * 0.75
        a.tz = best.group.position.z + Math.sin(ang) * 0.75
        a.arrived = false
      } else if (!shelterNow && a.mode === 'shelter') {
        a.mode = 'wander'
        wanderTarget(a)
        a.arrived = false
      }
      if (a.mode === 'inCave') continue

      // Đi tới đích; đi lang thang thì tới nơi đứng nghỉ một lúc rồi đi tiếp.
      const dx = a.tx - a.x
      const dz = a.tz - a.z
      const dd = Math.hypot(dx, dz)
      let moving = false
      if (dd > 0.06) {
        const step = Math.min(dd, a.speed * (a.mode === 'wander' ? 1 : 2.2) * dt)
        a.x += (dx / dd) * step
        a.z += (dz / dd) * step
        let turn = Math.atan2(-dz, dx) - a.heading
        turn = Math.atan2(Math.sin(turn), Math.cos(turn))
        a.heading += turn * Math.min(1, dt * 6)
        moving = true
      } else if (!a.arrived) {
        a.arrived = true
        a.pause = rand(1, 3)
        if (a.mode === 'cave') {
          a.mode = 'inCave'
          show(a.group, false)
          say('bearCave', 30)
          continue
        }
        if (a.mode === 'shelter' && !hideAnnounced) {
          hideAnnounced = true
          say('animalsHide', 30)
        }
      } else if (a.mode === 'wander') {
        a.pause -= dt
        if (a.pause <= 0) {
          wanderTarget(a)
          a.arrived = false
        }
      }
      a.phase += dt * (moving ? 1 : 0.15)
      a.jump = Math.max(0, a.jump - dt)
      const leap = a.jump > 0 ? Math.sin(Math.PI * (1 - a.jump / 0.6)) * 0.55 * a.size : 0
      const hop = a.kind === 'rabbit' && moving ? Math.abs(Math.sin(a.phase * 9)) * 0.22 : 0
      a.group.position.set(a.x, groundHeight(a.x, a.z) - 0.02 + leap + hop, a.z)
      a.group.rotation.y = a.heading
      a.legs.forEach((leg, i) => {
        if (a.kind !== 'rabbit') leg.rotation.z = moving ? Math.sin(a.phase * 10 + (i % 2 ? Math.PI : 0)) * 0.5 : 0
      })
      const crouch = a.mode === 'shelter' && a.arrived ? 0.85 : 1
      const breathe = 1 + Math.sin(clock * 2 + a.phase) * 0.015
      a.group.scaling.set(a.size, a.size * crouch * breathe, a.size)
    }
    birds.forEach((b, bi) => {
      const target = new Vector3()
      let perched = false
      if (shelterNow) {
        const t = shelterTrees[(bi * 3) % shelterTrees.length]
        target.set(t.group.position.x, t.group.position.y + 3.35 * t.group.scaling.y, t.group.position.z)
        perched = Vector3.Distance(b.pos, target) < 0.08
      } else {
        b.angle += dt * 0.55 * b.dir
        target.set(b.cx + Math.cos(b.angle) * b.radius, b.h + Math.sin(clock * 1.3 + b.cx) * 0.3, b.cz + Math.sin(b.angle) * b.radius)
      }
      const bx = b.pos.x
      const bz = b.pos.z
      const gap = Vector3.Distance(b.pos, target)
      if (gap > 0.001) Vector3.LerpToRef(b.pos, target, Math.min(1, (4.5 * dt) / gap), b.pos)
      const vx = b.pos.x - bx
      const vz = b.pos.z - bz
      if (Math.hypot(vx, vz) > 1e-4) {
        let turn = Math.atan2(-vz, vx) - b.heading
        turn = Math.atan2(Math.sin(turn), Math.cos(turn))
        b.heading += turn * Math.min(1, dt * 8)
      }
      b.jump = Math.max(0, b.jump - dt)
      const leap = b.jump > 0 ? Math.sin(Math.PI * (1 - b.jump / 0.6)) * 0.5 : 0
      b.group.position.set(b.pos.x, b.pos.y + leap, b.pos.z)
      b.group.rotation.y = b.heading
      const flap = perched && b.jump <= 0 ? 0.05 : Math.sin(clock * 16 + b.cx) * 0.75
      b.wings[0].rotation.x = -flap
      b.wings[1].rotation.x = flap
    })

    // Vệt gió: có gió thì liên tục thổi ra vệt mới; tắt gió thì các vệt đang bay mờ dần.
    windShown += ((state.wind ? 1 : 0) - windShown) * Math.min(1, dt * 2)
    if (state.wind) {
      gustTimer -= dt
      if (gustTimer <= 0) {
        gustTimer = rand(0.18, 0.4)
        spawnGust()
      }
    }
    for (const g of gusts) {
      if (!g.alive) continue
      g.life += dt
      g.mesh.position.x += g.speed * dt
      g.mesh.position.y += Math.sin(clock * 2 + g.span * 3) * dt * 0.15
      g.mat.alpha = Math.sin(Math.PI * Math.min(1, g.life / g.span)) * 0.8 * windShown
      if (g.life >= g.span) {
        g.alive = false
        show(g.mesh, false)
      }
    }

    // Chớp.
    if (boltTime > 0) {
      boltTime -= dt
      const a = clamp01(boltTime / 0.45) * (Math.random() > 0.3 ? 1 : 0.3)
      if (bolt && boltGlow) {
        bolt.alpha = a
        boltGlow.alpha = a * 0.4
      }
      if (boltTime <= 0) {
        bolt?.dispose()
        boltGlow?.dispose()
        bolt = boltGlow = null
      }
    }
    flash = Math.max(0, flash - dt * 3)

    // Vòng sáng chạm.
    if (rippleTime > 0) {
      rippleTime -= dt
      const t = 1 - rippleTime / 0.6
      ripple.scaling.setAll(rippleSize * (0.4 + t))
      rippleMat.alpha = 0.9 * (1 - t)
      if (rippleTime <= 0) show(ripple, false)
    }

    // Bàn tay gợi ý: chỉ vào vật chưa chạm khi bé chờ lâu (mặt trời → mây đủ to → cây → núi).
    let want: Vector3 | null = null
    if (idle > (tried.size === 0 ? 1.5 : 7)) {
      const bigCloud = clouds.find((cl) => cl.water >= 0.35 && cl.raining <= 0)
      if (bigCloud && !tried.has('cloud')) want = handTarget.copyFrom(bigCloud.group.position).addInPlaceFromFloats(0.4, -1.8, 1.5)
      else if (!tried.has('tree')) want = handTarget.copyFrom(trees[0].group.position).addInPlaceFromFloats(0.3, 2.2, 1.2)
      else if (!tried.has('mountain')) want = handTarget.set(PEAKS[0].x, PEAKS[0].h - 1.5, PEAKS[0].z + 2)
      else if (!tried.has('city')) want = handTarget.copyFrom(buildings[1].group.position).addInPlaceFromFloats(0.2, buildings[1].height * 0.5, 1.4)
      else if (!tried.has('sun')) {
        const body = shown(sunGroup) && sunGroup.position.y > 1 ? sunGroup : moonGroup
        want = handTarget.copyFrom(body.position).addInPlaceFromFloats(2, -6, 4)
      }
    }
    handMat.alpha += ((want ? 1 : 0) - handMat.alpha) * Math.min(1, dt * 4)
    if (want) hand.position.set(want.x, want.y + Math.sin(clock * 5) * 0.25, want.z)
    show(hand, handMat.alpha > 0.02)

    // Bầu trời.
    const anyStorm = clouds.some((cl) => cl.storm)
    // Màu trời theo buổi: ngày xanh, bình minh / hoàng hôn cam tím, đêm xanh thẫm; mưa thì xám.
    const grey = rainingNow ? 0.55 : 0
    const dusk = twilight * (1 - nightAmount * 0.6)
    lerpC(lerpC(skyTop.copyFrom(skyTopDay), skyTopDusk, dusk * 0.7), skyTopNight, nightAmount)
    lerpC(lerpC(skyHor.copyFrom(skyHorDay), skyHorDusk, dusk * 0.85), skyHorNight, nightAmount)
    lerpC(lerpC(skyTop, skyTopGrey, grey * (1 - nightAmount * 0.7)), skyTopCold, coldAmount * 0.4 * (1 - nightAmount))
    lerpC(lerpC(skyHor, skyHorGrey, grey * (1 - nightAmount * 0.7)), skyHorCold, coldAmount * 0.4 * (1 - nightAmount))
    if (anyStorm) {
      lerpC(skyTop, skyStorm, 0.6)
      lerpC(skyHor, skyStorm, 0.4)
    }
    lerpC(skyTop, WHITE, flash * 0.6)
    lerpC(skyHor, WHITE, flash * 0.6)
    skyMat.setColor3('top', skyTop)
    skyMat.setColor3('horizon', skyHor)
    scene.fogColor.copyFrom(skyHor)
    skyHor.toGammaSpaceToRef(fogGamma, true)
    for (const d of dotSets) if (d.fog) d.mat.setColor3('fogColor', fogGamma)
    lerpC(lerpC(seaMat.albedoColor.copyFrom(SEA_DAY), SEA_GREY, grey * 0.6), SEA_NIGHT, nightAmount * 0.8)
    // Ánh sáng trời chia cho ảnh HDR (phản chiếu, bóng mềm) và đèn bán cầu (đổi màu theo buổi, mưa, đêm).
    hemi.intensity = (0.45 + sunAmount * 0.55 + flash * 1.2) * LIGHT_K
    scene.environmentIntensity = (0.05 + sunAmount * 0.22 + twilight * 0.05) * (1 - grey * 0.4)
    for (const pl of waterPlugins) pl.time = clock
    lerpC(hemi.diffuse.copyFrom(SKY_LIGHT), NIGHT_SKY_LIGHT, nightAmount)

    const rw = engine.getRenderWidth()
    const rh = engine.getRenderHeight()
    if (rw !== lastDrawn.w || rh !== lastDrawn.h) {
      lastDrawn.w = rw
      lastDrawn.h = rh
      for (const d of dotSets) d.mat.setVector2('viewport', new Vector2(rw, rh))
    }
    scene.render()
  }
  engine.runRenderLoop(tick)
  // Máy tạm mất WebGL (iPad hay lấy lại khi thiếu bộ nhớ) không phải lỗi hỏng: Babylon tự dựng lại khi trình duyệt
  // trả WebGL, nên không bắt sự kiện onContextLostObservable để báo lỗi.

  return {
    ready: scene.whenReadyAsync(),
    destroy() {
      engine.stopRenderLoop()
      ro.disconnect()
      canvas.removeEventListener('pointerdown', onPointerDown)
      canvas.removeEventListener('pointermove', onPointerMove)
      canvas.removeEventListener('pointerup', onPointerUp)
      canvas.removeEventListener('pointercancel', onPointerUp)
      canvas.removeEventListener('wheel', onWheel)
      scene.dispose()
      engine.dispose()
      canvas.remove()
    },
  }
}
