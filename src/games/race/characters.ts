// Các bạn thú chạy đua. Mô hình lấy từ /assets/quaternius/<model>.glb (CC0, đã có sẵn trong repo, xem LICENSE.txt ở đó).
// Mọi bạn chạy nhanh như nhau để bé chọn bạn nào cũng công bằng; chỉ khác cỡ hình và nhịp chân.

export type RacerId = 'trex' | 'velociraptor' | 'triceratops' | 'horse' | 'fox' | 'deer'

export type Racer = {
  id: RacerId
  /** Chiều dài thân trên đường đua (m). Không theo tỉ lệ thật: con nào cũng vừa một làn. */
  length: number
  /** Nhịp chân: tốc độ phát động tác "Walk" khi chạy ở tốc độ thường (mô hình chỉ có động tác đi). */
  stride: number
  /** Màu viền thẻ chọn bạn và chấm trên thanh đường đua. */
  color: string
  /** Ảnh thẻ chọn bạn (chụp từ mô hình). */
  thumb: string
}

export const RACERS: Racer[] = [
  { id: 'trex', length: 3.2, stride: 2.6, color: '#43a047', thumb: '/assets/race/trex.png' },
  { id: 'velociraptor', length: 3.0, stride: 3.0, color: '#8e24aa', thumb: '/assets/race/velociraptor.png' },
  { id: 'triceratops', length: 3.0, stride: 3.2, color: '#fb8c00', thumb: '/assets/race/triceratops.png' },
  { id: 'horse', length: 2.9, stride: 2.2, color: '#6d4c41', thumb: '/assets/race/horse.png' },
  { id: 'fox', length: 2.5, stride: 3.0, color: '#f4511e', thumb: '/assets/race/fox.png' },
  { id: 'deer', length: 2.7, stride: 2.4, color: '#c0a060', thumb: '/assets/race/deer.png' },
]

export const racerById = (id: RacerId) => RACERS.find((r) => r.id === id) ?? RACERS[0]
