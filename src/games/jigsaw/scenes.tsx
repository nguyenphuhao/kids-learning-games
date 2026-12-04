// Các bức tranh để ghép, dựng từ hình có sẵn của trò Vào rừng tìm chữ (public/assets/forest).
// Mỗi tranh: nền đồi cỏ (hills.webp, cắt lấy một đoạn khác nhau) và vài hình đặt lên trên.
// Toạ độ trong khung PW x PH (pieces.ts); y là chân hình (đáy), x là giữa hình.

import { PH, PW } from './pieces'

const url = (key: string) => `/assets/forest/${key}.webp`

/** Tỉ lệ rộng/cao của từng hình (theo cỡ file). */
const RATIO: Record<string, number> = {
  apple: 84 / 96,
  balloon: 287 / 520,
  bear: 358 / 540,
  bush: 560 / 270,
  butterfly: 130 / 100,
  car: 640 / 374,
  cat: 364 / 540,
  cloud: 520 / 281,
  flower: 173 / 260,
  fox: 380 / 540,
  frog: 346 / 540,
  mushroom: 221 / 220,
  panda: 382 / 540,
  rabbit: 398 / 540,
  tree: 703 / 840,
}

/** Một hình trong tranh: chân hình ở (x, y), cao h. */
type Item = { key: string; x: number; y: number; h: number }

export type Scene = { id: string; bg: number; items: Item[] }

// bg: chỗ bắt đầu cắt ngang nền đồi (0..1), để mỗi tranh có nền hơi khác.
export const SCENES: Scene[] = [
  {
    id: 'bear',
    bg: 0,
    items: [
      { key: 'cloud', x: 200, y: 52, h: 34 },
      { key: 'tree', x: 60, y: 186, h: 140 },
      { key: 'bear', x: 160, y: 192, h: 110 },
      { key: 'flower', x: 230, y: 194, h: 52 },
    ],
  },
  {
    id: 'rabbit',
    bg: 0.3,
    items: [
      { key: 'butterfly', x: 60, y: 60, h: 30 },
      { key: 'cloud', x: 200, y: 46, h: 30 },
      { key: 'mushroom', x: 205, y: 192, h: 70 },
      { key: 'rabbit', x: 110, y: 194, h: 120 },
    ],
  },
  {
    id: 'fox',
    bg: 0.55,
    items: [
      { key: 'cloud', x: 70, y: 50, h: 32 },
      { key: 'bush', x: 200, y: 186, h: 48 },
      { key: 'apple', x: 34, y: 196, h: 26 },
      { key: 'fox', x: 118, y: 194, h: 118 },
      { key: 'butterfly', x: 220, y: 92, h: 26 },
    ],
  },
  {
    id: 'panda',
    bg: 0.15,
    items: [
      { key: 'cloud', x: 132, y: 44, h: 28 },
      { key: 'bush', x: 52, y: 184, h: 40 },
      { key: 'panda', x: 90, y: 194, h: 108 },
      { key: 'cat', x: 190, y: 194, h: 100 },
    ],
  },
  {
    id: 'frog',
    bg: 0.7,
    items: [
      { key: 'balloon', x: 210, y: 120, h: 90 },
      { key: 'mushroom', x: 50, y: 190, h: 56 },
      { key: 'frog', x: 140, y: 194, h: 108 },
      { key: 'flower', x: 228, y: 196, h: 46 },
    ],
  },
  {
    id: 'car',
    bg: 0.42,
    items: [
      { key: 'cloud', x: 60, y: 54, h: 34 },
      { key: 'tree', x: 210, y: 176, h: 120 },
      { key: 'car', x: 112, y: 194, h: 76 },
      { key: 'flower', x: 250, y: 196, h: 36 },
    ],
  },
]

/** Nền đồi cỏ: phóng ảnh 2172 x 724 lên cao 300 cho đường chân trời nằm khoảng 2/3 tranh. */
const BG_H = 300
const BG_W = (BG_H * 2172) / 724

/** Vẽ cả bức tranh trong khung 0..PW, 0..PH. */
export function ScenePicture({ scene, clipId }: { scene: Scene; clipId: string }) {
  const bgX = -scene.bg * (BG_W - PW)
  return (
    <g clipPath={`url(#${clipId})`}>
      <clipPath id={clipId}>
        <rect width={PW} height={PH} />
      </clipPath>
      <rect width={PW} height={PH} fill="#8fd3fb" />
      <image href={url('hills')} x={bgX} y={-104} width={BG_W} height={BG_H} preserveAspectRatio="none" />
      {scene.items.map((it, i) => {
        const w = it.h * (RATIO[it.key] ?? 1)
        return <image key={i} href={url(it.key)} x={it.x - w / 2} y={it.y - it.h} width={w} height={it.h} />
      })}
    </g>
  )
}
