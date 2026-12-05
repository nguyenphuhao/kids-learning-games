// Tải trước ảnh của trò "Thời tiết vui" (ánh sáng trời .env, ảnh chất liệu; khoảng 0,9 MB) và đếm số byte đã tải
// để màn hình chờ hiện thanh tiến độ kèm số MB. Tải xong thì trình duyệt giữ trong bộ nhớ đệm, nên khi Babylon.js
// nạp lại cùng đường dẫn thì không phải tải lần nữa. File nhỏ, không import Babylon.js.

export const WEATHER_ASSETS = `${import.meta.env.BASE_URL}assets/weather`

/** Tên file và cỡ (byte) để tính tiến độ khi máy chủ gửi bản nén nên không biết trước cỡ thật. */
const FILES: [string, number][] = [
  ['sky-light.env', 173_249],
  ['ground-albedo.jpg', 180_521],
  ['ground-normal-1.jpg', 171_095],
  ['ground-normal-2.jpg', 175_492],
  ['asphalt.jpg', 144_889],
]
const TOTAL = FILES.reduce((s, [, n]) => s + n, 0)

/** Tổng cỡ ảnh tính bằng MB (để hiện "0,4/0,8 MB"). */
export const WEATHER_ASSETS_MB = TOTAL / 1e6

let loaded = 0
let controller: AbortController | null = null

/** Tiến độ tải ảnh, từ 0 tới 1. */
export function weatherAssetsProgress(): number {
  return Math.min(1, loaded / TOTAL)
}

async function fetchOne(name: string, signal: AbortSignal) {
  const r = await fetch(`${WEATHER_ASSETS}/${name}`, { signal })
  if (!r.ok) throw new Error(`${name}: HTTP ${r.status}`)
  if (!r.body) {
    loaded += (await r.arrayBuffer()).byteLength
    return
  }
  const reader = r.body.getReader()
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    loaded += value.length
  }
}

/** Tải mọi ảnh cùng lúc. Gọi lại (bấm "Thử lại") thì tải lại từ đầu. */
export async function loadWeatherAssets(): Promise<void> {
  controller?.abort()
  controller = new AbortController()
  const { signal } = controller
  loaded = 0
  await Promise.all(FILES.map(([name]) => fetchOne(name, signal)))
  loaded = TOTAL
}

/** Huỷ lượt tải đang treo. */
export function abortWeatherAssets() {
  controller?.abort()
  controller = null
}
