// Các bạn đua: bạn thú dễ thương vẽ bằng code (racerModels.ts), mỗi bạn một loại xe khác nhau.
// Mọi xe chạy nhanh như nhau để bé chọn bạn nào cũng công bằng.

import type { CarId } from './racerModels'

export type RacerId = 'trex' | 'velociraptor' | 'triceratops' | 'horse' | 'fox' | 'deer'

export type Racer = {
  id: RacerId
  car: CarId
  /** Màu viền thẻ chọn bạn và chấm trên thanh đường đua. */
  color: string
  /** Ảnh thẻ chọn bạn (chụp từ hình 3D). */
  thumb: string
}

export const RACERS: Racer[] = [
  { id: 'trex', car: 'sedan-sports', color: '#43a047', thumb: '/assets/race/trex.png' },
  { id: 'velociraptor', car: 'kart', color: '#8e24aa', thumb: '/assets/race/velociraptor.png' },
  { id: 'triceratops', car: 'suv', color: '#fb8c00', thumb: '/assets/race/triceratops.png' },
  { id: 'horse', car: 'police', color: '#6d4c41', thumb: '/assets/race/horse.png' },
  { id: 'fox', car: 'taxi', color: '#f4511e', thumb: '/assets/race/fox.png' },
  { id: 'deer', car: 'van', color: '#c0a060', thumb: '/assets/race/deer.png' },
]

export const racerById = (id: RacerId) => RACERS.find((r) => r.id === id) ?? RACERS[0]
