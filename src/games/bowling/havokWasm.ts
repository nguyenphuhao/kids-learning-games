// Tải trước file vật lý Havok (wasm, khoảng 2 MB, nén còn khoảng 670 kB; nặng nhất của trò bowling). Trò gọi hàm
// này ngay khi mở, song song với việc tải code Babylon.js, thay vì đợi code tải xong mới bắt đầu tải wasm.
// Đếm số byte đã tải để màn hình chờ hiện thanh tiến độ (havokProgress).
// File nhỏ, không import Babylon.js.

import havokWasmUrl from '@babylonjs/havok/lib/esm/HavokPhysics.wasm?url'

export { havokWasmUrl }

/** Cỡ file wasm sau khi giải nén (byte), dùng khi máy chủ gửi file nén nên không biết trước cỡ thật. */
const WASM_BYTES = 2_094_563

let pending: Promise<ArrayBuffer> | null = null
let controller: AbortController | null = null
let loaded = 0
let total = WASM_BYTES

/** Tiến độ tải wasm, từ 0 tới 1. */
export function havokProgress(): number {
  return Math.min(1, loaded / total)
}

async function download(): Promise<ArrayBuffer> {
  loaded = 0
  controller = new AbortController()
  const r = await fetch(havokWasmUrl, { signal: controller.signal })
  if (!r.ok) throw new Error(`Havok wasm: HTTP ${r.status}`)
  // Không nén thì Content-Length là cỡ thật; có nén thì là cỡ bản nén, nên dùng cỡ đã biết.
  const len = Number(r.headers.get('content-length'))
  if (len && !r.headers.get('content-encoding')) total = len
  if (!r.body) {
    const buf = await r.arrayBuffer()
    loaded = total
    return buf
  }
  const reader = r.body.getReader()
  const chunks: Uint8Array[] = []
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    loaded += value.length
  }
  const out = new Uint8Array(loaded)
  let at = 0
  for (const c of chunks) {
    out.set(c, at)
    at += c.length
  }
  total = loaded
  return out.buffer
}

export function loadHavokWasm(): Promise<ArrayBuffer> {
  pending ??= download().catch((e) => {
    pending = null // lần sau (bấm "Thử lại") tải lại
    throw e
  })
  return pending
}

/** Huỷ lượt tải chưa xong (mạng treo) để lần thử lại tải từ đầu; đã tải xong thì giữ lại. */
export function abortHavokWasm() {
  if (havokProgress() >= 1 && pending) return
  controller?.abort()
  controller = null
  pending = null
  loaded = 0
}
