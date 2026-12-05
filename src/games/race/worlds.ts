// Năm màn của trò "Đua thú vui", mỗi màn một cảnh. Về nhất hoặc nhì màn trước thì mở màn sau (lưu trên máy).
// Trên suối, trên biển xe tự mọc phao; trên trời xe mọc cánh và cánh quạt.

import { loadValue, saveValue } from '../../lib/storage'

export type WorldId = 'road' | 'forest' | 'stream' | 'sea' | 'sky'

export const WORLDS: { id: WorldId; icon: string }[] = [
  { id: 'road', icon: '🛣️' },
  { id: 'forest', icon: '🌲' },
  { id: 'stream', icon: '🏞️' },
  { id: 'sea', icon: '🌊' },
  { id: 'sky', icon: '☁️' },
]

const UNLOCK_KEY = 'race-worlds'
const PICK_KEY = 'race-world'

/** Số màn đã mở (1–5). */
export function loadUnlocked(): number {
  const n = loadValue<number>(UNLOCK_KEY, 1)
  return typeof n === 'number' && n >= 1 ? Math.min(WORLDS.length, Math.floor(n)) : 1
}
export const saveUnlocked = (n: number) => saveValue(UNLOCK_KEY, Math.min(WORLDS.length, Math.max(1, n)))

export function loadWorld(unlocked: number): WorldId {
  const w = loadValue<WorldId>(PICK_KEY, 'road')
  const i = WORLDS.findIndex((x) => x.id === w)
  return i >= 0 && i < unlocked ? w : 'road'
}
export const saveWorld = (w: WorldId) => saveValue(PICK_KEY, w)
