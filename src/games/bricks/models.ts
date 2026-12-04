// Mô hình mẫu để bé lắp theo (tự thiết kế từ các loại gạch trong bricks.ts).
// Mỗi mô hình là danh sách gạch theo thứ tự lắp (từ dưới lên); chỉ ghi ô (x, z), hướng xoay, loại, màu —
// tầng y tự tính bằng cách thả lần lượt từng viên xuống (gạch rơi tới mặt cao nhất bên dưới, như khi bé lắp).
// Viên nào không nằm trên bàn nền thì ô giữa chân gạch (ô bé chạm, xem placeAt) phải có gạch đỡ ngay bên dưới,
// để ở chế độ Nhìn ảnh bé lắp được bằng cách chạm lên mặt gạch (không phải chạm vào khoảng không).
//
// Ba cách lắp theo mẫu (xem BrickGame.tsx):
//   Từng bước: mỗi lần hiện một viên gạch nhấp nháy ở đúng chỗ, khay tự chọn đúng loại gạch và màu.
//   Mẫu mờ:    cả mô hình hiện mờ trên bàn nền; bé tự chọn gạch, màu và lắp vào các chỗ mờ.
//   Nhìn ảnh:  chỉ có ảnh mô hình ở góc màn hình; bé tự xây giống (đặt ở đâu trên bàn cũng được).

import { brickType, footprint, heightMap, sameBrick, type Brick } from './bricks'

export type GuideMode = 'steps' | 'ghost' | 'picture'
export type ModelId = 'duck' | 'house' | 'tree' | 'car' | 'rocket' | 'tower'

type Piece = [type: string, x: number, z: number, rot: number, color: string]
export type Model = { id: ModelId; pieces: Piece[] }

const RED = '#e3000b'
const ORANGE = '#ff7f00'
const YELLOW = '#ffd500'
const LIME = '#a5ca18'
const GREEN = '#00852b'
const SKY = '#62b6e6'
const BLUE = '#0055bf'
const BROWN = '#7c4a2d'
const WHITE = '#ffffff'
const GRAY = '#9ba19d'
const BLACK = '#1b1b1b'

export const MODELS: Model[] = [
  {
    id: 'duck',
    pieces: [
      ['2x4', 0, 0, 0, YELLOW],
      ['1x2', 4, 0, 1, ORANGE],
      ['2x4', 0, 0, 0, YELLOW],
      ['1x2', 4, 0, 1, ORANGE],
      ['1x2', 0, 0, 1, YELLOW],
      ['2x2', 2, 0, 0, YELLOW],
      ['1x2', 4, 0, 1, ORANGE],
      ['round1x1', 3, 0, 0, BLACK],
      ['round1x1', 3, 1, 0, BLACK],
    ],
  },
  {
    id: 'house',
    pieces: [
      ['2x2', 1, 1, 0, WHITE],
      ['1x4', 0, 0, 0, RED],
      ['1x4', 0, 3, 0, RED],
      ['1x2', 0, 1, 1, RED],
      ['1x2', 3, 1, 1, RED],
      ['2x2', 1, 1, 0, WHITE],
      ['1x4', 0, 0, 0, WHITE],
      ['1x1', 0, 3, 0, WHITE],
      ['1x1', 1, 3, 0, SKY],
      ['1x1', 2, 3, 0, SKY],
      ['1x1', 3, 3, 0, WHITE],
      ['1x2', 0, 1, 1, WHITE],
      ['1x2', 3, 1, 1, WHITE],
      ['slope2x2', 0, 0, 2, BLUE],
      ['slope2x2', 2, 0, 2, BLUE],
      ['slope2x2', 0, 2, 0, BLUE],
      ['slope2x2', 2, 2, 0, BLUE],
    ],
  },
  {
    id: 'tree',
    pieces: [
      ['round1x1', 2, 2, 0, BROWN],
      ['round1x1', 2, 2, 0, BROWN],
      ['2x4', 1, 2, 0, GREEN],
      ['2x4', 2, 1, 1, GREEN],
      ['2x2', 2, 2, 0, LIME],
      ['round1x1', 2, 2, 0, RED],
    ],
  },
  {
    id: 'car',
    pieces: [
      ['round1x1', 0, 0, 0, BLACK],
      ['round1x1', 3, 0, 0, BLACK],
      ['round1x1', 0, 1, 0, BLACK],
      ['round1x1', 3, 1, 0, BLACK],
      ['2x2', 1, 0, 0, GRAY],
      ['2x4', 0, 0, 0, RED],
      ['2x2', 1, 0, 0, SKY],
      ['1x1', 3, 0, 0, YELLOW],
      ['1x1', 3, 1, 0, YELLOW],
      ['plate2x2', 1, 0, 0, RED],
    ],
  },
  {
    id: 'rocket',
    pieces: [
      ['2x4', 0, 1, 0, RED],
      ['2x2', 1, 1, 0, WHITE],
      ['2x2', 1, 1, 0, WHITE],
      ['2x2', 1, 1, 0, BLUE],
      ['2x2', 1, 1, 0, WHITE],
      ['plate2x2', 1, 1, 0, RED],
      ['round1x1', 1, 1, 0, RED],
    ],
  },
  {
    id: 'tower',
    pieces: [
      ['2x4', 0, 0, 0, GRAY],
      ['2x4', 0, 2, 0, GRAY],
      ['2x4', 0, 0, 1, GRAY],
      ['2x4', 2, 0, 1, GRAY],
      ['2x4', 0, 0, 0, GRAY],
      ['2x4', 0, 2, 0, GRAY],
      ['1x1', 0, 0, 0, RED],
      ['1x1', 3, 0, 0, RED],
      ['1x1', 0, 3, 0, RED],
      ['1x1', 3, 3, 0, RED],
    ],
  },
]

export const modelById = (id: ModelId) => MODELS.find((m) => m.id === id) ?? MODELS[0]

/** Gạch của mô hình, đặt giữa bàn nền `grid`, tầng y tính bằng cách thả lần lượt từng viên. */
export function modelBricks(model: Model, grid: number): Omit<Brick, 'id'>[] {
  let maxX = 0
  let maxZ = 0
  for (const [type, x, z, rot] of model.pieces) {
    const [w, d] = footprint(brickType(type), rot)
    maxX = Math.max(maxX, x + w)
    maxZ = Math.max(maxZ, z + d)
  }
  const ox = Math.floor((grid - maxX) / 2)
  const oz = Math.floor((grid - maxZ) / 2)
  const out: Omit<Brick, 'id'>[] = []
  for (const [type, x, z, rot, color] of model.pieces) {
    const top = heightMap(out, grid)
    const [w, d] = footprint(brickType(type), rot)
    let y = 0
    for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) y = Math.max(y, top[(oz + z + j) * grid + ox + x + i])
    out.push({ type, x: ox + x, z: oz + z, y, rot, color })
  }
  return out
}

/** Các gạch mẫu đã được lắp đúng (Từng bước, Mẫu mờ: đúng chỗ trên bàn). */
export function matchedTargets(targets: Omit<Brick, 'id'>[], bricks: Brick[]): boolean[] {
  const used = new Set<number>()
  return targets.map((t) => {
    const hit = bricks.find((b) => !used.has(b.id) && sameBrick(t, b))
    if (hit) used.add(hit.id)
    return !!hit
  })
}

/** Nhìn ảnh: bé đã xây giống mô hình chưa (ở chỗ nào trên bàn cũng được). */
export function builtAnywhere(targets: Omit<Brick, 'id'>[], bricks: Brick[]): boolean {
  if (!targets.length || bricks.length < targets.length) return false
  const first = targets[0]
  for (const b of bricks) {
    if (b.type !== first.type || b.color !== first.color || b.y !== first.y) continue
    const dx = b.x - first.x
    const dz = b.z - first.z
    const used = new Set<number>()
    const ok = targets.every((t) => {
      const hit = bricks.find((c) => !used.has(c.id) && sameBrick(t, c, dx, dz))
      if (hit) used.add(hit.id)
      return !!hit
    })
    if (ok) return true
  }
  return false
}
