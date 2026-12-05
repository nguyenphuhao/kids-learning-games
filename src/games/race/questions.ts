// Câu hỏi ở cổng trên đường đua, theo mức chơi (bé 5 tuổi):
// - Dễ: màu sắc (chạy qua cổng màu đỏ).
// - Vừa: đếm 1–5 (thẻ câu hỏi có mấy quả táo, cổng ghi số).
// - Khó: cộng trong phạm vi 5 (2 + 1 = ?).
// Mỗi cổng có 3 lựa chọn, một lựa chọn mỗi làn.

import type { Level } from '../shared/useLevel'
import { shuffle } from '../shared/util'

export const COLOR_KEYS = ['red', 'blue', 'yellow', 'green', 'orange', 'purple', 'pink'] as const
export type ColorKey = (typeof COLOR_KEYS)[number]
export const COLOR_HEX: Record<ColorKey, string> = {
  red: '#e53935',
  blue: '#1e88e5',
  yellow: '#fdd835',
  green: '#43a047',
  orange: '#fb8c00',
  purple: '#8e24aa',
  pink: '#ec407a',
}

/** Một lựa chọn trên cổng: một màu, hoặc một số. */
export type Choice = { kind: 'color'; color: ColorKey } | { kind: 'number'; n: number }

export type Question = {
  level: Level
  /** Lựa chọn của 3 làn (trái, giữa, phải). */
  choices: [Choice, Choice, Choice]
  /** Làn đúng (0, 1, 2). */
  answer: number
  /** Màu cần tìm (mức Dễ). */
  color?: ColorKey
  /** Số táo cần đếm (mức Vừa), hoặc hai số cộng (mức Khó). */
  count?: number
  a?: number
  b?: number
}



/** Tạo `n` câu hỏi khác nhau cho một lượt đua. */
export function makeQuestions(level: Level, n: number): Question[] {
  const out: Question[] = []
  const used = new Set<string>()
  let guard = 0
  while (out.length < n && guard++ < 200) {
    const q = makeOne(level)
    const key = `${q.color ?? ''}|${q.count ?? ''}|${q.a ?? ''}+${q.b ?? ''}`
    if (used.has(key)) continue
    used.add(key)
    out.push(q)
  }
  return out
}

function makeOne(level: Level): Question {
  if (level === 'easy') {
    const [c, ...rest] = shuffle([...COLOR_KEYS])
    const opts = shuffle([c, rest[0], rest[1]])
    return {
      level,
      color: c,
      choices: opts.map((color) => ({ kind: 'color', color })) as Question['choices'],
      answer: opts.indexOf(c),
    }
  }
  let a = 0
  let b = 0
  let target: number
  if (level === 'medium') {
    target = 1 + Math.floor(Math.random() * 5)
  } else {
    target = 2 + Math.floor(Math.random() * 4) // 2..5
    a = 1 + Math.floor(Math.random() * (target - 1))
    b = target - a
  }
  const others = shuffle([1, 2, 3, 4, 5].filter((x) => x !== target))
  // Lựa chọn sai gần số đúng thì mới cần đếm thật.
  others.sort((x, y) => Math.abs(x - target) - Math.abs(y - target) + (Math.random() - 0.5))
  const opts = shuffle([target, others[0], others[1]])
  return {
    level,
    count: level === 'medium' ? target : undefined,
    a: level === 'hard' ? a : undefined,
    b: level === 'hard' ? b : undefined,
    choices: opts.map((n) => ({ kind: 'number', n })) as Question['choices'],
    answer: opts.indexOf(target),
  }
}


