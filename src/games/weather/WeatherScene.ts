// Cảnh 3D (three.js) của trò "Thời tiết vui", dựng bằng gạch đồ chơi lắp ghép: mỗi ô 1×1 là một viên gạch
// nhựa bóng có núm tròn trên mặt. Biển bên trái, bãi cát, đồng cỏ có hồ, cây, hoa ở giữa, núi bên phải.
// Chỉ tải khi mở trò.
//
// Mô phỏng đơn giản cho bé:
//   - Mặt trời bật + trời ấm: nước biển bốc hơi (hạt trắng bay lên). Trời lạnh thì bốc hơi chậm.
//   - Hơi nước lên cao gom lại thành mây (xếp bằng gạch trắng); mây càng nhiều nước càng to và càng xám.
//   - Chạm mây đủ to: mưa (trời lạnh thì thành tuyết). Mây đầy nước thì tự đổ mưa.
//     Chạm mây đen thật đầy: sấm chớp rồi mưa.
//   - Mưa rơi xuống đất: hồ đầy lên (thêm ô nước), hoa lớn lên, nước theo sông chảy ra biển.
//   - Đang mưa mà có nắng: cầu vồng (xếp bằng gạch bảy màu).
//   - Tuyết phủ trắng đỉnh núi và mặt đất; trời ấm có nắng thì tuyết tan.
//   - Gió thổi mây sang phải; mây gặp núi thì lên cao, lạnh đi, đổ mưa.
// Vuốt trên cảnh để xoay máy quay quanh cảnh (trái/phải tới 75°, lên/xuống 2°–48°); chạm nhẹ là chạm vật.
// Cảnh báo sự kiện cho React (onEvent) để hiện chữ và đọc lời giải thích.

import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { sfxOutput } from '../../audio/audio'

export type WeatherEvent =
  | 'evaporate'
  | 'cloud'
  | 'cloudFull'
  | 'cloudSmall'
  | 'rain'
  | 'snow'
  | 'rainbow'
  | 'lightning'
  | 'grow'
  | 'river'
  | 'melt'
  | 'mountain'
  | 'needSun'

export type WeatherState = { sun: boolean; cold: boolean; wind: boolean }

export type WeatherHandle = {
  set: (state: WeatherState) => void
  destroy: () => void
}

export type WeatherCallbacks = {
  onEvent: (e: WeatherEvent) => void
  /** Bé chạm vào mặt trời (React bật/tắt nắng, như nút ☀️). */
  onSunTap: () => void
}

// ---------- Kích thước gạch và bố cục (1 đơn vị = 1 núm) ----------

const PLATE = 0.4 // chiều cao tấm mỏng
const BRICK = 1.2 // chiều cao viên gạch (3 tấm)
const STUD_R = 0.3
const STUD_H = 0.18
const GAP = 0.03 // khe giữa các viên để thấy đường ghép

const GRID_X0 = -14 // ô đầu tiên bên trái
const COLS = 28
const GRID_Z0 = -6
const ROWS = 12
const BASE_Y = -0.8 // đáy cảnh

const SEA_MAX = -3 // x < SEA_MAX là biển
const BEACH_MAX = -1 // SEA_MAX ≤ x < BEACH_MAX là bãi cát
const SEA_TOP = 0
const BEACH_TOP = 0.4
const GRASS_TOP = 0.8

const LAKE = { x: 1.5, z: 0.5 }
const RIVER_Z = 0.5
const PEAKS = [
  { x: 7.5, z: -2.5, h: 5, r: 4.2 },
  { x: 11, z: -0.5, h: 4, r: 3.4 },
]
const MOUNTAIN_X = 9
const CLOUD_Y = 7
const MAX_CLOUDS = 3
const WRAP_X = 14

const VAPOR_POOL = 160
const RAIN_POOL = 600
const SNOW_POOL = 450

type Kind = 'sea' | 'beach' | 'grass'

type Tile = {
  x: number
  z: number
  kind: Kind
  /** Số viên gạch núi chồng trên cỏ (0: không có núi). */
  mountain: number
  top: number // độ cao mặt trên
  /** Viên trên cùng: trong lưới tấm mỏng, lưới gạch núi hay lưới mặt nước biển. */
  topMesh: 'plate' | 'brick' | 'sea'
  topIndex: number
  stud: number // -1 nếu không có núm
  color: THREE.Color // màu gốc của viên trên cùng
  /** Ô cỏ có thể thành hồ / sông (không có núi, cây, hoa). */
  wet: 'lake' | 'river' | null
  water: boolean // đang là ô nước
}

type Cloud = {
  group: THREE.Group
  material: THREE.MeshStandardMaterial
  water: number // 0…1
  shown: number // kích thước đang hiện (đuổi theo water cho mượt)
  raining: number // giây mưa còn lại
  storm: boolean
  fade: number // 1: hiện hẳn; giảm dần khi tan hết nước
}

type Drop = { x: number; y: number; z: number; vy: number; vx: number; alive: boolean; spin: number }

const rand = (a: number, b: number) => a + Math.random() * (b - a)
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const pickOf = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)]

/** Đốm tròn mềm (vẽ trên canvas) cho quầng sáng mặt trời. */
function softDot(inner: string, outer: string): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  grad.addColorStop(0, inner)
  grad.addColorStop(0.45, inner)
  grad.addColorStop(1, outer)
  g.fillStyle = grad
  g.fillRect(0, 0, 64, 64)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

export function createWeatherScene(host: HTMLElement, initial: WeatherState, { onEvent, onSunTap }: WeatherCallbacks): WeatherHandle {
  let state = { ...initial }

  const renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  host.appendChild(renderer.domElement)
  renderer.domElement.style.touchAction = 'none'

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200)

  const disposables: { dispose: () => void }[] = []
  const track = <T extends { dispose: () => void }>(x: T): T => {
    disposables.push(x)
    return x
  }

  // Ánh sáng phản chiếu dịu (phòng ảo) cho mặt nhựa bóng.
  const pmrem = new THREE.PMREMGenerator(renderer)
  const envTex = track(pmrem.fromScene(new RoomEnvironment(), 0.04).texture)
  pmrem.dispose()
  scene.environment = envTex
  scene.environmentIntensity = 0.55

  const hemi = new THREE.HemisphereLight(0xffffff, 0x88aa77, 1.1)
  scene.add(hemi)
  const sunLight = new THREE.DirectionalLight(0xfff2d6, 2.2)
  sunLight.position.set(-8, 20, 12)
  sunLight.target.position.set(1, 0, 0)
  sunLight.castShadow = true
  sunLight.shadow.mapSize.set(2048, 2048)
  const sc = sunLight.shadow.camera
  sc.left = -20
  sc.right = 20
  sc.top = 16
  sc.bottom = -16
  sc.near = 1
  sc.far = 70
  sunLight.shadow.bias = -0.0004
  sunLight.shadow.normalBias = 0.03
  scene.add(sunLight, sunLight.target)

  /** Nhựa bóng: hơi phản chiếu, không kim loại. */
  const plastic = (color: THREE.ColorRepresentation, extra: THREE.MeshStandardMaterialParameters = {}) =>
    track(new THREE.MeshStandardMaterial({ color, roughness: 0.32, metalness: 0, ...extra }))

  const plateGeo = track(new RoundedBoxGeometry(1 - GAP, PLATE - GAP, 1 - GAP, 2, 0.05))
  const brickGeo = track(new RoundedBoxGeometry(1 - GAP, BRICK - GAP, 1 - GAP, 2, 0.06))
  const studGeo = track(new THREE.CylinderGeometry(STUD_R, STUD_R, STUD_H, 18))
  const whiteMat = plastic(0xffffff)

  const dummy = new THREE.Object3D()
  const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0)

  // ---------- Mặt đất: lưới gạch ----------

  const tiles: Tile[] = []
  const grassColors = [0x4bae4f, 0x58b947, 0x3f9f46, 0x6cc24a].map((c) => new THREE.Color(c))
  const sandColors = [0xf2d68a, 0xe9c977, 0xf6df9e].map((c) => new THREE.Color(c))
  const rockColors = [0x9ba1a8, 0x7f858c, 0x8e8a80, 0xa4a7ab].map((c) => new THREE.Color(c))
  const DIRT = new THREE.Color(0x8a5a35)
  const SEABED = new THREE.Color(0x2a5f8a)
  const SEA = new THREE.Color(0x1f8ee0)
  const WATER = new THREE.Color(0x2f9ae6)
  const WATER_LIGHT = new THREE.Color(0x7cc8ff)
  const ICE = new THREE.Color(0xdff3ff)
  const SNOW = new THREE.Color(0xffffff)
  const FROST = new THREE.Color(0xb8c8b0)

  const mountainAt = (x: number, z: number) => {
    let h = 0
    for (const p of PEAKS) h = Math.max(h, Math.round(p.h * (1 - Math.hypot(x - p.x, (z - p.z) * 1.1) / p.r)))
    return Math.max(0, h)
  }

  // Ô có cây, hoa: không thành hồ.
  const TREE_SPOTS: [number, number, number][] = [
    [-0.5, -3.5, 1],
    [3.5, -4.5, 1.15],
    [12.5, 3.5, 0.95],
    [-0.5, 4.5, 0.85],
  ]
  const FLOWER_SPOTS: [number, number][] = [
    [0.5, 4.5], [1.5, 4.5], [2.5, 4.5], [3.5, 4.5], [4.5, 4.5], [5.5, 4.5],
    [0.5, 3.5], [2.5, 3.5], [4.5, 3.5], [6.5, 3.5],
    [0.5, -4.5], [1.5, -4.5], [-0.5, -2.5], [5.5, 2.5], [7.5, 4.5], [8.5, 3.5],
  ]
  const occupied = new Set([...TREE_SPOTS, ...FLOWER_SPOTS].map(([x, z]) => `${x},${z}`))

  // Đếm số viên để tạo lưới đúng cỡ.
  type Plan = { x: number; z: number; kind: Kind; mountain: number }
  const plans: Plan[] = []
  for (let ix = 0; ix < COLS; ix++) {
    for (let iz = 0; iz < ROWS; iz++) {
      const x = GRID_X0 + ix + 0.5
      const z = GRID_Z0 + iz + 0.5
      const kind: Kind = x < SEA_MAX ? 'sea' : x < BEACH_MAX ? 'beach' : 'grass'
      plans.push({ x, z, kind, mountain: kind === 'grass' ? mountainAt(x, z) : 0 })
    }
  }
  const layersOf = (p: Plan) => Math.round(((p.kind === 'sea' ? SEA_TOP - PLATE : p.kind === 'beach' ? BEACH_TOP : GRASS_TOP) - BASE_Y) / PLATE)
  const plateCount = plans.reduce((n, p) => n + layersOf(p), 0)
  const brickCount = plans.reduce((n, p) => n + p.mountain, 0)
  const seaCount = plans.filter((p) => p.kind === 'sea').length
  const studCount = plans.filter((p) => p.kind !== 'sea').length

  const plates = new THREE.InstancedMesh(plateGeo, whiteMat, plateCount)
  const bricks = new THREE.InstancedMesh(brickGeo, whiteMat, brickCount)
  const seaMat = plastic(0xffffff, { roughness: 0.12, transparent: true, opacity: 0.9 })
  const seaTiles = new THREE.InstancedMesh(plateGeo, seaMat, seaCount)
  const studs = new THREE.InstancedMesh(studGeo, whiteMat, studCount)
  for (const m of [plates, bricks, studs]) {
    m.castShadow = true
    m.receiveShadow = true
  }
  seaTiles.receiveShadow = true

  let pi = 0
  let bi = 0
  let si = 0
  let ti = 0
  for (const p of plans) {
    const layers = layersOf(p)
    let y = BASE_Y
    const topColor = p.kind === 'beach' ? pickOf(sandColors) : pickOf(grassColors)
    for (let l = 0; l < layers; l++) {
      dummy.position.set(p.x, y + PLATE / 2, p.z)
      dummy.updateMatrix()
      plates.setMatrixAt(pi, dummy.matrix)
      const last = l === layers - 1
      const c = p.kind === 'sea' ? SEABED : p.kind === 'beach' ? (last ? topColor : sandColors[1]) : last ? topColor : DIRT
      plates.setColorAt(pi, c)
      pi++
      y += PLATE
    }
    const tile: Tile = {
      x: p.x,
      z: p.z,
      kind: p.kind,
      mountain: p.mountain,
      top: y,
      topMesh: 'plate',
      topIndex: pi - 1,
      stud: -1,
      color: topColor.clone(),
      wet: null,
      water: false,
    }
    if (p.kind === 'sea') {
      dummy.position.set(p.x, y + PLATE / 2, p.z)
      dummy.updateMatrix()
      seaTiles.setMatrixAt(ti, dummy.matrix)
      seaTiles.setColorAt(ti, SEA)
      tile.topMesh = 'sea'
      tile.topIndex = ti++
      tile.top = y + PLATE
      tile.color = SEA.clone()
    }
    for (let k = 0; k < p.mountain; k++) {
      dummy.position.set(p.x, y + BRICK / 2, p.z)
      dummy.updateMatrix()
      bricks.setMatrixAt(bi, dummy.matrix)
      const rock = pickOf(rockColors)
      bricks.setColorAt(bi, rock)
      tile.topMesh = 'brick'
      tile.topIndex = bi++
      tile.color = rock.clone()
      y += BRICK
      tile.top = y
    }
    if (p.kind !== 'sea') {
      dummy.position.set(p.x, tile.top + STUD_H / 2, p.z)
      dummy.updateMatrix()
      studs.setMatrixAt(si, dummy.matrix)
      studs.setColorAt(si, tile.color)
      tile.stud = si++
    }
    if (p.kind === 'grass' && p.mountain === 0 && !occupied.has(`${p.x},${p.z}`)) tile.wet = 'lake'
    if (p.z === RIVER_Z && p.x < LAKE.x && p.kind !== 'sea' && p.mountain === 0) tile.wet = 'river'
    tiles.push(tile)
  }
  scene.add(plates, bricks, seaTiles, studs)

  const tileAt = (x: number, z: number): Tile | undefined => {
    const ix = Math.floor(x - GRID_X0)
    const iz = Math.floor(z - GRID_Z0)
    if (ix < 0 || ix >= COLS || iz < 0 || iz >= ROWS) return undefined
    return tiles[ix * ROWS + iz]
  }
  const groundY = (x: number, z: number) => tileAt(x, z)?.top ?? BASE_Y

  const seaList = tiles.filter((t) => t.kind === 'sea')
  const landList = tiles.filter((t) => t.kind !== 'sea')

  // ---------- Cây và hoa (gạch nhỏ ghép lại) ----------

  const trunkMat = plastic(0x7a4a2a)
  const leafMats = [plastic(0x2f8f3a), plastic(0x3ea34a), plastic(0x24782f)]
  const trees: THREE.Group[] = []
  const unitBox = track(new RoundedBoxGeometry(1, 1, 1, 2, 0.06))

  function brickMesh(mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, withStuds = true) {
    const g = new THREE.Group()
    const b = new THREE.Mesh(unitBox, mat)
    b.scale.set(w - GAP, h - GAP, d - GAP)
    b.castShadow = b.receiveShadow = true
    g.add(b)
    if (withStuds) {
      for (let sx = 0; sx < w; sx++) {
        for (let sz = 0; sz < d; sz++) {
          const s = new THREE.Mesh(studGeo, mat)
          s.position.set(sx - (w - 1) / 2, h / 2 + STUD_H / 2, sz - (d - 1) / 2)
          s.castShadow = true
          g.add(s)
        }
      }
    }
    g.position.set(x, y, z)
    return g
  }

  for (const [x, z, s] of TREE_SPOTS) {
    const tree = new THREE.Group()
    tree.add(brickMesh(trunkMat, 1, BRICK, 1, 0, BRICK / 2, 0, false))
    tree.add(brickMesh(trunkMat, 1, BRICK, 1, 0, BRICK * 1.5, 0, false))
    tree.add(brickMesh(pickOf(leafMats), 3, BRICK, 3, 0, BRICK * 2.5, 0))
    tree.add(brickMesh(pickOf(leafMats), 2, BRICK, 2, 0, BRICK * 3.5, 0))
    tree.add(brickMesh(pickOf(leafMats), 1, BRICK, 1, 0, BRICK * 4.5, 0))
    tree.position.set(x, groundY(x, z), z)
    tree.scale.setScalar(s * 0.55)
    tree.userData.base = s * 0.55
    trees.push(tree)
    scene.add(tree)
  }

  const flowers: THREE.Group[] = []
  const stemMat = plastic(0x2e7d32)
  const petalColors = [0xff4f7b, 0xff8a1f, 0xb05cd6, 0xffffff, 0xff3b30, 0xffd23f]
  const stemGeo = track(new THREE.CylinderGeometry(0.08, 0.08, 0.9, 8))
  const petalGeo = track(new THREE.CylinderGeometry(0.42, 0.42, 0.16, 5)) // hoa 5 cánh: tấm tròn 5 góc
  const centerGeo = track(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 12))
  const centerMat = plastic(0xffd23f)
  FLOWER_SPOTS.forEach(([x, z], i) => {
    const f = new THREE.Group()
    const stem = new THREE.Mesh(stemGeo, stemMat)
    stem.position.y = 0.45
    const petal = new THREE.Mesh(petalGeo, plastic(petalColors[i % petalColors.length]))
    petal.position.y = 0.95
    petal.rotation.y = rand(0, Math.PI)
    const center = new THREE.Mesh(centerGeo, centerMat)
    center.position.y = 1.08
    for (const m of [stem, petal, center]) m.castShadow = true
    f.add(stem, petal, center)
    f.position.set(x, groundY(x, z) + STUD_H, z)
    f.scale.setScalar(0.001)
    flowers.push(f)
    scene.add(f)
  })

  // ---------- Mặt trời: đĩa tròn vàng có núm, tia là các viên gạch nhỏ ----------

  const SUN_BRIGHT = new THREE.Color(0xffc81e)
  const SUN_PALE = new THREE.Color(0xd8d2bd)
  const sunMat = plastic(0xffc81e, { emissive: 0xffb300, emissiveIntensity: 0.6 })
  const sunGroup = new THREE.Group()
  const disc = new THREE.Mesh(track(new THREE.CylinderGeometry(1.4, 1.4, 0.5, 40)), sunMat)
  disc.rotation.x = Math.PI / 2
  sunGroup.add(disc)
  for (const [sx, sy] of [
    [0, 0],
    [-0.6, -0.5],
    [0.6, -0.5],
    [-0.6, 0.5],
    [0.6, 0.5],
  ]) {
    const s = new THREE.Mesh(studGeo, sunMat)
    s.rotation.x = Math.PI / 2
    s.position.set(sx, sy, 0.25 + STUD_H / 2)
    sunGroup.add(s)
  }
  const rays = new THREE.Group()
  const rayGeo = track(new RoundedBoxGeometry(0.5, 0.8, 0.4, 2, 0.05))
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2
    const r = new THREE.Mesh(rayGeo, sunMat)
    r.position.set(Math.cos(a) * 2.05, Math.sin(a) * 2.05, 0)
    r.rotation.z = a - Math.PI / 2
    rays.add(r)
  }
  const glowMat = track(
    new THREE.SpriteMaterial({ map: track(softDot('rgba(255,225,120,0.85)', 'rgba(255,200,60,0)')), transparent: true, depthWrite: false }),
  )
  const glow = new THREE.Sprite(glowMat)
  glow.scale.setScalar(7)
  glow.position.z = -0.4
  sunGroup.add(glow, rays)
  sunGroup.position.set(-7, 10.5, -8)
  scene.add(sunGroup)

  // ---------- Cầu vồng: các vòng gạch bảy màu ----------

  const rainbow = new THREE.Group()
  const rainbowColors = [0xff3b30, 0xff9500, 0xffcc00, 0x34c759, 0x00a2ff, 0x3f51b5, 0x9c27b0]
  const rainbowMats: THREE.MeshStandardMaterial[] = []
  const rbGeo = track(new RoundedBoxGeometry(0.5, 0.62, 0.6, 2, 0.05))
  rainbowColors.forEach((c, i) => {
    const m = plastic(c, { transparent: true, opacity: 0 })
    rainbowMats.push(m)
    const R = 7.4 - i * 0.5
    const n = Math.ceil((Math.PI * R) / 0.6) + 1
    const band = new THREE.InstancedMesh(rbGeo, m, n)
    for (let k = 0; k < n; k++) {
      const a = (Math.PI * k) / (n - 1)
      dummy.position.set(Math.cos(a) * R, Math.sin(a) * R, 0)
      dummy.rotation.set(0, 0, a)
      dummy.updateMatrix()
      band.setMatrixAt(k, dummy.matrix)
    }
    dummy.rotation.set(0, 0, 0)
    rainbow.add(band)
  })
  rainbow.position.set(3, GRASS_TOP, -6.5)
  rainbow.visible = false
  scene.add(rainbow)
  let rainbowAmount = 0

  // ---------- Hạt: hơi nước, giọt mưa, bông tuyết ----------

  const vaporMat = plastic(0xffffff, { transparent: true, opacity: 0.7, roughness: 0.5 })
  const vaporMesh = new THREE.InstancedMesh(track(new THREE.IcosahedronGeometry(0.15, 1)), vaporMat, VAPOR_POOL)
  const rainMat = plastic(0x46a6ff, { transparent: true, opacity: 0.85, roughness: 0.08 })
  const rainMesh = new THREE.InstancedMesh(track(new THREE.CapsuleGeometry(0.06, 0.24, 2, 8)), rainMat, RAIN_POOL)
  const snowMesh = new THREE.InstancedMesh(track(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 6)), plastic(0xffffff), SNOW_POOL)
  for (const m of [vaporMesh, rainMesh, snowMesh]) {
    m.frustumCulled = false
    for (let i = 0; i < m.count; i++) m.setMatrixAt(i, HIDDEN)
    scene.add(m)
  }
  const newDrops = (n: number): Drop[] => Array.from({ length: n }, () => ({ x: 0, y: 0, z: 0, vy: 0, vx: 0, alive: false, spin: 0 }))
  const vapors = newDrops(VAPOR_POOL)
  const rains = newDrops(RAIN_POOL)
  const snows = newDrops(SNOW_POOL)

  // ---------- Mây: gạch 2×2 xếp chồng ----------

  const cloudBrickGeo = track(new RoundedBoxGeometry(2 - GAP, BRICK - GAP, 2 - GAP, 2, 0.08))
  const CLOUD_LAYOUT: [number, number, number][] = [
    [-3, 0, 0], [-1, 0, 0], [1, 0, 0], [3, 0, 0], [-1, 0, -2], [1, 0, -2],
    [-2, 1, -1], [0, 1, -1], [2, 1, -1],
    [-1, 2, -1], [1, 2, -0.6],
  ]
  const clouds: Cloud[] = []
  const WHITE = new THREE.Color(0xffffff)
  const GREY = new THREE.Color(0xa3acb8)
  const DARK = new THREE.Color(0x4b525e)

  function makeCloud(x: number): Cloud {
    const group = new THREE.Group()
    const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, transparent: true, opacity: 1 })
    const studsMesh = new THREE.InstancedMesh(studGeo, material, CLOUD_LAYOUT.length * 4)
    let k = 0
    for (const [bx, layer, bz] of CLOUD_LAYOUT) {
      const y = layer * BRICK - BRICK
      const b = new THREE.Mesh(cloudBrickGeo, material)
      b.position.set(bx, y, bz + 1)
      b.castShadow = true
      group.add(b)
      for (const [sx, sz] of [
        [-0.5, -0.5],
        [0.5, -0.5],
        [-0.5, 0.5],
        [0.5, 0.5],
      ]) {
        dummy.position.set(bx + sx, y + BRICK / 2 + STUD_H / 2, bz + 1 + sz)
        dummy.updateMatrix()
        studsMesh.setMatrixAt(k++, dummy.matrix)
      }
    }
    studsMesh.castShadow = true
    group.add(studsMesh)
    group.position.set(x, CLOUD_Y + rand(-0.4, 0.6), rand(-1.5, 0.5))
    group.scale.setScalar(0.01)
    scene.add(group)
    const c: Cloud = { group, material, water: 0.05, shown: 0, raining: 0, storm: false, fade: 1 }
    clouds.push(c)
    return c
  }

  function removeCloud(c: Cloud) {
    scene.remove(c.group)
    c.material.dispose()
    c.group.traverse((o) => o instanceof THREE.InstancedMesh && o.dispose())
    clouds.splice(clouds.indexOf(c), 1)
  }

  /** Mây gần vị trí x nhất (trong khoảng `range`), dùng để gom hơi nước. */
  function cloudNear(x: number, range: number): Cloud | null {
    let best: Cloud | null = null
    let d = range
    for (const c of clouds) {
      const dd = Math.abs(c.group.position.x - x)
      if (dd < d && c.raining <= 0 && c.water < 1) {
        d = dd
        best = c
      }
    }
    return best
  }

  /** Độ to của mây theo lượng nước (mây gạch rộng 8 núm). */
  const cloudScale = (shown: number) => 0.22 + shown * 0.36

  // ---------- Tia chớp: các thanh gạch vàng gấp khúc ----------

  const boltMat = track(new THREE.MeshBasicMaterial({ color: 0xffe94d, transparent: true }))
  const boltGeo = track(new THREE.BoxGeometry(1, 1, 1))
  const bolt = new THREE.Group()
  scene.add(bolt)
  let boltTime = 0
  let flash = 0

  function strike(c: Cloud) {
    bolt.clear()
    let x = c.group.position.x
    let y = c.group.position.y - 0.6
    const z = c.group.position.z + 0.8
    const ground = groundY(x, z - 0.8)
    const a = new THREE.Vector3()
    const b = new THREE.Vector3()
    while (y > ground) {
      const nx = x + rand(-0.7, 0.7)
      const ny = Math.max(ground, y - rand(0.6, 1.0))
      a.set(x, y, z)
      b.set(nx, ny, z)
      const seg = new THREE.Mesh(boltGeo, boltMat)
      seg.position.copy(a).add(b).multiplyScalar(0.5)
      seg.scale.set(0.16, a.distanceTo(b) + 0.1, 0.16)
      seg.rotation.z = Math.atan2(-(b.x - a.x), b.y - a.y)
      bolt.add(seg)
      x = nx
      y = ny
    }
    bolt.visible = true
    boltTime = 0.45
    flash = 1
    thunder()
  }

  /** Tiếng sấm: tiếng ồn trầm qua bộ lọc thấp, to rồi nhỏ dần. */
  function thunder() {
    const o = sfxOutput()
    if (!o || o.ctx.state !== 'running') return
    const { ctx, out } = o
    const len = Math.floor(ctx.sampleRate * 2.2)
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const data = buf.getChannelData(0)
    let last = 0
    for (let i = 0; i < len; i++) {
      last = (last + 0.04 * (Math.random() * 2 - 1)) / 1.04 // tiếng ồn "nâu", trầm
      data[i] = last * 3.5
    }
    const src = ctx.createBufferSource()
    src.buffer = buf
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 500
    const g = ctx.createGain()
    const t = ctx.currentTime
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(1.2, t + 0.05)
    g.gain.exponentialRampToValueAtTime(0.4, t + 0.6)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.1)
    src.connect(filter).connect(g).connect(out)
    src.start(t)
  }

  // ---------- Sự kiện cho React (không lặp lại liên tục) ----------

  const lastSaid = new Map<WeatherEvent, number>()
  let clock = 0
  function say(e: WeatherEvent, gap = 12) {
    const t = lastSaid.get(e)
    if (t !== undefined && clock - t < gap) return
    lastSaid.set(e, clock)
    onEvent(e)
  }

  // ---------- Trạng thái mô phỏng ----------

  let snowCover = 0 // 0…1
  let lakeLevel = 0.15 // 0…1
  let growth = 0 // 0…1 (hoa, cây)
  let vaporTimer = 0
  let evaporating = false
  let grewAnnounced = false
  let riverAnnounced = false

  function startRain(c: Cloud, storm: boolean) {
    c.raining = 3 + c.water * 3
    c.storm = storm
    if (storm) {
      strike(c)
      say('lightning', 4)
    } else if (state.cold) say('snow', 8)
    else say('rain', 8)
  }

  function spawnVapor(x: number, z: number) {
    const v = vapors.find((p) => !p.alive)
    if (!v) return
    v.alive = true
    v.x = x
    v.z = z
    v.y = SEA_TOP + PLATE
    v.vy = rand(1.2, 1.9)
    v.vx = rand(-0.15, 0.15)
  }

  function spawnDrop(c: Cloud) {
    const pool = state.cold ? snows : rains
    const d = pool.find((p) => !p.alive)
    if (!d) return
    const s = cloudScale(c.shown)
    d.alive = true
    d.x = c.group.position.x + rand(-3.5, 3.5) * s
    d.z = c.group.position.z + rand(-1, 1.5) * s
    d.y = c.group.position.y - BRICK * s
    d.vy = state.cold ? rand(0.9, 1.4) : rand(9, 12)
    d.vx = state.wind ? (state.cold ? 1.2 : 0.8) : 0
    d.spin = rand(0, Math.PI)
  }

  /** Giọt mưa / bông tuyết chạm đất: đất được tưới hoặc phủ tuyết. */
  function land(x: number, snow: boolean) {
    if (x < SEA_MAX) return // rơi xuống biển
    if (snow) snowCover = clamp01(snowCover + 0.0018)
    else {
      lakeLevel = clamp01(lakeLevel + 0.0012)
      growth = clamp01(growth + 0.0011)
    }
  }

  // ---------- Chạm và vuốt ----------

  const raycaster = new THREE.Raycaster()
  const pointer = new THREE.Vector2()
  // Chạm nhẹ (không kéo) là chạm vào vật; kéo quá DRAG_PX điểm ảnh là xoay cảnh.
  const DRAG_PX = 10
  let drag: { id: number; x: number; y: number; lastX: number; lastY: number; moved: boolean } | null = null
  const onPointerDown = (ev: PointerEvent) => {
    if (drag) return // ngón thứ hai: bỏ qua
    drag = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, lastX: ev.clientX, lastY: ev.clientY, moved: false }
    renderer.domElement.setPointerCapture(ev.pointerId)
  }
  const onPointerMove = (ev: PointerEvent) => {
    if (!drag || ev.pointerId !== drag.id) return
    if (!drag.moved && Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) < DRAG_PX) return
    drag.moved = true
    // Vuốt hết bề ngang cảnh: xoay chừng nửa vòng.
    const k = Math.PI / Math.max(300, renderer.domElement.clientWidth)
    yawGoal = THREE.MathUtils.clamp(yawGoal - (ev.clientX - drag.lastX) * k, -YAW_MAX, YAW_MAX)
    pitchGoal = THREE.MathUtils.clamp(pitchGoal + (ev.clientY - drag.lastY) * k, PITCH_MIN, PITCH_MAX)
    drag.lastX = ev.clientX
    drag.lastY = ev.clientY
  }
  const onPointerUp = (ev: PointerEvent) => {
    if (!drag || ev.pointerId !== drag.id) return
    const tapped = !drag.moved && ev.type === 'pointerup'
    drag = null
    if (tapped) onTap(ev)
  }
  const onTap = (ev: PointerEvent) => {
    const rect = renderer.domElement.getBoundingClientRect()
    pointer.set(((ev.clientX - rect.left) / rect.width) * 2 - 1, -((ev.clientY - rect.top) / rect.height) * 2 + 1)
    raycaster.setFromCamera(pointer, camera)

    // Mây (vùng chạm nới rộng: so khoảng cách tia tới tâm mây).
    let hit: Cloud | null = null
    let best = Infinity
    for (const c of clouds) {
      const r = 4 * cloudScale(Math.max(0.4, c.shown)) + 0.4
      const d = raycaster.ray.distanceToPoint(c.group.position)
      if (d < r && d < best) {
        best = d
        hit = c
      }
    }
    if (hit) {
      if (hit.raining > 0) return
      hit.group.userData.wobble = 0.4
      if (hit.water >= 0.85 && !state.cold) startRain(hit, true)
      else if (hit.water >= 0.35) startRain(hit, false)
      else say('cloudSmall', 3)
      return
    }
    if (raycaster.intersectObject(sunGroup, true).some((h) => h.object !== glow)) {
      sunGroup.userData.wobble = 0.5
      onSunTap()
      return
    }
    const seaHit = raycaster.intersectObject(seaTiles, false)
    if (seaHit.length > 0) {
      if (!state.sun) {
        say('needSun', 3)
        return
      }
      // Chạm biển khi có nắng: một chùm hơi nước bay lên ngay chỗ chạm.
      const p = seaHit[0].point
      for (let i = 0; i < 6; i++) spawnVapor(p.x + rand(-0.6, 0.6), p.z + rand(-0.6, 0.6))
      say('evaporate', 6)
    }
  }
  renderer.domElement.addEventListener('pointerdown', onPointerDown)
  renderer.domElement.addEventListener('pointermove', onPointerMove)
  renderer.domElement.addEventListener('pointerup', onPointerUp)
  renderer.domElement.addEventListener('pointercancel', onPointerUp)

  // ---------- Máy quay: vuốt để xoay cảnh quanh tâm (có giới hạn để không lạc khỏi cảnh) ----------

  const TARGET = new THREE.Vector3(0, 3.8, 0)
  const YAW_MAX = THREE.MathUtils.degToRad(75)
  const PITCH_MIN = THREE.MathUtils.degToRad(2)
  const PITCH_MAX = THREE.MathUtils.degToRad(48)
  const PITCH_START = THREE.MathUtils.degToRad(12)
  let dist = 20
  let yaw = 0
  let pitch = PITCH_START
  let yawGoal = 0
  let pitchGoal = PITCH_START

  function placeCamera() {
    const flat = dist * Math.cos(pitch)
    camera.position.set(TARGET.x + flat * Math.sin(yaw), TARGET.y + dist * Math.sin(pitch), TARGET.z + flat * Math.cos(yaw))
    camera.lookAt(TARGET)
  }

  function resize() {
    const w = host.clientWidth || 1
    const h = host.clientHeight || 1
    renderer.setSize(w, h, false)
    renderer.domElement.style.width = '100%'
    renderer.domElement.style.height = '100%'
    camera.aspect = w / h
    // Màn dọc thì lùi máy quay xa hơn để vẫn thấy biển, đồng cỏ và núi.
    const needHalfWidth = camera.aspect < 1 ? 9 : 14.5
    const vFov = THREE.MathUtils.degToRad(camera.fov)
    const distForWidth = needHalfWidth / (Math.tan(vFov / 2) * camera.aspect)
    dist = Math.min(70, Math.max(20, distForWidth))
    camera.updateProjectionMatrix()
    placeCamera()
  }
  const ro = new ResizeObserver(resize)
  ro.observe(host)
  resize()

  // Mây đầu tiên, nhỏ, trên biển.
  makeCloud(-8)

  // ---------- Vòng lặp ----------

  const skyDay = new THREE.Color(0x8fd3ff)
  const skyGrey = new THREE.Color(0x9fb0c0)
  const skyCold = new THREE.Color(0xcfe3f2)
  const skyStorm = new THREE.Color(0x56606e)
  const sky = new THREE.Color()
  const tmp = new THREE.Color()
  scene.background = sky
  let sunAmount = state.sun ? 1 : 0
  let coldAmount = state.cold ? 1 : 0

  const timer = new THREE.Timer()
  let raf = 0
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick)
    timer.update(now)
    const dt = Math.min(0.05, timer.getDelta())
    clock += dt

    // Máy quay đuổi theo góc vuốt cho mượt.
    const ease = Math.min(1, dt * 8)
    if (Math.abs(yawGoal - yaw) > 1e-4 || Math.abs(pitchGoal - pitch) > 1e-4) {
      yaw += (yawGoal - yaw) * ease
      pitch += (pitchGoal - pitch) * ease
      placeCamera()
    }

    sunAmount += ((state.sun ? 1 : 0) - sunAmount) * Math.min(1, dt * 2.5)
    coldAmount += ((state.cold ? 1 : 0) - coldAmount) * Math.min(1, dt * 2)

    // Mặt trời luôn quay mặt về phía bé; tắt nắng thì nhỏ lại, nhạt màu, tia ngừng quay.
    sunGroup.quaternion.copy(camera.quaternion)
    rays.rotation.z += dt * 0.4 * sunAmount
    const wob = (sunGroup.userData.wobble as number | undefined) ?? 0
    sunGroup.userData.wobble = Math.max(0, wob - dt)
    sunGroup.scale.setScalar(0.7 + sunAmount * 0.3 + Math.sin(wob * 20) * wob * 0.3)
    sunMat.color.copy(SUN_PALE).lerp(SUN_BRIGHT, sunAmount)
    sunMat.emissiveIntensity = 0.6 * sunAmount
    glowMat.opacity = sunAmount
    sunLight.intensity = 0.7 + sunAmount * 1.7

    // Bốc hơi.
    const rate = sunAmount * (1 - coldAmount * 0.65) // hơi nước mỗi giây (tương đối)
    if (state.sun && rate > 0.2) {
      vaporTimer += dt * rate * 7
      while (vaporTimer > 1) {
        vaporTimer -= 1
        spawnVapor(rand(GRID_X0 + 2, SEA_MAX - 0.5), rand(-3, 3))
      }
      if (!evaporating) {
        evaporating = true
        say('evaporate', 20)
      }
    } else evaporating = false

    // Hơi nước bay lên, tới độ cao của mây thì gom vào mây.
    for (let i = 0; i < VAPOR_POOL; i++) {
      const v = vapors[i]
      if (!v.alive) continue
      v.y += v.vy * dt
      v.x += (v.vx + (state.wind ? 0.6 : 0)) * dt + Math.sin(clock * 3 + i) * dt * 0.2
      if (v.y >= CLOUD_Y - 0.8) {
        v.alive = false
        vaporMesh.setMatrixAt(i, HIDDEN)
        let c = cloudNear(v.x, 3.5)
        if (!c && clouds.length < MAX_CLOUDS && v.x < BEACH_MAX + 2) {
          c = makeCloud(v.x)
          say('cloud', 20)
        }
        if (c) {
          const before = c.water
          c.water = Math.min(1, c.water + 0.035)
          if (before < 0.35 && c.water >= 0.35) say('cloud', 20)
          if (before < 0.85 && c.water >= 0.85) say('cloudFull', 15)
        }
        continue
      }
      dummy.position.set(v.x, v.y, v.z)
      dummy.scale.setScalar(0.7 + Math.min(1, v.y / CLOUD_Y) * 0.8)
      dummy.updateMatrix()
      vaporMesh.setMatrixAt(i, dummy.matrix)
    }
    dummy.scale.setScalar(1)
    vaporMesh.instanceMatrix.needsUpdate = true

    // Mây.
    for (const c of [...clouds]) {
      if (state.wind) c.group.position.x += dt * 1.1
      // Gió đẩy mây vượt qua phía phải thì vòng lại từ bên trái.
      if (c.group.position.x > WRAP_X) c.group.position.x = -WRAP_X
      // Mây tới núi, đủ nước: lên cao, lạnh đi, đổ mưa.
      const nearMountain = Math.abs(c.group.position.x - MOUNTAIN_X) < 2.2
      const targetY = CLOUD_Y + (nearMountain ? 1.4 : 0)
      c.group.position.y += (targetY - c.group.position.y) * Math.min(1, dt)
      if (c.raining <= 0) {
        if (nearMountain && c.water >= 0.45) {
          startRain(c, false)
          say('mountain', 15)
        } else if (c.water >= 1) startRain(c, !state.cold) // đầy quá thì tự mưa
      }

      if (c.raining > 0) {
        c.raining -= dt
        c.water = Math.max(0, c.water - dt * 0.12)
        const n = state.cold ? 2.5 : 10
        for (let k = 0; k < Math.ceil(n * dt * 60 * 0.25); k++) spawnDrop(c)
        if (c.storm && Math.random() < dt * 0.5) strike(c)
        if (c.water <= 0.02) c.raining = 0
      }
      if (c.raining <= 0) c.storm = false

      c.shown += (c.water - c.shown) * Math.min(1, dt * 2)
      const wobble = (c.group.userData.wobble as number | undefined) ?? 0
      c.group.userData.wobble = Math.max(0, wobble - dt)
      const s = cloudScale(c.shown) * (1 + Math.sin(wobble * 25) * wobble * 0.25)
      // Mây hết nước thì mờ dần rồi biến mất (vẫn giữ ít nhất một mây nhỏ).
      if (c.water <= 0.03 && c.raining <= 0 && clouds.length > 1) c.fade -= dt * 0.6
      else c.fade = Math.min(1, c.fade + dt)
      c.group.scale.setScalar(s * Math.max(0.01, c.fade))
      c.material.opacity = clamp01(c.fade)
      // Màu: trắng → xám → đen theo lượng nước.
      if (c.shown < 0.5) tmp.copy(WHITE).lerp(GREY, c.shown / 0.5)
      else tmp.copy(GREY).lerp(DARK, (c.shown - 0.5) / 0.5)
      c.material.color.copy(tmp)
      if (c.fade <= 0) removeCloud(c)
    }

    // Mưa.
    for (let i = 0; i < RAIN_POOL; i++) {
      const d = rains[i]
      if (!d.alive) continue
      d.y -= d.vy * dt
      d.x += d.vx * dt
      if (d.y <= groundY(d.x, d.z)) {
        d.alive = false
        rainMesh.setMatrixAt(i, HIDDEN)
        land(d.x, false)
        continue
      }
      dummy.position.set(d.x, d.y, d.z)
      dummy.rotation.set(0, 0, d.vx * 0.05)
      dummy.updateMatrix()
      rainMesh.setMatrixAt(i, dummy.matrix)
    }
    rainMesh.instanceMatrix.needsUpdate = true

    // Tuyết.
    for (let i = 0; i < SNOW_POOL; i++) {
      const d = snows[i]
      if (!d.alive) continue
      d.y -= d.vy * dt
      d.x += (d.vx + Math.sin(clock * 2 + i) * 0.5) * dt
      if (d.y <= groundY(d.x, d.z) + 0.05) {
        d.alive = false
        snowMesh.setMatrixAt(i, HIDDEN)
        land(d.x, true)
        continue
      }
      d.spin += dt * 2
      dummy.position.set(d.x, d.y, d.z)
      dummy.rotation.set(Math.sin(d.spin) * 0.8, d.spin, Math.cos(d.spin) * 0.5)
      dummy.updateMatrix()
      snowMesh.setMatrixAt(i, dummy.matrix)
    }
    dummy.rotation.set(0, 0, 0)
    snowMesh.instanceMatrix.needsUpdate = true

    // Tuyết tan khi trời ấm và có nắng.
    if (!state.cold && snowCover > 0) {
      const before = snowCover
      snowCover = clamp01(snowCover - dt * 0.06 * (0.3 + sunAmount))
      lakeLevel = clamp01(lakeLevel + (before - snowCover) * 0.5)
      if (before > 0.25) say('melt', 25)
    }

    // Hồ: đầy lên khi mưa, chảy dần ra biển qua sông.
    const flowing = lakeLevel > 0.3
    if (flowing) lakeLevel = Math.max(0.15, lakeLevel - dt * 0.012)
    if (flowing && !riverAnnounced && lakeLevel > 0.45) {
      riverAnnounced = true
      say('river', 30)
    }
    if (!flowing) riverAnnounced = false
    const rx = 1.2 + lakeLevel * 1.8
    const rz = 1 + lakeLevel * 1.4
    const frozen = clamp01(snowCover * 1.5)
    const groundSnow = clamp01((snowCover - 0.12) * 1.3)

    // Sóng biển: các ô nước nhấp nhô.
    for (const t of seaList) {
      dummy.position.set(t.x, t.top - PLATE / 2 + Math.sin(clock * 2 + t.x * 0.6 + t.z * 0.45) * 0.07, t.z)
      dummy.updateMatrix()
      seaTiles.setMatrixAt(t.topIndex, dummy.matrix)
      tmp.copy(SEA).lerp(WATER_LIGHT, 0.25 + 0.25 * Math.sin(clock * 1.5 + t.x * 0.8 - t.z * 0.3))
      seaTiles.setColorAt(t.topIndex, tmp)
    }
    seaTiles.instanceMatrix.needsUpdate = true
    seaTiles.instanceColor!.needsUpdate = true

    // Mặt đất: ô nước (hồ, sông), tuyết phủ, cỏ úa khi lạnh.
    for (const t of landList) {
      const inLake = t.wet !== null && t.kind === 'grass' && ((t.x - LAKE.x) / rx) ** 2 + ((t.z - LAKE.z) / rz) ** 2 <= 1
      const inRiver = t.wet === 'river' && flowing && !inLake
      const water = inLake || inRiver
      if (water) {
        // Sông: vân sáng chạy về phía biển. Hồ: lăn tăn nhẹ.
        const shimmer = inRiver ? 0.5 + 0.5 * Math.sin(clock * 4 + t.x * 1.6) : 0.3 + 0.2 * Math.sin(clock * 1.2 + t.x + t.z)
        tmp.copy(WATER).lerp(WATER_LIGHT, shimmer * 0.5).lerp(ICE, frozen)
      } else if (t.mountain > 0) {
        // Đỉnh núi cao phủ tuyết trước.
        const snowHere = clamp01(snowCover * 2.4 - (1 - t.mountain / 5) * 1.2)
        tmp.copy(t.color).lerp(SNOW, snowHere)
      } else {
        tmp.copy(t.color)
        if (t.kind === 'grass') tmp.lerp(FROST, coldAmount * 0.45)
        tmp.lerp(SNOW, groundSnow * 0.95)
      }
      const mesh = t.topMesh === 'brick' ? bricks : plates
      mesh.setColorAt(t.topIndex, tmp)
      if (t.stud >= 0) {
        studs.setColorAt(t.stud, tmp)
        if (water !== t.water) {
          // Ô nước là tấm phẳng: ẩn núm.
          if (water) studs.setMatrixAt(t.stud, HIDDEN)
          else {
            dummy.position.set(t.x, t.top + STUD_H / 2, t.z)
            dummy.updateMatrix()
            studs.setMatrixAt(t.stud, dummy.matrix)
          }
          studs.instanceMatrix.needsUpdate = true
        }
      }
      t.water = water
    }
    plates.instanceColor!.needsUpdate = true
    bricks.instanceColor!.needsUpdate = true
    studs.instanceColor!.needsUpdate = true

    // Cây và hoa lớn lên khi được tưới.
    trees.forEach((t, i) => {
      const base = t.userData.base as number
      t.scale.setScalar(base * (1 + growth * 0.35))
      t.rotation.z = state.wind ? Math.sin(clock * 3 + i) * 0.05 : 0
    })
    flowers.forEach((f, i) => {
      const own = clamp01(growth * 1.6 - (i / flowers.length) * 0.6)
      const target = state.cold && snowCover > 0.4 ? 0.001 : Math.max(0.001, own)
      const s = f.scale.x + (target - f.scale.x) * Math.min(1, dt * 2)
      f.scale.setScalar(s)
      f.rotation.z = state.wind ? Math.sin(clock * 4 + i) * 0.15 : 0
    })
    if (growth > 0.55 && !grewAnnounced) {
      grewAnnounced = true
      say('grow', 30)
    }

    // Cầu vồng: đang mưa (không phải tuyết) mà có nắng.
    const rainingNow = clouds.some((c) => c.raining > 0) && !state.cold
    const wantRainbow = rainingNow && state.sun ? 1 : 0
    const beforeRb = rainbowAmount
    rainbowAmount += (wantRainbow - rainbowAmount) * Math.min(1, dt * (wantRainbow ? 0.8 : 0.4))
    if (beforeRb < 0.5 && rainbowAmount >= 0.5) say('rainbow', 15)
    rainbowMats.forEach((m) => (m.opacity = rainbowAmount))
    rainbow.visible = rainbowAmount > 0.01

    // Tia chớp, ánh chớp.
    if (boltTime > 0) {
      boltTime -= dt
      boltMat.opacity = clamp01(boltTime / 0.45) * (Math.random() > 0.3 ? 1 : 0.3)
      if (boltTime <= 0) bolt.visible = false
    }
    flash = Math.max(0, flash - dt * 3)

    // Bầu trời: xanh khi nắng, xám khi tắt nắng hoặc mưa nhiều, nhạt khi lạnh, tối khi bão.
    const anyStorm = clouds.some((c) => c.storm)
    const grey = Math.max(1 - sunAmount, rainingNow ? 0.45 : 0)
    sky.copy(skyDay).lerp(skyGrey, grey).lerp(skyCold, coldAmount * 0.55)
    if (anyStorm) sky.lerp(skyStorm, 0.55)
    sky.lerp(WHITE, flash * 0.6)
    hemi.intensity = 0.8 + sunAmount * 0.4 + flash * 1.2

    renderer.render(scene, camera)
  }
  raf = requestAnimationFrame(tick)

  return {
    set(next) {
      state = { ...next }
    },
    destroy() {
      cancelAnimationFrame(raf)
      ro.disconnect()
      renderer.domElement.removeEventListener('pointerdown', onPointerDown)
      renderer.domElement.removeEventListener('pointermove', onPointerMove)
      renderer.domElement.removeEventListener('pointerup', onPointerUp)
      renderer.domElement.removeEventListener('pointercancel', onPointerUp)
      ;[...clouds].forEach(removeCloud)
      scene.traverse((o) => o instanceof THREE.InstancedMesh && o.dispose())
      disposables.forEach((d) => d.dispose())
      renderer.dispose()
      renderer.domElement.remove()
    },
  }
}
