// Dữ liệu của trò "Lắp gạch 3D": các loại gạch, màu, lưới bàn nền và cách tính chỗ đặt gạch.
// Gạch tự thiết kế theo kiểu gạch có núm (không dùng tên, logo hay mẫu của hãng nào).
// File này không import three.js để màn chơi tải nhẹ; three.js chỉ tải khi mở trò (BrickScene.ts).
//
// Đơn vị: khoảng cách giữa hai núm = 1. Chiều cao tính theo "tấm" (plate): gạch thường cao 3 tấm, tấm mỏng cao 1.

export type BrickKind = 'box' | 'slope' | 'round'

export type BrickType = {
  id: string
  /** Số núm theo chiều ngang (trục x) và chiều sâu (trục z) khi chưa xoay. */
  w: number
  d: number
  /** Chiều cao, tính bằng số tấm. */
  h: number
  kind: BrickKind
}

export const BRICK_TYPES: BrickType[] = [
  { id: '1x1', w: 1, d: 1, h: 3, kind: 'box' },
  { id: '1x2', w: 2, d: 1, h: 3, kind: 'box' },
  { id: '1x4', w: 4, d: 1, h: 3, kind: 'box' },
  { id: '2x2', w: 2, d: 2, h: 3, kind: 'box' },
  { id: '2x3', w: 3, d: 2, h: 3, kind: 'box' },
  { id: '2x4', w: 4, d: 2, h: 3, kind: 'box' },
  { id: 'plate2x2', w: 2, d: 2, h: 1, kind: 'box' },
  { id: 'plate2x4', w: 4, d: 2, h: 1, kind: 'box' },
  { id: 'slope2x2', w: 2, d: 2, h: 3, kind: 'slope' },
  { id: 'round1x1', w: 1, d: 1, h: 3, kind: 'round' },
]

export const brickType = (id: string): BrickType => BRICK_TYPES.find((t) => t.id === id) ?? BRICK_TYPES[0]

/** Một viên gạch đã lắp: ô góc (x, z) trên lưới, tầng y (tính bằng tấm), hướng xoay 0–3 (mỗi bước 90°), màu. */
export type Brick = { id: number; type: string; x: number; z: number; y: number; rot: number; color: string }

/** Bàn nền GRID × GRID núm. */
export const GRID = 16
/** Chiều cao một tấm (đơn vị cảnh). */
export const PLATE_H = 0.4
/** Xây cao tối đa chừng này tấm (15 viên gạch thường). */
export const MAX_LEVEL = 45

/** Kích thước chân gạch (theo x, z) khi đã xoay. */
export function footprint(t: BrickType, rot: number): [number, number] {
  return rot % 2 === 0 ? [t.w, t.d] : [t.d, t.w]
}

/** Độ cao mặt trên (tính bằng tấm) của từng ô trên bàn nền. */
export function heightMap(bricks: Brick[]): Int16Array {
  const top = new Int16Array(GRID * GRID)
  for (const b of bricks) {
    const t = brickType(b.type)
    const [w, d] = footprint(t, b.rot)
    for (let i = 0; i < w; i++)
      for (let j = 0; j < d; j++) {
        const k = (b.z + j) * GRID + b.x + i
        top[k] = Math.max(top[k], b.y + t.h)
      }
  }
  return top
}

/**
 * Chỗ đặt viên gạch khi bé chạm vào ô (cx, cz): chân gạch phủ quanh ô đó, nằm gọn trong bàn nền,
 * gạch rơi xuống tới khi chạm mặt cao nhất bên dưới. Trả về null nếu quá cao.
 */
export function placeAt(
  top: Int16Array,
  typeId: string,
  rot: number,
  cx: number,
  cz: number,
): Omit<Brick, 'id' | 'color'> | null {
  const t = brickType(typeId)
  const [w, d] = footprint(t, rot)
  const x = Math.min(GRID - w, Math.max(0, cx - Math.floor((w - 1) / 2)))
  const z = Math.min(GRID - d, Math.max(0, cz - Math.floor((d - 1) / 2)))
  let y = 0
  for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) y = Math.max(y, top[(z + j) * GRID + x + i])
  if (y + t.h > MAX_LEVEL) return null
  return { type: typeId, x, z, y, rot }
}

/** Màu gạch tươi sáng cho bé chọn. */
export const COLORS = [
  '#e3000b', // đỏ
  '#ff7f00', // cam
  '#ffd500', // vàng
  '#a5ca18', // xanh nõn chuối
  '#00852b', // xanh lá
  '#62b6e6', // xanh da trời
  '#0055bf', // xanh dương
  '#8a4fbf', // tím
  '#f28cbd', // hồng
  '#7c4a2d', // nâu
  '#ffffff', // trắng
  '#9ba19d', // xám
  '#1b1b1b', // đen
]

/** Làm tối (k < 1) hoặc sáng (k > 1) một màu hex, dùng cho mặt bên của hình gạch nhỏ. */
export function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16)
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(k > 1 ? v + (255 - v) * (k - 1) : v * k))))
  return `rgb(${c.join(' ')})`
}
