// Luật chơi trò "Bắn trứng" (không vẽ gì; cảnh 3D trong EggScene.ts đọc trạng thái ở đây để dựng hình).
//   - Trứng màu xếp thành lưới tổ ong (hàng chẵn 8 ô, hàng lệch nửa ô 7 ô).
//   - Chạm hoặc kéo để ngắm (đường chấm chỉ hướng, tính cả nảy tường), nhấc tay thì bắn. Chạm vào tổ thì đổi quả đang
//     bắn với quả kế tiếp.
//   - Trứng bắn lên dính vào lưới. Từ 3 quả cùng màu nối nhau trở lên thì vỡ, gà con nhảy ra bay đi. Trứng không còn nối
//     lên trần thì rơi xuống.
//   - Bắn trượt (không vỡ quả nào) đủ số lần thì một hàng trứng mới trượt xuống từ trên. Trứng xuống tới vạch đỏ là thua
//     ván; bắn hết trứng là thắng ván.
// Mọi toạ độ tính theo px CSS của khung canvas (gốc ở góc trên bên trái, trục y hướng xuống).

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
  /** Vừa ghi thêm điểm: mỗi quả vỡ 1 điểm, mỗi quả rơi 2 điểm. */
  onScore: (points: number) => void
  /** Bắn hết trứng. */
  onClear: () => void
  /** Trứng chạm vạch đỏ. */
  onLose: () => void
}

/** Chỗ bị các thẻ kính che (px, theo khung canvas): phía trên và bên trái (điện thoại xoay ngang). */
export type Insets = { top: number; left: number }

export const COLS = 8
/** Trứng xuống tới hàng này (tính từ 0) là chạm vạch đỏ. */
export const DEAD_ROW = 11
const ROW_K = Math.sqrt(3)

export type Pt = { x: number; y: number }
export type EggItem = { x: number; y: number; color: number; wob: number }
export type PopItem = { x: number; y: number; color: number; t: number; dir: number }
export type FallItem = { x: number; y: number; vx: number; vy: number; color: number; rot: number; vr: number; t: number }
export type ChickItem = { x: number; y: number; vx: number; vy: number; t: number; flip: number }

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

type Cell = number | null

export class EggBoard {
  // Bố cục (px CSS).
  W = 0
  H = 0
  /** Bán kính một quả trứng. */
  R = 24
  left = 0
  top = 0
  rowH = 24 * ROW_K
  shooterX = 0
  shooterY = 0
  deadY = 0

  level: EggLevel = { colors: 3, rows: 4, missesPerRow: 6, guide: 1 }
  current = 0
  next = 0
  shot: { x: number; y: number; vx: number; vy: number; color: number } | null = null
  aiming = false
  aimAngle = -Math.PI / 2
  enabled = true
  over = false
  pops: PopItem[] = []
  falls: FallItem[] = []
  chicks: ChickItem[] = []
  /** Hàng mới đang trượt xuống: 1 → 0. */
  slide = 0
  /** Rung cả lưới khi thua: 1 → 0. */
  shake = 0
  /** Quả vừa đổi phóng to nhẹ: 1 → 0. */
  swapAnim = 0
  time = 0

  private grid: Cell[][] = []
  /** Hàng 0 có lệch nửa ô sang phải hay không (đổi mỗi lần thêm hàng mới ở trên). */
  private parity = 0
  private misses = 0
  private events: EggEvents
  private getInsets: () => Insets

  constructor(events: EggEvents, getInsets: () => Insets) {
    this.events = events
    this.getInsets = getInsets
  }

  get boardW() {
    return 2 * COLS * this.R
  }

  /** Chỗ quả kế tiếp (tổ nhỏ bên phải). */
  get nextX() {
    return this.shooterX + this.R * 2.6
  }

  // ---------- Bố cục ----------
  layout(W: number, H: number) {
    this.W = W
    this.H = H
    const ins = this.getInsets()
    const padX = 10
    const availW = W - ins.left - padX * 2
    const bottomPad = Math.max(12, H * 0.02)
    const availH = H - ins.top - bottomPad
    // Cao: DEAD_ROW hàng trứng + chỗ cho bạn chim (khoảng 3,8 R).
    const R = Math.max(10, Math.min(availW / (2 * COLS), availH / ((DEAD_ROW - 1) * ROW_K + 2 + 3.8), 34))
    this.R = R
    this.rowH = R * ROW_K
    this.left = ins.left + padX + (availW - this.boardW) / 2
    this.top = ins.top + 10
    this.deadY = this.top + 2 * R + (DEAD_ROW - 1) * this.rowH + 2
    this.shooterX = this.left + this.boardW / 2
    this.shooterY = Math.min(H - bottomPad - R * 1.3, this.deadY + R * 2.4)
  }

  // ---------- Lưới tổ ong ----------
  private shifted(r: number) {
    return (r + this.parity) % 2 === 1
  }
  private rowLen(r: number) {
    return this.shifted(r) ? COLS - 1 : COLS
  }
  cellX(r: number, c: number) {
    return this.left + this.R + c * 2 * this.R + (this.shifted(r) ? this.R : 0)
  }
  cellY(r: number) {
    return this.top + this.R + r * this.rowH - this.slide * this.rowH
  }

  private at(r: number, c: number): Cell {
    if (r < 0 || r >= this.grid.length || c < 0 || c >= this.rowLen(r)) return null
    return this.grid[r][c]
  }

  private neighbors(r: number, c: number): [number, number][] {
    const d = this.shifted(r) ? 1 : 0
    const out: [number, number][] = [
      [r, c - 1],
      [r, c + 1],
      [r - 1, c - 1 + d],
      [r - 1, c + d],
      [r + 1, c - 1 + d],
      [r + 1, c + d],
    ]
    return out.filter(([rr, cc]) => rr >= 0 && cc >= 0 && cc < this.rowLen(rr))
  }

  private colorsLeft(): number[] {
    const set = new Set<number>()
    for (const row of this.grid) for (const v of row) if (v !== null) set.add(v)
    return [...set]
  }

  private pickColor(): number {
    const remain = this.colorsLeft()
    return remain.length ? remain[rand(remain.length)] : rand(this.level.colors)
  }

  /** Một hàng trứng ngẫu nhiên, hay lặp màu ô bên cạnh để có nhiều cụm dễ bắn. */
  private randomRow(r: number, above?: Cell[]): Cell[] {
    const row: Cell[] = Array(COLS).fill(null)
    for (let c = 0; c < this.rowLen(r); c++) {
      if (c > 0 && Math.random() < 0.45) row[c] = row[c - 1]
      else if (above && above[c] != null && Math.random() < 0.35) row[c] = above[c]
      else row[c] = rand(this.level.colors)
    }
    return row
  }

  /** Dựng ván mới theo mức chơi. */
  newBoard(lv: EggLevel) {
    this.level = lv
    this.parity = 0
    this.grid = []
    for (let r = 0; r < lv.rows; r++) this.grid.push(this.randomRow(r, this.grid[r - 1]))
    this.misses = 0
    this.shot = null
    this.pops = []
    this.falls = []
    this.chicks = []
    this.slide = 0
    this.over = false
    this.current = this.pickColor()
    this.next = this.pickColor()
  }

  /** Thêm một hàng mới ở trên, cả lưới trượt xuống một hàng. */
  private addRow() {
    this.parity = 1 - this.parity
    this.grid.unshift(Array(COLS).fill(null))
    const colors = this.colorsLeft()
    const pool = colors.length ? colors : [rand(this.level.colors)]
    const row = this.grid[0]
    for (let c = 0; c < this.rowLen(0); c++) row[c] = c > 0 && Math.random() < 0.4 ? row[c - 1] : pool[rand(pool.length)]
    this.slide = 1
    sfxBump()
  }

  lowestRow(): number {
    for (let r = this.grid.length - 1; r >= 0; r--) if (this.grid[r].some((v) => v !== null)) return r
    return -1
  }

  /** Ô trống gần điểm (x, y) nhất mà trứng dính vào được (hàng 0, hoặc cạnh một quả). */
  private nearestEmpty(x: number, y: number): [number, number] | null {
    let best: [number, number] | null = null
    let bestD = Infinity
    const maxR = Math.min(this.lowestRow() + 2, DEAD_ROW + 1)
    for (let r = 0; r <= maxR; r++) {
      for (let c = 0; c < this.rowLen(r); c++) {
        if (this.at(r, c) !== null) continue
        if (r > 0 && !this.neighbors(r, c).some(([rr, cc]) => this.at(rr, cc) !== null)) continue
        const d = (this.cellX(r, c) - x) ** 2 + (this.cellY(r) - y) ** 2
        if (d < bestD) {
          bestD = d
          best = [r, c]
        }
      }
    }
    return best
  }

  private group(r0: number, c0: number, sameColor: boolean): [number, number][] {
    const color = this.at(r0, c0)
    const seen = new Set<string>([`${r0},${c0}`])
    const stack: [number, number][] = [[r0, c0]]
    const out: [number, number][] = []
    while (stack.length) {
      const [r, c] = stack.pop()!
      out.push([r, c])
      for (const [rr, cc] of this.neighbors(r, c)) {
        const v = this.at(rr, cc)
        if (v === null || seen.has(`${rr},${cc}`)) continue
        if (sameColor && v !== color) continue
        seen.add(`${rr},${cc}`)
        stack.push([rr, cc])
      }
    }
    return out
  }

  /** Các quả không còn nối lên trần. */
  private orphans(): [number, number][] {
    const keep = new Set<string>()
    for (let c = 0; c < this.rowLen(0); c++) {
      if (this.at(0, c) === null || keep.has(`0,${c}`)) continue
      for (const [r, cc] of this.group(0, c, false)) keep.add(`${r},${cc}`)
    }
    const out: [number, number][] = []
    this.grid.forEach((row, r) =>
      row.forEach((v, c) => {
        if (v !== null && c < this.rowLen(r) && !keep.has(`${r},${c}`)) out.push([r, c])
      }),
    )
    return out
  }

  private place(x: number, y: number, color: number) {
    const cell = this.nearestEmpty(x, y)
    if (!cell) return
    const [r, c] = cell
    const R = this.R
    while (this.grid.length <= r) this.grid.push(Array(COLS).fill(null))
    this.grid[r][c] = color
    const same = this.group(r, c, true)
    if (same.length >= 3) {
      same.forEach(([rr, cc], i) => {
        this.pops.push({ x: this.cellX(rr, cc), y: this.cellY(rr), color: this.grid[rr][cc]!, t: -i * 0.05, dir: Math.random() < 0.5 ? -1 : 1 })
        this.grid[rr][cc] = null
      })
      const loose = this.orphans()
      for (const [rr, cc] of loose) {
        this.falls.push({
          x: this.cellX(rr, cc),
          y: this.cellY(rr),
          vx: (Math.random() - 0.5) * R * 6,
          vy: -R * (2 + Math.random() * 3),
          color: this.grid[rr][cc]!,
          rot: 0,
          vr: (Math.random() - 0.5) * 6,
          t: 0,
        })
        this.grid[rr][cc] = null
      }
      sfxPop()
      sfxChirp(0.12)
      this.events.onScore(same.length + loose.length * 2)
      while (this.grid.length && this.grid[this.grid.length - 1].every((v) => v === null)) this.grid.pop()
      if (this.lowestRow() < 0) {
        this.over = true
        window.setTimeout(() => this.events.onClear(), 900)
        return
      }
    } else {
      sfxBoing()
      this.misses++
      if (this.misses >= this.level.missesPerRow) {
        this.misses = 0
        this.addRow()
      }
    }
    if (this.lowestRow() >= DEAD_ROW) {
      this.over = true
      this.shake = 1
      window.setTimeout(() => this.events.onLose(), 900)
      return
    }
    this.current = this.next
    this.next = this.pickColor()
    // Màu đang bắn đã hết trên lưới (vừa bắn vỡ hết) thì đổi sang màu còn lại.
    const remain = this.colorsLeft()
    if (remain.length && !remain.includes(this.current)) this.current = this.pickColor()
  }

  /** Các quả trên lưới (đang trượt xuống thì tính cả độ trượt). */
  eggs(): EggItem[] {
    const out: EggItem[] = []
    for (let r = 0; r < this.grid.length; r++) {
      for (let c = 0; c < this.rowLen(r); c++) {
        const v = this.grid[r][c]
        if (v === null) continue
        // Trứng gần vạch đỏ thì rung nhẹ.
        const wob = r >= DEAD_ROW - 1 ? Math.sin(this.time * 20 + c) * 0.08 : 0
        out.push({ x: this.cellX(r, c), y: this.cellY(r), color: v, wob })
      }
    }
    return out
  }

  /** Trứng đã xuống gần vạch đỏ (vạch nhấp nháy báo). */
  get danger() {
    return this.lowestRow() >= DEAD_ROW - 2
  }

  // ---------- Ngắm, bắn ----------
  private static MIN_A = (-Math.PI * 172) / 180
  private static MAX_A = (-Math.PI * 8) / 180

  private setAim(px: number, py: number) {
    let a = Math.atan2(py - this.shooterY, px - this.shooterX)
    if (a > 0) a = px < this.shooterX ? EggBoard.MIN_A : EggBoard.MAX_A // chạm thấp hơn tổ: ngắm sát hai bên
    this.aimAngle = Math.min(EggBoard.MAX_A, Math.max(EggBoard.MIN_A, a))
  }

  private hits(x: number, y: number): boolean {
    const r0 = Math.max(0, Math.floor((y - this.top) / this.rowH) - 1)
    const r1 = Math.min(this.grid.length - 1, r0 + 3)
    const lim = (this.R * 1.7) ** 2
    for (let r = r0; r <= r1; r++) {
      for (let c = 0; c < this.rowLen(r); c++) {
        if (this.grid[r][c] === null) continue
        if ((this.cellX(r, c) - x) ** 2 + (this.cellY(r) - y) ** 2 < lim) return true
      }
    }
    return false
  }

  /** Các chấm của đường ngắm (mô phỏng đường bay, tính nảy tường). Rỗng khi không ngắm được. */
  aimDots(): Pt[] {
    if (this.shot || this.over || !this.enabled) return []
    const R = this.R
    const pts: Pt[] = []
    let x = this.shooterX
    let y = this.shooterY
    let vx = Math.cos(this.aimAngle)
    const vy = Math.sin(this.aimAngle)
    const step = R * 0.25
    const minX = this.left + R
    const maxX = this.left + this.boardW - R
    const maxLen = (this.shooterY - this.top) * 3 * this.level.guide
    let len = 0
    let sinceDot = R * 0.5
    while (len < maxLen) {
      x += vx * step
      y += vy * step
      len += step
      if (x < minX) {
        x = 2 * minX - x
        vx = -vx
      } else if (x > maxX) {
        x = 2 * maxX - x
        vx = -vx
      }
      if (y <= this.top + R || this.hits(x, y)) break
      sinceDot += step
      if (sinceDot >= R * 0.9 && len > R * 2.2) {
        sinceDot = 0
        pts.push({ x, y })
      }
    }
    return pts
  }

  private fire() {
    if (this.shot || this.over || !this.enabled || this.slide > 0) return
    const speed = this.R * 34
    this.shot = {
      x: this.shooterX,
      y: this.shooterY,
      vx: Math.cos(this.aimAngle) * speed,
      vy: Math.sin(this.aimAngle) * speed,
      color: this.current,
    }
  }

  private swap() {
    if (this.shot || this.over || !this.enabled) return
    ;[this.current, this.next] = [this.next, this.current]
    this.swapAnim = 1
    sfxPop()
  }

  pointerDown(x: number, y: number): boolean {
    if (!this.enabled || this.over) return false
    const R = this.R
    // Chạm vào tổ (quả đang bắn hoặc quả kế tiếp): đổi quả.
    const d0 = (x - this.shooterX) ** 2 + (y - this.shooterY) ** 2
    const d1 = (x - this.nextX) ** 2 + (y - this.shooterY) ** 2
    if (d0 < (R * 1.3) ** 2 || d1 < (R * 1.1) ** 2) {
      this.swap()
      return false
    }
    this.aiming = true
    this.setAim(x, y)
    return true
  }

  pointerMove(x: number, y: number) {
    if (this.aiming) this.setAim(x, y)
  }

  pointerUp(x: number, y: number) {
    if (!this.aiming) return
    this.aiming = false
    this.setAim(x, y)
    this.fire()
  }

  pointerCancel() {
    this.aiming = false
  }

  /** Bàn phím: -1 xoay đường ngắm sang trái, 1 sang phải, 0 dừng. */
  keyTurn = 0

  /** Bàn phím: bắn quả đang chờ (phím cách). Trả về false khi trò không nhận phím. */
  keyFire(): boolean {
    if (!this.enabled || this.over) return false
    this.fire()
    return true
  }

  setEnabled(on: boolean) {
    this.enabled = on
    if (!on) {
      this.aiming = false
      this.keyTurn = 0
    }
  }

  // ---------- Cập nhật ----------
  update(dt: number) {
    const R = this.R
    this.time += dt
    if (this.slide > 0) this.slide = Math.max(0, this.slide - dt * 3)
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 1.5)
    if (this.swapAnim > 0) this.swapAnim = Math.max(0, this.swapAnim - dt * 5)
    if (this.keyTurn !== 0 && this.enabled && !this.over) {
      const a = this.aimAngle + this.keyTurn * dt * ((Math.PI * 100) / 180) // 100 độ mỗi giây
      this.aimAngle = Math.min(EggBoard.MAX_A, Math.max(EggBoard.MIN_A, a))
    }
    if (this.shot) {
      const s = this.shot
      const steps = Math.ceil((Math.hypot(s.vx, s.vy) * dt) / (R * 0.3))
      const sdt = dt / steps
      const minX = this.left + R
      const maxX = this.left + this.boardW - R
      for (let i = 0; i < steps; i++) {
        s.x += s.vx * sdt
        s.y += s.vy * sdt
        if (s.x < minX) {
          s.x = 2 * minX - s.x
          s.vx = -s.vx
        } else if (s.x > maxX) {
          s.x = 2 * maxX - s.x
          s.vx = -s.vx
        }
        if (s.y <= this.top + R || this.hits(s.x, s.y)) {
          this.shot = null
          this.place(s.x, Math.max(s.y, this.top + R), s.color)
          break
        }
      }
    }
    for (const p of this.pops) p.t += dt
    this.pops = this.pops.filter((p) => {
      if (p.t >= 0.25 && p.t - dt < 0.25) {
        this.chicks.push({ x: p.x, y: p.y, vx: p.dir * R * (1.5 + Math.random() * 1.5), vy: -R * 9, t: 0, flip: p.dir })
      }
      return p.t < 0.9
    })
    for (const f of this.falls) {
      f.t += dt
      f.vy += R * 40 * dt
      f.x += f.vx * dt
      f.y += f.vy * dt
      f.rot += f.vr * dt
    }
    this.falls = this.falls.filter((f) => f.y < this.H + R * 3)
    for (const ch of this.chicks) {
      ch.t += dt
      ch.vy += R * 6 * dt
      if (ch.vy > -R * 3) ch.vy = -R * 3 // vỗ cánh bay lên mãi
      ch.x += ch.vx * dt
      ch.y += ch.vy * dt
    }
    this.chicks = this.chicks.filter((ch) => ch.y > -R * 3 && ch.t < 4)
  }
}
