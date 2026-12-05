// Cảnh trò "Bắn trứng" vẽ bằng canvas 2D (không cần thư viện, không phải tải gì thêm).
//   - Trứng màu xếp thành lưới tổ ong ở phía trên. Mỗi màu có hoa văn riêng (chấm, sóng, sọc, sao, tim) để bé
//     phân biệt được cả khi khó nhìn màu.
//   - Bạn chim tròn ở dưới cùng giữ quả trứng sắp bắn trong tổ. Bé chạm hoặc kéo để ngắm (có đường chấm chỉ hướng,
//     tính cả nảy tường), nhấc tay thì bắn. Chạm vào tổ thì đổi quả đang bắn với quả kế tiếp.
//   - Trứng bắn lên dính vào lưới. Từ 3 quả cùng màu nối nhau trở lên thì vỡ: vỏ tách đôi, chú gà con nhảy ra bay đi.
//     Trứng không còn nối lên trần thì rơi xuống.
//   - Bắn trượt (không vỡ quả nào) đủ số lần thì một hàng trứng mới trượt xuống từ trên. Trứng chạm vạch đỏ dưới
//     cùng là thua ván; bắn hết trứng là thắng ván.
// Vùng chơi phủ cả màn hình; lưới trứng đặt vào chỗ trống dưới các thẻ kính (câu hỏi, mức chơi, sao), vị trí các
// thẻ đó do EggGame truyền vào qua getInsets.

import { sfxBoing, sfxBump, sfxPop } from '../../audio/sfx'
import { sfxOutput } from '../../audio/audio'

export type EggLevel = {
  /** Số màu trứng. */
  colors: number
  /** Số hàng trứng lúc đầu. */
  rows: number
  /** Bắn trượt chừng này lần thì thêm một hàng mới. */
  missesPerRow: number
  /** Độ dài đường chấm ngắm (1 = tới chỗ trứng sẽ dính). */
  guide: number
}

export type EggEvents = {
  /** Vừa làm vỡ n quả (n ≥ 3), thêm m quả rơi. */
  onPop: (n: number, falling: number) => void
  /** Bắn hết trứng. */
  onClear: () => void
  /** Trứng chạm vạch đỏ. */
  onLose: () => void
}

export type EggHandle = {
  /** Dựng ván mới theo mức chơi. */
  newBoard: (level: EggLevel) => void
  /** Cho phép hoặc chặn bắn (ví dụ lúc hiện màn hình hoàn thành). */
  setEnabled: (on: boolean) => void
  destroy: () => void
}

/** Chỗ bị các thẻ kính che (px, theo khung canvas): phía trên và bên trái (điện thoại xoay ngang). */
export type Insets = { top: number; left: number }

const COLS = 8
/** Trứng xuống tới hàng này (tính từ 0) là chạm vạch đỏ. */
const DEAD_ROW = 11
const ROW_K = Math.sqrt(3)

// Đỏ, vàng, xanh dương, xanh lá, tím: năm màu dễ phân biệt.
const PALETTE = [
  { base: '#ef4444', light: '#ffb4a8', dark: '#a61b1b', mark: '#fff3e0' },
  { base: '#fbbf24', light: '#fff2a8', dark: '#c27c06', mark: '#ff8a00' },
  { base: '#3b82f6', light: '#b3d4ff', dark: '#1d4aa8', mark: '#ffffff' },
  { base: '#22c55e', light: '#b7f5c8', dark: '#127a39', mark: '#fff59d' },
  { base: '#a855f7', light: '#e2c2ff', dark: '#6a1fb0', mark: '#ffd1ec' },
]

type Cell = number | null
type Shot = { x: number; y: number; vx: number; vy: number; color: number }
type Pop = { x: number; y: number; color: number; t: number; dir: number }
type Fall = { x: number; y: number; vx: number; vy: number; color: number; rot: number; vr: number; t: number }
type Chick = { x: number; y: number; vx: number; vy: number; t: number; flip: number }

function rand(n: number) {
  return Math.floor(Math.random() * n)
}

/** Tiếng gà con "chiếp chiếp". */
function sfxChirp(delay = 0) {
  const o = sfxOutput()
  if (!o || o.ctx.state !== 'running') return
  const { ctx, out } = o
  for (let i = 0; i < 2; i++) {
    const t = ctx.currentTime + delay + i * 0.11
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(2400, t)
    osc.frequency.exponentialRampToValueAtTime(3600, t + 0.05)
    osc.frequency.exponentialRampToValueAtTime(2600, t + 0.08)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.08, t + 0.01)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09)
    osc.connect(g).connect(out)
    osc.start(t)
    osc.stop(t + 0.1)
  }
}

export function createEggScene(
  canvas: HTMLCanvasElement,
  events: EggEvents,
  getInsets: () => Insets,
): EggHandle {
  const ctx = canvas.getContext('2d')!
  let dpr = 1
  let W = 0
  let H = 0
  // Bố cục (px CSS): bán kính trứng, mép trái và trên của lưới, chỗ bạn chim.
  let R = 24
  let left = 0
  let top = 0
  let rowH = R * ROW_K
  let shooterX = 0
  let shooterY = 0
  let deadY = 0

  let level: EggLevel = { colors: 3, rows: 4, missesPerRow: 6, guide: 1 }
  let grid: Cell[][] = []
  /** Hàng 0 có lệch nửa ô sang phải hay không (đổi mỗi lần thêm hàng mới ở trên). */
  let parity = 0
  let current = 0
  let next = 0
  let misses = 0
  let shot: Shot | null = null
  let aiming = false
  let aimAngle = -Math.PI / 2
  let enabled = true
  let over = false
  let pops: Pop[] = []
  let falls: Fall[] = []
  let chicks: Chick[] = []
  /** Hàng mới đang trượt xuống: 1 → 0. */
  let slide = 0
  let shake = 0
  let swapAnim = 0
  let time = 0

  // ---------- Hình trứng, gà con vẽ sẵn ----------
  let eggSprites: HTMLCanvasElement[] = []
  let chickSprite: HTMLCanvasElement | null = null

  function eggPath(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
    // Quả trứng: đầu trên nhỏ hơn đầu dưới.
    c.beginPath()
    c.moveTo(x, y - r)
    c.bezierCurveTo(x + r * 0.62, y - r, x + r * 0.9, y - r * 0.05, x + r * 0.9, y + r * 0.3)
    c.bezierCurveTo(x + r * 0.9, y + r * 0.78, x + r * 0.5, y + r, x, y + r)
    c.bezierCurveTo(x - r * 0.5, y + r, x - r * 0.9, y + r * 0.78, x - r * 0.9, y + r * 0.3)
    c.bezierCurveTo(x - r * 0.9, y - r * 0.05, x - r * 0.62, y - r, x, y - r)
    c.closePath()
  }

  function star(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
    c.beginPath()
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5
      const rr = i % 2 ? r * 0.45 : r
      c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr)
    }
    c.closePath()
    c.fill()
  }

  function heart(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
    c.beginPath()
    c.moveTo(x, y + r * 0.8)
    c.bezierCurveTo(x - r * 1.3, y - r * 0.1, x - r * 0.5, y - r * 1.1, x, y - r * 0.35)
    c.bezierCurveTo(x + r * 0.5, y - r * 1.1, x + r * 1.3, y - r * 0.1, x, y + r * 0.8)
    c.fill()
  }

  function drawEggTo(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: number) {
    const p = PALETTE[color]
    c.save()
    // Bóng đổ nhẹ.
    c.fillStyle = 'rgb(0 0 0 / 18%)'
    eggPath(c, x + r * 0.08, y + r * 0.1, r)
    c.fill()
    eggPath(c, x, y, r)
    const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r * 1.15)
    g.addColorStop(0, p.light)
    g.addColorStop(0.45, p.base)
    g.addColorStop(1, p.dark)
    c.fillStyle = g
    c.fill()
    c.clip()
    // Hoa văn riêng cho từng màu.
    c.fillStyle = p.mark
    c.strokeStyle = p.mark
    c.globalAlpha = 0.85
    if (color === 0) {
      // Chấm bi.
      for (const [dx, dy, s] of [[-0.35, -0.3, 0.14], [0.3, -0.05, 0.17], [-0.15, 0.35, 0.15], [0.4, 0.5, 0.1], [-0.55, 0.15, 0.1], [0.1, -0.6, 0.1]]) {
        c.beginPath()
        c.arc(x + dx * r, y + dy * r, s * r, 0, Math.PI * 2)
        c.fill()
      }
    } else if (color === 1) {
      // Dải sóng ngang.
      c.lineWidth = r * 0.16
      c.lineCap = 'round'
      for (const dy of [-0.15, 0.3]) {
        c.beginPath()
        for (let i = 0; i <= 8; i++) {
          const xx = x - r + (i * r * 2) / 8
          const yy = y + dy * r + (i % 2 ? -1 : 1) * r * 0.12
          if (i === 0) c.moveTo(xx, yy)
          else c.lineTo(xx, yy)
        }
        c.stroke()
      }
    } else if (color === 2) {
      // Sọc chéo.
      c.lineWidth = r * 0.14
      for (let i = -3; i <= 3; i++) {
        c.beginPath()
        c.moveTo(x + i * r * 0.42 - r, y + r)
        c.lineTo(x + i * r * 0.42 + r, y - r)
        c.stroke()
      }
    } else if (color === 3) {
      star(c, x - r * 0.25, y - r * 0.15, r * 0.3)
      star(c, x + r * 0.35, y + r * 0.35, r * 0.22)
      star(c, x - r * 0.2, y + r * 0.6, r * 0.16)
    } else {
      heart(c, x, y + r * 0.05, r * 0.36)
      heart(c, x - r * 0.48, y - r * 0.5, r * 0.18)
      heart(c, x + r * 0.5, y + r * 0.6, r * 0.16)
    }
    c.restore()
    // Vệt sáng.
    c.save()
    c.fillStyle = 'rgb(255 255 255 / 55%)'
    c.beginPath()
    c.ellipse(x - r * 0.32, y - r * 0.45, r * 0.16, r * 0.28, -0.5, 0, Math.PI * 2)
    c.fill()
    c.strokeStyle = 'rgb(0 0 0 / 20%)'
    c.lineWidth = Math.max(1, r * 0.05)
    eggPath(c, x, y, r)
    c.stroke()
    c.restore()
  }

  function drawChickTo(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
    c.save()
    // Cánh.
    c.fillStyle = '#ffc928'
    c.beginPath()
    c.ellipse(x - r * 0.75, y + r * 0.1, r * 0.35, r * 0.22, -0.6, 0, Math.PI * 2)
    c.ellipse(x + r * 0.75, y + r * 0.1, r * 0.35, r * 0.22, 0.6, 0, Math.PI * 2)
    c.fill()
    // Thân tròn.
    const g = c.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r)
    g.addColorStop(0, '#fff7b0')
    g.addColorStop(1, '#ffd23f')
    c.fillStyle = g
    c.beginPath()
    c.arc(x, y, r * 0.8, 0, Math.PI * 2)
    c.fill()
    // Túm lông trên đầu.
    c.strokeStyle = '#f2b400'
    c.lineWidth = r * 0.1
    c.lineCap = 'round'
    c.beginPath()
    c.moveTo(x, y - r * 0.75)
    c.quadraticCurveTo(x + r * 0.1, y - r * 1.05, x + r * 0.25, y - r * 0.95)
    c.stroke()
    // Mắt, má, mỏ.
    c.fillStyle = '#2b2d42'
    c.beginPath()
    c.arc(x - r * 0.28, y - r * 0.15, r * 0.11, 0, Math.PI * 2)
    c.arc(x + r * 0.28, y - r * 0.15, r * 0.11, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = '#fff'
    c.beginPath()
    c.arc(x - r * 0.25, y - r * 0.19, r * 0.04, 0, Math.PI * 2)
    c.arc(x + r * 0.31, y - r * 0.19, r * 0.04, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = 'rgb(255 120 120 / 55%)'
    c.beginPath()
    c.arc(x - r * 0.48, y + r * 0.1, r * 0.12, 0, Math.PI * 2)
    c.arc(x + r * 0.48, y + r * 0.1, r * 0.12, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = '#ff8a00'
    c.beginPath()
    c.moveTo(x - r * 0.14, y + r * 0.02)
    c.lineTo(x + r * 0.14, y + r * 0.02)
    c.lineTo(x, y + r * 0.22)
    c.closePath()
    c.fill()
    c.restore()
  }

  function makeSprites() {
    const size = Math.ceil(R * 2.4 * dpr)
    eggSprites = PALETTE.map((_, i) => {
      const cv = document.createElement('canvas')
      cv.width = size
      cv.height = size
      const c = cv.getContext('2d')!
      c.scale(dpr, dpr)
      drawEggTo(c, (R * 2.4) / 2, (R * 2.4) / 2, R * 0.96, i)
      return cv
    })
    const cv = document.createElement('canvas')
    cv.width = size
    cv.height = size
    const c = cv.getContext('2d')!
    c.scale(dpr, dpr)
    drawChickTo(c, (R * 2.4) / 2, (R * 2.4) / 2, R * 0.8)
    chickSprite = cv
  }

  function drawSprite(sp: HTMLCanvasElement | null, x: number, y: number, scale = 1, rot = 0, alpha = 1) {
    if (!sp) return
    const s = R * 2.4 * scale
    ctx.save()
    ctx.globalAlpha = alpha
    ctx.translate(x, y)
    if (rot) ctx.rotate(rot)
    ctx.drawImage(sp, -s / 2, -s / 2, s, s)
    ctx.restore()
  }

  // ---------- Lưới tổ ong ----------
  const shifted = (r: number) => (r + parity) % 2 === 1
  const rowLen = (r: number) => (shifted(r) ? COLS - 1 : COLS)
  const cellX = (r: number, c: number) => left + R + c * 2 * R + (shifted(r) ? R : 0)
  const cellY = (r: number) => top + R + r * rowH - slide * rowH

  function at(r: number, c: number): Cell {
    if (r < 0 || r >= grid.length || c < 0 || c >= rowLen(r)) return null
    return grid[r][c]
  }

  function neighbors(r: number, c: number): [number, number][] {
    const d = shifted(r) ? 1 : 0
    const out: [number, number][] = [
      [r, c - 1],
      [r, c + 1],
      [r - 1, c - 1 + d],
      [r - 1, c + d],
      [r + 1, c - 1 + d],
      [r + 1, c + d],
    ]
    return out.filter(([rr, cc]) => rr >= 0 && cc >= 0 && cc < rowLen(rr))
  }

  function ensureRow(r: number) {
    while (grid.length <= r) grid.push(Array(COLS).fill(null))
  }

  function colorsLeft(): number[] {
    const set = new Set<number>()
    for (const row of grid) for (const v of row) if (v !== null) set.add(v)
    return [...set]
  }

  function pickColor(): number {
    const remain = colorsLeft()
    return remain.length ? remain[rand(remain.length)] : rand(level.colors)
  }

  /** Một hàng trứng ngẫu nhiên, hay lặp màu ô bên cạnh để có nhiều cụm dễ bắn. */
  function randomRow(r: number, below?: Cell[]): Cell[] {
    const row: Cell[] = Array(COLS).fill(null)
    for (let c = 0; c < rowLen(r); c++) {
      if (c > 0 && Math.random() < 0.45) row[c] = row[c - 1]
      else if (below && below[c] != null && Math.random() < 0.35) row[c] = below[c]
      else row[c] = rand(level.colors)
    }
    return row
  }

  function newBoard(lv: EggLevel) {
    level = lv
    parity = 0
    grid = []
    for (let r = 0; r < level.rows; r++) {
      const row = randomRow(r, grid[r - 1] ?? undefined)
      grid.push(row)
    }
    misses = 0
    shot = null
    pops = []
    falls = []
    chicks = []
    slide = 0
    over = false
    current = pickColor()
    next = pickColor()
  }

  /** Thêm một hàng mới ở trên, cả lưới trượt xuống một hàng. */
  function addRow() {
    parity = 1 - parity
    grid.unshift(Array(COLS).fill(null))
    const colors = colorsLeft()
    const pool = colors.length ? colors : [rand(level.colors)]
    const row = grid[0]
    for (let c = 0; c < rowLen(0); c++) {
      row[c] = c > 0 && Math.random() < 0.4 ? row[c - 1] : pool[rand(pool.length)]
    }
    slide = 1
    sfxBump()
  }

  function lowestRow(): number {
    for (let r = grid.length - 1; r >= 0; r--) if (grid[r].some((v) => v !== null)) return r
    return -1
  }

  /** Ô trống gần điểm (x, y) nhất mà trứng dính vào được (hàng 0, hoặc cạnh một quả). */
  function nearestEmpty(x: number, y: number): [number, number] | null {
    let best: [number, number] | null = null
    let bestD = Infinity
    const maxR = Math.min(lowestRow() + 2, DEAD_ROW + 1)
    for (let r = 0; r <= maxR; r++) {
      for (let c = 0; c < rowLen(r); c++) {
        if (at(r, c) !== null) continue
        if (r > 0 && !neighbors(r, c).some(([rr, cc]) => at(rr, cc) !== null)) continue
        const d = (cellX(r, c) - x) ** 2 + (cellY(r) - y) ** 2
        if (d < bestD) {
          bestD = d
          best = [r, c]
        }
      }
    }
    return best
  }

  function group(r0: number, c0: number, sameColor: boolean): [number, number][] {
    const color = at(r0, c0)
    const seen = new Set<string>([`${r0},${c0}`])
    const stack: [number, number][] = [[r0, c0]]
    const out: [number, number][] = []
    while (stack.length) {
      const [r, c] = stack.pop()!
      out.push([r, c])
      for (const [rr, cc] of neighbors(r, c)) {
        const v = at(rr, cc)
        if (v === null || seen.has(`${rr},${cc}`)) continue
        if (sameColor && v !== color) continue
        seen.add(`${rr},${cc}`)
        stack.push([rr, cc])
      }
    }
    return out
  }

  /** Các quả không còn nối lên trần. */
  function orphans(): [number, number][] {
    const keep = new Set<string>()
    for (let c = 0; c < rowLen(0); c++) {
      if (at(0, c) === null || keep.has(`0,${c}`)) continue
      for (const [r, cc] of group(0, c, false)) keep.add(`${r},${cc}`)
    }
    const out: [number, number][] = []
    grid.forEach((row, r) =>
      row.forEach((v, c) => {
        if (v !== null && c < rowLen(r) && !keep.has(`${r},${c}`)) out.push([r, c])
      }),
    )
    return out
  }

  function place(x: number, y: number, color: number) {
    const cell = nearestEmpty(x, y)
    if (!cell) return
    const [r, c] = cell
    ensureRow(r)
    grid[r][c] = color
    const same = group(r, c, true)
    if (same.length >= 3) {
      same.forEach(([rr, cc], i) => {
        pops.push({ x: cellX(rr, cc), y: cellY(rr), color: grid[rr][cc]!, t: -i * 0.05, dir: Math.random() < 0.5 ? -1 : 1 })
        grid[rr][cc] = null
      })
      const loose = orphans()
      for (const [rr, cc] of loose) {
        falls.push({
          x: cellX(rr, cc),
          y: cellY(rr),
          vx: (Math.random() - 0.5) * R * 6,
          vy: -R * (2 + Math.random() * 3),
          color: grid[rr][cc]!,
          rot: 0,
          vr: (Math.random() - 0.5) * 6,
          t: 0,
        })
        grid[rr][cc] = null
      }
      sfxPop()
      sfxChirp(0.12)
      events.onPop(same.length, loose.length)
      // Dọn hàng trống ở cuối.
      while (grid.length && grid[grid.length - 1].every((v) => v === null)) grid.pop()
      if (lowestRow() < 0) {
        over = true
        window.setTimeout(() => events.onClear(), 900)
        return
      }
    } else {
      sfxBoing()
      misses++
      if (misses >= level.missesPerRow) {
        misses = 0
        addRow()
      }
    }
    if (lowestRow() >= DEAD_ROW) {
      over = true
      shake = 1
      window.setTimeout(() => events.onLose(), 900)
      return
    }
    current = next
    next = pickColor()
    // Màu kế tiếp đã hết trên lưới (vừa bắn vỡ hết) thì đổi sang màu còn lại.
    const remain = colorsLeft()
    if (remain.length && !remain.includes(current)) current = pickColor()
  }

  // ---------- Bố cục ----------
  function layout() {
    const rect = canvas.getBoundingClientRect()
    W = rect.width
    H = rect.height
    dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = Math.round(W * dpr)
    canvas.height = Math.round(H * dpr)
    const ins = getInsets()
    const padX = 10
    const availW = W - ins.left - padX * 2
    const bottomPad = Math.max(12, H * 0.02)
    const availH = H - ins.top - bottomPad
    // Cao: DEAD_ROW hàng trứng + chỗ cho bạn chim (khoảng 3,8 R).
    R = Math.max(10, Math.min(availW / (2 * COLS), availH / ((DEAD_ROW - 1) * ROW_K + 2 + 3.8), 34))
    rowH = R * ROW_K
    const boardW = 2 * COLS * R
    left = ins.left + padX + (availW - boardW) / 2
    top = ins.top + 4
    deadY = top + 2 * R + (DEAD_ROW - 1) * rowH + 2
    shooterX = left + boardW / 2
    shooterY = Math.min(H - bottomPad - R * 1.3, deadY + R * 2.4)
    makeSprites()
  }

  // ---------- Ngắm, bắn ----------
  const MIN_A = (-Math.PI * 172) / 180
  const MAX_A = (-Math.PI * 8) / 180

  function setAim(px: number, py: number) {
    let a = Math.atan2(py - shooterY, px - shooterX)
    if (a > 0) a = px < shooterX ? MIN_A : MAX_A // chạm thấp hơn bạn chim: ngắm sát hai bên
    aimAngle = Math.min(MAX_A, Math.max(MIN_A, a))
  }

  /** Mô phỏng đường bay để vẽ chấm ngắm; trả về các điểm. */
  function tracePath(): { x: number; y: number }[] {
    const pts: { x: number; y: number }[] = []
    let x = shooterX
    let y = shooterY
    let vx = Math.cos(aimAngle)
    let vy = Math.sin(aimAngle)
    const step = R * 0.25
    const maxLen = (shooterY - top) * 3 * level.guide
    let len = 0
    let sinceDot = 0
    while (len < maxLen) {
      x += vx * step
      y += vy * step
      len += step
      if (x < left + R) {
        x = 2 * (left + R) - x
        vx = -vx
      } else if (x > left + 2 * COLS * R - R) {
        x = 2 * (left + 2 * COLS * R - R) - x
        vx = -vx
      }
      if (y <= top + R || hits(x, y)) break
      sinceDot += step
      if (sinceDot >= R * 0.9) {
        sinceDot = 0
        pts.push({ x, y })
      }
    }
    return pts
  }

  function hits(x: number, y: number): boolean {
    const r0 = Math.max(0, Math.floor((y - top) / rowH) - 1)
    const r1 = Math.min(grid.length - 1, r0 + 3)
    const lim = (R * 1.7) ** 2
    for (let r = r0; r <= r1; r++) {
      for (let c = 0; c < rowLen(r); c++) {
        if (grid[r][c] === null) continue
        if ((cellX(r, c) - x) ** 2 + (cellY(r) - y) ** 2 < lim) return true
      }
    }
    return false
  }

  function fire() {
    if (shot || over || !enabled || slide > 0) return
    const speed = R * 34
    shot = { x: shooterX, y: shooterY, vx: Math.cos(aimAngle) * speed, vy: Math.sin(aimAngle) * speed, color: current }
  }

  function swap() {
    if (shot || over || !enabled) return
    ;[current, next] = [next, current]
    swapAnim = 1
    sfxPop()
  }

  function local(e: PointerEvent) {
    const rect = canvas.getBoundingClientRect()
    return { x: e.clientX - rect.left, y: e.clientY - rect.top }
  }

  const onDown = (e: PointerEvent) => {
    if (!enabled || over) return
    const p = local(e)
    // Chạm vào tổ (quả đang bắn hoặc quả kế tiếp): đổi quả.
    const nx = shooterX + R * 2.6
    if ((p.x - shooterX) ** 2 + (p.y - shooterY) ** 2 < (R * 1.3) ** 2 || (p.x - nx) ** 2 + (p.y - shooterY) ** 2 < (R * 1.1) ** 2) {
      swap()
      return
    }
    aiming = true
    canvas.setPointerCapture?.(e.pointerId)
    setAim(p.x, p.y)
  }
  const onMove = (e: PointerEvent) => {
    if (!aiming) return
    const p = local(e)
    setAim(p.x, p.y)
  }
  const onUp = (e: PointerEvent) => {
    if (!aiming) return
    aiming = false
    const p = local(e)
    setAim(p.x, p.y)
    fire()
  }
  const onCancel = () => {
    aiming = false
  }
  canvas.addEventListener('pointerdown', onDown)
  canvas.addEventListener('pointermove', onMove)
  canvas.addEventListener('pointerup', onUp)
  canvas.addEventListener('pointercancel', onCancel)

  // ---------- Cập nhật ----------
  function update(dt: number) {
    time += dt
    if (slide > 0) slide = Math.max(0, slide - dt * 3)
    if (shake > 0) shake = Math.max(0, shake - dt * 1.5)
    if (swapAnim > 0) swapAnim = Math.max(0, swapAnim - dt * 5)
    if (shot) {
      const steps = Math.ceil((Math.hypot(shot.vx, shot.vy) * dt) / (R * 0.3))
      const sdt = dt / steps
      const minX = left + R
      const maxX = left + 2 * COLS * R - R
      for (let i = 0; i < steps && shot; i++) {
        shot.x += shot.vx * sdt
        shot.y += shot.vy * sdt
        if (shot.x < minX) {
          shot.x = 2 * minX - shot.x
          shot.vx = -shot.vx
        } else if (shot.x > maxX) {
          shot.x = 2 * maxX - shot.x
          shot.vx = -shot.vx
        }
        if (shot.y <= top + R || hits(shot.x, shot.y)) {
          const s = shot
          shot = null
          place(s.x, Math.max(s.y, top + R), s.color)
        }
      }
    }
    for (const p of pops) p.t += dt
    pops = pops.filter((p) => {
      if (p.t >= 0.25 && p.t - dt < 0.25) {
        chicks.push({ x: p.x, y: p.y, vx: p.dir * R * (1.5 + Math.random() * 1.5), vy: -R * 9, t: 0, flip: p.dir })
      }
      return p.t < 0.9
    })
    for (const f of falls) {
      f.t += dt
      f.vy += R * 40 * dt
      f.x += f.vx * dt
      f.y += f.vy * dt
      f.rot += f.vr * dt
    }
    falls = falls.filter((f) => f.y < H + R * 2)
    for (const ch of chicks) {
      ch.t += dt
      ch.vy += R * 6 * dt
      if (ch.vy > -R * 3) ch.vy = -R * 3 // vỗ cánh bay lên mãi
      ch.x += ch.vx * dt
      ch.y += ch.vy * dt
    }
    chicks = chicks.filter((ch) => ch.y > -R * 3 && ch.t < 4)
  }

  // ---------- Vẽ ----------
  function drawBackground() {
    const sky = ctx.createLinearGradient(0, 0, 0, H)
    sky.addColorStop(0, '#7cc8f5')
    sky.addColorStop(0.6, '#c9ecff')
    sky.addColorStop(1, '#e9f8ff')
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, W, H)
    // Mây trôi chậm.
    ctx.fillStyle = 'rgb(255 255 255 / 75%)'
    for (let i = 0; i < 4; i++) {
      const cx = ((i * 0.31 * W + time * (8 + i * 3)) % (W + 200)) - 100
      const cy = H * (0.18 + i * 0.13)
      const s = 22 + i * 6
      ctx.beginPath()
      ctx.arc(cx, cy, s, 0, Math.PI * 2)
      ctx.arc(cx + s, cy - s * 0.4, s * 1.1, 0, Math.PI * 2)
      ctx.arc(cx + s * 2.1, cy, s * 0.9, 0, Math.PI * 2)
      ctx.fill()
    }
    // Đồi cỏ phía dưới.
    const hillY = shooterY - R * 0.6
    ctx.fillStyle = '#8fd46a'
    ctx.beginPath()
    ctx.moveTo(0, H)
    ctx.lineTo(0, hillY + R)
    ctx.quadraticCurveTo(W * 0.25, hillY - R * 1.2, W * 0.5, hillY + R * 0.2)
    ctx.quadraticCurveTo(W * 0.78, hillY + R * 1.4, W, hillY - R * 0.4)
    ctx.lineTo(W, H)
    ctx.fill()
    ctx.fillStyle = '#6cbf4a'
    ctx.beginPath()
    ctx.moveTo(0, H)
    ctx.lineTo(0, hillY + R * 1.8)
    ctx.quadraticCurveTo(W * 0.5, hillY + R * 0.6, W, hillY + R * 1.6)
    ctx.lineTo(W, H)
    ctx.fill()
  }

  function drawWalls() {
    const x0 = left
    const x1 = left + 2 * COLS * R
    // Hai hàng rào gỗ hai bên: chỗ trứng nảy.
    ctx.save()
    ctx.fillStyle = 'rgb(255 255 255 / 22%)'
    ctx.fillRect(x0, top, x1 - x0, deadY - top)
    for (const x of [x0, x1]) {
      const g = ctx.createLinearGradient(x - 5, 0, x + 5, 0)
      g.addColorStop(0, '#a0703f')
      g.addColorStop(0.5, '#d9a066')
      g.addColorStop(1, '#8a5a2b')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.roundRect(x - 5, top - 6, 10, deadY - top + 12, 5)
      ctx.fill()
      // Lá dây leo.
      ctx.fillStyle = '#4caf50'
      for (let y = top + R * 0.6; y < deadY; y += R * 1.6) {
        ctx.beginPath()
        ctx.ellipse(x + (Math.round(y / R) % 2 ? 6 : -6), y, 7, 4, Math.round(y / R) % 2 ? 0.5 : -0.5, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    // Thanh trần.
    const g = ctx.createLinearGradient(0, top - 8, 0, top + 4)
    g.addColorStop(0, '#d9a066')
    g.addColorStop(1, '#8a5a2b')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.roundRect(x0 - 6, top - 8, x1 - x0 + 12, 10, 5)
    ctx.fill()
    // Vạch đỏ: trứng chạm vạch là thua. Trứng tới gần thì vạch nhấp nháy.
    const near = lowestRow() >= DEAD_ROW - 2
    ctx.strokeStyle = near ? `rgb(229 57 53 / ${0.5 + 0.5 * Math.sin(time * 8)})` : 'rgb(229 57 53 / 55%)'
    ctx.lineWidth = 3
    ctx.setLineDash([10, 8])
    ctx.beginPath()
    ctx.moveTo(x0, deadY)
    ctx.lineTo(x1, deadY)
    ctx.stroke()
    ctx.restore()
  }

  function drawGrid() {
    for (let r = 0; r < grid.length; r++) {
      for (let c = 0; c < rowLen(r); c++) {
        const v = grid[r][c]
        if (v === null) continue
        // Trứng gần vạch đỏ thì rung nhẹ.
        const wob = r >= DEAD_ROW - 1 ? Math.sin(time * 20 + c) * 0.06 : 0
        drawSprite(eggSprites[v], cellX(r, c), cellY(r), 1, wob)
      }
    }
  }

  function drawPops() {
    for (const p of pops) {
      if (p.t < 0) {
        drawSprite(eggSprites[p.color], p.x, p.y)
        continue
      }
      const k = Math.min(1, p.t / 0.9)
      const sp = eggSprites[p.color]
      const s = R * 2.4
      const sep = k * R * 1.4
      // Nửa trên bay lên, nửa dưới rơi xuống, hai mảnh xoay ra.
      ctx.save()
      ctx.globalAlpha = 1 - k
      ctx.translate(p.x, p.y)
      ctx.save()
      ctx.translate(-sep * 0.4 * p.dir, -sep)
      ctx.rotate(-k * 1.2 * p.dir)
      ctx.beginPath()
      zigzagClip(-s / 2, -s / 2, s, s / 2 + R * 0.1, true)
      ctx.clip()
      ctx.drawImage(sp, -s / 2, -s / 2, s, s)
      ctx.restore()
      ctx.save()
      ctx.translate(sep * 0.3 * p.dir, sep * 1.2)
      ctx.rotate(k * 0.8 * p.dir)
      ctx.beginPath()
      zigzagClip(-s / 2, R * 0.1, s, s / 2, false)
      ctx.clip()
      ctx.drawImage(sp, -s / 2, -s / 2, s, s)
      ctx.restore()
      ctx.restore()
      // Vòng sáng.
      ctx.save()
      ctx.globalAlpha = (1 - k) * 0.7
      ctx.strokeStyle = '#fff'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.arc(p.x, p.y, R * (0.6 + k * 1.2), 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()
    }
  }

  /** Vùng cắt có mép răng cưa (vết nứt vỏ trứng). */
  function zigzagClip(x: number, y: number, w: number, h: number, upper: boolean) {
    const n = 7
    const edgeY = upper ? y + h : y
    const amp = R * 0.14
    if (upper) {
      ctx.moveTo(x, y)
      ctx.lineTo(x + w, y)
      ctx.lineTo(x + w, edgeY)
      for (let i = n; i >= 0; i--) ctx.lineTo(x + (i * w) / n, edgeY + (i % 2 ? -amp : amp))
    } else {
      for (let i = 0; i <= n; i++) ctx.lineTo(x + (i * w) / n, edgeY + (i % 2 ? -amp : amp))
      ctx.lineTo(x + w, y + h)
      ctx.lineTo(x, y + h)
    }
    ctx.closePath()
  }

  function drawChicks() {
    for (const ch of chicks) {
      const flap = Math.sin(ch.t * 30) * 0.15
      drawSprite(chickSprite, ch.x, ch.y, 0.8 + Math.min(0.2, ch.t), flap * ch.flip, Math.min(1, 4 - ch.t))
    }
  }

  function drawFalls() {
    for (const f of falls) drawSprite(eggSprites[f.color], f.x, f.y, 1, f.rot, Math.max(0, 1 - f.t * 0.6))
  }

  function drawAim() {
    if (shot || over || !enabled) return
    const pts = tracePath()
    ctx.save()
    pts.forEach((p, i) => {
      const k = 1 - i / (pts.length + 4)
      ctx.globalAlpha = aiming ? 0.95 * k : 0.45 * k
      ctx.fillStyle = PALETTE[current].base
      ctx.strokeStyle = '#fff'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(p.x, p.y, R * 0.2, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    })
    ctx.restore()
  }

  function nest(x: number, y: number, s: number) {
    ctx.save()
    ctx.fillStyle = '#8d5a2b'
    ctx.beginPath()
    ctx.ellipse(x, y + s * 0.55, s * 1.25, s * 0.5, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#c48a4a'
    ctx.lineWidth = Math.max(1.5, s * 0.08)
    for (let i = 0; i < 5; i++) {
      ctx.beginPath()
      ctx.ellipse(x, y + s * 0.55 + (i - 2) * s * 0.08, s * (1.2 - Math.abs(i - 2) * 0.08), s * 0.32, (i - 2) * 0.05, 0, Math.PI)
      ctx.stroke()
    }
    ctx.restore()
  }

  function drawShooter() {
    // Bạn chim tròn ngồi bên trái tổ, mắt nhìn theo hướng ngắm.
    const bx = shooterX - R * 2.5
    const by = shooterY + R * 0.2
    const br = R * 1.05
    const bob = Math.sin(time * 3) * R * 0.05
    ctx.save()
    // Đuôi, cánh.
    ctx.fillStyle = '#0f8f8a'
    ctx.beginPath()
    ctx.ellipse(bx - br * 0.95, by + br * 0.2 + bob, br * 0.45, br * 0.22, 0.6, 0, Math.PI * 2)
    ctx.fill()
    const body = ctx.createRadialGradient(bx - br * 0.3, by - br * 0.4 + bob, br * 0.2, bx, by + bob, br)
    body.addColorStop(0, '#6ff0e0')
    body.addColorStop(1, '#14b3a8')
    ctx.fillStyle = body
    ctx.beginPath()
    ctx.arc(bx, by + bob, br, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#fff4d6'
    ctx.beginPath()
    ctx.ellipse(bx, by + br * 0.4 + bob, br * 0.6, br * 0.45, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#0f8f8a'
    ctx.beginPath()
    ctx.ellipse(bx + br * 0.75, by + br * 0.15 + bob, br * 0.35, br * 0.22, -0.7 + Math.sin(time * 6) * 0.15, 0, Math.PI * 2)
    ctx.fill()
    // Mắt nhìn theo hướng ngắm.
    const lx = Math.cos(aimAngle) * br * 0.08
    const ly = Math.sin(aimAngle) * br * 0.08
    for (const ex of [-0.3, 0.3]) {
      ctx.fillStyle = '#fff'
      ctx.beginPath()
      ctx.arc(bx + ex * br, by - br * 0.25 + bob, br * 0.24, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#2b2d42'
      ctx.beginPath()
      ctx.arc(bx + ex * br + lx, by - br * 0.25 + ly + bob, br * 0.12, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.fillStyle = '#ff9800'
    ctx.beginPath()
    ctx.moveTo(bx - br * 0.13, by - br * 0.02 + bob)
    ctx.lineTo(bx + br * 0.13, by - br * 0.02 + bob)
    ctx.lineTo(bx, by + br * 0.18 + bob)
    ctx.closePath()
    ctx.fill()
    ctx.restore()

    // Mũi tên ngắm.
    ctx.save()
    ctx.translate(shooterX, shooterY)
    ctx.rotate(aimAngle + Math.PI / 2)
    ctx.fillStyle = 'rgb(255 255 255 / 85%)'
    ctx.strokeStyle = 'rgb(0 0 0 / 25%)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(0, -R * 2.2)
    ctx.lineTo(R * 0.45, -R * 1.55)
    ctx.lineTo(R * 0.17, -R * 1.55)
    ctx.lineTo(R * 0.17, -R * 1.1)
    ctx.lineTo(-R * 0.17, -R * 1.1)
    ctx.lineTo(-R * 0.17, -R * 1.55)
    ctx.lineTo(-R * 0.45, -R * 1.55)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.restore()

    // Tổ chính với quả đang bắn, tổ nhỏ với quả kế tiếp.
    nest(shooterX, shooterY, R)
    if (!shot && !over) drawSprite(eggSprites[current], shooterX, shooterY - R * 0.05, 1 + swapAnim * 0.2)
    const nx = shooterX + R * 2.6
    nest(nx, shooterY + R * 0.25, R * 0.7)
    if (!over) drawSprite(eggSprites[next], nx, shooterY + R * 0.2, 0.7)
    // Mũi tên vòng gợi ý chạm để đổi.
    ctx.save()
    ctx.strokeStyle = 'rgb(255 255 255 / 90%)'
    ctx.lineWidth = Math.max(2, R * 0.1)
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.arc(shooterX + R * 1.3, shooterY - R * 0.9, R * 0.45, Math.PI * 1.1, Math.PI * 1.9)
    ctx.stroke()
    const ax = shooterX + R * 1.3 + Math.cos(Math.PI * 1.9) * R * 0.45
    const ay = shooterY - R * 0.9 + Math.sin(Math.PI * 1.9) * R * 0.45
    ctx.beginPath()
    ctx.moveTo(ax - R * 0.2, ay - R * 0.08)
    ctx.lineTo(ax, ay)
    ctx.lineTo(ax - R * 0.05, ay - R * 0.24)
    ctx.stroke()
    ctx.restore()
  }

  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    drawBackground()
    ctx.save()
    if (shake > 0) ctx.translate(Math.sin(time * 60) * shake * 6, 0)
    drawWalls()
    drawGrid()
    drawFalls()
    drawPops()
    drawAim()
    if (shot) drawSprite(eggSprites[shot.color], shot.x, shot.y)
    drawShooter()
    drawChicks()
    ctx.restore()
  }

  let raf = 0
  let last = performance.now()
  const loop = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    update(dt)
    draw()
    raf = requestAnimationFrame(loop)
  }

  layout()
  const ro = new ResizeObserver(() => layout())
  ro.observe(canvas)
  raf = requestAnimationFrame(loop)

  return {
    newBoard: (lv) => newBoard(lv),
    setEnabled: (on) => {
      enabled = on
      if (!on) aiming = false
    },
    destroy: () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('pointercancel', onCancel)
    },
  }
}
