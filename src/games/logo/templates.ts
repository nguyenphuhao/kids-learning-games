// Logo mẫu của chế độ "Ghép theo mẫu" (tự vẽ từ các hình cơ bản, không dùng logo thương hiệu thật).
// Mảnh xếp theo thứ tự lớp: mảnh sau nằm trên mảnh trước. Toạ độ trên tấm nền rộng 4.4 (từ -2.2 đến 2.2).
//
// Mức chơi:
//   Dễ:  logo 3–4 mảnh; chỗ trống trên tấm nền có màu của mảnh; thả mảnh vào đâu trên tấm nền cũng tự hút vào chỗ.
//   Vừa: logo 4–5 mảnh; chỗ trống chỉ có viền xám, có logo mẫu nhỏ để nhìn; phải thả gần đúng chỗ.
//   Khó: logo 4–7 mảnh; như Vừa, thêm 1 mảnh nhiễu và vài mảnh nằm nghiêng: chạm vào mảnh để xoay cho khớp.

import type { Level } from '../shared/useLevel'
import { pick, shuffle } from '../shared/util'
import { symmetry, type PieceDef, type ShapeId } from './shapes'

export type TemplateId =
  | 'icecream'
  | 'house'
  | 'tree'
  | 'badge'
  | 'sun'
  | 'bolt'
  | 'fish'
  | 'night'
  | 'car'
  | 'leaf'
  | 'rainbow'
  | 'rocket'
  | 'flower'

export type Template = { id: TemplateId; pieces: PieceDef[] }

const P = (shape: ShapeId, w: number, h: number, color: string, x: number, y: number, rot = 0): PieceDef => ({
  shape,
  w,
  h,
  color,
  x,
  y,
  rot,
})

const RED = '#e53935'
const ORANGE = '#fb8c00'
const YELLOW = '#fdd835'
const GREEN = '#43a047'
const BLUE = '#1e88e5'
const NAVY = '#283593'
const PURPLE = '#8e24aa'
const PINK = '#ec407a'
const BROWN = '#6d4c41'
const WHITE = '#ffffff'
const DARK = '#212121'
const SKY = '#81d4fa'

// Cầu vồng: ba nửa vòng cung đồng tâm, chân ở y = -0.6 (tâm khung của nửa vòng bán kính R nằm ở chân + R/2).
const arch = (r: number, color: string) => P('arch', r * 2, r, color, 0, -0.6 + r / 2)

export const TEMPLATES: Template[] = [
  {
    id: 'icecream',
    pieces: [P('triangle', 1.4, 2, ORANGE, 0, -0.75, 180), P('circle', 1.7, 1.7, PINK, 0, 0.55), P('circle', 0.55, 0.55, RED, 0, 1.55)],
  },
  {
    id: 'house',
    pieces: [P('rect', 2.2, 1.6, YELLOW, 0, -0.75), P('triangle', 2.9, 1.3, RED, 0, 0.7), P('rect', 0.6, 0.95, BROWN, 0, -1.05)],
  },
  {
    id: 'badge',
    pieces: [P('circle', 3.4, 3.4, BLUE, 0, 0), P('heart', 1.9, 1.65, RED, 0, -0.1), P('star', 0.9, 0.9, YELLOW, 1.05, 1.05)],
  },
  {
    id: 'sun',
    pieces: [P('star', 3.8, 3.8, ORANGE, 0, 0.15), P('circle', 2, 2, YELLOW, 0, 0), P('heart', 0.8, 0.7, RED, 0, -0.05)],
  },
  {
    id: 'bolt',
    pieces: [P('hexagon', 3.6, 3.2, PURPLE, 0, 0), P('ring', 2.7, 2.7, WHITE, 0, 0), P('bolt', 1.1, 2, YELLOW, 0, 0)],
  },
  {
    id: 'tree',
    pieces: [
      P('rect', 0.6, 0.9, BROWN, 0, -1.5),
      P('triangle', 2.8, 1.5, GREEN, 0, -0.45),
      P('triangle', 2.1, 1.35, GREEN, 0, 0.55),
      P('star', 0.85, 0.85, YELLOW, 0, 1.45),
    ],
  },
  {
    id: 'fish',
    pieces: [
      P('triangle', 1.3, 1.2, ORANGE, -1.25, 0, -90),
      P('circle', 2.4, 1.6, ORANGE, 0.35, 0),
      P('circle', 0.45, 0.45, WHITE, 1.0, 0.25),
      P('circle', 0.2, 0.2, DARK, 1.05, 0.25),
    ],
  },
  {
    id: 'night',
    pieces: [
      P('circle', 3.6, 3.6, NAVY, 0, 0),
      P('moon', 1, 1.9, YELLOW, -0.4, 0.1),
      P('star', 0.75, 0.75, WHITE, 0.75, 0.8),
      P('star', 0.5, 0.5, WHITE, 0.6, -0.75),
    ],
  },
  {
    id: 'car',
    pieces: [
      P('rect', 1.7, 0.8, SKY, -0.05, 0.45),
      P('rect', 3.2, 1, RED, 0, -0.1),
      P('circle', 0.85, 0.85, DARK, -0.9, -0.7),
      P('circle', 0.85, 0.85, DARK, 0.9, -0.7),
      P('circle', 0.35, 0.35, YELLOW, 1.4, 0),
    ],
  },
  {
    id: 'leaf',
    pieces: [
      P('circle', 3.6, 3.6, '#c5e1a5', 0, 0),
      P('leaf', 1.2, 2.6, GREEN, -0.2, 0.1, 30),
      P('drop', 0.6, 0.85, BLUE, 0.95, -0.85),
      P('drop', 0.4, 0.55, BLUE, 1.25, -0.2),
    ],
  },
  {
    id: 'rainbow',
    pieces: [
      arch(1.8, RED),
      arch(1.3, YELLOW),
      arch(0.94, BLUE),
      P('circle', 0.95, 0.95, WHITE, -1.35, -0.75),
      P('circle', 0.95, 0.95, WHITE, 1.35, -0.75),
    ],
  },
  {
    id: 'rocket',
    pieces: [
      P('drop', 0.7, 1, ORANGE, 0, -1.45, 180),
      P('triangle', 0.8, 0.9, RED, -0.75, -0.75),
      P('triangle', 0.8, 0.9, RED, 0.75, -0.75),
      P('rect', 1.2, 2, '#eceff1', 0, -0.05),
      P('triangle', 1.2, 0.85, RED, 0, 1.35),
      P('circle', 0.6, 0.6, SKY, 0, 0.3),
    ],
  },
  {
    id: 'flower',
    pieces: [
      P('rect', 0.25, 1.5, GREEN, 0, -1.35),
      P('leaf', 0.5, 0.9, GREEN, 0.4, -1.3, -50),
      P('circle', 1.15, 1.15, PINK, -0.62, 0.4),
      P('circle', 1.15, 1.15, PINK, 0.62, 0.4),
      P('circle', 1.15, 1.15, PINK, 0, 0.98),
      P('circle', 1.15, 1.15, PINK, 0, -0.18),
      P('circle', 0.95, 0.95, YELLOW, 0, 0.4),
    ],
  },
]

const COUNTS: Record<Level, [number, number]> = { easy: [3, 4], medium: [4, 5], hard: [4, 7] }

/** Mảnh trong khay: mảnh của logo (`target` là thứ tự mảnh) hoặc mảnh nhiễu (`target` = -1), cùng góc lúc đầu. */
export type TrayPiece = { def: PieceDef; target: number; rot: number }

export type Round = {
  template: Template
  tray: TrayPiece[]
  /** Chỗ trống có màu (Dễ) hay chỉ viền xám (Vừa, Khó). */
  colorGhost: boolean
  /** Có hiện logo mẫu nhỏ không. */
  showModel: boolean
  /** Chạm vào mảnh trong khay để xoay 90°. */
  rotate: boolean
  /** Thả cách chỗ đúng bao xa (đơn vị cảnh) vẫn hút vào. Dễ: cả tấm nền. */
  snap: number
}

export const pieceKey = (p: PieceDef) => `${p.shape}:${p.w}:${p.h}:${p.color}`

export function makeRound(level: Level, seen: TemplateId[] = []): Round {
  const [min, max] = COUNTS[level]
  const fits = TEMPLATES.filter((t) => t.pieces.length >= min && t.pieces.length <= max)
  const fresh = fits.filter((t) => !seen.includes(t.id))
  const template = pick(fresh.length ? fresh : fits)
  const hard = level === 'hard'

  const tray: TrayPiece[] = template.pieces.map((def, i) => ({ def, target: i, rot: def.rot }))
  if (hard) {
    // Xoay lệch 90°/270° vài mảnh không đối xứng (nhìn rõ là bị nghiêng).
    const turnable = shuffle(tray.filter((t) => [1, 2].includes(symmetry(t.def.shape, t.def.w, t.def.h))))
    turnable.slice(0, Math.min(3, turnable.length)).forEach((t) => (t.rot = t.def.rot + pick([90, 270])))
    // Một mảnh nhiễu lấy từ logo khác, khác hẳn các mảnh của logo này.
    const keys = new Set(template.pieces.map(pieceKey))
    const others = TEMPLATES.filter((t) => t.id !== template.id)
      .flatMap((t) => t.pieces)
      .filter((p) => !keys.has(pieceKey(p)) && Math.max(p.w, p.h) < 2.5)
    if (others.length) {
      const extra = pick(others)
      tray.push({ def: { ...extra, rot: 0 }, target: -1, rot: 0 })
    }
  }
  return {
    template,
    tray: shuffle(tray),
    colorGhost: level === 'easy',
    showModel: level !== 'easy',
    rotate: hard,
    snap: level === 'easy' ? 99 : level === 'medium' ? 0.9 : 0.7,
  }
}
