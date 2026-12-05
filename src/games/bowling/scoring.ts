// Tính điểm bowling theo luật thật: 10 frame, mỗi frame tối đa 2 lần lăn (frame 10 tối đa 3).
//   - Strike (đổ hết 10 ki ở lần lăn đầu của frame): 10 + điểm 2 lần lăn tiếp theo.
//   - Spare (đổ hết 10 ki sau 2 lần lăn): 10 + điểm lần lăn tiếp theo.
//   - Frame 10: strike hoặc spare thì được lăn thêm cho đủ 3 lần; mỗi lần đổ hết ki thì xếp lại đủ 10 ki.
// `rolls` là số ki đổ của từng lần lăn, theo thứ tự.

export const FRAMES = 10

export type Frame = {
  /** Ký hiệu từng ô: 'X' strike, '/' spare, '–' không đổ ki nào, còn lại là số ki. */
  marks: string[]
  /** Điểm cộng dồn tới hết frame này; null khi chưa tính được (đang chờ lần lăn thưởng). */
  total: number | null
}

export type Next = {
  /** Frame của lần lăn tới (0–9). */
  frame: number
  /** Lần lăn thứ mấy trong frame (0, 1, 2). */
  ball: number
  /** Lần lăn tới cần xếp lại đủ 10 ki (đầu frame mới, hoặc frame 10 vừa đổ hết ki). */
  rerack: boolean
  /** Đã hết 10 frame. */
  over: boolean
}

const mark = (n: number) => (n === 0 ? '–' : String(n))

/** Chia các lần lăn thành 10 frame, kèm ký hiệu và điểm cộng dồn. */
export function buildFrames(rolls: number[]): Frame[] {
  const frames: Frame[] = []
  let i = 0
  let total = 0
  let known = true
  for (let f = 0; f < FRAMES; f++) {
    const a = rolls[i]
    const b = rolls[i + 1]
    const c = rolls[i + 2]
    if (a === undefined) {
      frames.push({ marks: [], total: null })
      known = false
      continue
    }
    if (f < FRAMES - 1) {
      if (a === 10) {
        frames.push({ marks: ['X'], total: null })
        if (known && b !== undefined && c !== undefined) total += 10 + b + c
        else known = false
        i += 1
      } else {
        const marks = [mark(a)]
        if (b !== undefined) marks.push(a + b === 10 ? '/' : mark(b))
        frames.push({ marks, total: null })
        if (known && b !== undefined && (a + b < 10 || c !== undefined)) total += a + b + (a + b === 10 ? c : 0)
        else known = false
        i += 2
      }
    } else {
      // Frame 10: tối đa 3 lần lăn, ô nào đổ hết ki trên bàn đủ 10 ki thì là X.
      const marks: string[] = [a === 10 ? 'X' : mark(a)]
      if (b !== undefined) {
        if (a === 10) marks.push(b === 10 ? 'X' : mark(b))
        else marks.push(a + b === 10 ? '/' : mark(b))
      }
      if (c !== undefined) {
        // Lần thứ 3 lăn trên bàn đủ 10 ki nếu lần 2 là strike hoặc spare.
        const fresh = (a === 10 && b === 10) || (a !== 10 && a + b === 10)
        if (fresh) marks.push(c === 10 ? 'X' : mark(c))
        else marks.push(b + c === 10 ? '/' : mark(c))
      }
      frames.push({ marks, total: null })
      const needed = a === 10 || (b !== undefined && a + b === 10) ? 3 : 2
      const got = [a, b, c].filter((x) => x !== undefined) as number[]
      if (known && got.length >= needed) total += got.slice(0, needed).reduce((s, x) => s + x, 0)
      else known = false
    }
    if (known) frames[f].total = total
  }
  return frames
}

/** Lần lăn tới thuộc frame nào, có cần xếp lại đủ 10 ki không, hay đã hết ván. */
export function nextRoll(rolls: number[]): Next {
  let i = 0
  for (let f = 0; f < FRAMES - 1; f++) {
    if (i >= rolls.length) return { frame: f, ball: 0, rerack: true, over: false }
    if (rolls[i] === 10) {
      i += 1
      continue
    }
    if (i + 1 >= rolls.length) return { frame: f, ball: 1, rerack: false, over: false }
    i += 2
  }
  const [a, b] = rolls.slice(i)
  const n = rolls.length - i
  const f = FRAMES - 1
  if (n === 0) return { frame: f, ball: 0, rerack: true, over: false }
  if (n === 1) return { frame: f, ball: 1, rerack: a === 10, over: false }
  if (n === 2) {
    if (a === 10) return { frame: f, ball: 2, rerack: b === 10, over: false }
    if (a + b === 10) return { frame: f, ball: 2, rerack: true, over: false }
  }
  return { frame: f, ball: n, rerack: false, over: true }
}

/** Tổng điểm hiện có (điểm của frame cuối đã tính được). */
export function currentTotal(frames: Frame[]): number {
  let t = 0
  for (const f of frames) if (f.total !== null) t = f.total
  return t
}
