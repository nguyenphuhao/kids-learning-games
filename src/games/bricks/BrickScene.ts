// Cảnh 3D của trò "Lắp gạch 3D", vẽ bằng three.js. File này (cùng three.js) chỉ được tải khi mở trò.
//
// - Bàn nền xanh lá có núm (GRID × GRID) đặt trên mặt bàn, nhìn chếch từ trên xuống. Gạch nhựa bóng có núm,
//   bo cạnh nhẹ; gạch dốc và gạch tròn có hình riêng.
// - Lắp: bé chạm (hoặc chạm rồi kéo) lên bàn nền hay lên gạch; gạch mờ (gạch "bóng ma") hiện ở chỗ sẽ lắp,
//   bám theo lưới núm, rơi xuống tới mặt cao nhất bên dưới; thả tay thì gạch rơi vào chỗ (nảy nhẹ).
//   Chạm vào mặt bên của gạch thì lắp vào ô bên cạnh.
// - Tô màu / Gỡ: chạm vào một viên gạch để đổi màu / gỡ nó ra.
// - Xem: kéo chỗ trống (bầu trời) hoặc kéo hai ngón để xoay; chụm / mở hai ngón (máy tính: lăn chuột) để
//   phóng to, thu nhỏ; chuột phải để xoay. Có thêm nút xoay, phóng to ở giao diện (BrickGame.tsx).
// Danh sách gạch do React giữ; cảnh chỉ vẽ lại theo danh sách đó.

import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { DEFAULT_GRID, PLATE_H, brickType, footprint, heightMap, placeAt, type Brick, type BrickType } from './bricks'

export type Tool = 'place' | 'paint' | 'erase' | 'move'
export type Insets = { top: number; bottom: number; left: number; right: number }

export type SceneEvents = {
  /** Bé thả tay ở chỗ lắp được: viên gạch mới (chưa có id). */
  onPlace: (brick: Omit<Brick, 'id'>) => void
  onPaint: (id: number) => void
  onErase: (id: number) => void
  /** Công cụ Di chuyển: viên gạch `id` được kéo sang chỗ mới, hoặc chạm nhanh để xoay 90° tại chỗ. */
  onMove: (id: number, next: Omit<Brick, 'id' | 'color'>) => void
}

export type BrickHandle = {
  setBricks: (bricks: Brick[]) => void
  /** Cỡ bàn nền (số núm mỗi cạnh). Gọi trước setBricks khi đổi cỡ. */
  setGrid: (grid: number) => void
  /** Gạch mẫu hiện mờ trên bàn (`pulse`: nhấp nháy, dùng cho chế độ Từng bước). */
  setGuides: (guides: Omit<Brick, 'id'>[], pulse: boolean) => void
  /** Ảnh PNG nhỏ (nền trong suốt) của một mô hình, dùng cho ảnh mẫu. */
  picture: (bricks: Omit<Brick, 'id'>[], grid: number, size?: number) => string
  /** Hình từng viên gạch cho khay (mỗi viên một ảnh, nền trong suốt). */
  icons: (list: Pick<Brick, 'type' | 'rot' | 'color'>[], size?: number) => string[]
  /** Công cụ đang dùng và viên gạch sẽ lắp (loại, hướng xoay, màu). */
  setTool: (tool: Tool, typeId: string, rot: number, color: string) => void
  setInsets: (insets: Insets) => void
  /** Xoay góc nhìn (+1 / -1 là 45°). */
  turn: (dir: number) => void
  /** Phóng to (+1) / thu nhỏ (-1). */
  zoom: (dir: number) => void
  /** Xoay một vòng quanh công trình. */
  spin: () => void
  /** Ảnh PNG 1024 × 1024 (nền trong suốt) của công trình. */
  snapshot: () => string
  /** Kéo viên gạch từ khay: gạch bóng ma theo ngón tay (toạ độ màn hình); `drop` thả xuống, null để huỷ. */
  dragFromTray: (x: number, y: number) => void
  dropFromTray: (x: number, y: number) => void
  cancelTrayDrag: () => void
  /** Đang cầm một viên gạch (công cụ Di chuyển) thì xoay nó 90° và trả về true. */
  rotateCarried: () => boolean
  /** Bản dev: điểm trên màn hình (điểm ảnh CSS) của tâm mặt trên một ô bàn nền ở tầng y (tấm). */
  screenOf: (cx: number, cz: number, y: number) => { x: number; y: number }
  destroy: () => void
}

const FOV = 40
const STUD_R = 0.3
const STUD_H = 0.18
const GAP = 0.04 // khe nhỏ giữa hai viên gạch cạnh nhau
const TAP_MOVE = 10
const BASE_H = 0.32

type Tween = { start: number; dur: number; step: (k: number) => void; done?: () => void }

const easeOutBounce = (k: number) => {
  const n = 7.5625
  const d = 2.75
  if (k < 1 / d) return n * k * k
  if (k < 2 / d) return n * (k -= 1.5 / d) * k + 0.75
  if (k < 2.5 / d) return n * (k -= 2.25 / d) * k + 0.9375
  return n * (k -= 2.625 / d) * k + 0.984375
}
const easeInOut = (k: number) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2)

/** Chỉ giữ vị trí và pháp tuyến, bỏ chỉ số đỉnh, để gộp nhiều hình thành một. */
function clean(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const out = g.index ? g.toNonIndexed() : g
  for (const name of Object.keys(out.attributes)) if (name !== 'position' && name !== 'normal') out.deleteAttribute(name)
  return out
}

function studsAt(cells: [number, number][], top: number): THREE.BufferGeometry[] {
  return cells.map(([x, z]) => {
    const s = new THREE.CylinderGeometry(STUD_R, STUD_R, STUD_H, 18)
    s.translate(x, top + STUD_H / 2, z)
    return clean(s)
  })
}

/** Hộp bo góc, đáy đặt ở y0. */
function box(w: number, h: number, d: number, x = 0, y0 = 0, z = 0): THREE.BufferGeometry {
  const g = new RoundedBoxGeometry(w, h, d, 2, Math.min(0.04, w / 3, h / 3, d / 3))
  g.translate(x, y0 + h / 2, z)
  return clean(g)
}

/** Đùn một hình vẽ trong mặt phẳng (x, y) theo trục z, đặt giữa theo z. */
function extrudeXY(shape: THREE.Shape, depth: number): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 20 })
  g.translate(0, 0, -depth / 2)
  g.computeVertexNormals()
  return clean(g)
}

/**
 * Đùn một mặt cắt dọc (trục z, y) theo trục x, đặt giữa theo x. Mặt cắt cho bằng toạ độ z thật:
 * z âm là phía sau, z dương là phía trước.
 */
function extrudeZY(points: [number, number][], width: number): THREE.BufferGeometry {
  // Vẽ trong mặt phẳng (−z, y) rồi xoay quanh trục y để đùn theo trục x.
  const shape = new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(-z, y)))
  const g = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false })
  g.rotateY(Math.PI / 2)
  g.translate(-width / 2, 0, 0)
  g.computeVertexNormals()
  return clean(g)
}

/** Trụ tròn nằm ngang theo trục x, tâm ở độ cao y. */
function cylinderX(r: number, length: number, y: number, segments = 28): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, length, segments)
  g.rotateZ(Math.PI / 2)
  g.translate(0, y, 0)
  return clean(g)
}

/** Hình một loại gạch (chưa xoay), gốc ở giữa đáy. */
function brickGeometry(t: BrickType): THREE.BufferGeometry {
  const hh = t.h * PLATE_H - 0.02
  const w = t.w - GAP
  const d = t.d - GAP
  const cells: [number, number][] = []
  for (let i = 0; i < t.w; i++) for (let j = 0; j < t.d; j++) cells.push([i - t.w / 2 + 0.5, j - t.d / 2 + 0.5])
  const parts: THREE.BufferGeometry[] = []
  switch (t.kind) {
    case 'round': {
      const c = new THREE.CylinderGeometry(Math.min(t.w, t.d) / 2 - 0.03, Math.min(t.w, t.d) / 2 - 0.03, hh, 36)
      c.translate(0, hh / 2, 0)
      parts.push(clean(c), ...studsAt(cells, hh))
      break
    }
    case 'cone': {
      const c = new THREE.CylinderGeometry(0.24, 0.47, hh, 28)
      c.translate(0, hh / 2, 0)
      const s = new THREE.CylinderGeometry(0.17, 0.17, STUD_H, 16)
      s.translate(0, hh + STUD_H / 2, 0)
      parts.push(clean(c), clean(s))
      break
    }
    case 'slope': {
      // Mặt dốc quay về phía +z; hàng núm phía sau (z âm) giữ nguyên chiều cao.
      parts.push(
        extrudeZY([[-d / 2, 0], [d / 2, 0], [d / 2, PLATE_H], [-d / 2 + 1, hh], [-d / 2, hh]], w),
        ...studsAt(cells.filter(([, z]) => z < -t.d / 2 + 1), hh),
      )
      break
    }
    case 'slopeInv': {
      // Dốc ngược: mặt trên phẳng đủ núm, mặt dốc ở dưới, chân chỉ chạm hàng sau.
      parts.push(
        extrudeZY([[-d / 2, 0], [-d / 2 + 1, 0], [d / 2, hh - PLATE_H], [d / 2, hh], [-d / 2, hh]], w),
        ...studsAt(cells, hh),
      )
      break
    }
    case 'peak': {
      // Mái nhọn: sống mái chạy theo trục x, hai mặt dốc xuống phía trước và phía sau.
      parts.push(extrudeZY([[-d / 2, 0], [d / 2, 0], [d / 2, PLATE_H], [0, hh], [-d / 2, PLATE_H]], w))
      break
    }
    case 'arch': {
      // Vòm: chân rộng 1 núm ở hai đầu, lỗ vòm hình bầu dục ở giữa, phía trên dày 1 tấm.
      const a = (t.w - 2) / 2 + GAP / 2
      const ry = hh - PLATE_H
      const shape = new THREE.Shape()
      shape.moveTo(-w / 2, 0)
      shape.lineTo(-a, 0)
      for (let i = 0; i <= 24; i++) {
        const th = Math.PI - (i / 24) * Math.PI
        shape.lineTo(a * Math.cos(th), ry * Math.sin(th))
      }
      shape.lineTo(w / 2, 0)
      shape.lineTo(w / 2, hh)
      shape.lineTo(-w / 2, hh)
      shape.closePath()
      parts.push(extrudeXY(shape, d), ...studsAt(cells, hh))
      break
    }
    case 'window': {
      // Khung cửa sổ hai ô kính (để trống), song cửa ở giữa.
      const f = 0.14
      const shape = new THREE.Shape([
        new THREE.Vector2(-w / 2, 0),
        new THREE.Vector2(w / 2, 0),
        new THREE.Vector2(w / 2, hh),
        new THREE.Vector2(-w / 2, hh),
      ])
      for (const side of [-1, 1]) {
        const x0 = side < 0 ? -w / 2 + f : 0.05
        const x1 = side < 0 ? -0.05 : w / 2 - f
        shape.holes.push(
          new THREE.Path([new THREE.Vector2(x0, f), new THREE.Vector2(x1, f), new THREE.Vector2(x1, hh - f), new THREE.Vector2(x0, hh - f)]),
        )
      }
      parts.push(extrudeXY(shape, d * 0.6), box(w, 0.06, d, 0, hh - 0.06), ...studsAt(cells, hh))
      break
    }
    case 'fence': {
      // Hàng rào: đế mỏng, cọc ở mỗi núm, hai thanh ngang. Không có núm trên đỉnh.
      parts.push(box(w, PLATE_H - 0.02, d, 0, 0))
      for (const [x] of cells) parts.push(box(0.18, hh - PLATE_H, 0.18, x, PLATE_H - 0.02))
      parts.push(box(w, 0.14, 0.12, 0, PLATE_H + 0.35), box(w, 0.14, 0.12, 0, hh - 0.16))
      break
    }
    case 'wheel': {
      // Bánh xe dựng đứng, trục quay theo x; lốp to, moay-ơ nhô ra hai bên.
      const r = t.d / 2 - 0.03
      parts.push(cylinderX(r, w * 0.9, r + 0.01, 40), cylinderX(r * 0.45, w, r + 0.01, 24), cylinderX(0.12, w + 0.12, r + 0.01, 12))
      break
    }
    case 'bar': {
      parts.push(cylinderX(hh / 2 - 0.02, w, hh / 2), cylinderX(hh / 2 + 0.03, 0.2, hh / 2).translate(w / 2 - 0.1, 0, 0))
      break
    }
    case 'rotor': {
      // Cánh quạt chữ thập: trục ở giữa, hai cánh dài bắt chéo.
      const hub = new THREE.CylinderGeometry(0.4, 0.45, hh, 24)
      hub.translate(0, hh / 2, 0)
      parts.push(clean(hub), box(w, 0.1, 0.5, 0, hh * 0.45), box(0.5, 0.1, d, 0, hh * 0.45 + 0.1), ...studsAt([[0, 0]], hh))
      break
    }
    case 'tile':
      parts.push(box(w, hh, d))
      break
    default:
      parts.push(box(w, hh, d), ...studsAt(cells, hh))
  }
  const merged = mergeGeometries(parts)!
  parts.forEach((p) => p.dispose())
  return merged
}

/** Toạ độ cảnh của tâm chân gạch. */
function brickCentre(b: Pick<Brick, 'type' | 'x' | 'z' | 'y' | 'rot'>, grid: number): THREE.Vector3 {
  const [w, d] = footprint(brickType(b.type), b.rot)
  return new THREE.Vector3(b.x + w / 2 - grid / 2, b.y * PLATE_H, b.z + d / 2 - grid / 2)
}

export function createBrickScene(host: HTMLElement, events: SceneEvents): BrickHandle {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  const canvas = renderer.domElement
  canvas.className = 'bk-canvas'
  host.appendChild(canvas)

  const scene = new THREE.Scene()
  const pmrem = new THREE.PMREMGenerator(renderer)
  const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  scene.environment = envTexture
  scene.environmentIntensity = 0.5

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 200)
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9fb7d6, 0.7))
  const sun = new THREE.DirectionalLight(0xffffff, 1.7)
  sun.position.set(-8, 16, 10)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  const sc = sun.shadow.camera
  sc.near = 1
  sc.far = 120
  sun.shadow.bias = -0.0008
  sun.shadow.normalBias = 0.03
  scene.add(sun)

  // ---------- Mặt bàn và bàn nền có núm ----------
  let grid = DEFAULT_GRID
  const table = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: '#f3e3c3', roughness: 0.8 }))
  table.position.y = -BASE_H - 0.2
  table.receiveShadow = true
  scene.add(table)
  const baseplate = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: '#3fa34d', roughness: 0.45 }))
  baseplate.receiveShadow = true
  scene.add(baseplate)

  function buildBase() {
    table.geometry.dispose()
    table.geometry = new THREE.CylinderGeometry(grid * 0.95, grid * 0.95, 0.4, 64)
    const cells: [number, number][] = []
    for (let i = 0; i < grid; i++) for (let j = 0; j < grid; j++) cells.push([i - grid / 2 + 0.5, j - grid / 2 + 0.5])
    const box = clean(new RoundedBoxGeometry(grid, BASE_H, grid, 2, 0.08))
    box.translate(0, -BASE_H / 2, 0)
    const parts = [box, ...studsAt(cells, 0)]
    baseplate.geometry.dispose()
    baseplate.geometry = mergeGeometries(parts)!
    parts.forEach((p) => p.dispose())
    const half = grid * 0.8
    sc.left = sc.bottom = -half
    sc.right = sc.top = half
    sc.updateProjectionMatrix()
    sun.position.set(-grid / 2, grid, grid * 0.62)
  }
  buildBase()

  // ---------- Gạch ----------
  const geometries = new Map<string, THREE.BufferGeometry>()
  const materials = new Map<string, THREE.MeshStandardMaterial>()
  const geometryOf = (id: string) => {
    let g = geometries.get(id)
    if (!g) {
      g = brickGeometry(brickType(id))
      geometries.set(id, g)
    }
    return g
  }
  const materialOf = (color: string) => {
    let m = materials.get(color)
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color, roughness: 0.3, metalness: 0 })
      materials.set(color, m)
    }
    return m
  }

  const group = new THREE.Group()
  scene.add(group)
  const meshes = new Map<number, THREE.Mesh>()
  let bricks: Brick[] = []
  let top = heightMap([], grid)

  let tweens: Tween[] = []
  const animate = (dur: number, step: (k: number) => void, done?: () => void) => tweens.push({ start: performance.now(), dur, step, done })

  function setBricks(next: Brick[]) {
    const keep = new Set(next.map((b) => b.id))
    for (const [id, mesh] of meshes) {
      if (keep.has(id)) continue
      group.remove(mesh)
      meshes.delete(id)
    }
    for (const b of next) {
      let mesh = meshes.get(b.id)
      const centre = brickCentre(b, grid)
      if (!mesh) {
        mesh = new THREE.Mesh(geometryOf(b.type), materialOf(b.color))
        mesh.castShadow = true
        mesh.receiveShadow = true
        mesh.userData.id = b.id
        group.add(mesh)
        meshes.set(b.id, mesh)
        // Gạch mới rơi xuống chỗ và nảy nhẹ (lúc mở trò thì hiện ngay).
        if (bricks.length || next.length === 1) {
          const m = mesh
          const y = centre.y
          animate(320, (k) => (m.position.y = y + (1 - easeOutBounce(k)) * 1.4))
        }
      }
      mesh.material = materialOf(b.color)
      mesh.rotation.y = (-b.rot * Math.PI) / 2
      mesh.position.copy(centre)
    }
    bricks = next
    top = heightMap(next, grid)
    refreshGhost()
  }

  // ---------- Gạch mẫu (mờ) ----------
  const guideGroup = new THREE.Group()
  scene.add(guideGroup)
  const guideMats = new Map<string, THREE.MeshStandardMaterial>()
  let pulse = false
  function setGuides(list: Omit<Brick, 'id'>[], pulsing: boolean) {
    pulse = pulsing
    guideGroup.clear()
    for (const b of list) {
      let m = guideMats.get(b.color)
      if (!m) {
        m = new THREE.MeshStandardMaterial({ color: b.color, transparent: true, opacity: 0.38, roughness: 0.3, depthWrite: false })
        guideMats.set(b.color, m)
      }
      const mesh = new THREE.Mesh(geometryOf(b.type), m)
      mesh.position.copy(brickCentre(b, grid)).add(new THREE.Vector3(0, 0.01, 0))
      mesh.rotation.y = (-b.rot * Math.PI) / 2
      mesh.renderOrder = 1
      // Chạm vào gạch mẫu (kể cả gạch treo lơ lửng) thì lắp vào đúng chỗ của nó: ô giữa chân gạch, như placeAt tính.
      const [w, d] = footprint(brickType(b.type), b.rot)
      mesh.userData.cell = [b.x + Math.floor((w - 1) / 2), b.z + Math.floor((d - 1) / 2)]
      guideGroup.add(mesh)
    }
    if (!pulsing) guideMats.forEach((m) => (m.opacity = 0.38))
  }

  // ---------- Gạch bóng ma (chỗ sẽ lắp) ----------
  let tool: Tool = 'place'
  let typeId = '2x2'
  let rot = 0
  let color = '#e3000b'
  const ghostMat = new THREE.MeshStandardMaterial({ color, transparent: true, opacity: 0.55, roughness: 0.3, depthWrite: false })
  const ghost = new THREE.Mesh(geometryOf(typeId), ghostMat)
  ghost.visible = false
  ghost.renderOrder = 2
  scene.add(ghost)
  let ghostCell: [number, number] | null = null
  let ghostBrick: Omit<Brick, 'id' | 'color'> | null = null

  // Công cụ Di chuyển: viên đang cầm (ẩn khỏi bàn, gạch bóng ma theo ngón tay).
  let carry: { brick: Brick; rot: number; top: Int16Array } | null = null

  function refreshGhost() {
    const kind = carry ? carry.brick.type : typeId
    const r = carry ? carry.rot : rot
    ghost.geometry = geometryOf(kind)
    ghostMat.color.set(carry ? carry.brick.color : color)
    ghostBrick =
      (tool === 'place' || carry) && ghostCell ? placeAt(carry ? carry.top : top, grid, kind, r, ghostCell[0], ghostCell[1]) : null
    ghost.visible = !!ghostBrick
    if (ghostBrick) {
      ghost.position.copy(brickCentre(ghostBrick, grid)).add(new THREE.Vector3(0, 0.02, 0))
      ghost.rotation.y = (-r * Math.PI) / 2
    }
  }

  function startCarry(id: number) {
    const brick = bricks.find((b) => b.id === id)
    if (!brick) return
    carry = { brick, rot: brick.rot, top: heightMap(bricks.filter((b) => b.id !== id), grid) }
  }

  function endCarry() {
    if (carry) {
      const mesh = meshes.get(carry.brick.id)
      if (mesh) mesh.visible = true
    }
    carry = null
  }

  // ---------- Máy quay ----------
  let width = 1
  let height = 1
  let insets: Insets = { top: 0, bottom: 0, left: 0, right: 0 }
  let yaw = 0.6
  let pitch = 0.75
  let zoomK = 1
  const target = new THREE.Vector3(0, 1, 0)

  const ring = new THREE.Vector3()

  function aim(dist: number) {
    camera.position.set(
      target.x + Math.sin(yaw) * Math.cos(pitch) * dist,
      target.y + Math.sin(pitch) * dist,
      target.z + Math.cos(yaw) * Math.cos(pitch) * dist,
    )
    camera.lookAt(target)
    // Dời tâm khung hình vào giữa phần không bị các nút che.
    camera.setViewOffset(width, height, -(insets.left - insets.right) / 2, -(insets.top - insets.bottom) / 2, width, height)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }

  /**
   * Khoảng cách máy quay để bàn nền nằm vừa phần màn hình còn trống: đo vòng tròn bao quanh bàn nền (không đổi khi
   * xoay góc nhìn) chiếu lên màn hình, rồi chỉnh khoảng cách vài lần cho vòng tròn vừa khít vùng trống.
   */
  function fitDistance() {
    const pad = 10
    const left = insets.left + pad
    const right = width - insets.right - pad
    const top = insets.top + pad
    const bottom = height - insets.bottom - pad
    const halfW = Math.max(60, (right - left) / 2)
    const halfH = Math.max(60, (bottom - top) / 2)
    const cx = (left + right) / 2
    const cy = (top + bottom) / 2
    const radius = (grid / 2) * Math.SQRT2
    let dist = grid * 2
    for (let pass = 0; pass < 5; pass++) {
      aim(dist)
      let need = 0
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2
        ring.set(Math.cos(a) * radius, 0, Math.sin(a) * radius).project(camera)
        const x = ((ring.x + 1) / 2) * width
        const y = ((1 - ring.y) / 2) * height
        need = Math.max(need, Math.abs(x - cx) / halfW, Math.abs(y - cy) / halfH)
      }
      dist *= need
    }
    return dist
  }

  function placeCamera() {
    camera.aspect = width / height
    aim(fitDistance() * zoomK)
  }

  function resize() {
    width = host.clientWidth || 1
    height = host.clientHeight || 1
    renderer.setSize(width, height, false)
    placeCamera()
  }

  // ---------- Chạm ----------
  const raycaster = new THREE.Raycaster()
  const ndc = new THREE.Vector2()
  const pointers = new Map<number, { x: number; y: number }>()
  type Gesture = 'none' | 'place' | 'brick' | 'orbit' | 'pinch' | 'carry'
  let gesture: Gesture = 'none'
  let downX = 0
  let downY = 0
  let moved = false
  let tappedId: number | null = null
  let pinchDist = 0
  let pinchMid = { x: 0, y: 0 }

  type Hit = { cell: [number, number] | null; brickId: number | null }

  function hitAt(x: number, y: number): Hit | null {
    const rect = canvas.getBoundingClientRect()
    ndc.set(((x - rect.left) / rect.width) * 2 - 1, -((y - rect.top) / rect.height) * 2 + 1)
    raycaster.setFromCamera(ndc, camera)
    // Từng bước (gạch mẫu nhấp nháy): chạm trúng gạch mẫu, kể cả phần bị gạch khác che, là lắp vào chỗ đó.
    if (pulse && tool === 'place') {
      const g = raycaster.intersectObjects(guideGroup.children, false)[0]
      if (g) return { cell: g.object.userData.cell as [number, number], brickId: null }
    }
    const targets: THREE.Object3D[] = [baseplate, ...[...meshes.values()].filter((m) => m.userData.id !== carry?.brick.id)]
    if (tool === 'place') targets.push(...guideGroup.children)
    const hit = raycaster.intersectObjects(targets, false)[0]
    if (!hit) return null
    if (hit.object.parent === guideGroup) return { cell: hit.object.userData.cell as [number, number], brickId: null }
    const p = hit.point
    const id = hit.object === baseplate ? null : (hit.object.userData.id as number)
    let q = p.clone()
    if (id !== null && hit.face) {
      const b = bricks.find((x) => x.id === id)
      const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld)
      const onTop = b ? p.y > (b.y + brickType(b.type).h) * PLATE_H - 0.06 : false
      // Chạm mặt bên: lắp vào ô bên cạnh.
      if (!onTop && Math.abs(n.y) < 0.5) q = p.clone().addScaledVector(n.setY(0).normalize(), 0.5)
    }
    const cx = Math.floor(q.x + grid / 2)
    const cz = Math.floor(q.z + grid / 2)
    const inside = cx >= 0 && cz >= 0 && cx < grid && cz < grid
    return { cell: inside ? [cx, cz] : null, brickId: id }
  }

  function aimGhost(x: number, y: number) {
    const hit = hitAt(x, y)
    ghostCell = hit?.cell ?? null
    refreshGhost()
  }

  function onDown(e: PointerEvent) {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    canvas.setPointerCapture(e.pointerId)
    if (pointers.size === 2) {
      // Hai ngón: phóng to / xoay xem, bỏ thao tác một ngón đang dở.
      gesture = 'pinch'
      ghostCell = null
      endCarry()
      refreshGhost()
      const [a, b] = [...pointers.values()]
      pinchDist = Math.hypot(a.x - b.x, a.y - b.y)
      pinchMid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      return
    }
    if (pointers.size > 2) return
    downX = e.clientX
    downY = e.clientY
    moved = false
    if (e.button === 2) {
      gesture = 'orbit'
      return
    }
    const hit = hitAt(e.clientX, e.clientY)
    if (!hit) gesture = 'orbit'
    else if (tool === 'place') {
      gesture = 'place'
      aimGhost(e.clientX, e.clientY)
    } else if (tool === 'move' && hit.brickId !== null) {
      gesture = 'carry'
      tappedId = hit.brickId
      startCarry(hit.brickId)
    } else if (hit.brickId !== null) {
      gesture = 'brick'
      tappedId = hit.brickId
    } else gesture = 'orbit'
  }

  function onMove(e: PointerEvent) {
    const prev = pointers.get(e.pointerId)
    if (!prev) {
      // Chuột di chuyển không bấm: hiện gạch bóng ma ở chỗ con trỏ.
      if (e.pointerType === 'mouse' && tool === 'place' && gesture === 'none') aimGhost(e.clientX, e.clientY)
      return
    }
    const dx = e.clientX - prev.x
    const dy = e.clientY - prev.y
    prev.x = e.clientX
    prev.y = e.clientY
    if (!moved && Math.hypot(e.clientX - downX, e.clientY - downY) > TAP_MOVE) moved = true
    if (gesture === 'pinch' && pointers.size === 2) {
      const [a, b] = [...pointers.values()]
      const dist = Math.hypot(a.x - b.x, a.y - b.y)
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      if (pinchDist > 0) zoomK = THREE.MathUtils.clamp(zoomK * (pinchDist / dist), 0.35, 1.6)
      yaw -= (mid.x - pinchMid.x) * 0.008
      pitch = THREE.MathUtils.clamp(pitch + (mid.y - pinchMid.y) * 0.006, 0.12, 1.4)
      pinchDist = dist
      pinchMid = mid
      placeCamera()
    } else if (gesture === 'orbit') {
      yaw -= dx * 0.008
      pitch = THREE.MathUtils.clamp(pitch + dy * 0.006, 0.12, 1.4)
      placeCamera()
    } else if (gesture === 'place') aimGhost(e.clientX, e.clientY)
    else if (gesture === 'carry' && carry && moved) {
      // Nhấc viên gạch khỏi bàn, gạch bóng ma đi theo ngón tay.
      const mesh = meshes.get(carry.brick.id)
      if (mesh) mesh.visible = false
      aimGhost(e.clientX, e.clientY)
    }
  }

  function onUp(e: PointerEvent) {
    if (!pointers.has(e.pointerId)) return
    pointers.delete(e.pointerId)
    if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId)
    if (e.type === 'pointerup') {
      if (gesture === 'place' && pointers.size === 0 && ghostBrick) events.onPlace({ ...ghostBrick, color })
      if (gesture === 'carry' && carry && pointers.size === 0) {
        const c = carry
        if (moved) {
          if (ghostBrick) events.onMove(c.brick.id, ghostBrick)
        } else {
          // Chạm nhanh: xoay 90° quanh ô giữa chân gạch.
          const t = brickType(c.brick.type)
          const [w, d] = footprint(t, c.brick.rot)
          const next = placeAt(c.top, grid, c.brick.type, (c.brick.rot + 1) % 4, c.brick.x + Math.floor((w - 1) / 2), c.brick.z + Math.floor((d - 1) / 2))
          if (next) events.onMove(c.brick.id, next)
        }
      }
      if (gesture === 'brick' && !moved && tappedId !== null) {
        const hit = hitAt(e.clientX, e.clientY)
        if (hit?.brickId === tappedId) (tool === 'paint' ? events.onPaint : events.onErase)(tappedId)
      }
    }
    if (pointers.size === 0) {
      gesture = 'none'
      tappedId = null
      endCarry()
      // Màn cảm ứng: ẩn gạch bóng ma sau khi thả tay (chuột thì vẫn bám theo con trỏ).
      if (e.pointerType !== 'mouse') ghostCell = null
      refreshGhost()
    }
  }

  function onWheel(e: WheelEvent) {
    e.preventDefault()
    zoomK = THREE.MathUtils.clamp(zoomK * Math.exp(e.deltaY * 0.0012), 0.35, 1.6)
    placeCamera()
  }

  function onLeave(e: PointerEvent) {
    if (e.pointerType === 'mouse' && pointers.size === 0) {
      ghostCell = null
      refreshGhost()
    }
  }

  const noMenu = (e: Event) => e.preventDefault()
  canvas.addEventListener('pointerdown', onDown)
  canvas.addEventListener('pointermove', onMove)
  canvas.addEventListener('pointerup', onUp)
  canvas.addEventListener('pointercancel', onUp)
  canvas.addEventListener('pointerleave', onLeave)
  canvas.addEventListener('wheel', onWheel, { passive: false })
  canvas.addEventListener('contextmenu', noMenu)

  // ---------- Vòng vẽ ----------
  let raf = 0
  function frame(now: number) {
    raf = requestAnimationFrame(frame)
    const running = tweens
    tweens = []
    const keep: Tween[] = []
    for (const t of running) {
      const k = Math.min(1, (now - t.start) / t.dur)
      t.step(k)
      if (k < 1) keep.push(t)
      else t.done?.()
    }
    tweens = [...keep, ...tweens]
    if (pulse) {
      const o = 0.22 + 0.4 * (0.5 + 0.5 * Math.sin(now / 180))
      guideMats.forEach((m) => (m.opacity = o))
    }
    renderer.render(scene, camera)
  }

  const observer = new ResizeObserver(resize)
  observer.observe(host)
  resize()
  raf = requestAnimationFrame(frame)


  /** Chụp riêng từng nhóm gạch (ẩn mọi thứ khác) từ góc chéo phía trên; trả về ảnh PNG nền trong suốt. */
  function shoot(groups: (Omit<Brick, 'id'> & { centre: THREE.Vector3 })[][], size: number, yawShot: number): string[] {
    const hidden = [group, guideGroup, ghost, baseplate, table].map((o) => [o, o.visible] as const)
    hidden.forEach(([o]) => (o.visible = false))
    const ratio = renderer.getPixelRatio()
    renderer.setPixelRatio(1)
    renderer.setSize(size, size, false)
    const shot = new THREE.PerspectiveCamera(30, 1, 0.1, 200)
    const urls = groups.map((list) => {
      const model = new THREE.Group()
      for (const b of list) {
        const mesh = new THREE.Mesh(geometryOf(b.type), materialOf(b.color))
        mesh.position.copy(b.centre)
        mesh.rotation.y = (-b.rot * Math.PI) / 2
        model.add(mesh)
      }
      scene.add(model)
      const bounds = new THREE.Box3().setFromObject(model)
      const centre = bounds.getCenter(new THREE.Vector3())
      const radius = bounds.getBoundingSphere(new THREE.Sphere()).radius
      const dist = (radius / Math.sin((15 * Math.PI) / 180)) * 1.05
      shot.position
        .copy(centre)
        .add(new THREE.Vector3(Math.sin(yawShot) * Math.cos(0.5), Math.sin(0.5), Math.cos(yawShot) * Math.cos(0.5)).multiplyScalar(dist))
      shot.lookAt(centre)
      renderer.render(scene, shot)
      scene.remove(model)
      return canvas.toDataURL('image/png')
    })
    renderer.setPixelRatio(ratio)
    renderer.setSize(width, height, false)
    hidden.forEach(([o, v]) => (o.visible = v))
    renderer.render(scene, camera)
    return urls
  }

  return {
    setBricks,
    setGrid(next) {
      if (next === grid) return
      grid = next
      buildBase()
      top = heightMap(bricks, grid)
      placeCamera()
    },
    setGuides,
    picture(list, gridOf, size = 320) {
      return shoot([list.map((b) => ({ ...b, centre: brickCentre(b, gridOf) }))], size, 0.6)[0]
    },
    icons(list, size = 96) {
      return shoot(
        list.map((b) => [{ ...b, x: 0, z: 0, y: 0, centre: new THREE.Vector3() }]),
        size,
        0.75,
      )
    },
    dragFromTray(x, y) {
      aimGhost(x, y)
    },
    dropFromTray(x, y) {
      aimGhost(x, y)
      if (ghostBrick) events.onPlace({ ...ghostBrick, color })
      ghostCell = null
      refreshGhost()
    },
    cancelTrayDrag() {
      ghostCell = null
      refreshGhost()
    },
    rotateCarried() {
      if (!carry) return false
      carry.rot = (carry.rot + 1) % 4
      refreshGhost()
      return true
    },
    setTool(t, id, r, c) {
      tool = t
      typeId = id
      rot = r
      color = c
      if (t !== 'place') ghostCell = null
      refreshGhost()
    },
    setInsets(next) {
      insets = next
      placeCamera()
    },
    turn(dir) {
      const y0 = yaw
      animate(350, (k) => {
        yaw = y0 + dir * (Math.PI / 4) * easeInOut(k)
        placeCamera()
      })
    },
    zoom(dir) {
      const z0 = zoomK
      const z1 = THREE.MathUtils.clamp(zoomK * (dir > 0 ? 0.8 : 1.25), 0.35, 1.6)
      animate(250, (k) => {
        zoomK = z0 + (z1 - z0) * easeInOut(k)
        placeCamera()
      })
    },
    spin() {
      const y0 = yaw
      animate(3000, (k) => {
        yaw = y0 + Math.PI * 2 * easeInOut(k)
        placeCamera()
      })
    },
    snapshot() {
      const visible = ghost.visible
      ghost.visible = false
      guideGroup.visible = false
      table.visible = false
      const ratio = renderer.getPixelRatio()
      renderer.setPixelRatio(1)
      renderer.setSize(1024, 1024, false)
      const shot = camera.clone()
      shot.clearViewOffset()
      shot.aspect = 1
      shot.updateProjectionMatrix()
      renderer.render(scene, shot)
      const url = canvas.toDataURL('image/png')
      renderer.setPixelRatio(ratio)
      renderer.setSize(width, height, false)
      ghost.visible = visible
      guideGroup.visible = true
      table.visible = true
      renderer.render(scene, camera)
      return url
    },
    screenOf(cx, cz, y) {
      const rect = canvas.getBoundingClientRect()
      const p = new THREE.Vector3(cx - grid / 2 + 0.5, y * PLATE_H, cz - grid / 2 + 0.5).project(camera)
      return { x: rect.left + ((p.x + 1) / 2) * rect.width, y: rect.top + ((1 - p.y) / 2) * rect.height }
    },
    destroy() {
      cancelAnimationFrame(raf)
      observer.disconnect()
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('pointercancel', onUp)
      canvas.removeEventListener('pointerleave', onLeave)
      canvas.removeEventListener('wheel', onWheel)
      canvas.removeEventListener('contextmenu', noMenu)
      geometries.forEach((g) => g.dispose())
      materials.forEach((m) => m.dispose())
      ghostMat.dispose()
      guideMats.forEach((m) => m.dispose())
      baseplate.geometry.dispose()
      ;(baseplate.material as THREE.Material).dispose()
      table.geometry.dispose()
      ;(table.material as THREE.Material).dispose()
      envTexture.dispose()
      pmrem.dispose()
      renderer.dispose()
      canvas.remove()
    },
  }
}
