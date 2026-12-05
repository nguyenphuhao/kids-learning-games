// Cửa hàng trang trí của trò "Đua thú vui": táo nhặt được trên đường đua cộng dồn vào túi táo (lưu trên máy), dùng
// để mua đồ cho bạn thú: màu lông, mũ, kính, đồ gắn lên xe. Đồ đã mua dùng được cho mọi bạn; mỗi bạn thú nhớ bộ đồ
// riêng của mình.

import { loadValue, saveValue } from '../../lib/storage'
import type { RacerId } from './characters'

export type Slot = 'fur' | 'hat' | 'glasses' | 'extra'
export const SLOTS: Slot[] = ['fur', 'hat', 'glasses', 'extra']

export type ItemId =
  | 'fur-pink' | 'fur-blue' | 'fur-mint' | 'fur-lemon' | 'fur-lilac'
  | 'hat-cap' | 'hat-bow' | 'hat-party' | 'hat-flower' | 'hat-crown'
  | 'glasses-round' | 'glasses-sun' | 'glasses-heart' | 'glasses-star'
  | 'extra-flag' | 'extra-balloon' | 'extra-scarf' | 'extra-star'

export type ShopItem = {
  id: ItemId
  slot: Slot
  price: number
  /** Biểu tượng trên thẻ (màu lông thì là ô màu). */
  icon: string
  /** Màu (màu lông, hoặc màu chính của món đồ). */
  color?: string
}

export const ITEMS: ShopItem[] = [
  { id: 'fur-pink', slot: 'fur', price: 15, icon: '', color: '#ffa3c4' },
  { id: 'fur-blue', slot: 'fur', price: 15, icon: '', color: '#7ec8ff' },
  { id: 'fur-mint', slot: 'fur', price: 15, icon: '', color: '#86e3b5' },
  { id: 'fur-lemon', slot: 'fur', price: 15, icon: '', color: '#ffe066' },
  { id: 'fur-lilac', slot: 'fur', price: 15, icon: '', color: '#c9a6ff' },
  { id: 'hat-cap', slot: 'hat', price: 10, icon: '🧢', color: '#e53935' },
  { id: 'hat-bow', slot: 'hat', price: 10, icon: '🎀', color: '#ff5fa2' },
  { id: 'hat-party', slot: 'hat', price: 15, icon: '🥳', color: '#42a5f5' },
  { id: 'hat-flower', slot: 'hat', price: 15, icon: '🌼', color: '#ffd54f' },
  { id: 'hat-crown', slot: 'hat', price: 40, icon: '👑', color: '#ffc107' },
  { id: 'glasses-round', slot: 'glasses', price: 10, icon: '👓', color: '#3b2a2a' },
  { id: 'glasses-sun', slot: 'glasses', price: 20, icon: '🕶️', color: '#1d1d26' },
  { id: 'glasses-heart', slot: 'glasses', price: 25, icon: '💗', color: '#ff4f8b' },
  { id: 'glasses-star', slot: 'glasses', price: 25, icon: '⭐', color: '#ffc400' },
  { id: 'extra-flag', slot: 'extra', price: 10, icon: '🚩', color: '#e53935' },
  { id: 'extra-balloon', slot: 'extra', price: 15, icon: '🎈', color: '#ff5252' },
  { id: 'extra-scarf', slot: 'extra', price: 20, icon: '🧣', color: '#43a047' },
  { id: 'extra-star', slot: 'extra', price: 30, icon: '🌟', color: '#ffd600' },
]

export const itemById = (id: ItemId) => ITEMS.find((i) => i.id === id)

/** Bộ đồ của một bạn thú: mỗi chỗ một món (hoặc không có). */
export type Outfit = Partial<Record<Slot, ItemId>>

const WALLET_KEY = 'race-apples'
const OWNED_KEY = 'race-owned'
const OUTFIT_KEY = 'race-outfits'

export const loadWallet = () => loadValue<number>(WALLET_KEY, 0)
export const saveWallet = (n: number) => saveValue(WALLET_KEY, Math.max(0, Math.floor(n)))

export function loadOwned(): ItemId[] {
  const ids = loadValue<ItemId[]>(OWNED_KEY, [])
  return Array.isArray(ids) ? ids.filter((id) => itemById(id)) : []
}
export const saveOwned = (ids: ItemId[]) => saveValue(OWNED_KEY, ids)

export function loadOutfits(): Partial<Record<RacerId, Outfit>> {
  const o = loadValue<Partial<Record<RacerId, Outfit>>>(OUTFIT_KEY, {})
  return o && typeof o === 'object' ? o : {}
}
export const saveOutfits = (o: Partial<Record<RacerId, Outfit>>) => saveValue(OUTFIT_KEY, o)
