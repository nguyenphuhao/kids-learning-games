// Tạo src/games/globe/world.json và labels.json cho trò "Quả địa cầu tìm cờ" từ dữ liệu Natural Earth (public domain,
// naturalearthdata.com), bản theo quan điểm Việt Nam: ne_10m_admin_0_countries_vnm.geojson
// (github.com/nvkelso/natural-earth-vector, thư mục geojson/).
//
// Cách chạy (không cần cài vào dự án):
//   npx mapshaper ne_10m_admin_0_countries_vnm.geojson -filter-fields ISO_A2_EH \
//     -simplify 3% keep-shapes -filter-islands min-area=300km2 remove-empty \
//     -o format=geojson precision=0.05 simplified.json
//   node scripts/build-globe-data.mjs simplified.json ne_10m_admin_0_countries_vnm.geojson
//
// world.json (chỉ tải cùng cảnh 3D, khi mở trò):
//   shapes: [mã nước hoặc "" (vùng không thuộc 195 nước trong trò), các đa giác]; mỗi đa giác là danh sách
//           vòng, mỗi vòng là dãy phẳng [kinh độ, vĩ độ, kinh độ, vĩ độ, …]
// labels.json (nhỏ, dùng khi ra câu hỏi):
//   mã nước → [kinh độ, vĩ độ] của điểm đặt nhãn (LABEL_X, LABEL_Y), dùng để cắm cờ và cho
//           các nước nhỏ không còn hình sau khi rút gọn.

import { readFile, writeFile } from 'node:fs/promises'

const [simplifiedPath, fullPath] = process.argv.slice(2)
if (!simplifiedPath || !fullPath) {
  console.error('Cách dùng: node scripts/build-globe-data.mjs simplified.json ne_10m_admin_0_countries_vnm.geojson')
  process.exit(1)
}

// 195 nước của trò: 100 nước của trò Lái xe tìm cờ + 95 nước thêm trong globe/countries.ts.
const sources = ['../src/games/flag-drive/countries.ts', '../src/games/globe/countries.ts']
const codes = new Set()
for (const path of sources) {
  const ts = await readFile(new URL(path, import.meta.url), 'utf8')
  for (const m of ts.matchAll(/c\('([A-Z]{2})'/g)) codes.add(m[1])
}
if (codes.size !== 195) throw new Error(`Cần 195 nước, đang có ${codes.size}`)

const simplified = JSON.parse(await readFile(simplifiedPath, 'utf8'))
const full = JSON.parse(await readFile(fullPath, 'utf8'))

const round = (n) => Math.round(n * 100) / 100

const flat = (ring) => {
  const out = []
  for (const [x, y] of ring) {
    const rx = round(x)
    const ry = round(y)
    if (out.length && out[out.length - 2] === rx && out[out.length - 1] === ry) continue
    out.push(rx, ry)
  }
  return out
}
const polysOf = (geometry) => (geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates)

// Nước giữ lại mọi đảo (kể cả đảo rất nhỏ bị mất khi rút gọn): lấy thêm các đảo từ dữ liệu gốc.
// Việt Nam: giữ quần đảo Hoàng Sa, Trường Sa, đảo Phú Quốc, Côn Đảo…
const KEEP_ALL_ISLANDS = ['VN']

const shapes = []
for (const f of simplified.features) {
  if (!f.geometry) continue
  const code = f.properties.ISO_A2_EH
  const polys = polysOf(f.geometry).map((rings) => rings.map(flat))
  if (KEEP_ALL_ISLANDS.includes(code)) {
    const source = full.features.find((g) => g.properties.ISO_A2_EH === code)
    // Phần lớn nhất của dữ liệu gốc là đất liền (đã có bản rút gọn); các phần còn lại là đảo.
    const parts = polysOf(source.geometry).sort((a, b) => b[0].length - a[0].length).slice(1)
    for (const rings of parts) polys.push([flat(rings[0])])
  }
  shapes.push([codes.has(code) ? code : '', polys])
}

const labels = {}
for (const f of full.features) {
  const p = f.properties
  if (codes.has(p.ISO_A2_EH) && !labels[p.ISO_A2_EH]) labels[p.ISO_A2_EH] = [round(p.LABEL_X), round(p.LABEL_Y)]
}
const missing = [...codes].filter((c) => !labels[c])
if (missing.length) throw new Error(`Thiếu điểm nhãn: ${missing.join(', ')}`)

await writeFile(new URL('../src/games/globe/world.json', import.meta.url), JSON.stringify({ shapes }))
await writeFile(new URL('../src/games/globe/labels.json', import.meta.url), JSON.stringify(labels))
console.log(`${shapes.length} vùng, ${Object.keys(labels).length} nước`)
