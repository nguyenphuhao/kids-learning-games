// Dữ liệu bề mặt Trái Đất cho trò "Trái Đất ra đời" (chỉ tải cùng cảnh 3D).
//
// Lục địa lấy từ hình các nước trong world.json của trò Quả địa cầu (Natural Earth), gom thành 7 mảng lục địa.
// Mỗi mảng được vẽ thành một kênh màu riêng (độ phủ 0…1) trên ảnh phép chiếu trụ đều, để shader của hành tinh
// xoay từng mảng tới vị trí khác nhau: siêu lục địa Pangaea, các lục địa tách ra thời khủng long, ngày nay.
//
// Vị trí các mảng ở thời Pangaea và trước đó là hình minh hoạ gần đúng (dời tâm mảng và xoay quanh tâm),
// không phải bản đồ cổ địa lý chính xác.
//
// Ảnh phụ (tC) theo toạ độ ngày nay: R = độ sâu vào trong đất liền, G = núi cao (vẽ tay các dãy núi lớn),
// B = vùng khô hạn (sa mạc lớn), A = vùng đông dân (đèn thành phố ban đêm).

import * as THREE from 'three'
import world from '../globe/world.json'

type Ring = number[]
type Shape = [string, Ring[][]]
const SHAPES = (world as { shapes: Shape[] }).shapes

export const PLATE_COUNT = 7
/** 0 Bắc Mỹ, 1 Nam Mỹ, 2 châu Phi + bán đảo Ả Rập, 3 Á – Âu, 4 Ấn Độ, 5 châu Úc, 6 châu Nam Cực. */
export const PLATE = { NA: 0, SA: 1, AF: 2, EU: 3, IN: 4, AU: 5, AN: 6 } as const

const AFRICA = new Set(
  'DZ AO BJ BW BF BI CV CM CF TD KM CD CG CI DJ EG GQ ER SZ ET GA GM GH GN GW KE LS LR LY MG MW ML MR MU MA MZ NA NE NG RW ST SN SC SL SO ZA SS SD TZ TG TN UG ZM ZW EH SA YE OM AE QA BH KW JO'.split(
    ' ',
  ),
)
const INDIA = new Set(['IN', 'PK', 'NP', 'BT', 'BD', 'LK'])
const AUSTRALIA = new Set(['AU', 'NZ', 'PG', 'SB', 'VU', 'FJ'])
const CENTRAL_AMERICA = new Set(['PA', 'CR', 'NI', 'HN', 'SV', 'GT', 'BZ', 'MX', 'CU', 'JM', 'HT', 'DO', 'BS', 'TT', 'DM'])

function plateOf(code: string, lon: number, lat: number): number {
  if (lat < -58) return PLATE.AN
  if (code === 'RU') return PLATE.EU
  if (code === 'US' || code === 'CA') return PLATE.NA
  if (INDIA.has(code)) return PLATE.IN
  if (AFRICA.has(code)) return PLATE.AF
  if (AUSTRALIA.has(code)) return PLATE.AU
  if (CENTRAL_AMERICA.has(code)) return PLATE.NA
  if (code === 'ID' && lon > 130 && lat < -1) return PLATE.AU
  if (lon < -25) return lat < 9 && lon > -93 ? PLATE.SA : PLATE.NA
  if (!code && lon > -20 && lon < 52 && lat < 30 && lat > -36) return PLATE.AF
  if (!code && lon > 110 && lat < -10) return PLATE.AU
  return PLATE.EU
}

export const MAP_W = 2048
export const MAP_H = 1024
const AUX_W = 1024
const AUX_H = 512

export type PlanetData = {
  /** Độ phủ của mảng 0–3 (R, G, B, A). */
  plates0: THREE.DataTexture
  /** Độ phủ của mảng 4–6 (R, G, B). */
  plates1: THREE.DataTexture
  /** Ảnh phụ theo toạ độ ngày nay (xem đầu file). */
  aux: THREE.DataTexture
  /** Tâm mỗi mảng ngày nay (vector đơn vị, toạ độ của hành tinh). */
  centers: THREE.Vector3[]
}

const DEG = Math.PI / 180

/** Kinh độ, vĩ độ → điểm trên mặt cầu (khớp với hàm trong shader). */
export function dirOf(lon: number, lat: number, out = new THREE.Vector3()): THREE.Vector3 {
  const la = lat * DEG
  const lo = lon * DEG
  return out.set(Math.cos(la) * Math.cos(lo), Math.sin(la), -Math.cos(la) * Math.sin(lo))
}

function polygonPath(ctx: CanvasRenderingContext2D, polys: Ring[][], w: number, h: number) {
  const sx = w / 360
  const sy = h / 180
  for (const rings of polys) {
    for (const ring of rings) {
      for (let i = 0; i < ring.length; i += 2) {
        const x = (ring[i] + 180) * sx
        const y = (90 - ring[i + 1]) * sy
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.closePath()
    }
  }
}

function centroidOf(ring: Ring): [number, number] {
  let sx = 0
  let sy = 0
  const n = ring.length / 2
  for (let i = 0; i < ring.length; i += 2) {
    sx += ring[i]
    sy += ring[i + 1]
  }
  return [sx / n, sy / n]
}

/** Khoảng cách (số ô) từ mỗi ô đất tới bờ biển gần nhất, quét hai lượt, nối vòng theo kinh độ. */
function landDistance(mask: Uint8Array, w: number, h: number): Float32Array {
  const INF = 1e6
  const d = new Float32Array(w * h)
  for (let i = 0; i < w * h; i++) d[i] = mask[i] ? INF : 0
  const D1 = 1
  const D2 = Math.SQRT2
  const at = (x: number, y: number) => d[y * w + ((x + w) % w)]
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      if (!d[i]) continue
      let v = d[i]
      v = Math.min(v, at(x - 1, y) + D1)
      if (y > 0) v = Math.min(v, at(x, y - 1) + D1, at(x - 1, y - 1) + D2, at(x + 1, y - 1) + D2)
      d[i] = v
    }
  for (let y = h - 1; y >= 0; y--)
    for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x
      if (!d[i]) continue
      let v = d[i]
      v = Math.min(v, at(x + 1, y) + D1)
      if (y < h - 1) v = Math.min(v, at(x, y + 1) + D1, at(x + 1, y + 1) + D2, at(x - 1, y + 1) + D2)
      d[i] = v
    }
  return d
}

// Các dãy núi lớn (kinh độ, vĩ độ) và độ cao tương đối, vẽ gần đúng theo bản đồ.
const RANGES: { h: number; width: number; pts: number[] }[] = [
  { h: 1, width: 3, pts: [73, 35, 77, 33, 81, 30, 85, 28.2, 89, 27.6, 93, 28.2, 97, 28.5] }, // Himalaya
  { h: 0.75, width: 9, pts: [80, 33, 86, 33, 92, 33] }, // cao nguyên Tây Tạng
  { h: 0.8, width: 2.5, pts: [66, 35, 71, 36.5, 75, 37, 78, 35.5] }, // Hindu Kush, Pamir
  { h: 0.7, width: 2.5, pts: [77, 36, 84, 36, 92, 36, 98, 35] }, // Côn Lôn
  { h: 0.65, width: 2.5, pts: [70, 41, 78, 42, 86, 43, 94, 43] }, // Thiên Sơn
  { h: 0.5, width: 2.5, pts: [85, 50, 90, 49, 97, 47] }, // Altai
  { h: 0.5, width: 2.5, pts: [98, 29, 99, 24, 98, 18] },
  {
    h: 0.9,
    width: 2.2,
    pts: [-74, 10, -76, 6, -78, 1, -79, -4, -76, -11, -72, -15, -69, -18, -68, -23, -69, -28, -70, -33, -71, -38, -72, -43, -73, -48, -73, -52],
  }, // Andes
  { h: 0.7, width: 3, pts: [-150, 62, -143, 61, -137, 60, -130, 57, -124, 53, -117, 49, -112, 45, -108, 40, -106, 35] }, // Rocky
  { h: 0.5, width: 2, pts: [-121.5, 48, -121, 42, -119, 37] },
  { h: 0.5, width: 2.5, pts: [-106, 29, -103, 24, -100, 20, -97, 17] },
  { h: 0.35, width: 2, pts: [-85, 34, -81, 37, -78, 40, -73, 43, -69, 46] }, // Appalachian
  { h: 0.75, width: 1.6, pts: [6, 44.5, 8, 46, 11, 47, 14, 47, 16, 47.5] }, // Alps
  { h: 0.5, width: 1.2, pts: [-1.5, 43, 3, 42.5] },
  { h: 0.4, width: 1.5, pts: [19, 49.3, 23, 48.6, 26, 47, 25, 45.6, 22, 45] },
  { h: 0.65, width: 1.6, pts: [40, 43.5, 44, 42.5, 48, 41] }, // Caucasus
  { h: 0.55, width: 2.5, pts: [44, 37, 47, 34, 51, 30.5, 56, 28] }, // Zagros
  { h: 0.45, width: 2, pts: [50, 36.5, 55, 37.2, 60, 36] },
  { h: 0.3, width: 2, pts: [59.5, 68, 60, 62, 59, 56, 58, 51] }, // Ural
  { h: 0.5, width: 2.2, pts: [-8, 31, -4, 32.8, 1, 34.8, 7, 36] }, // Atlas
  { h: 0.55, width: 5, pts: [37, 8, 39, 10, 40, 12] }, // cao nguyên Ethiopia
  { h: 0.4, width: 2.5, pts: [36, 1, 32, -5, 34, -11] },
  { h: 0.35, width: 2, pts: [28, -31, 30.5, -27] },
  { h: 0.3, width: 2.5, pts: [146, -38, 149, -33, 151, -28, 147, -20, 145, -16] },
  { h: 0.35, width: 2.5, pts: [6, 60, 10, 63, 15, 67, 19, 69] }, // Scandinavia
  { h: 0.4, width: 1.5, pts: [137, 35, 139, 37, 140.5, 39.5] },
  { h: 0.45, width: 1.5, pts: [168, -45, 171, -43] },
  { h: 0.4, width: 2, pts: [138, -4, 143, -5.5, 146, -7] },
]

// Vùng khô hạn: [tây, nam, đông, bắc, độ khô].
const DESERTS: number[][] = [
  [-15, 15, 33, 30, 1],
  [33, 20, 37, 30, 0.9],
  [36, 15, 58, 30, 1],
  [55, 25, 72, 35, 0.8],
  [76, 36, 112, 46, 0.85],
  [50, 41, 72, 48, 0.45],
  [13, -28, 25, -17, 0.75],
  [117, -32, 141, -19, 0.9],
  [-117, 26, -103, 37, 0.75],
  [-71, -28, -68, -17, 0.8],
  [-71, -50, -66, -38, 0.45],
  [40, 1, 51, 12, 0.6],
]

// Vùng đông dân: [kinh độ, vĩ độ, bán kính (độ), độ sáng].
const CITIES: number[][] = [
  [10, 49, 9, 1],
  [-2, 53, 4, 1],
  [24, 52, 7, 0.7],
  [37, 55, 5, 0.6],
  [-84, 39, 9, 1],
  [-74, 41, 3, 1],
  [-120, 36, 4, 0.9],
  [-98, 31, 5, 0.6],
  [-100, 20, 4, 0.8],
  [-46, -23, 5, 0.8],
  [-58, -34, 3, 0.6],
  [78, 22, 11, 1],
  [88, 24, 4, 1],
  [113, 31, 9, 1],
  [119, 37, 5, 0.9],
  [137, 35.5, 4, 1],
  [127, 37, 2.5, 0.9],
  [106, 16, 6, 0.7],
  [108, -7, 4, 0.8],
  [121, 15, 3, 0.6],
  [31, 28, 2, 0.8],
  [7, 8, 4, 0.6],
  [30, -26, 3, 0.5],
  [35, 32, 3, 0.6],
  [51, 32, 5, 0.5],
  [69, 30, 5, 0.7],
  [152, -32, 3, 0.5],
  [145, -37.5, 2, 0.5],
  [-77, 5, 4, 0.4],
  [36, 0, 3, 0.4],
  [28, 40, 4, 0.6],
]

function strokeRanges(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const sx = w / 360
  const sy = h / 180
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const r of RANGES) {
    ctx.filter = `blur(${(r.width * sx) / 2.2}px)`
    ctx.strokeStyle = `rgba(255,255,255,${r.h})`
    ctx.lineWidth = r.width * sx
    ctx.beginPath()
    for (let i = 0; i < r.pts.length; i += 2) {
      const x = (r.pts[i] + 180) * sx
      const y = (90 - r.pts[i + 1]) * sy
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
  }
  ctx.filter = 'none'
}

function fillBoxes(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const sx = w / 360
  const sy = h / 180
  ctx.filter = `blur(${4 * sx}px)`
  for (const [x0, y0, x1, y1, a] of DESERTS) {
    ctx.fillStyle = `rgba(255,255,255,${a})`
    ctx.fillRect((x0 + 180) * sx, (90 - y1) * sy, (x1 - x0) * sx, (y1 - y0) * sy)
  }
  ctx.filter = 'none'
}

function fillCities(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const sx = w / 360
  const sy = h / 180
  for (const [lon, lat, r, a] of CITIES) {
    const x = (lon + 180) * sx
    const y = (90 - lat) * sy
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * sx)
    g.addColorStop(0, `rgba(255,255,255,${a})`)
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.ellipse(x, y, r * sx, r * sy, 0, 0, Math.PI * 2)
    ctx.fill()
  }
}

function dataTexture(data: Uint8Array, w: number, h: number, mip: boolean): THREE.DataTexture {
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.ClampToEdgeWrapping
  tex.magFilter = THREE.LinearFilter
  tex.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter
  tex.generateMipmaps = mip
  tex.flipY = false
  tex.needsUpdate = true
  return tex
}

export function buildPlanetData(): PlanetData {
  // 1. Gom đa giác theo mảng.
  const byPlate: Ring[][][][] = Array.from({ length: PLATE_COUNT }, () => [])
  for (const [code, polys] of SHAPES) {
    for (const rings of polys) {
      const [lon, lat] = centroidOf(rings[0])
      byPlate[plateOf(code, lon, lat)].push([rings])
    }
  }

  // 2. Vẽ từng mảng (trắng trên nền đen) rồi chép vào kênh của nó. Hàng 0 của ảnh là vĩ độ 90° (flipY = false,
  //    shader đọc v = 0.5 - vĩ độ / 180°).
  const canvas = document.createElement('canvas')
  canvas.width = MAP_W
  canvas.height = MAP_H
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  const p0 = new Uint8Array(MAP_W * MAP_H * 4)
  const p1 = new Uint8Array(MAP_W * MAP_H * 4)
  const centers: THREE.Vector3[] = []
  const v = new THREE.Vector3()
  for (let p = 0; p < PLATE_COUNT; p++) {
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, MAP_W, MAP_H)
    ctx.fillStyle = '#fff'
    ctx.beginPath()
    for (const polys of byPlate[p]) polygonPath(ctx, polys, MAP_W, MAP_H)
    ctx.fill('evenodd')
    const img = ctx.getImageData(0, 0, MAP_W, MAP_H).data
    const target = p < 4 ? p0 : p1
    const ch = p % 4
    const c = new THREE.Vector3()
    for (let y = 0; y < MAP_H; y++) {
      const lat = 90 - ((y + 0.5) / MAP_H) * 180
      const cosLat = Math.cos(lat * DEG)
      for (let x = 0; x < MAP_W; x++) {
        const i = y * MAP_W + x
        const val = img[i * 4]
        target[i * 4 + ch] = val
        if (val > 127 && (x & 3) === 0 && (y & 3) === 0) {
          dirOf(((x + 0.5) / MAP_W) * 360 - 180, lat, v)
          c.addScaledVector(v, cosLat)
        }
      }
    }
    centers.push(c.normalize())
  }
  // Kênh A của ảnh thứ hai không dùng.
  for (let i = 3; i < p1.length; i += 4) p1[i] = 0

  // 3. Ảnh phụ (toạ độ ngày nay).
  const aux = document.createElement('canvas')
  aux.width = AUX_W
  aux.height = AUX_H
  const actx = aux.getContext('2d', { willReadFrequently: true })!
  actx.fillStyle = '#000'
  actx.fillRect(0, 0, AUX_W, AUX_H)
  actx.fillStyle = '#fff'
  actx.beginPath()
  for (const [, polys] of SHAPES) polygonPath(actx, polys, AUX_W, AUX_H)
  actx.fill('evenodd')
  const landImg = actx.getImageData(0, 0, AUX_W, AUX_H).data
  const mask = new Uint8Array(AUX_W * AUX_H)
  for (let i = 0; i < mask.length; i++) mask[i] = landImg[i * 4] > 127 ? 1 : 0
  const dist = landDistance(mask, AUX_W, AUX_H)

  const layer = (draw: (c: CanvasRenderingContext2D) => void) => {
    actx.fillStyle = '#000'
    actx.fillRect(0, 0, AUX_W, AUX_H)
    draw(actx)
    return actx.getImageData(0, 0, AUX_W, AUX_H).data
  }
  const mountains = layer((c) => strokeRanges(c, AUX_W, AUX_H))
  const deserts = layer((c) => fillBoxes(c, AUX_W, AUX_H))
  const cities = layer((c) => {
    c.globalCompositeOperation = 'lighter'
    fillCities(c, AUX_W, AUX_H)
    c.globalCompositeOperation = 'source-over'
  })

  const a = new Uint8Array(AUX_W * AUX_H * 4)
  for (let i = 0; i < AUX_W * AUX_H; i++) {
    a[i * 4] = Math.min(255, Math.round((dist[i] / 40) * 255))
    a[i * 4 + 1] = mountains[i * 4]
    a[i * 4 + 2] = deserts[i * 4]
    a[i * 4 + 3] = cities[i * 4]
  }

  return {
    plates0: dataTexture(p0, MAP_W, MAP_H, true),
    plates1: dataTexture(p1, MAP_W, MAP_H, true),
    aux: dataTexture(a, AUX_W, AUX_H, false),
    centers,
  }
}

// ——— Trôi lục địa ———
// Mỗi mảng có vị trí ở các mốc: 0 = khoảng 500 triệu năm trước (các lục địa rời rạc), 1 = Pangaea
// (khoảng 250 triệu năm trước), 2 = ngày nay. Vị trí cho bằng: tâm mảng dời tới (kinh độ, vĩ độ) rồi xoay
// quanh tâm mới một góc (độ, dương là ngược chiều kim đồng hồ khi nhìn từ ngoài vào).
type Pose = [lon: number, lat: number, spin: number]

const PANGAEA: Pose[] = [
  [-38, 30, -28], // Bắc Mỹ
  [-22, -24, -52], // Nam Mỹ
  [12, -6, -8], // châu Phi
  [70, 42, 8], // Á – Âu
  [48, -30, -55], // Ấn Độ
  [72, -56, -50], // châu Úc
  [36, -62, -30], // châu Nam Cực
]

const EARLY: Pose[] = [
  [-62, 8, -60],
  [-6, -40, -80],
  [24, -32, -40],
  [92, 34, 30],
  [62, -50, -70],
  [92, -46, -70],
  [48, -76, -50],
]

export class Plates {
  private early: THREE.Quaternion[]
  private pangaea: THREE.Quaternion[]
  private q = new THREE.Quaternion()
  private m4 = new THREE.Matrix4()
  /** Ma trận đưa điểm trên hành tinh (vị trí hiện tại) về toạ độ ngày nay của từng mảng. */
  readonly toPresent: THREE.Matrix3[] = Array.from({ length: PLATE_COUNT }, () => new THREE.Matrix3())
  /** Xoay từ toạ độ ngày nay tới vị trí hiện tại của từng mảng. */
  readonly forward: THREE.Quaternion[] = Array.from({ length: PLATE_COUNT }, () => new THREE.Quaternion())

  constructor(centers: THREE.Vector3[]) {
    const make = (poses: Pose[]) =>
      poses.map(([lon, lat, spin], i) => {
        const to = dirOf(lon, lat)
        const move = new THREE.Quaternion().setFromUnitVectors(centers[i], to)
        const turn = new THREE.Quaternion().setFromAxisAngle(to, spin * DEG)
        return turn.multiply(move)
      })
    this.early = make(EARLY)
    this.pangaea = make(PANGAEA)
    this.set(2)
  }

  /** drift: 0 = rời rạc (xưa), 1 = Pangaea, 2 = ngày nay; số lẻ là đang trôi giữa hai mốc. */
  set(drift: number) {
    const d = Math.max(0, Math.min(2, drift))
    const ident = new THREE.Quaternion()
    for (let i = 0; i < PLATE_COUNT; i++) {
      if (d <= 1) this.q.copy(this.early[i]).slerp(this.pangaea[i], d)
      else this.q.copy(this.pangaea[i]).slerp(ident, d - 1)
      this.forward[i].copy(this.q)
      this.m4.makeRotationFromQuaternion(this.q.clone().invert())
      this.toPresent[i].setFromMatrix4(this.m4)
    }
  }
}
