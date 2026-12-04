// Cảnh 3D của trò "Quả địa cầu tìm cờ", vẽ bằng three.js. File này (cùng three.js và hình các nước
// trong world.json) chỉ được tải khi mở trò.
//
// - Bề mặt quả cầu là một ảnh bản đồ (phép chiếu trụ đều) vẽ lên canvas từ world.json: biển xanh,
//   mỗi nước một màu nhạt, đường biên trắng. Nước quá nhỏ (không còn hình sau khi rút gọn) vẽ thành chấm.
// - Bé kéo một ngón để xoay quả cầu (có quán tính), không phóng to. Trục nghiêng bị giới hạn để
//   quả cầu không bị lật ngược.
// - Cờ cắm trên quả cầu là sprite (luôn quay mặt về phía bé), cắm ở điểm đặt nhãn của nước.
// - Chạm (không kéo) thì báo cho React: lá cờ được chạm (nếu có) và điểm trên quả cầu.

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
  /** Vòng sáng nhấp nháy ở một điểm (gợi ý). */
  pulse: (place: Place | null) => void
  /** Chỗ chạm có trúng nước `code` không: nằm trong hình nước đó, hoặc đủ gần điểm nhãn trên màn hình. */
  hits: (code: string, label: Place, tap: TapInfo) => boolean
  /** Vị trí trên khung (điểm ảnh CSS) của một điểm trên quả cầu; null nếu đang ở mặt sau. */
  screenOf: (place: Place) => { x: number; y: number } | null
  /** Có cho phép tự xoay chậm khi bé không chạm không. */
  setIdleSpin: (on: boolean) => void
  destroy: () => void
}

const RADIUS = 1
const CAMERA_Z = 3.4
const FIT_MARGIN = 1.16 // chừa chỗ quanh quả cầu cho cờ cắm ở mép
const MAX_TILT = 1.15 // rad, khoảng 66°
const TAP_MOVE = 10 // điểm ảnh: di chuyển ít hơn chừng này thì coi là chạm
const NEAR_PX = 30 // chạm cách điểm nhãn chừng này điểm ảnh vẫn tính là trúng (nước nhỏ)
const IDLE_MS = 5000
const OCEAN = '#5ec5f2'
const OCEAN_DEEP = '#3aa6dd'
const OTHER_LAND = '#eef3e6'
const BORDER = 'rgba(255,255,255,0.9)'
const PALETTE = ['#ffd27f', '#a5d6a7', '#f8bbd0', '#ffe082', '#b39ddb', '#80cbc4', '#ffab91', '#c5e1a5', '#90caf9', '#fff59d']

const DEG = Math.PI / 180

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
function drawMap(width: number, labels: Record<string, number[]>): HTMLCanvasElement {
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
  for (const [code, polys] of SHAPES) {
    path(polys)
    ctx.fillStyle = code ? colorOf(code) : OTHER_LAND
    ctx.fill('evenodd')
    ctx.stroke()
    if (code) drawn.add(code)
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
  return canvas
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
  const map = new THREE.CanvasTexture(drawMap(maxTex >= 4096 ? 4096 : 2048, labels))
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy())
  const globe = new THREE.Mesh(new THREE.SphereGeometry(RADIUS, 96, 64), new THREE.MeshLambertMaterial({ map }))
  group.add(globe)

  // Quầng sáng nhẹ quanh quả cầu.
  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(RADIUS * 1.03, 64, 32),
    new THREE.MeshBasicMaterial({ color: 0x9fdcff, transparent: true, opacity: 0.08, side: THREE.BackSide }),
  )
  scene.add(halo)

  // Vòng gợi ý (nằm sát mặt cầu).
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.06, 0.11, 48),
    new THREE.MeshBasicMaterial({ color: 0xffeb3b, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }),
  )
  ring.visible = false
  group.add(ring)

  let yaw = 0
  let tilt = 0.25
  let vYaw = 0
  let vTilt = 0
  let tween: null | { from: [number, number]; to: [number, number]; start: number; ms: number } = null
  let flags: FlagSprite[] = []
  let idleSpin = false
  let lastTouch = performance.now()
  let pulseStart = 0

  const applyRotation = () => group.rotation.set(tilt, yaw, 0, 'XYZ')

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
    camera.position.z = (RADIUS * FIT_MARGIN) / Math.sin(Math.min(halfV, halfH))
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
    const flag = flagHit ? (flags.find((f) => f.sprite === flagHit.object)?.code ?? null) : null
    onTap({ flag, place, x, y })
  }

  const onDown = (e: PointerEvent) => {
    if (drag) return
    canvas.setPointerCapture(e.pointerId)
    const r = canvas.getBoundingClientRect()
    const x = e.clientX - r.left
    const y = e.clientY - r.top
    drag = { id: e.pointerId, x, y, startX: x, startY: y, moved: false, t: performance.now() }
    vYaw = 0
    vTilt = 0
    tween = null
    lastTouch = performance.now()
  }

  const onMove = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return
    const r = canvas.getBoundingClientRect()
    const x = e.clientX - r.left
    const y = e.clientY - r.top
    if (!drag.moved && Math.hypot(x - drag.startX, y - drag.startY) < TAP_MOVE) return
    drag.moved = true
    const k = radPerPixel()
    const dYaw = (x - drag.x) * k
    const dTilt = (y - drag.y) * k
    const now = performance.now()
    const dt = Math.max(1, now - drag.t)
    yaw += dYaw
    tilt = Math.max(-MAX_TILT, Math.min(MAX_TILT, tilt + dTilt))
    vYaw = (dYaw / dt) * 16
    vTilt = (dTilt / dt) * 16
    drag.x = x
    drag.y = y
    drag.t = now
    lastTouch = now
  }

  const onUp = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return
    if (!drag.moved) tapAt(drag.startX, drag.startY)
    if (performance.now() - drag.t > 80) {
      vYaw = 0
      vTilt = 0
    }
    drag = null
    lastTouch = performance.now()
  }

  canvas.addEventListener('pointerdown', onDown)
  canvas.addEventListener('pointermove', onMove)
  canvas.addEventListener('pointerup', onUp)
  canvas.addEventListener('pointercancel', onUp)

  // ---------- Vòng lặp vẽ ----------
  const FLAG_W = 0.3
  const flagScale = (s: number) => new THREE.Vector3(FLAG_W * s, FLAG_W * (300 / 256) * s, 1)
  let frame = 0
  const tmp = new THREE.Vector3()
  const tick = (now: number) => {
    frame = requestAnimationFrame(tick)
    if (tween) {
      const p = Math.min(1, (now - tween.start) / tween.ms)
      const e = p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2
      yaw = tween.from[0] + (tween.to[0] - tween.from[0]) * e
      tilt = tween.from[1] + (tween.to[1] - tween.from[1]) * e
      if (p >= 1) tween = null
    } else if (!drag) {
      yaw += vYaw
      tilt = Math.max(-MAX_TILT, Math.min(MAX_TILT, tilt + vTilt))
      vYaw *= 0.94
      vTilt *= 0.94
      if (Math.abs(vYaw) < 1e-5) vYaw = 0
      if (Math.abs(vTilt) < 1e-5) vTilt = 0
      if (idleSpin && now - lastTouch > IDLE_MS && vYaw === 0) yaw += 0.0025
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

    if (ring.visible) {
      const t = ((now - pulseStart) / 900) % 1
      ring.scale.setScalar(1 + t * 1.6)
      ;(ring.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - t)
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

  const handle: GlobeHandle = {
    setFlags(list) {
      clearFlags()
      for (const item of list) {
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
    },
    focus(place, ms = 900) {
      const v = toVector(place)
      let to = -Math.atan2(v.x, v.z)
      // Xoay theo đường ngắn nhất.
      while (to - yaw > Math.PI) to -= Math.PI * 2
      while (to - yaw < -Math.PI) to += Math.PI * 2
      const toTilt = Math.max(-MAX_TILT, Math.min(MAX_TILT, place.lat * DEG))
      vYaw = 0
      vTilt = 0
      tween = { from: [yaw, tilt], to: [to, toTilt], start: performance.now(), ms }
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
    pulse(place) {
      if (!place) {
        ring.visible = false
        return
      }
      const v = toVector(place, RADIUS * 1.003)
      ring.position.copy(v)
      ring.lookAt(v.clone().multiplyScalar(2))
      ring.visible = true
      pulseStart = performance.now()
    },
    hits(code, label, tap) {
      if (tap.place && inCountry(code, tap.place)) return true
      const at = handle.screenOf(label)
      return !!at && Math.hypot(at.x - tap.x, at.y - tap.y) <= NEAR_PX
    },
    screenOf(place) {
      group.updateMatrixWorld()
      const at = group.localToWorld(toVector(place))
      if (at.clone().sub(camera.position).dot(at) >= 0) return null // mặt sau quả cầu
      const p = at.project(camera)
      return { x: ((p.x + 1) / 2) * width, y: ((1 - p.y) / 2) * height }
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
      clearFlags()
      map.dispose()
      globe.geometry.dispose()
      ;(globe.material as THREE.Material).dispose()
      halo.geometry.dispose()
      ;(halo.material as THREE.Material).dispose()
      ring.geometry.dispose()
      ;(ring.material as THREE.Material).dispose()
      renderer.dispose()
      canvas.remove()
    },
  }
  applyRotation()
  return handle
}
