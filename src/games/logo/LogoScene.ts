// Cảnh 3D của trò "Ghép logo 3D", vẽ bằng three.js. File này (cùng three.js) chỉ được tải khi mở trò.
//
// - Tấm nền dựng đứng, nhìn từ phía trước hơi chếch lên trên. Mỗi mảnh logo là một khối đùn dày (bo cạnh)
//   từ đường viền trong shapes.ts, chất liệu nhựa bóng (hoặc kim loại, đất sét ở chế độ Tự sáng tạo).
// - Ghép theo mẫu: chỗ trống của từng mảnh vẽ trên tấm nền (có màu hoặc viền xám đứt nét); các mảnh nằm
//   trong khay (dưới tấm nền khi màn hình dọc, bên phải khi màn hình ngang). Bé kéo mảnh lên tấm nền; gần
//   đúng chỗ thì mảnh hút vào; sai thì mảnh lắc rồi về khay. Mức Khó: chạm (không kéo) vào mảnh để xoay 90°.
// - Tự sáng tạo: chạm chọn mảnh (mảnh đang chọn sáng nhấp nháy), kéo để di chuyển; kéo chỗ trống để xoay
//   xem logo 3D. Dữ liệu logo do React giữ (LogoGame.tsx); cảnh chỉ vẽ lại theo dữ liệu đó.

import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { BOARD, PIECE_DEPTH, outline, outlineKey, rotationMatches, stackHeights, symmetry, type Base, type PieceDef, type ShapeId } from './shapes'
import type { Round } from './templates'

export type Finish = 'gloss' | 'metal' | 'matte'
export type Creation = { base: Base; finish: Finish; pieces: PieceDef[] }
export type Selection = number | 'base' | null
export type Insets = { top: number; bottom: number; left: number; right: number }

export type SceneEvents = {
  /** Một mảnh đã vào đúng chỗ (`done`: logo đã ghép xong). */
  onPlaced: (done: boolean) => void
  /** Thả sai chỗ, hoặc đúng chỗ nhưng mảnh còn nghiêng (`rotate`). */
  onWrong: (why: 'place' | 'rotate') => void
  /** Tự sáng tạo: bé chạm chọn mảnh / tấm nền / chỗ trống. */
  onSelect: (sel: Selection) => void
  /** Tự sáng tạo: bé kéo mảnh tới vị trí mới (toạ độ trên tấm nền). */
  onMove: (index: number, x: number, y: number) => void
}

export type LogoHandle = {
  setInsets: (insets: Insets) => void
  showPuzzle: (round: Round) => void
  showFree: (creation: Creation, selected: Selection) => void
  /** Logo xoay một vòng cho bé ngắm. */
  spin: () => void
  /** Logo nảy lên và xoay một vòng (ghép xong). */
  celebrate: () => void
  /** Ảnh PNG (nền trong suốt) của khung hình hiện tại. */
  snapshot: () => string
  /** Bản dev: vị trí trên màn hình (điểm ảnh CSS) của các mảnh trong khay và các chỗ trống, cho script kiểm thử. */
  debug: () => { tray: { x: number; y: number; target: number; placed: boolean }[]; targets: { x: number; y: number }[] }
  destroy: () => void
}

const DEG = Math.PI / 180
const FOV = 32
const TAP_MOVE = 8 // điểm ảnh: di chuyển ít hơn chừng này thì coi là chạm
const SLOT = 1.45 // ô của một mảnh trong khay
const TRAY_Z = 0.35
const DRAG_LIFT = 0.9
const PLATE_DEPTH = 0.3
const VIEW_DIR = new THREE.Vector3(0.1, 0.24, 1).normalize()
const LIMIT = BOARD / 2 + 0.2 // mảnh ở chế độ Tự sáng tạo không kéo ra quá mép tấm nền chừng này

type Tween = { start: number; dur: number; step: (k: number) => void; done?: () => void }

const easeOut = (k: number) => 1 - (1 - k) ** 3
const easeInOut = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2)

function toShape(shape: ShapeId, w: number, h: number): THREE.Shape {
  const o = outline(shape, w, h)
  const s = new THREE.Shape(o.outer.map(([x, y]) => new THREE.Vector2(x, y)))
  s.holes = o.holes.map((hole) => new THREE.Path(hole.map(([x, y]) => new THREE.Vector2(x, y))))
  return s
}

type TrayItem = {
  def: PieceDef
  target: number
  mesh: THREE.Mesh
  home: THREE.Vector3
  homeScale: number
  rot: number
  placed: boolean
}
type Target = { def: PieceDef; z: number; filled: boolean; ghost: THREE.Object3D }

export function createLogoScene(host: HTMLElement, events: SceneEvents): LogoHandle {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  const canvas = renderer.domElement
  canvas.className = 'lg-canvas'
  host.appendChild(canvas)

  const scene = new THREE.Scene()
  const pmrem = new THREE.PMREMGenerator(renderer)
  const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  scene.environment = envTexture
  scene.environmentIntensity = 0.55

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100)
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8899bb, 0.6))
  const sunLight = new THREE.DirectionalLight(0xffffff, 1.6)
  sunLight.position.set(-3, 6, 9)
  sunLight.castShadow = true
  sunLight.shadow.mapSize.set(1024, 1024)
  sunLight.shadow.camera.left = -4
  sunLight.shadow.camera.right = 4
  sunLight.shadow.camera.top = 4
  sunLight.shadow.camera.bottom = -4
  sunLight.shadow.camera.near = 1
  sunLight.shadow.camera.far = 30
  sunLight.shadow.bias = -0.0015
  sunLight.shadow.normalBias = 0.02
  scene.add(sunLight, sunLight.target)

  /** Tấm nền và các mảnh đã ghép: nhóm này xoay khi ăn mừng. */
  const board = new THREE.Group()
  scene.add(board)
  /** Các mảnh trong khay (chế độ Ghép theo mẫu). */
  const tray = new THREE.Group()
  scene.add(tray)

  // ---------- Hình khối và chất liệu ----------
  const geometries = new Map<string, THREE.BufferGeometry>()
  const textures = new Map<string, THREE.Texture>()

  function pieceGeometry(shape: ShapeId, w: number, h: number, depth = PIECE_DEPTH): THREE.BufferGeometry {
    const key = `${outlineKey(shape, w, h)}:${depth}`
    let g = geometries.get(key)
    if (!g) {
      const bevel = Math.min(depth * 0.3, Math.min(w, h) * 0.08, 0.06)
      g = new THREE.ExtrudeGeometry(toShape(shape, w, h), {
        depth: depth - bevel * 2,
        bevelEnabled: true,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelOffset: -bevel,
        bevelSegments: 3,
        curveSegments: 1,
      })
      g.translate(0, 0, bevel)
      g.computeVertexNormals()
      geometries.set(key, g)
    }
    return g
  }

  function flatGeometry(shape: ShapeId, w: number, h: number): THREE.BufferGeometry {
    const key = `flat:${outlineKey(shape, w, h)}`
    let g = geometries.get(key)
    if (!g) {
      g = new THREE.ShapeGeometry(toShape(shape, w, h))
      geometries.set(key, g)
    }
    return g
  }

  function lineGeometry(shape: ShapeId, w: number, h: number): THREE.BufferGeometry {
    const key = `line:${outlineKey(shape, w, h)}`
    let g = geometries.get(key)
    if (!g) {
      const o = outline(shape, w, h)
      const pts = [...o.outer, o.outer[0]].map(([x, y]) => new THREE.Vector3(x, y, 0))
      g = new THREE.BufferGeometry().setFromPoints(pts)
      geometries.set(key, g)
    }
    return g
  }

  /** Mặt trước của mảnh chữ: nền màu của mảnh, chữ trắng (đen nếu mảnh màu sáng). */
  function letterTexture(letter: string, color: string, w: number, h: number): THREE.Texture {
    const key = `${letter}:${color}:${w}:${h}`
    let tex = textures.get(key)
    if (!tex) {
      const c = document.createElement('canvas')
      c.width = c.height = 256
      const ctx = c.getContext('2d')!
      ctx.fillStyle = color
      ctx.fillRect(0, 0, 256, 256)
      const light = ['#ffffff', '#fdd835'].includes(color)
      ctx.fillStyle = light ? '#212121' : '#ffffff'
      ctx.font = '800 170px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(letter, 128, 140)
      tex = new THREE.CanvasTexture(c)
      tex.colorSpace = THREE.SRGBColorSpace
      // Toạ độ ảnh của mặt trước là toạ độ x, y của khối: đổi về 0…1 trên khung w × h.
      tex.repeat.set(1 / w, 1 / h)
      tex.offset.set(0.5, 0.5)
      textures.set(key, tex)
    }
    return tex
  }

  let finish: Finish = 'gloss'

  function material(color: string, map?: THREE.Texture): THREE.MeshPhysicalMaterial {
    const m = new THREE.MeshPhysicalMaterial({ color: map ? '#ffffff' : color, map: map ?? null })
    if (finish === 'metal') {
      m.metalness = 0.9
      m.roughness = 0.22
      m.envMapIntensity = 2.2
    } else if (finish === 'matte') {
      m.roughness = 0.85
      m.sheen = 0.4
    } else {
      m.roughness = 0.28
      m.clearcoat = 0.8
      m.clearcoatRoughness = 0.15
    }
    return m
  }

  function makePiece(def: PieceDef): THREE.Mesh {
    const geo = pieceGeometry(def.shape, def.w, def.h)
    let mat: THREE.Material | THREE.Material[]
    if (def.shape === 'tile' && def.letter) {
      const tex = letterTexture(def.letter, def.color, def.w, def.h)
      mat = [material(def.color, tex), material(def.color)]
    } else mat = material(def.color)
    const mesh = new THREE.Mesh(geo, mat)
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.rotation.z = def.rot * DEG
    return mesh
  }

  function disposeMesh(obj: THREE.Object3D) {
    obj.traverse((o) => {
      const m = (o as THREE.Mesh).material
      if (!m) return
      ;(Array.isArray(m) ? m : [m]).forEach((x) => x.dispose())
    })
  }

  function clear(group: THREE.Group) {
    for (const child of [...group.children]) {
      disposeMesh(child)
      group.remove(child)
    }
  }

  // ---------- Tấm nền ----------
  let plate: THREE.Mesh | null = null
  let plateKey = ''

  function setPlate(base: Base) {
    const h = base.shape === 'heart' ? BOARD * 0.9 : BOARD
    const key = `${base.shape}:${base.color}:${finish}`
    if (plate && key === plateKey) return
    if (plate) {
      disposeMesh(plate)
      board.remove(plate)
    }
    plateKey = key
    const mat = material(base.color)
    if (finish === 'metal') mat.metalness = 0.6
    plate = new THREE.Mesh(pieceGeometry(base.shape, BOARD, h, PLATE_DEPTH), mat)
    plate.position.z = -PLATE_DEPTH
    plate.receiveShadow = true
    plate.castShadow = true
    plate.userData.base = true
    board.add(plate)
  }

  // ---------- Khung nhìn ----------
  let insets: Insets = { top: 0, bottom: 0, left: 0, right: 0 }
  let width = 1
  let height = 1
  let bbox = new THREE.Box2(new THREE.Vector2(-2.5, -2.5), new THREE.Vector2(2.5, 2.5))
  const lookAt = new THREE.Vector3()
  let distance = 12
  let yaw = 0
  let pitch = 0

  function placeCamera() {
    const dir =
      mode === 'free'
        ? new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
        : VIEW_DIR
    camera.position.copy(lookAt).addScaledVector(dir, distance)
    camera.lookAt(lookAt)
  }

  /** Đặt máy quay cho vùng `bbox` nằm vừa trong phần màn hình không bị các nút che. */
  function fit() {
    const availW = Math.max(100, width - insets.left - insets.right)
    const availH = Math.max(100, height - insets.top - insets.bottom)
    const size = bbox.getSize(new THREE.Vector2())
    const centre = bbox.getCenter(new THREE.Vector2())
    const margin = 0.92
    // Chiều cao thế giới nhìn thấy (cả khung) cần để vùng bbox vừa phần còn trống.
    const vh = Math.max((size.y * height) / (availH * margin), (size.x * height) / (availW * margin))
    distance = vh / (2 * Math.tan((FOV / 2) * DEG))
    const perPx = vh / height
    const dx = insets.left + availW / 2 - width / 2
    const dy = insets.top + availH / 2 - height / 2
    lookAt.set(centre.x - dx * perPx, centre.y + dy * perPx, 0)
    placeCamera()
  }

  function resize() {
    width = host.clientWidth || 1
    height = host.clientHeight || 1
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    layout()
  }

  // ---------- Hoạt ảnh ----------
  let tweens: Tween[] = []
  const animate = (dur: number, step: (k: number) => void, done?: () => void) => {
    tweens.push({ start: performance.now(), dur, step, done })
  }

  // ---------- Ghép theo mẫu ----------
  let mode: 'puzzle' | 'free' = 'puzzle'
  let round: Round | null = null
  let targets: Target[] = []
  let items: TrayItem[] = []

  function ghostFor(def: PieceDef, z: number, colored: boolean): THREE.Object3D {
    const g = new THREE.Group()
    const fill = new THREE.Mesh(
      flatGeometry(def.shape, def.w, def.h),
      new THREE.MeshBasicMaterial({
        color: colored ? def.color : '#90a4ae',
        transparent: true,
        opacity: colored ? 0.45 : 0.28,
        depthWrite: false,
      }),
    )
    const line = new THREE.Line(
      lineGeometry(def.shape, def.w, def.h),
      new THREE.LineDashedMaterial({ color: colored ? '#ffffff' : '#607d8b', dashSize: 0.12, gapSize: 0.08, transparent: true, opacity: 0.9 }),
    )
    line.computeLineDistances()
    g.add(fill, line)
    g.position.set(def.x, def.y, 0.004 + z * 0.02)
    g.rotation.z = def.rot * DEG
    return g
  }

  function showPuzzle(r: Round) {
    mode = 'puzzle'
    round = r
    tweens = []
    clear(tray)
    for (const child of [...board.children]) if (child !== plate) {
      disposeMesh(child)
      board.remove(child)
    }
    board.rotation.set(0, 0, 0)
    board.scale.setScalar(1)
    selectedMesh = null
    setPlate({ shape: 'rect', color: '#fff8ec' })
    const z = stackHeights(r.template.pieces)
    targets = r.template.pieces.map((def, i) => {
      const ghost = ghostFor(def, i, r.colorGhost)
      board.add(ghost)
      return { def, z: z[i], filled: false, ghost }
    })
    items = r.tray.map((t) => {
      const mesh = makePiece({ ...t.def, rot: t.rot })
      mesh.userData.pick = true
      const homeScale = Math.min(1, (SLOT * 0.82) / Math.max(t.def.w, t.def.h))
      mesh.scale.setScalar(homeScale)
      tray.add(mesh)
      return { def: t.def, target: t.target, mesh, home: new THREE.Vector3(), homeScale, rot: t.rot, placed: false }
    })
    layout()
    // Các mảnh bay vào khay.
    items.forEach((it, i) => {
      const from = it.home.clone().add(new THREE.Vector3(0, -1.5, 0))
      it.mesh.position.copy(from)
      it.mesh.scale.setScalar(0.01)
      animate(420 + i * 70, (k) => {
        const e = easeOut(k)
        it.mesh.position.lerpVectors(from, it.home, e)
        it.mesh.scale.setScalar(Math.max(0.01, it.homeScale * e))
      })
    })
  }

  /** Vị trí tấm nền và các ô trong khay theo hướng màn hình. */
  function layout() {
    if (mode === 'free') {
      board.position.set(0, 0, 0)
      bbox = new THREE.Box2(new THREE.Vector2(-BOARD / 2 - 0.15, -BOARD / 2 - 0.15), new THREE.Vector2(BOARD / 2 + 0.15, BOARD / 2 + 0.15))
      sunLight.target.position.set(0, 0, 0)
      fit()
      return
    }
    const n = items.length
    const availW = width - insets.left - insets.right
    const availH = height - insets.top - insets.bottom
    const landscape = availW / Math.max(1, availH) > 1.15
    const half = BOARD / 2 + 0.1
    let slots: THREE.Vector2[] = []
    if (landscape) {
      const cols = n <= 3 ? 1 : n <= 6 ? 2 : 3
      const rows = Math.ceil(n / cols)
      board.position.set(-half - 0.2, 0, 0)
      slots = Array.from({ length: n }, (_, i) => {
        const c = i % cols
        const r = Math.floor(i / cols)
        return new THREE.Vector2(0.35 + SLOT / 2 + c * SLOT, ((rows - 1) / 2 - r) * SLOT)
      })
      const trayH = (rows * SLOT) / 2
      bbox = new THREE.Box2(
        new THREE.Vector2(-2 * half - 0.2, -Math.max(half, trayH)),
        new THREE.Vector2(0.35 + cols * SLOT, Math.max(half, trayH)),
      )
    } else {
      const rows = n <= 4 ? 1 : 2
      const cols = Math.ceil(n / rows)
      board.position.set(0, half + 0.15, 0)
      slots = Array.from({ length: n }, (_, i) => {
        const c = i % cols
        const r = Math.floor(i / cols)
        const inRow = r === rows - 1 ? n - cols * (rows - 1) : cols
        return new THREE.Vector2((c - (inRow - 1) / 2) * SLOT, -0.25 - SLOT / 2 - r * SLOT)
      })
      const trayW = (cols * SLOT) / 2
      bbox = new THREE.Box2(new THREE.Vector2(-Math.max(half, trayW), -0.25 - rows * SLOT), new THREE.Vector2(Math.max(half, trayW), 2 * half + 0.15))
    }
    items.forEach((it, i) => {
      it.home.set(slots[i].x, slots[i].y, TRAY_Z)
      if (!it.placed && it !== dragItem) it.mesh.position.copy(it.home)
    })
    sunLight.target.position.copy(board.position)
    sunLight.position.copy(board.position).add(new THREE.Vector3(-3, 6, 9))
    fit()
  }

  function goHome(it: TrayItem, shake: boolean) {
    const from = it.mesh.position.clone()
    const fromScale = it.mesh.scale.x
    const baseRot = it.rot * DEG
    animate(shake ? 520 : 320, (k) => {
      const e = easeOut(k)
      it.mesh.position.lerpVectors(from, it.home, e)
      it.mesh.scale.setScalar(fromScale + (it.homeScale - fromScale) * e)
      it.mesh.rotation.z = baseRot + (shake ? Math.sin(k * Math.PI * 6) * (1 - k) * 0.35 : 0)
    })
  }

  function tryDrop(it: TrayItem) {
    const r = round!
    const local = board.worldToLocal(it.mesh.position.clone())
    const onBoard = Math.abs(local.x) < BOARD / 2 + 0.3 && Math.abs(local.y) < BOARD / 2 + 0.3
    if (!onBoard) return goHome(it, false)
    let best = -1
    let bestDist = Infinity
    let rotateOnly = false
    targets.forEach((t, i) => {
      if (t.filled) return
      const same = t.def.shape === it.def.shape && t.def.w === it.def.w && t.def.h === it.def.h && t.def.color === it.def.color
      if (!same) return
      const d = Math.hypot(local.x - t.def.x, local.y - t.def.y)
      if (d > r.snap || d >= bestDist) return
      if (!rotationMatches(it.def, it.rot, t.def.rot)) {
        rotateOnly = true
        return
      }
      best = i
      bestDist = d
    })
    if (best < 0) {
      events.onWrong(rotateOnly ? 'rotate' : 'place')
      return goHome(it, true)
    }
    const t = targets[best]
    t.filled = true
    it.placed = true
    it.mesh.userData.pick = false
    board.attach(it.mesh)
    const from = it.mesh.position.clone()
    const to = new THREE.Vector3(t.def.x, t.def.y, t.z)
    const fromScale = it.mesh.scale.x
    const fromRot = it.mesh.rotation.z
    const sym = symmetry(it.def.shape, it.def.w, it.def.h)
    const period = sym === 0 ? Infinity : (2 * Math.PI) / sym
    let diff = sym === 0 ? 0 : (fromRot - t.def.rot * DEG) % period
    if (diff > period / 2) diff -= period
    if (diff < -period / 2) diff += period
    animate(260, (k) => {
      const e = easeOut(k)
      it.mesh.position.lerpVectors(from, to, e)
      it.mesh.scale.setScalar(fromScale + (1 - fromScale) * e)
      it.mesh.rotation.z = fromRot - diff * e
    }, () => {
      t.ghost.visible = false
      // Nảy nhẹ khi khớp chỗ.
      animate(260, (k) => it.mesh.scale.setScalar(1 + Math.sin(k * Math.PI) * 0.12))
    })
    const done = targets.every((x) => x.filled)
    if (done) {
      // Ghép xong: mảnh nhiễu còn trong khay thu nhỏ rồi biến mất.
      for (const other of items) {
        if (other.placed) continue
        other.mesh.userData.pick = false
        other.placed = true
        const s0 = other.mesh.scale.x
        animate(300, (k) => other.mesh.scale.setScalar(Math.max(0.001, s0 * (1 - k))), () => (other.mesh.visible = false))
      }
    }
    events.onPlaced(done)
  }

  // ---------- Tự sáng tạo ----------
  let pieces: THREE.Mesh[] = []
  let pieceDefs: PieceDef[] = []
  let selectedMesh: THREE.Mesh | null = null

  function showFree(c: Creation, sel: Selection) {
    const enter = mode !== 'free'
    if (enter) {
      mode = 'free'
      round = null
      tweens = []
      clear(tray)
      items = []
      targets = []
      for (const child of [...board.children]) if (child !== plate) {
        disposeMesh(child)
        board.remove(child)
      }
      pieces = []
      pieceDefs = []
      board.rotation.set(0, 0, 0)
      board.scale.setScalar(1)
      yaw = 0.1
      pitch = 0.24
    }
    if (c.finish !== finish) {
      finish = c.finish
      pieces.forEach((m) => {
        disposeMesh(m)
        board.remove(m)
      })
      pieces = []
      pieceDefs = []
      plateKey = ''
    }
    setPlate(c.base)
    const z = stackHeights(c.pieces)
    c.pieces.forEach((def, i) => {
      const old = pieceDefs[i]
      let mesh = pieces[i]
      const same = old && old.shape === def.shape && old.w === def.w && old.h === def.h && old.color === def.color && old.letter === def.letter
      if (!mesh || !same) {
        if (mesh) {
          disposeMesh(mesh)
          board.remove(mesh)
        }
        mesh = makePiece(def)
        mesh.userData.pick = true
        board.add(mesh)
        pieces[i] = mesh
        if (!old) {
          // Mảnh mới: phóng to dần.
          const m = mesh
          animate(260, (k) => m.scale.setScalar(Math.max(0.01, easeOut(k))))
        }
      }
      mesh.userData.index = i
      if (mesh !== dragMesh) mesh.position.set(def.x, def.y, z[i])
      mesh.rotation.z = def.rot * DEG
    })
    for (let i = c.pieces.length; i < pieces.length; i++) {
      disposeMesh(pieces[i])
      board.remove(pieces[i])
    }
    pieces.length = c.pieces.length
    pieceDefs = c.pieces.map((p) => ({ ...p }))
    selectedMesh = typeof sel === 'number' ? (pieces[sel] ?? null) : sel === 'base' ? plate : null
    if (enter) layout()
  }

  // ---------- Chạm, kéo ----------
  const raycaster = new THREE.Raycaster()
  const ndc = new THREE.Vector2()
  let downX = 0
  let downY = 0
  let pointerId: number | null = null
  let moved = false
  let dragItem: TrayItem | null = null
  let dragMesh: THREE.Mesh | null = null
  let orbiting = false
  let lastX = 0
  let lastY = 0
  const grab = new THREE.Vector3()
  const dragPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0)

  function rayAt(x: number, y: number) {
    const rect = canvas.getBoundingClientRect()
    ndc.set(((x - rect.left) / rect.width) * 2 - 1, -((y - rect.top) / rect.height) * 2 + 1)
    raycaster.setFromCamera(ndc, camera)
  }

  function pickAt(x: number, y: number): THREE.Object3D | null {
    rayAt(x, y)
    const list = mode === 'puzzle' ? items.filter((it) => !it.placed).map((it) => it.mesh) : [...pieces, ...(plate ? [plate] : [])]
    const hit = raycaster.intersectObjects(list, false)[0]
    return hit?.object ?? null
  }

  /** Điểm trên mặt phẳng kéo (song song tấm nền, ở độ cao z thế giới). */
  function planePoint(x: number, y: number, z: number): THREE.Vector3 | null {
    rayAt(x, y)
    dragPlane.constant = -z
    return raycaster.ray.intersectPlane(dragPlane, new THREE.Vector3())
  }

  function onDown(e: PointerEvent) {
    if (pointerId !== null) return
    pointerId = e.pointerId
    canvas.setPointerCapture(e.pointerId)
    downX = lastX = e.clientX
    downY = lastY = e.clientY
    moved = false
    const hit = pickAt(e.clientX, e.clientY)
    if (mode === 'puzzle') {
      const it = items.find((x) => x.mesh === hit)
      if (!it) return
      dragItem = it
      const p = planePoint(e.clientX, e.clientY, it.mesh.position.z)
      grab.copy(it.mesh.position).sub(p ?? it.mesh.position)
      grab.z = 0
      return
    }
    if (hit && hit !== plate) {
      dragMesh = hit as THREE.Mesh
      const index = dragMesh.userData.index as number
      events.onSelect(index)
      const p = planePoint(e.clientX, e.clientY, dragMesh.position.z)
      grab.copy(dragMesh.position).sub(p ?? dragMesh.position)
      grab.z = 0
    } else {
      orbiting = true
    }
  }

  function onMove(e: PointerEvent) {
    if (e.pointerId !== pointerId) return
    if (!moved && Math.hypot(e.clientX - downX, e.clientY - downY) > TAP_MOVE) {
      moved = true
      if (dragItem) {
        // Nhấc mảnh lên, to bằng kích thước thật.
        const it = dragItem
        const s0 = it.mesh.scale.x
        animate(180, (k) => it.mesh.scale.setScalar(s0 + (1 - s0) * easeOut(k)))
      }
    }
    if (!moved) return
    if (dragItem) {
      const p = planePoint(e.clientX, e.clientY, TRAY_Z + DRAG_LIFT)
      if (p) dragItem.mesh.position.set(p.x + grab.x, p.y + grab.y, TRAY_Z + DRAG_LIFT)
    } else if (dragMesh) {
      const z = (dragMesh.position.z = Math.max(dragMesh.position.z, 0.5))
      const p = planePoint(e.clientX, e.clientY, z)
      if (p) {
        dragMesh.position.x = THREE.MathUtils.clamp(p.x + grab.x, -LIMIT, LIMIT)
        dragMesh.position.y = THREE.MathUtils.clamp(p.y + grab.y, -LIMIT, LIMIT)
      }
    } else if (orbiting) {
      yaw = THREE.MathUtils.clamp(yaw - (e.clientX - lastX) * 0.008, -1.25, 1.25)
      pitch = THREE.MathUtils.clamp(pitch + (e.clientY - lastY) * 0.006, -0.35, 1.1)
      placeCamera()
    }
    lastX = e.clientX
    lastY = e.clientY
  }

  function onUp(e: PointerEvent) {
    if (e.pointerId !== pointerId) return
    pointerId = null
    if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId)
    if (dragItem) {
      const it = dragItem
      dragItem = null
      if (moved) tryDrop(it)
      else if (round?.rotate) {
        // Chạm để xoay 90°.
        const from = it.rot
        it.rot = (it.rot + 90) % 360
        const base = it.mesh.rotation.z
        animate(220, (k) => (it.mesh.rotation.z = base + 90 * DEG * easeOut(k)), () => (it.mesh.rotation.z = from * DEG + 90 * DEG))
        animate(220, (k) => it.mesh.scale.setScalar(it.homeScale * (1 + Math.sin(k * Math.PI) * 0.1)))
      }
    } else if (dragMesh) {
      const m = dragMesh
      dragMesh = null
      if (moved) events.onMove(m.userData.index as number, m.position.x, m.position.y)
    } else if (orbiting) {
      orbiting = false
      if (!moved && mode === 'free') {
        const hit = pickAt(e.clientX, e.clientY)
        events.onSelect(hit === plate ? 'base' : null)
      }
    }
  }

  canvas.addEventListener('pointerdown', onDown)
  canvas.addEventListener('pointermove', onMove)
  canvas.addEventListener('pointerup', onUp)
  canvas.addEventListener('pointercancel', onUp)

  // ---------- Vòng vẽ ----------
  let raf = 0
  let highlight = true
  const glow = new THREE.Color('#ffffff')
  const none = new THREE.Color('#000000')

  function setEmissive(mesh: THREE.Mesh, amount: number) {
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    for (const m of mats as THREE.MeshPhysicalMaterial[]) {
      m.emissive.copy(amount > 0 ? glow : none)
      m.emissiveIntensity = amount
    }
  }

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
    if (mode === 'free') {
      for (const m of [...pieces, ...(plate ? [plate] : [])]) {
        setEmissive(m, highlight && m === selectedMesh ? 0.1 + 0.08 * Math.sin(now / 160) : 0)
      }
    }
    renderer.render(scene, camera)
  }

  const observer = new ResizeObserver(resize)
  observer.observe(host)
  resize()
  raf = requestAnimationFrame(frame)

  return {
    setInsets(next) {
      insets = next
      layout()
    },
    showPuzzle,
    showFree,
    spin() {
      const y0 = board.rotation.y % (Math.PI * 2)
      animate(1500, (k) => (board.rotation.y = y0 + easeInOut(k) * Math.PI * 2), () => (board.rotation.y = 0))
    },
    celebrate() {
      animate(1300, (k) => {
        board.rotation.y = easeInOut(k) * Math.PI * 2
        board.scale.setScalar(1 + Math.sin(k * Math.PI) * 0.08)
      }, () => {
        board.rotation.y = 0
        board.scale.setScalar(1)
      })
    },
    snapshot() {
      // Ảnh vuông 1024 × 1024, nhìn logo từ phía trước (không theo góc bé đang xoay), không có viền sáng chọn mảnh.
      highlight = false
      for (const m of pieces) setEmissive(m, 0)
      if (plate) setEmissive(plate, 0)
      const ratio = renderer.getPixelRatio()
      renderer.setPixelRatio(1)
      renderer.setSize(1024, 1024, false)
      const shot = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100)
      const centre = board.getWorldPosition(new THREE.Vector3())
      const dist = (BOARD * 1.18) / (2 * Math.tan((FOV / 2) * DEG))
      shot.position.copy(centre).addScaledVector(VIEW_DIR, dist)
      shot.lookAt(centre)
      renderer.render(scene, shot)
      const url = canvas.toDataURL('image/png')
      renderer.setPixelRatio(ratio)
      renderer.setSize(width, height, false)
      renderer.render(scene, camera)
      highlight = true
      return url
    },
    debug() {
      const rect = canvas.getBoundingClientRect()
      const screen = (v: THREE.Vector3) => {
        const p = v.clone().project(camera)
        return { x: rect.left + ((p.x + 1) / 2) * rect.width, y: rect.top + ((1 - p.y) / 2) * rect.height }
      }
      return {
        tray: items.map((it) => ({ ...screen(it.mesh.getWorldPosition(new THREE.Vector3())), target: it.target, placed: it.placed })),
        targets: targets.map((t) => screen(board.localToWorld(new THREE.Vector3(t.def.x, t.def.y, t.z)))),
      }
    },
    destroy() {
      cancelAnimationFrame(raf)
      observer.disconnect()
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('pointercancel', onUp)
      clear(tray)
      clear(board)
      geometries.forEach((g) => g.dispose())
      textures.forEach((t) => t.dispose())
      envTexture.dispose()
      pmrem.dispose()
      renderer.dispose()
      canvas.remove()
    },
  }
}
