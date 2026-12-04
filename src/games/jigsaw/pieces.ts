// Cắt bức tranh thành các mảnh ghép có tai (lồi) và hõm (lõm) như tranh xếp hình thật.
// Mỗi cạnh chung giữa hai mảnh chọn ngẫu nhiên chiều tai; mảnh bên này lồi thì mảnh bên kia lõm.

import type { Level } from '../shared/useLevel'

/** Cỡ bức tranh (đơn vị của khung cảnh SVG). */
export const PW = 264
export const PH = 198

/** Số cột x số hàng theo mức chơi. */
export const GRID: Record<Level, { cols: number; rows: number }> = {
  easy: { cols: 2, rows: 2 },
  medium: { cols: 3, rows: 2 },
  hard: { cols: 4, rows: 3 },
}

export type Piece = {
  col: number
  row: number
  /** Đường viền mảnh, toạ độ trong bức tranh. */
  path: string
  /** Tâm ô của mảnh trong bức tranh. */
  cx: number
  cy: number
}

type Pt = { x: number; y: number }

/**
 * Các đoạn cong của một cạnh đi từ a tới b. sign = 1: tai lồi về phía bên trái hướng đi
 * (với đường viền đi theo chiều kim đồng hồ, đó là phía ngoài mảnh); -1: lõm vào trong; 0: cạnh thẳng.
 */
function edge(a: Pt, b: Pt, sign: number, r: number): string {
  if (sign === 0) return `L${f(b.x)} ${f(b.y)}`
  const len = Math.hypot(b.x - a.x, b.y - a.y)
  const ux = (b.x - a.x) / len
  const uy = (b.y - a.y) / len
  // Pháp tuyến hướng ra ngoài (bên trái hướng đi trong hệ trục SVG có y hướng xuống).
  const vx = uy * sign
  const vy = -ux * sign
  const m = len / 2
  // t: vị trí dọc cạnh (tính từ giữa cạnh, theo đơn vị r), n: độ lồi ra (theo đơn vị r).
  const p = (t: number, n: number) => `${f(a.x + ux * (m + t * r) + vx * n * r)} ${f(a.y + uy * (m + t * r) + vy * n * r)}`
  return [
    `L${p(-0.45, 0)}`,
    `C${p(-0.3, 0.35)} ${p(-0.95, 0.75)} ${p(-0.85, 1.25)}`,
    `C${p(-0.75, 1.75)} ${p(-0.3, 1.9)} ${p(0, 1.9)}`,
    `C${p(0.3, 1.9)} ${p(0.75, 1.75)} ${p(0.85, 1.25)}`,
    `C${p(0.95, 0.75)} ${p(0.3, 0.35)} ${p(0.45, 0)}`,
    `L${f(b.x)} ${f(b.y)}`,
  ].join(' ')
}

const f = (n: number) => n.toFixed(2)

/** Cắt tranh thành cols x rows mảnh với tai ngẫu nhiên. */
export function cutPieces(cols: number, rows: number): Piece[] {
  const cw = PW / cols
  const ch = PH / rows
  const r = Math.min(cw, ch) * 0.17
  const rand = () => (Math.random() < 0.5 ? 1 : -1)
  // horiz[row][col]: cạnh ngang phía dưới ô (row, col), 1 = mảnh trên lồi xuống. vert: cạnh dọc bên phải ô.
  const horiz = Array.from({ length: rows - 1 }, () => Array.from({ length: cols }, rand))
  const vert = Array.from({ length: rows }, () => Array.from({ length: cols - 1 }, rand))
  const pieces: Piece[] = []
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x0 = col * cw
      const y0 = row * ch
      const x1 = x0 + cw
      const y1 = y0 + ch
      const top = row === 0 ? 0 : -horiz[row - 1][col]
      const right = col === cols - 1 ? 0 : vert[row][col]
      const bottom = row === rows - 1 ? 0 : horiz[row][col]
      const left = col === 0 ? 0 : -vert[row][col - 1]
      // Đi theo chiều kim đồng hồ: trên → phải → dưới → trái.
      const path = [
        `M${f(x0)} ${f(y0)}`,
        edge({ x: x0, y: y0 }, { x: x1, y: y0 }, top, r),
        edge({ x: x1, y: y0 }, { x: x1, y: y1 }, right, r),
        edge({ x: x1, y: y1 }, { x: x0, y: y1 }, bottom, r),
        edge({ x: x0, y: y1 }, { x: x0, y: y0 }, left, r),
        'Z',
      ].join(' ')
      pieces.push({ col, row, path, cx: x0 + cw / 2, cy: y0 + ch / 2 })
    }
  }
  return pieces
}
