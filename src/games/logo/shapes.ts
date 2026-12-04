// Hình khối của trò "Ghép logo 3D": mỗi hình là một đường viền (và lỗ) trong khung w × h, tâm ở gốc toạ độ.
// Cùng một đường viền dùng cho khối 3D (LogoScene.ts, đùn dày bằng three.js) và hình mẫu 2D (SVG).
// File này không import three.js để màn chơi tải nhẹ; three.js chỉ tải khi mở trò.

export type ShapeId =
  | 'circle'
  | 'rect'
  | 'triangle'
  | 'star'
  | 'heart'
  | 'moon'
  | 'ring'
  | 'arch'
  | 'bolt'
  | 'drop'
  | 'diamond'
  | 'hexagon'
  | 'leaf'
  | 'shield'
  | 'tile'

/** Một mảnh logo: hình, kích thước, màu, vị trí trên tấm nền (đơn vị cảnh 3D, tấm nền rộng 4.4), góc xoay (độ). */
export type PieceDef = {
  shape: ShapeId
  w: number
  h: number
  color: string
  x: number
  y: number
  rot: number
  /** Chữ in trên mảnh 'tile' (chế độ Tự sáng tạo). */
  letter?: string
}

export type Point = [number, number]
export type Outline = { outer: Point[]; holes: Point[][] }

const TAU = Math.PI * 2

function arc(cx: number, cy: number, rx: number, ry: number, from: number, to: number, n: number): Point[] {
  const pts: Point[] = []
  for (let i = 0; i <= n; i++) {
    const t = from + ((to - from) * i) / n
    pts.push([cx + rx * Math.cos(t), cy + ry * Math.sin(t)])
  }
  return pts
}

function roundedRect(w: number, h: number, r: number): Point[] {
  const x = w / 2 - r
  const y = h / 2 - r
  return [
    ...arc(x, -y, r, r, -Math.PI / 2, 0, 6),
    ...arc(x, y, r, r, 0, Math.PI / 2, 6),
    ...arc(-x, y, r, r, Math.PI / 2, Math.PI, 6),
    ...arc(-x, -y, r, r, Math.PI, Math.PI * 1.5, 6),
  ]
}

function star(points: number, inner: number): Point[] {
  const pts: Point[] = []
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? 1 : inner
    const t = Math.PI / 2 + (i * Math.PI) / points
    pts.push([r * Math.cos(t), r * Math.sin(t)])
  }
  return pts
}

function polygon(n: number, start: number): Point[] {
  return Array.from({ length: n }, (_, i): Point => {
    const t = start + (i * TAU) / n
    return [Math.cos(t), Math.sin(t)]
  })
}

/** Hình gốc (chưa co giãn), sau đó co giãn cho vừa khung w × h. */
function rawOutline(shape: ShapeId): Outline {
  switch (shape) {
    case 'circle':
      return { outer: arc(0, 0, 1, 1, 0, TAU, 48).slice(0, -1), holes: [] }
    case 'ring':
      return { outer: arc(0, 0, 1, 1, 0, TAU, 48).slice(0, -1), holes: [arc(0, 0, 0.58, 0.58, 0, TAU, 40).slice(0, -1)] }
    case 'triangle':
      return { outer: [[-1, -1], [1, -1], [0, 1]], holes: [] }
    case 'star':
      return { outer: star(5, 0.45), holes: [] }
    case 'hexagon':
      return { outer: polygon(6, 0), holes: [] }
    case 'diamond':
      return { outer: [[0, -1], [1, 0], [0, 1], [-1, 0]], holes: [] }
    case 'heart': {
      const pts: Point[] = []
      for (let i = 0; i < 64; i++) {
        const t = (i / 64) * TAU
        pts.push([16 * Math.sin(t) ** 3, 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)])
      }
      return { outer: pts.reverse(), holes: [] }
    }
    case 'moon':
      // Trăng khuyết quay sang trái: nửa đường tròn bên trái và nửa hình elip bên trong.
      return {
        outer: [...arc(0, 0, 1, 1, Math.PI / 2, Math.PI * 1.5, 32), ...arc(0, 0, 0.42, 1, Math.PI * 1.5, Math.PI / 2, 32).slice(1, -1)],
        holes: [],
      }
    case 'arch':
      // Nửa vòng cung (cầu vồng), bề dày bằng 28% bán kính.
      return { outer: [...arc(0, 0, 1, 1, 0, Math.PI, 36), ...arc(0, 0, 0.72, 0.72, Math.PI, 0, 36)], holes: [] }
    case 'bolt':
      return {
        outer: [[0.2, 1], [-0.55, -0.1], [-0.05, -0.1], [-0.25, -1], [0.55, 0.2], [0.05, 0.2], [0.35, 1]],
        holes: [],
      }
    case 'drop':
      // Giọt nước, đầu nhọn hướng lên.
      return { outer: [...arc(0, -0.35, 0.65, 0.65, Math.PI * 0.85, Math.PI * 2.15, 36), [0, 1]], holes: [] }
    case 'leaf':
      return { outer: [...arc(-0.75, 0, 1.25, 1.25, -0.93, 0.93, 20), ...arc(0.75, 0, 1.25, 1.25, Math.PI - 0.93, Math.PI + 0.93, 20).slice(1, -1)], holes: [] }
    case 'shield':
      return {
        outer: [[-1, 1], [1, 1], [1, 0.1], ...arc(0, 0.1, 1, 1.1, 0, -Math.PI / 2, 14).slice(1), ...arc(0, 0.1, 1, 1.1, -Math.PI / 2, -Math.PI, 14).slice(1)],
        holes: [],
      }
    case 'rect':
    case 'tile':
      return { outer: [], holes: [] } // vẽ riêng (góc bo theo kích thước thật)
  }
}

/** Đổi chiều đường viền theo chiều ngược kim đồng hồ (lỗ theo chiều kim đồng hồ), như three.js cần. */
function area(pts: Point[]): number {
  let a = 0
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i]
    const [x2, y2] = pts[(i + 1) % pts.length]
    a += x1 * y2 - x2 * y1
  }
  return a / 2
}

const cache = new Map<string, Outline>()

export function outlineKey(shape: ShapeId, w: number, h: number): string {
  return `${shape}:${w.toFixed(2)}:${h.toFixed(2)}`
}

/** Đường viền của hình trong khung w × h (tâm ở gốc). */
export function outline(shape: ShapeId, w: number, h: number): Outline {
  const key = outlineKey(shape, w, h)
  const hit = cache.get(key)
  if (hit) return hit
  let result: Outline
  if (shape === 'rect' || shape === 'tile') {
    const r = Math.min(w, h) * (shape === 'tile' ? 0.2 : 0.12)
    result = { outer: roundedRect(w, h, r), holes: [] }
  } else {
    const raw = rawOutline(shape)
    const all = [...raw.outer, ...raw.holes.flat()]
    const xs = all.map((p) => p[0])
    const ys = all.map((p) => p[1])
    const minX = Math.min(...xs)
    const maxX = Math.max(...xs)
    const minY = Math.min(...ys)
    const maxY = Math.max(...ys)
    const sx = w / (maxX - minX)
    const sy = h / (maxY - minY)
    const cx = (minX + maxX) / 2
    const cy = (minY + maxY) / 2
    const fit = (pts: Point[]) => pts.map(([x, y]): Point => [(x - cx) * sx, (y - cy) * sy])
    result = { outer: fit(raw.outer), holes: raw.holes.map(fit) }
  }
  if (area(result.outer) < 0) result.outer.reverse()
  result.holes.forEach((hole) => area(hole) > 0 && hole.reverse())
  cache.set(key, result)
  return result
}

/**
 * Số lần hình trùng lại chính nó khi xoay một vòng (tròn: 0 nghĩa là xoay góc nào cũng giống).
 * Dùng để biết mảnh đã xoay đúng chiều chưa.
 */
export function symmetry(shape: ShapeId, w: number, h: number): number {
  const square = Math.abs(w - h) < 0.01
  switch (shape) {
    case 'circle':
    case 'ring':
      return square ? 0 : 2
    case 'rect':
    case 'diamond':
    case 'tile':
      return square ? 4 : 2
    case 'hexagon':
      return square ? 6 : 2
    case 'star':
      return square ? 5 : 1
    default:
      return 1
  }
}

/** Góc (độ) đã khớp với góc đích chưa, có tính đối xứng của hình. */
export function rotationMatches(def: Pick<PieceDef, 'shape' | 'w' | 'h'>, rot: number, target: number): boolean {
  const sym = symmetry(def.shape, def.w, def.h)
  if (sym === 0) return true
  const period = 360 / sym
  const diff = (((rot - target) % period) + period) % period
  return diff < 2 || diff > period - 2
}

/** Đường SVG của hình (trục y hướng xuống như SVG). */
export function svgPath(shape: ShapeId, w: number, h: number): string {
  const o = outline(shape, w, h)
  const ring = (pts: Point[]) => 'M' + pts.map(([x, y]) => `${x.toFixed(3)} ${(-y).toFixed(3)}`).join('L') + 'Z'
  return [ring(o.outer), ...o.holes.map(ring)].join('')
}

/** Mảnh này có đè lên mảnh kia không (ước lượng bằng hình tròn bao quanh). */
function overlaps(a: PieceDef, b: PieceDef): boolean {
  const ra = Math.hypot(a.w, a.h) / 2.4
  const rb = Math.hypot(b.w, b.h) / 2.4
  return Math.hypot(a.x - b.x, a.y - b.y) < ra + rb
}

export const PIECE_DEPTH = 0.2
const LAYER_STEP = 0.09

/** Độ cao (trục z, tính từ mặt tấm nền) của từng mảnh: mảnh sau nằm trên các mảnh trước mà nó đè lên. */
export function stackHeights(pieces: PieceDef[]): number[] {
  const z: number[] = []
  pieces.forEach((p, i) => {
    let h = 0.02
    for (let j = 0; j < i; j++) if (overlaps(p, pieces[j])) h = Math.max(h, z[j] + LAYER_STEP)
    z.push(h)
  })
  return z
}

/** Màu cho bé chọn ở chế độ Tự sáng tạo (cũng là màu các logo mẫu). */
export const PALETTE = [
  '#e53935', // đỏ
  '#fb8c00', // cam
  '#fdd835', // vàng
  '#43a047', // xanh lá
  '#1e88e5', // xanh dương
  '#283593', // xanh đậm
  '#8e24aa', // tím
  '#ec407a', // hồng
  '#6d4c41', // nâu
  '#212121', // đen
  '#ffffff', // trắng
]

/** Các hình trong khay chế độ Tự sáng tạo (kích thước khi mới thêm vào). */
export const FREE_SHAPES: { shape: ShapeId; w: number; h: number }[] = [
  { shape: 'circle', w: 1.2, h: 1.2 },
  { shape: 'rect', w: 1.2, h: 1.2 },
  { shape: 'triangle', w: 1.3, h: 1.1 },
  { shape: 'star', w: 1.3, h: 1.3 },
  { shape: 'heart', w: 1.3, h: 1.15 },
  { shape: 'moon', w: 0.8, h: 1.4 },
  { shape: 'ring', w: 1.3, h: 1.3 },
  { shape: 'arch', w: 1.8, h: 0.9 },
  { shape: 'bolt', w: 0.8, h: 1.4 },
  { shape: 'drop', w: 0.9, h: 1.3 },
  { shape: 'diamond', w: 1.1, h: 1.4 },
  { shape: 'hexagon', w: 1.3, h: 1.15 },
  { shape: 'leaf', w: 0.8, h: 1.5 },
  { shape: 'shield', w: 1.1, h: 1.3 },
]

/** Chữ cái cho mảnh chữ: bảng chữ tiếng Việt và thêm F, J, W, Z, số 0–9. */
export const LETTERS = [
  ...'A Ă Â B C D Đ E Ê F G H I J K L M N O Ô Ơ P Q R S T U Ư V W X Y Z'.split(' '),
  ...'0 1 2 3 4 5 6 7 8 9'.split(' '),
]

/** Tấm nền của logo: hình (đổi được ở chế độ Tự sáng tạo) và màu. */
export type Base = { shape: 'rect' | 'circle' | 'hexagon' | 'shield' | 'heart'; color: string }
export const BASE_SHAPES: Base['shape'][] = ['rect', 'circle', 'hexagon', 'shield', 'heart']
export const BOARD = 4.4
