// Luật chơi của trò "Xếp gạch rơi 3D" (không phụ thuộc giao diện).
// Bảng COLS × ROWS ô, hàng 0 ở dưới cùng. Mỗi viên gạch là vài ô vuông dính nhau, rơi từ trên xuống;
// đầy một hàng ngang thì hàng đó biến mất, các hàng phía trên rơi xuống.
// Gạch là bảy viên 4 ô quen thuộc (I, O, T, S, Z, J, L). Bảng hẹp và thấp hơn kiểu thường gặp (8 × 14)
// để bé 5 tuổi dễ lấp đầy hàng.

import type { Level } from '../shared/useLevel'

export const COLS = 8
export const ROWS = 14

/** Toạ độ một ô: x từ trái sang, y từ dưới lên. */
export type Cell = [number, number]

/** Bảng: board[y][x] là màu của ô (chuỗi #rrggbb) hoặc null nếu trống. */
export type Board = (string | null)[][]

export type Piece = {
  /** Đổi mỗi khi ra viên mới (để cảnh 3D biết lúc nào trượt mượt, lúc nào đặt ngay). */
  id: number
  /** Các ô so với tâm xoay. */
  cells: Cell[]
  x: number
  y: number
  color: string
  /** Viên vuông 2 × 2: xoay không đổi gì nên bỏ qua. */
  noRotate?: boolean
}

/** Màu kẹo ngọt; mỗi viên lấy ngẫu nhiên một màu (không gắn màu theo hình). */
export const COLORS = ['#ff6b8b', '#ffb347', '#ffe066', '#7ed957', '#4cc9f0', '#9d7bff', '#ff8fd8']

type Shape = { cells: Cell[]; noRotate?: boolean }

/** Bảy viên 4 ô quen thuộc, gọi theo chữ cái giống hình: I, O, T, S, Z, J, L. */
const SHAPES: Shape[] = [
  { cells: [[-1, 0], [0, 0], [1, 0], [2, 0]] }, // I
  { cells: [[0, 0], [1, 0], [0, 1], [1, 1]], noRotate: true }, // O
  { cells: [[-1, 0], [0, 0], [1, 0], [0, 1]] }, // T
  { cells: [[-1, 0], [0, 0], [0, 1], [1, 1]] }, // S
  { cells: [[-1, 1], [0, 1], [0, 0], [1, 0]] }, // Z
  { cells: [[-1, 0], [0, 0], [1, 0], [-1, 1]] }, // J
  { cells: [[-1, 0], [0, 0], [1, 0], [1, 1]] }, // L
]

/** Túi 7 viên: mỗi lượt 7 viên ra đủ cả bảy hình theo thứ tự ngẫu nhiên, không phải chờ lâu một hình. */
let bag: number[] = []
function nextShape(): Shape {
  if (!bag.length) {
    bag = SHAPES.map((_, i) => i)
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[bag[i], bag[j]] = [bag[j], bag[i]]
    }
  }
  return SHAPES[bag.pop()!]
}

/** Mọi mức đều có đủ bảy viên; mức chỉ khác tốc độ rơi một ô (ms). */
export const FALL_MS: Record<Level, number> = { easy: 1100, medium: 850, hard: 650 }

export function emptyBoard(): Board {
  return Array.from({ length: ROWS }, () => Array<string | null>(COLS).fill(null))
}

let nextId = 1

/** Viên mới ở giữa mép trên. Không còn chỗ thì trả về null (bảng đầy). */
export function spawn(board: Board, lastColor?: string): Piece | null {
  const shape = nextShape()
  const colors = COLORS.filter((c) => c !== lastColor)
  const top = Math.max(...shape.cells.map(([, y]) => y))
  const piece: Piece = {
    id: nextId++,
    cells: shape.cells.map(([x, y]) => [x, y] as Cell),
    x: Math.floor(COLS / 2) - 1,
    y: ROWS - 1 - top,
    color: colors[Math.floor(Math.random() * colors.length)],
    noRotate: shape.noRotate,
  }
  return fits(board, piece) ? piece : null
}

export function absCells(p: Piece): Cell[] {
  return p.cells.map(([x, y]) => [p.x + x, p.y + y])
}

export function fits(board: Board, p: Piece): boolean {
  return absCells(p).every(([x, y]) => x >= 0 && x < COLS && y >= 0 && (y >= ROWS || board[y][x] === null))
}

export function move(board: Board, p: Piece, dx: number, dy: number): Piece | null {
  const next = { ...p, x: p.x + dx, y: p.y + dy }
  return fits(board, next) ? next : null
}

/** Xoay 90° ngược chiều kim đồng hồ; sát tường hay sát gạch thì thử đẩy sang bên hoặc lên một ô. */
export function rotate(board: Board, p: Piece): Piece | null {
  if (p.noRotate) return null
  const cells = p.cells.map(([x, y]) => [-y, x] as Cell)
  for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [-2, 0], [2, 0], [0, 1], [-1, 1], [1, 1]]) {
    const next = { ...p, cells, x: p.x + dx, y: p.y + dy }
    if (fits(board, next)) return next
  }
  return null
}

/** Chỗ viên gạch sẽ rơi tới nếu thả ngay (để vẽ bóng mờ và thả nhanh). */
export function dropped(board: Board, p: Piece): Piece {
  let cur = p
  for (;;) {
    const next = move(board, cur, 0, -1)
    if (!next) return cur
    cur = next
  }
}

/** Gắn viên gạch vào bảng (bảng mới). */
export function lock(board: Board, p: Piece): Board {
  const next = board.map((row) => row.slice())
  for (const [x, y] of absCells(p)) if (y < ROWS) next[y][x] = p.color
  return next
}

export function fullRows(board: Board): number[] {
  return board.flatMap((row, y) => (row.every((c) => c !== null) ? [y] : []))
}

/** Bỏ các hàng đã đầy, hàng phía trên rơi xuống. */
export function clearRows(board: Board, rows: number[]): Board {
  const kept = board.filter((_, y) => !rows.includes(y))
  while (kept.length < ROWS) kept.push(Array<string | null>(COLS).fill(null))
  return kept
}
