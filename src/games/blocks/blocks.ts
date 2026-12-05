// Luật chơi của trò "Xếp gạch rơi 3D" (không phụ thuộc giao diện).
// Bảng COLS × ROWS ô, hàng 0 ở dưới cùng. Mỗi viên gạch là vài ô vuông dính nhau, rơi từ trên xuống;
// đầy một hàng ngang thì hàng đó biến mất, các hàng phía trên rơi xuống.
// Bảng hẹp và thấp hơn kiểu chơi thường gặp (8 × 14) để bé 5 tuổi dễ lấp đầy hàng.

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

const SHAPES: Record<string, Shape> = {
  one: { cells: [[0, 0]], noRotate: true },
  two: { cells: [[0, 0], [1, 0]] },
  line3: { cells: [[-1, 0], [0, 0], [1, 0]] },
  corner3: { cells: [[0, 0], [1, 0], [0, 1]] },
  square: { cells: [[0, 0], [1, 0], [0, 1], [1, 1]], noRotate: true },
  line4: { cells: [[-1, 0], [0, 0], [1, 0], [2, 0]] },
  tee: { cells: [[-1, 0], [0, 0], [1, 0], [0, 1]] },
  hookL: { cells: [[-1, 0], [0, 0], [1, 0], [1, 1]] },
  hookR: { cells: [[-1, 0], [0, 0], [1, 0], [-1, 1]] },
  stepL: { cells: [[-1, 0], [0, 0], [0, 1], [1, 1]] },
  stepR: { cells: [[-1, 1], [0, 1], [0, 0], [1, 0]] },
}

/** Mức Dễ: viên nhỏ 1–3 ô, rơi chậm. Vừa: 2–4 ô. Khó: toàn viên 4 ô, rơi nhanh hơn. */
const LEVEL_SHAPES: Record<Level, string[]> = {
  easy: ['one', 'two', 'two', 'line3', 'line3', 'corner3', 'corner3', 'square'],
  medium: ['two', 'line3', 'corner3', 'square', 'tee', 'hookL', 'hookR', 'line4'],
  hard: ['square', 'line4', 'tee', 'hookL', 'hookR', 'stepL', 'stepR'],
}

/** Thời gian rơi một ô (ms). */
export const FALL_MS: Record<Level, number> = { easy: 1100, medium: 850, hard: 650 }

export function emptyBoard(): Board {
  return Array.from({ length: ROWS }, () => Array<string | null>(COLS).fill(null))
}

let nextId = 1

/** Viên mới ở giữa mép trên. Không còn chỗ thì trả về null (bảng đầy). */
export function spawn(board: Board, level: Level, lastColor?: string): Piece | null {
  const names = LEVEL_SHAPES[level]
  const shape = SHAPES[names[Math.floor(Math.random() * names.length)]]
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
