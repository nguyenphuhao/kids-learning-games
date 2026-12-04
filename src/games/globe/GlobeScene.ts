// Cảnh 3D của trò "Quả địa cầu tìm cờ", vẽ bằng three.js. File này (cùng three.js và hình các nước
// trong world.json) chỉ được tải khi mở trò.
//
// - Bề mặt quả cầu là một ảnh bản đồ (phép chiếu trụ đều) vẽ lên canvas từ world.json: biển xanh,
//   mỗi nước một màu nhạt, đường biên trắng. Nước quá nhỏ (không còn hình sau khi rút gọn) vẽ thành chấm.
// - Kéo một ngón để xoay quả cầu tự do theo mọi hướng (có quán tính). Chụm / mở hai ngón (hoặc con lăn
//   chuột) để phóng to, thu nhỏ.
// - Chạm (không kéo) thì báo cho React chỗ chạm; React hỏi `pick` xem chạm vào nước nào.
// - `paint` in lá cờ phủ kín hình nước đó ngay trên ảnh bản đồ. Nước quá nhỏ (không còn hình) thì
//   in cờ vào chấm tròn và cắm thêm một lá cờ trên cán (sprite, luôn quay mặt về phía bé).
// - Chạm vào quả cầu: một vòng sáng lan ra ở chỗ chạm. `highlight` làm nước được chọn sáng viền,
//   nhấp nháy (vẽ trên một lớp cầu trong suốt phủ ngoài), để bé biết mình đã chọn nước nào.

import * as THREE from 'three'
import type { Place } from './countries'
import labelData from './labels.json'
import world from './world.json'

type Ring = number[]
type Shape = [string, Ring[][]]
const SHAPES = (world as { shapes: Shape[] }).shapes

export type TapInfo = {
  /** Mã nước của lá cờ được chạm (null nếu không chạm vào cờ nào). */
  flag: string | null
  /** Điểm trên quả cầu được chạm (null nếu chạm ra ngoài quả cầu). */
  place: Place | null
  /** Toạ độ chạm trong khung (điểm ảnh CSS). */
  x: number
  y: number
}

export type GlobeHandle = {
  /** Cắm các lá cờ (thay các lá cờ cũ). */
  setFlags: (flags: { code: string; place: Place; src: string }[]) => void
  /** Xoay quả cầu cho điểm này ra giữa. */
  focus: (place: Place, ms?: number) => void
  /** Lá cờ lắc nhẹ (chọn sai). */
  shake: (code: string) => void
  /** Lá cờ nảy lên (chọn đúng). */
  bounce: (code: string) => void
  /**
   * Nước được chạm (null nếu chạm biển hoặc vùng không thuộc 195 nước). Ưu tiên nước rất nhỏ ở gần
   * chỗ chạm (như Vatican giữa nước Ý), rồi tới nước có hình chứa chỗ chạm, rồi tới điểm nhãn gần nhất.
   */
  pick: (tap: TapInfo) => string | null
  /** In lá cờ lên vùng đất của nước `code`. */
  paint: (code: string, src: string) => void
  /** Vị trí trên khung (điểm ảnh CSS) của một điểm trên quả cầu; null nếu đang ở mặt sau. */
  screenOf: (place: Place) => { x: number; y: number } | null
  /**
   * Làm sáng nước `code` (viền vàng trắng nhấp nháy; `fill` thì phủ thêm lớp sáng nhạt lên cả nước).
   * null: tắt.
   */
  highlight: (code: string | null, fill?: boolean) => void
  /** Có cho phép tự xoay chậm khi bé không chạm không. */
  setIdleSpin: (on: boolean) => void
  destroy: () => void
}

const RADIUS = 1
const CAMERA_Z = 3.4
const FIT_MARGIN = 1.16 // chừa chỗ quanh quả cầu cho cờ cắm ở mép
const MAX_ZOOM = 4 // phóng to gần nhất (ảnh bản đồ còn đủ nét)
const TAP_MOVE = 10 // điểm ảnh: di chuyển ít hơn chừng này thì coi là chạm
const NEAR_PX = 30 // chạm cách điểm nhãn chừng này điểm ảnh vẫn tính là trúng (nước nhỏ)
const IDLE_MS = 5000
const OCEAN = '#5ec5f2'
const OCEAN_DEEP = '#3aa6dd'
const OTHER_LAND = '#eef3e6'
const BORDER = 'rgba(255,255,255,0.9)'
const PALETTE = ['#ffd27f', '#a5d6a7', '#f8bbd0', '#ffe082', '#b39ddb', '#80cbc4', '#ffab91', '#c5e1a5', '#90caf9', '#fff59d']

const DEG = Math.PI / 180
const ISLAND_DEG = 0.25 // đảo nhỏ hơn chừng này độ thì vẽ thêm chấm
const RIPPLE_MS = 650
const GLOW = '#fff3a0'

/** Toạ độ (kinh độ, vĩ độ) → điểm trên mặt cầu, khớp cách three.js trải ảnh lên SphereGeometry. */
function toVector(place: Place, r = RADIUS): THREE.Vector3 {
  const lat = place.lat * DEG
  const lon = place.lon * DEG
  return new THREE.Vector3(Math.cos(lat) * Math.cos(lon) * r, Math.sin(lat) * r, -Math.cos(lat) * Math.sin(lon) * r)
}

function toPlace(v: THREE.Vector3): Place {
  const n = v.clone().normalize()
  return { lat: Math.asin(n.y) / DEG, lon: Math.atan2(-n.z, n.x) / DEG }
}

/** Màu ổn định cho từng nước (theo mã), các nước cạnh nhau thường khác màu. */
function colorOf(code: string): string {
  const h = (code.charCodeAt(0) * 31 + code.charCodeAt(1) * 7) % PALETTE.length
  return PALETTE[h]
}

function inRing(lon: number, lat: number, ring: Ring): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const xi = ring[i]
    const yi = ring[i + 1]
    const xj = ring[j]
    const yj = ring[j + 1]
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

function inCountry(code: string, place: Place): boolean {
  for (const [c, polys] of SHAPES) {
    if (c !== code) continue
    for (const rings of polys) {
      if (!inRing(place.lon, place.lat, rings[0])) continue
      if (rings.slice(1).some((hole) => inRing(place.lon, place.lat, hole))) continue
      return true
    }
  }
  return false
}

/** Vẽ bản đồ lên canvas theo phép chiếu trụ đều (kinh độ -180…180, vĩ độ 90…-90). */
function drawMap(width: number, labels: Record<string, number[]>): { canvas: HTMLCanvasElement; drawn: Set<string> } {
  const height = width / 2
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!
  const sea = ctx.createLinearGradient(0, 0, 0, height)
  sea.addColorStop(0, OCEAN_DEEP)
  sea.addColorStop(0.5, OCEAN)
  sea.addColorStop(1, OCEAN_DEEP)
  ctx.fillStyle = sea
  ctx.fillRect(0, 0, width, height)

  const sx = width / 360
  const sy = height / 180
  const path = (polys: Ring[][]) => {
    ctx.beginPath()
    for (const rings of polys) {
      for (const ring of rings) {
        for (let i = 0; i < ring.length; i += 2) {
          const x = (ring[i] + 180) * sx
          const y = (90 - ring[i + 1]) * sy
          if (i === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.closePath()
      }
    }
  }
  ctx.lineJoin = 'round'
  ctx.lineWidth = Math.max(1, width / 2048)
  ctx.strokeStyle = BORDER
  const drawn = new Set<string>()
  const islandDot = width / 1600
  for (const [code, polys] of SHAPES) {
    path(polys)
    ctx.fillStyle = code ? colorOf(code) : OTHER_LAND
    ctx.fill('evenodd')
    ctx.stroke()
    if (code) drawn.add(code)
    // Đảo quá nhỏ so với ảnh (như quần đảo Hoàng Sa, Trường Sa): vẽ thêm chấm tròn để nhìn thấy.
    if (!code) continue
    for (const rings of polys) {
      const ring = rings[0]
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
      for (let i = 0; i < ring.length; i += 2) {
        minX = Math.min(minX, ring[i]); maxX = Math.max(maxX, ring[i])
        minY = Math.min(minY, ring[i + 1]); maxY = Math.max(maxY, ring[i + 1])
      }
      if (maxX - minX > ISLAND_DEG || maxY - minY > ISLAND_DEG) continue
      ctx.beginPath()
      ctx.arc(((minX + maxX) / 2 + 180) * sx, (90 - (minY + maxY) / 2) * sy, islandDot, 0, Math.PI * 2)
      ctx.fillStyle = colorOf(code)
      ctx.fill()
    }
  }
  // Nước quá nhỏ: vẽ một chấm để bé thấy và chạm được.
  const dot = width / 700
  for (const [code, [lon, lat]] of Object.entries(labels)) {
    if (drawn.has(code)) continue
    ctx.beginPath()
    ctx.arc((lon + 180) * sx, (90 - lat) * sy, dot, 0, Math.PI * 2)
    ctx.fillStyle = colorOf(code)
    ctx.fill()
    ctx.lineWidth = Math.max(1, width / 1400)
    ctx.stroke()
  }
  return { canvas, drawn }
}

/**
 * Vẽ nước `code` sáng lên trên canvas trong suốt (lớp highlight). Trả về true nếu nước nhỏ (cần thêm
 * vòng đánh dấu để nhìn thấy).
 */
function drawHighlight(canvas: HTMLCanvasElement, code: string | null, fill: boolean): boolean {
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  if (!code) return false
  const sx = canvas.width / 360
  const sy = canvas.height / 180
  const unit = canvas.width / 2048
  const shape = SHAPES.find(([c]) => c === code)
  let small = !shape
  if (shape) {
    ctx.beginPath()
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
    for (const rings of shape[1]) {
      for (const ring of rings) {
        for (let i = 0; i < ring.length; i += 2) {
          const x = (ring[i] + 180) * sx
          const y = (90 - ring[i + 1]) * sy
          if (i === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
          minX = Math.min(minX, ring[i]); maxX = Math.max(maxX, ring[i])
          minY = Math.min(minY, ring[i + 1]); maxY = Math.max(maxY, ring[i + 1])
        }
        ctx.closePath()
      }
    }
    ctx.lineJoin = 'round'
    if (fill) {
      ctx.fillStyle = 'rgba(255,255,255,0.7)'
      ctx.fill('evenodd')
    }
    // Viền phát sáng: nét cam rộng bên dưới, nét vàng, rồi nét trắng mảnh bên trên.
    ctx.strokeStyle = 'rgba(255,110,0,0.85)'
    ctx.lineWidth = 12 * unit
    ctx.stroke()
    ctx.strokeStyle = GLOW
    ctx.lineWidth = 6 * unit
    ctx.stroke()
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 2 * unit
    ctx.stroke()
    small = Math.max(maxX - minX, maxY - minY) < 4
  }
  return small
}

type Box = { minX: number; maxX: number; minY: number; maxY: number }
function boxOf(ring: Ring): Box {
  const b = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity }
  for (let i = 0; i < ring.length; i += 2) {
    b.minX = Math.min(b.minX, ring[i])
    b.maxX = Math.max(b.maxX, ring[i])
    b.minY = Math.min(b.minY, ring[i + 1])
    b.maxY = Math.max(b.maxY, ring[i + 1])
  }
  return b
}

/**
 * Vẽ ảnh lá cờ phủ kín khung (lon/lat) `box` trên bản đồ, giữ tỉ lệ cờ khi nhìn trên quả cầu: ảnh trụ
 * đều bị kéo giãn theo chiều ngang 1/cos(vĩ độ), nên bề ngang cờ trên ảnh cũng giãn theo.
 */
function drawFlagIn(ctx: CanvasRenderingContext2D, img: HTMLImageElement, box: Box, sx: number, sy: number) {
  const cos = Math.max(0.2, Math.cos((((box.minY + box.maxY) / 2) * Math.PI) / 180))
  const x0 = (box.minX + 180) * sx
  const y0 = (90 - box.maxY) * sy
  const w = (box.maxX - box.minX) * sx
  const h = (box.maxY - box.minY) * sy
  const ratio = (img.naturalWidth || 4) / (img.naturalHeight || 3)
  // Kích thước cờ "thật" (đã bỏ phần giãn) phủ kín khung, rồi giãn lại theo chiều ngang.
  let fw = w * cos
  let fh = fw / ratio
  if (fh < h) {
    fh = h
    fw = fh * ratio
  }
  const dw = fw / cos
  ctx.drawImage(img, x0 + (w - dw) / 2, y0 + (h - fh) / 2, dw, fh)
}

/** Ảnh lá cờ cắm trên cán: khung trắng bo góc, cán gỗ phía dưới. Vẽ xong mới gọi `done`. */
function flagTexture(src: string, done: (t: THREE.Texture) => void): THREE.CanvasTexture {
  const W = 256
  const H = 300
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  const img = new Image()
  img.onload = () => {
    const ctx = canvas.getContext('2d')!
    // Cán cờ
    ctx.fillStyle = '#6d4c41'
    ctx.fillRect(W / 2 - 7, 150, 14, H - 150)
    // Khung trắng
    const fw = 220
    const fh = 165
    const x = (W - fw) / 2
    const y = 8
    ctx.fillStyle = '#fff'
    ctx.beginPath()
    ctx.roundRect(x - 10, y - 2, fw + 20, fh + 20, 18)
    ctx.fill()
    ctx.drawImage(img, x, y + 8, fw, fh)
    ctx.strokeStyle = 'rgba(0,0,0,0.15)'
    ctx.lineWidth = 2
    ctx.strokeRect(x, y + 8, fw, fh)
    tex.needsUpdate = true
    done(tex)
  }
  img.src = src
  return tex
}

type FlagSprite = { code: string; sprite: THREE.Sprite; loaded: boolean; anim: null | { kind: 'shake' | 'bounce'; start: number } }

export function createGlobe(host: HTMLElement, onTap: (tap: TapInfo) => void): GlobeHandle {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  const canvas = renderer.domElement
  canvas.className = 'gl-canvas'
  host.appendChild(canvas)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100)
  camera.position.set(0, 0, CAMERA_Z)

  scene.add(new THREE.AmbientLight(0xffffff, 1.6))
  const sun = new THREE.DirectionalLight(0xffffff, 1.4)
  sun.position.set(-2, 2, 4)
  scene.add(sun)

  const group = new THREE.Group()
  scene.add(group)

  const labels = labelData as Record<string, number[]>
  const maxTex = renderer.capabilities.maxTextureSize
  const drawnMap = drawMap(maxTex >= 4096 ? 4096 : 2048, labels)
  const mapCanvas = drawnMap.canvas
  const map = new THREE.CanvasTexture(mapCanvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy())
  const globe = new THREE.Mesh(new THREE.SphereGeometry(RADIUS, 96, 64), new THREE.MeshLambertMaterial({ map }))
  group.add(globe)

  // Lớp highlight: cầu trong suốt phủ sát ngoài, chỉ vẽ nước đang được chọn.
  const glowCanvas = document.createElement('canvas')
  glowCanvas.width = maxTex >= 4096 ? 4096 : 2048
  glowCanvas.height = glowCanvas.width / 2
  const glowMap = new THREE.CanvasTexture(glowCanvas)
  glowMap.colorSpace = THREE.SRGBColorSpace
  glowMap.anisotropy = map.anisotropy
  const glow = new THREE.Mesh(
    new THREE.SphereGeometry(RADIUS * 1.002, 96, 64),
    new THREE.MeshBasicMaterial({ map: glowMap, transparent: true, depthWrite: false }),
  )
  glow.visible = false
  group.add(glow)
  let glowStart = 0

  // Vòng đánh dấu nhấp nháy quanh nước nhỏ đang được chọn (giữ cỡ gần như nhau trên màn hình).
  const marker = new THREE.Mesh(
    new THREE.RingGeometry(0.62, 1, 48),
    new THREE.MeshBasicMaterial({ color: 0xff8a00, transparent: true, depthWrite: false, side: THREE.DoubleSide }),
  )
  marker.visible = false
  group.add(marker)

  // Vòng sáng lan ra ở chỗ chạm.
  const rippleGeo = new THREE.RingGeometry(0.72, 1, 48)
  type Ripple = { mesh: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>; start: number; delay: number }
  let ripples: Ripple[] = []
  const addRipple = (place: Place) => {
    const normal = toVector(place).normalize()
    for (const delay of [0, 140]) {
      const mesh = new THREE.Mesh(
        rippleGeo,
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }),
      )
      mesh.position.copy(normal.clone().multiplyScalar(RADIUS * 1.004))
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal)
      mesh.scale.setScalar(0.001)
      group.add(mesh)
      ripples.push({ mesh, start: performance.now(), delay })
    }
  }

  // Quầng sáng nhẹ quanh quả cầu.
  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(RADIUS * 1.03, 64, 32),
    new THREE.MeshBasicMaterial({ color: 0x9fdcff, transparent: true, opacity: 0.08, side: THREE.BackSide }),
  )
  scene.add(halo)

  // Hướng quả cầu là một quaternion: xoay tự do theo mọi hướng (lật qua hai cực được).
  const orient = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.25, 0, 0, 'XYZ'))
  /** Vận tốc xoay (rad mỗi khung hình) quanh trục X, Y của camera, cho quán tính sau khi thả tay. */
  const spin = new THREE.Vector2()
  let tween: null | { from: THREE.Quaternion; to: THREE.Quaternion; start: number; ms: number } = null
  let flags: FlagSprite[] = []
  let idleSpin = false
  let lastTouch = performance.now()
  /** Mức phóng to: 1 = cả quả cầu vừa khung, MAX_ZOOM = gần nhất. */
  let zoom = 1
  let fitDistance = CAMERA_Z

  const applyRotation = () => group.quaternion.copy(orient)

  /** Xoay quả cầu theo trục (ax, ay, 0) của camera một góc `angle`. */
  const rotateBy = (ax: number, ay: number, angle: number) => {
    if (angle === 0) return
    const axis = new THREE.Vector3(ax, ay, 0).normalize()
    orient.premultiply(new THREE.Quaternion().setFromAxisAngle(axis, angle)).normalize()
  }

  const applyZoom = () => {
    zoom = Math.max(1, Math.min(MAX_ZOOM, zoom))
    camera.position.z = RADIUS + (fitDistance - RADIUS) / zoom
  }

  // ---------- Kích thước ----------
  let width = 1
  let height = 1
  const resize = () => {
    width = Math.max(1, host.clientWidth)
    height = Math.max(1, host.clientHeight)
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    // Lùi camera cho quả cầu (kể cả cờ cắm ở mép) vừa cả chiều cao lẫn chiều ngang của khung.
    const halfV = (camera.fov * DEG) / 2
    const halfH = Math.atan(Math.tan(halfV) * camera.aspect)
    fitDistance = (RADIUS * FIT_MARGIN) / Math.sin(Math.min(halfV, halfH))
    applyZoom()
    camera.updateProjectionMatrix()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  resize()

  /** Số radian quả cầu xoay khi kéo 1 điểm ảnh (quả cầu đi theo ngón tay ở giữa). */
  const radPerPixel = () => {
    const h = 2 * Math.tan((camera.fov * DEG) / 2) * (camera.position.z - RADIUS)
    return h / height / RADIUS
  }

  // ---------- Chạm và kéo ----------
  const raycaster = new THREE.Raycaster()
  const ndc = new THREE.Vector2()
  let drag: null | { id: number; x: number; y: number; startX: number; startY: number; moved: boolean; t: number } = null
  /** Các ngón đang chạm (để nhận biết chụm/mở hai ngón). */
  const pointers = new Map<number, { x: number; y: number }>()
  let pinch: null | { dist: number; zoom: number } = null

  const toNdc = (x: number, y: number) => ndc.set((x / width) * 2 - 1, -(y / height) * 2 + 1)

  const facing = (obj: THREE.Object3D) => {
    const p = obj.getWorldPosition(new THREE.Vector3())
    return p.dot(camera.position) > 0
  }

  const tapAt = (x: number, y: number) => {
    toNdc(x, y)
    raycaster.setFromCamera(ndc, camera)
    const flagHit = raycaster
      .intersectObjects(flags.map((f) => f.sprite), false)
      .find((h) => facing(h.object) && (h.object as THREE.Sprite).material.opacity > 0.5)
    const globeHit = raycaster.intersectObject(globe, false)[0]
    const place = globeHit ? toPlace(group.worldToLocal(globeHit.point.clone())) : null
    if (place) addRipple(place)
    const flag = flagHit ? (flags.find((f) => f.sprite === flagHit.object)?.code ?? null) : null
    onTap({ flag, place, x, y })
  }

  const local = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  const pinchDistance = () => {
    const [a, b] = [...pointers.values()]
    return Math.hypot(a.x - b.x, a.y - b.y)
  }

  const onDown = (e: PointerEvent) => {
    canvas.setPointerCapture(e.pointerId)
    const { x, y } = local(e)
    pointers.set(e.pointerId, { x, y })
    spin.set(0, 0)
    tween = null
    lastTouch = performance.now()
    if (pointers.size === 2) {
      // Ngón thứ hai: chuyển sang phóng to / thu nhỏ, không tính là chạm.
      pinch = { dist: Math.max(1, pinchDistance()), zoom }
      if (drag) drag.moved = true
      return
    }
    if (pointers.size === 1) drag = { id: e.pointerId, x, y, startX: x, startY: y, moved: false, t: performance.now() }
  }

  const onMove = (e: PointerEvent) => {
    if (!pointers.has(e.pointerId)) return
    const { x, y } = local(e)
    pointers.set(e.pointerId, { x, y })
    lastTouch = performance.now()
    if (pinch && pointers.size >= 2) {
      zoom = pinch.zoom * (pinchDistance() / pinch.dist)
      applyZoom()
      return
    }
    if (!drag || e.pointerId !== drag.id) return
    if (!drag.moved && Math.hypot(x - drag.startX, y - drag.startY) < TAP_MOVE) return
    drag.moved = true
    const dx = x - drag.x
    const dy = y - drag.y
    const angle = Math.hypot(dx, dy) * radPerPixel()
    rotateBy(dy, dx, angle)
    const now = performance.now()
    const scale = 16 / Math.max(1, now - drag.t)
    spin.set(dy, dx).normalize().multiplyScalar(angle * scale)
    drag.x = x
    drag.y = y
    drag.t = now
  }

  const onUp = (e: PointerEvent) => {
    if (!pointers.delete(e.pointerId)) return
    lastTouch = performance.now()
    if (pinch) {
      if (pointers.size < 2) pinch = null
      // Còn một ngón: kéo tiếp từ chỗ ngón đó, không tính là chạm.
      const rest = [...pointers.entries()][0]
      drag = rest ? { id: rest[0], x: rest[1].x, y: rest[1].y, startX: rest[1].x, startY: rest[1].y, moved: true, t: performance.now() } : null
      spin.set(0, 0)
      return
    }
    if (!drag || e.pointerId !== drag.id) return
    if (!drag.moved) tapAt(drag.startX, drag.startY)
    if (performance.now() - drag.t > 80) spin.set(0, 0)
    drag = null
  }

  // Con lăn chuột / bàn di chuột (máy tính): phóng to, thu nhỏ.
  const onWheel = (e: WheelEvent) => {
    e.preventDefault()
    zoom *= Math.exp(-e.deltaY * 0.0015)
    applyZoom()
    lastTouch = performance.now()
  }

  canvas.addEventListener('pointerdown', onDown)
  canvas.addEventListener('pointermove', onMove)
  canvas.addEventListener('pointerup', onUp)
  canvas.addEventListener('pointercancel', onUp)
  canvas.addEventListener('wheel', onWheel, { passive: false })

  // ---------- Vòng lặp vẽ ----------
  const FLAG_W = 0.3
  // Phóng to thì cờ (tính theo kích thước thật trên quả cầu) nhỏ lại, để trên màn hình cờ gần như giữ cỡ.
  const zoomShrink = () => Math.max(0.3, (camera.position.z - RADIUS) / (fitDistance - RADIUS))
  const flagScale = (s: number) => {
    const k = FLAG_W * s * zoomShrink()
    return new THREE.Vector3(k, k * (300 / 256), 1)
  }
  let frame = 0
  const tmp = new THREE.Vector3()
  const tick = (now: number) => {
    frame = requestAnimationFrame(tick)
    if (tween) {
      const p = Math.min(1, (now - tween.start) / tween.ms)
      const e = p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2
      orient.slerpQuaternions(tween.from, tween.to, e)
      if (p >= 1) tween = null
    } else if (!drag && !pinch) {
      rotateBy(spin.x, spin.y, spin.length())
      spin.multiplyScalar(0.94)
      if (spin.length() < 1e-5) spin.set(0, 0)
      // Tự xoay chậm quanh trục Bắc–Nam của quả cầu.
      if (idleSpin && now - lastTouch > IDLE_MS && spin.x === 0 && spin.y === 0)
        orient.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.0025))
    }
    applyRotation()

    // Cờ ở mặt sau quả cầu mờ dần khi khuất sau đường chân trời (cán cờ cao nên đầu cờ vẫn ló lên).
    for (const f of flags) {
      const at = f.sprite.getWorldPosition(tmp)
      const toCam = camera.position.clone().sub(at).normalize()
      const d = at.normalize().dot(toCam)
      f.sprite.material.opacity = f.sprite.material.map?.image && f.loaded ? Math.max(0, Math.min(1, (d + 0.05) / 0.2)) : 0
    }

    for (const f of flags) {
      const a = f.anim
      if (!a || a.kind !== 'bounce') f.sprite.scale.copy(flagScale(1))
      if (!a) continue
      const t = (now - a.start) / 1000
      if (a.kind === 'shake') {
        f.sprite.material.rotation = Math.sin(t * 40) * 0.25 * Math.max(0, 1 - t / 0.6)
        if (t > 0.6) {
          f.sprite.material.rotation = 0
          f.anim = null
        }
      } else {
        const s = 1 + Math.sin(Math.min(t, 1.2) * Math.PI * 2.5) * 0.25 * Math.max(0, 1 - t / 1.2) + Math.min(t * 2, 0.3)
        f.sprite.scale.copy(flagScale(s))
      }
    }

    // Vòng sáng ở chỗ chạm: to dần và mờ đi (cỡ giữ gần như nhau trên màn hình khi phóng to).
    ripples = ripples.filter((r) => {
      const p = (now - r.start - r.delay) / RIPPLE_MS
      if (p >= 1) {
        group.remove(r.mesh)
        r.mesh.material.dispose()
        return false
      }
      if (p < 0) return true
      r.mesh.scale.setScalar((0.03 + 0.13 * (1 - (1 - p) ** 2)) * zoomShrink())
      r.mesh.material.opacity = 0.9 * (1 - p)
      return true
    })

    // Nước được chọn: nhấp nháy nhẹ.
    if (glow.visible) {
      const t = (now - glowStart) / 1000
      glow.material.opacity = 0.72 + 0.28 * Math.cos(t * 4)
    }
    if (marker.visible) {
      const t = (now - glowStart) / 1000
      marker.scale.setScalar((0.08 + 0.015 * Math.sin(t * 5)) * zoomShrink())
    }

    renderer.render(scene, camera)
  }
  frame = requestAnimationFrame(tick)

  // ---------- Điều khiển từ React ----------
  const clearFlags = () => {
    for (const f of flags) {
      group.remove(f.sprite)
      f.sprite.material.map?.dispose()
      f.sprite.material.dispose()
    }
    flags = []
  }

  const addFlag = (item: { code: string; place: Place; src: string }) => {
    const material = new THREE.SpriteMaterial({ transparent: true, opacity: 0 })
    const sprite = new THREE.Sprite(material)
    const entry: FlagSprite = { code: item.code, sprite, loaded: false, anim: null }
    material.map = flagTexture(item.src, () => (entry.loaded = true))
    sprite.center.set(0.5, 0) // gốc cán cờ chạm mặt cầu
    sprite.position.copy(toVector(item.place, RADIUS * 1.005))
    sprite.scale.copy(flagScale(1))
    group.add(sprite)
    flags.push(entry)
  }

  const handle: GlobeHandle = {
    setFlags(list) {
      clearFlags()
      list.forEach(addFlag)
    },
    focus(place, ms = 900) {
      // Hướng đích: điểm này ở giữa, cực Bắc hướng lên trên.
      const v = toVector(place)
      const to = new THREE.Quaternion().setFromEuler(new THREE.Euler(place.lat * DEG, -Math.atan2(v.x, v.z), 0, 'XYZ'))
      spin.set(0, 0)
      tween = { from: orient.clone(), to, start: performance.now(), ms }
      lastTouch = performance.now()
    },
    shake(code) {
      const f = flags.find((x) => x.code === code)
      if (f) f.anim = { kind: 'shake', start: performance.now() }
    },
    bounce(code) {
      const f = flags.find((x) => x.code === code)
      if (f) f.anim = { kind: 'bounce', start: performance.now() }
    },
    pick(tap) {
      const near = (codes: Iterable<string>, limit: number) => {
        let best: string | null = null
        let bestD = limit
        for (const code of codes) {
          const [lon, lat] = labels[code]
          const at = handle.screenOf({ lon, lat })
          if (!at) continue
          const d = Math.hypot(at.x - tap.x, at.y - tap.y)
          if (d <= bestD) {
            bestD = d
            best = code
          }
        }
        return best
      }
      const all = Object.keys(labels)
      const tiny = near(
        all.filter((c) => !drawnMap.drawn.has(c)),
        NEAR_PX,
      )
      if (tiny) return tiny
      if (tap.place) {
        const place = tap.place
        const hit = SHAPES.find(([code, polys]) => code && polys.some((rings) => inRing(place.lon, place.lat, rings[0])))
        if (hit && inCountry(hit[0], place)) return hit[0]
      }
      return near(all, NEAR_PX)
    },
    paint(code, src) {
      const img = new Image()
      img.onload = () => {
        const ctx = mapCanvas.getContext('2d')!
        const sx = mapCanvas.width / 360
        const sy = mapCanvas.height / 180
        const shape = SHAPES.find(([c]) => c === code)
        if (shape) {
          for (const rings of shape[1]) {
            ctx.save()
            ctx.beginPath()
            for (const ring of rings) {
              for (let i = 0; i < ring.length; i += 2) {
                const x = (ring[i] + 180) * sx
                const y = (90 - ring[i + 1]) * sy
                if (i === 0) ctx.moveTo(x, y)
                else ctx.lineTo(x, y)
              }
              ctx.closePath()
            }
            ctx.clip('evenodd')
            const box = boxOf(rings[0])
            // Đảo rất nhỏ (đã vẽ chấm): cờ phủ cả chấm.
            const pad = Math.max(0, ISLAND_DEG - (box.maxX - box.minX), ISLAND_DEG - (box.maxY - box.minY)) / 2
            if (pad > 0) {
              ctx.restore()
              ctx.save()
              const r = mapCanvas.width / 1600
              ctx.beginPath()
              ctx.arc(((box.minX + box.maxX) / 2 + 180) * sx, (90 - (box.minY + box.maxY) / 2) * sy, r, 0, Math.PI * 2)
              ctx.clip()
            }
            drawFlagIn(ctx, img, box, sx, sy)
            ctx.restore()
            ctx.stroke()
          }
        } else {
          // Nước rất nhỏ: in cờ vào chấm tròn và cắm cờ trên cán để nhìn thấy.
          const [lon, lat] = labels[code]
          const r = mapCanvas.width / 700
          const cx = (lon + 180) * sx
          const cy = (90 - lat) * sy
          ctx.save()
          ctx.beginPath()
          ctx.arc(cx, cy, r, 0, Math.PI * 2)
          ctx.clip()
          const d = r / sx
          drawFlagIn(ctx, img, { minX: lon - d, maxX: lon + d, minY: lat - r / sy, maxY: lat + r / sy }, sx, sy)
          ctx.restore()
          addFlag({ code, place: { lon, lat }, src })
        }
        map.needsUpdate = true
      }
      img.src = src
    },
    screenOf(place) {
      group.updateMatrixWorld()
      const at = group.localToWorld(toVector(place))
      if (at.clone().sub(camera.position).dot(at) >= 0) return null // mặt sau quả cầu
      const p = at.project(camera)
      return { x: ((p.x + 1) / 2) * width, y: ((1 - p.y) / 2) * height }
    },
    highlight(code, fill = true) {
      const small = drawHighlight(glowCanvas, code, fill)
      glowMap.needsUpdate = true
      if (code && !glow.visible) glowStart = performance.now()
      glow.visible = !!code
      marker.visible = !!code && small && !!labels[code]
      if (marker.visible && code) {
        const [lon, lat] = labels[code]
        const normal = toVector({ lon, lat }).normalize()
        marker.position.copy(normal.clone().multiplyScalar(RADIUS * 1.004))
        marker.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal)
      }
    },
    setIdleSpin(on) {
      idleSpin = on
      lastTouch = performance.now()
    },
    destroy() {
      cancelAnimationFrame(frame)
      observer.disconnect()
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('pointercancel', onUp)
      canvas.removeEventListener('wheel', onWheel)
      clearFlags()
      for (const r of ripples) r.mesh.material.dispose()
      rippleGeo.dispose()
      glowMap.dispose()
      marker.geometry.dispose()
      marker.material.dispose()
      glow.geometry.dispose()
      glow.material.dispose()
      map.dispose()
      globe.geometry.dispose()
      ;(globe.material as THREE.Material).dispose()
      halo.geometry.dispose()
      ;(halo.material as THREE.Material).dispose()
      renderer.dispose()
      canvas.remove()
    },
  }
  applyRotation()
  return handle
}
