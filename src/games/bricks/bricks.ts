// Dữ liệu của trò "Lắp gạch 3D": các loại gạch, màu, lưới bàn nền và cách tính chỗ đặt gạch.
// Gạch tự thiết kế theo kiểu gạch có núm (gạch, tấm, mái, vòm, mảnh đặc biệt) (không dùng tên, logo hay mẫu của hãng nào).
// File này không import three.js để màn chơi tải nhẹ; three.js chỉ tải khi mở trò (BrickScene.ts).
//
// Đơn vị: khoảng cách giữa hai núm = 1. Chiều cao tính theo "tấm" (plate): gạch thường cao 3 tấm, tấm mỏng cao 1.

export type BrickKind =
  | 'box' // gạch, tấm mỏng
  | 'tile' // tấm trơn, không núm
  | 'slope' // gạch dốc
  | 'slopeInv' // gạch dốc ngược (mặt dốc ở dưới)
  | 'peak' // mái nhọn hai mặt dốc
  | 'arch' // vòm
  | 'round' // gạch tròn
  | 'cone' // chóp nón
  | 'window' // khung cửa sổ
  | 'fence' // hàng rào
  | 'wheel' // bánh xe (dựng đứng)
  | 'bar' // thanh tròn nằm ngang (nòng súng, càng trực thăng)
  | 'rotor' // cánh quạt chữ thập

/** Nhóm trên khay: gạch thường, mái và vòm, mảnh đặc biệt. */
export type BrickGroup = 'basic' | 'roof' | 'special'

export type BrickType = {
  id: string
  /** Số núm theo chiều ngang (trục x) và chiều sâu (trục z) khi chưa xoay. */
  w: number
  d: number
  /** Chiều cao, tính bằng số tấm. */
  h: number
  kind: BrickKind
  group: BrickGroup
}

export const BRICK_TYPES: BrickType[] = [
  { id: '1x1', w: 1, d: 1, h: 3, kind: 'box', group: 'basic' },
  { id: '1x2', w: 2, d: 1, h: 3, kind: 'box', group: 'basic' },
  { id: '1x4', w: 4, d: 1, h: 3, kind: 'box', group: 'basic' },
  { id: '2x2', w: 2, d: 2, h: 3, kind: 'box', group: 'basic' },
  { id: '2x3', w: 3, d: 2, h: 3, kind: 'box', group: 'basic' },
  { id: '2x4', w: 4, d: 2, h: 3, kind: 'box', group: 'basic' },
  { id: 'plate2x2', w: 2, d: 2, h: 1, kind: 'box', group: 'basic' },
  { id: 'plate2x4', w: 4, d: 2, h: 1, kind: 'box', group: 'basic' },
  { id: 'tile2x2', w: 2, d: 2, h: 1, kind: 'tile', group: 'basic' },
  { id: 'slope2x2', w: 2, d: 2, h: 3, kind: 'slope', group: 'roof' },
  { id: 'slope1x2', w: 1, d: 2, h: 3, kind: 'slope', group: 'roof' },
  { id: 'slopeInv2x2', w: 2, d: 2, h: 3, kind: 'slopeInv', group: 'roof' },
  { id: 'peak2x2', w: 2, d: 2, h: 3, kind: 'peak', group: 'roof' },
  { id: 'arch1x4', w: 4, d: 1, h: 3, kind: 'arch', group: 'roof' },
  { id: 'arch1x6', w: 6, d: 1, h: 6, kind: 'arch', group: 'roof' },
  { id: 'round1x1', w: 1, d: 1, h: 3, kind: 'round', group: 'special' },
  { id: 'round2x2', w: 2, d: 2, h: 3, kind: 'round', group: 'special' },
  { id: 'cone1x1', w: 1, d: 1, h: 3, kind: 'cone', group: 'special' },
  { id: 'window1x2', w: 2, d: 1, h: 3, kind: 'window', group: 'special' },
  { id: 'fence1x4', w: 4, d: 1, h: 3, kind: 'fence', group: 'special' },
  { id: 'wheel', w: 1, d: 2, h: 5, kind: 'wheel', group: 'special' },
  { id: 'bar1x4', w: 4, d: 1, h: 2, kind: 'bar', group: 'special' },
  { id: 'rotor', w: 5, d: 5, h: 1, kind: 'rotor', group: 'special' },
]

export const brickType = (id: string): BrickType => BRICK_TYPES.find((t) => t.id === id) ?? BRICK_TYPES[0]

/** Một viên gạch đã lắp: ô góc (x, z) trên lưới, tầng y (tính bằng tấm), hướng xoay 0–3 (mỗi bước 90°), màu. */
export type Brick = { id: number; type: string; x: number; z: number; y: number; rot: number; color: string }

/** Bàn nền vuông, cạnh có chừng này núm. Bé mở rộng được bàn tự xây (16 → 24 → 32). */
export const GRID_SIZES = [16, 24, 32]
export const DEFAULT_GRID = 16
/** Chiều cao một tấm (đơn vị cảnh). */
export const PLATE_H = 0.4
/** Xây cao tối đa chừng này tấm (15 viên gạch thường). */
export const MAX_LEVEL = 45

/** Kích thước chân gạch (theo x, z) khi đã xoay. */
export function footprint(t: BrickType, rot: number): [number, number] {
  return rot % 2 === 0 ? [t.w, t.d] : [t.d, t.w]
}

/** Độ cao mặt trên (tính bằng tấm) của từng ô trên bàn nền. */
export function heightMap(bricks: Pick<Brick, 'type' | 'x' | 'z' | 'y' | 'rot'>[], grid: number): Int16Array {
  const top = new Int16Array(grid * grid)
  for (const b of bricks) {
    const t = brickType(b.type)
    const [w, d] = footprint(t, b.rot)
    for (let i = 0; i < w; i++)
      for (let j = 0; j < d; j++) {
        if (b.x + i >= grid || b.z + j >= grid) continue
        const k = (b.z + j) * grid + b.x + i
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
  grid: number,
  typeId: string,
  rot: number,
  cx: number,
  cz: number,
): Omit<Brick, 'id' | 'color'> | null {
  const t = brickType(typeId)
  const [w, d] = footprint(t, rot)
  const x = Math.min(grid - w, Math.max(0, cx - Math.floor((w - 1) / 2)))
  const z = Math.min(grid - d, Math.max(0, cz - Math.floor((d - 1) / 2)))
  let y = 0
  for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) y = Math.max(y, top[(z + j) * grid + x + i])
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

/** Hai viên gạch có giống nhau không (cùng loại, chỗ, màu; hướng xoay tính cả hình đối xứng). */
export function sameBrick(a: Omit<Brick, 'id'>, b: Omit<Brick, 'id'>, dx = 0, dz = 0): boolean {
  if (a.type !== b.type || a.color !== b.color || a.x + dx !== b.x || a.z + dz !== b.z || a.y !== b.y) return false
  const t = brickType(a.type)
  // Hình tròn, chữ thập, hoặc vuông không có hướng: xoay kiểu nào cũng như nhau.
  if (t.kind === 'round' || t.kind === 'cone' || t.kind === 'rotor' || ((t.kind === 'box' || t.kind === 'tile') && t.w === t.d)) return true
  // Gạch dốc chỉ giống khi cùng hướng; các hình còn lại quay nửa vòng vẫn như cũ.
  if (t.kind === 'slope' || t.kind === 'slopeInv') return a.rot === b.rot
  return a.rot % 2 === b.rot % 2
}

/**
 * Mở rộng / thu nhỏ bàn nền: gạch dời theo để vẫn nằm giữa bàn. Trả về null nếu thu nhỏ mà có gạch nằm ngoài bàn mới.
 */
export function resizeBoard(bricks: Brick[], from: number, to: number): Brick[] | null {
  const shift = (to - from) / 2
  const moved = bricks.map((b) => ({ ...b, x: b.x + shift, z: b.z + shift }))
  const fits = moved.every((b) => {
    const [w, d] = footprint(brickType(b.type), b.rot)
    return b.x >= 0 && b.z >= 0 && b.x + w <= to && b.z + d <= to
  })
  return fits ? moved : null
}
