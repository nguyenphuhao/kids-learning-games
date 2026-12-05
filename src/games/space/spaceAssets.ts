// Tải trước tài nguyên nặng của trò Phi thuyền (mô hình phi thuyền, trùm màn đầu, ảnh đá, ánh sáng trời) song song
// với code Babylon.js, đếm số byte để màn hình tải hiện thanh tiến độ và số MB. Mỗi file tải về giữ dưới dạng
// blob URL, cảnh 3D đọc thẳng từ đó (không tải lại). Huỷ được khi tải treo để lần thử lại tải từ đầu.
// File nhỏ, không import Babylon.js.

const BASE = import.meta.env.BASE_URL

/** Cỡ file (byte), dùng khi máy chủ gửi file nén nên không biết trước cỡ thật. */
const SIZES: Record<string, number> = {
  'assets/space/ship1.glb': 391_384,
  'assets/space/ship2.glb': 214_044,
  'assets/space/ship3.glb': 353_612,
  'assets/space/ship4.glb': 269_912,
  'assets/space/ship5.glb': 220_344,
  'assets/space/ship6.glb': 269_564,
  'assets/space/boss1.glb': 217_852,
  'assets/space/boss2.glb': 334_572,
  'assets/space/boss3.glb': 350_668,
  'assets/space/boss4.glb': 272_688,
  'assets/space/boss5.glb': 249_620,
  'assets/space/rock-color.jpg': 110_089,
  'assets/space/rock-normal.jpg': 47_289,
  'assets/space/rock-arm.jpg': 47_494,
  'assets/weather/sky-light.env': 173_249,
}

/** Các file cần trước khi chơi màn `stage` (0…4) với mẫu phi thuyền `ship` (1…6). */
export const spaceFiles = (stage: number, ship: number) => [
  `assets/space/ship${ship}.glb`,
  `assets/space/boss${stage + 1}.glb`,
  'assets/space/rock-color.jpg',
  'assets/space/rock-normal.jpg',
  'assets/space/rock-arm.jpg',
  'assets/weather/sky-light.env',
]

export type SpacePreload = {
  /** Đường dẫn (như trong spaceFiles) → blob URL đã tải. */
  urls: Map<string, string>
}

let controller: AbortController | null = null
let loaded = 0
let total = 1

/** Số byte đã tải và tổng số byte của lượt tải đang chạy. */
export function spaceProgress() {
  return { loaded: Math.min(loaded, total), total }
}

async function one(path: string, signal: AbortSignal, counted: { n: number }): Promise<string> {
  const r = await fetch(`${BASE}${path}`, { signal })
  if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`)
  const add = (n: number) => {
    counted.n += n
    loaded += n
  }
  let blob: Blob
  if (!r.body) {
    blob = await r.blob()
    add(SIZES[path] ?? blob.size)
  } else {
    const reader = r.body.getReader()
    const chunks: Uint8Array<ArrayBuffer>[] = []
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      chunks.push(value)
      add(value.length)
    }
    blob = new Blob(chunks, { type: r.headers.get('content-type') ?? '' })
  }
  return URL.createObjectURL(blob)
}

/** Tải các file của màn `stage`. Lượt tải trước (nếu còn) bị huỷ. */
export async function preloadSpace(stage: number, ship: number): Promise<SpacePreload> {
  abortSpacePreload()
  const files = spaceFiles(stage, ship)
  const ctrl = new AbortController()
  controller = ctrl
  loaded = 0
  total = files.reduce((s, f) => s + (SIZES[f] ?? 100_000), 0)
  const urls = new Map<string, string>()
  try {
    await Promise.all(
      files.map(async (f) => {
        urls.set(f, await one(f, ctrl.signal, { n: 0 }))
      }),
    )
  } catch (e) {
    for (const u of urls.values()) URL.revokeObjectURL(u)
    throw e
  } finally {
    if (controller === ctrl) controller = null
  }
  loaded = total
  return { urls }
}

/** Huỷ lượt tải đang chạy (mạng treo). */
export function abortSpacePreload() {
  controller?.abort()
  controller = null
}

/** Trả lại bộ nhớ của các blob URL khi rời trò. */
export function releaseSpacePreload(p: SpacePreload | null) {
  if (!p) return
  for (const u of p.urls.values()) URL.revokeObjectURL(u)
  p.urls.clear()
}
