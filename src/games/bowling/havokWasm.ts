// Tải trước file vật lý Havok (wasm, khoảng 670 kB gzip, nặng nhất của trò bowling). Trò gọi hàm này ngay khi mở,
// song song với việc tải code Babylon.js, thay vì đợi code tải xong mới bắt đầu tải wasm.
// File nhỏ, không import Babylon.js.

import havokWasmUrl from '@babylonjs/havok/lib/esm/HavokPhysics.wasm?url'

export { havokWasmUrl }

let pending: Promise<ArrayBuffer> | null = null

export function loadHavokWasm(): Promise<ArrayBuffer> {
  pending ??= fetch(havokWasmUrl)
    .then((r) => {
      if (!r.ok) throw new Error(`Havok wasm: HTTP ${r.status}`)
      return r.arrayBuffer()
    })
    .catch((e) => {
      pending = null // lần sau (bấm "Thử lại") tải lại
      throw e
    })
  return pending
}
