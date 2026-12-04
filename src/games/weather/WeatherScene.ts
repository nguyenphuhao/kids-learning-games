// Cảnh 3D (three.js) của trò "Thời tiết vui": biển bên trái, bãi cát, đồng cỏ có hồ và hoa ở giữa,
// núi bên phải. Chỉ tải khi mở trò.
//
// Mô phỏng đơn giản cho bé:
//   - Mặt trời bật + trời ấm: nước biển bốc hơi (chấm trắng bay lên). Trời lạnh thì bốc hơi chậm.
//   - Hơi nước lên cao gom lại thành mây; mây càng nhiều nước càng to và càng xám.
//   - Chạm mây đủ to: mưa (trời lạnh thì thành tuyết). Mây đầy nước thì tự đổ mưa.
//     Chạm mây đen thật đầy: sấm chớp rồi mưa.
//   - Mưa rơi xuống đất: hồ đầy lên, hoa lớn lên, nước theo sông chảy ra biển.
//   - Đang mưa mà có nắng: cầu vồng.
//   - Tuyết phủ trắng núi và đất; trời ấm có nắng thì tuyết tan.
//   - Gió thổi mây sang phải; mây gặp núi thì lên cao, lạnh đi, đổ mưa.
// Vuốt trên cảnh để xoay máy quay quanh cảnh (trái/phải tới 75°, lên/xuống 2°–48°); chạm nhẹ là chạm vật.
// Cảnh báo sự kiện cho React (onEvent) để hiện chữ và đọc lời giải thích.

import * as THREE from 'three'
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

// Bố cục theo trục x (đơn vị cảnh).
const SEA_MIN = -14
const SEA_MAX = -3.2
const MOUNTAIN_X = 6.5
const CLOUD_Y = 6.2
const MAX_CLOUDS = 3
const WRAP_X = 13

const VAPOR_POOL = 160
const RAIN_POOL = 700
const SNOW_POOL = 500

type Cloud = {
  group: THREE.Group
  material: THREE.MeshLambertMaterial
  water: number // 0…1
  shown: number // kích thước đang hiện (đuổi theo water cho mượt)
  raining: number // giây mưa còn lại
  storm: boolean
  fade: number // 1: hiện hẳn; giảm dần khi tan hết nước
}

type Drop = { x: number; y: number; z: number; vy: number; vx: number; alive: boolean; cloud: Cloud | null }

const rand = (a: number, b: number) => a + Math.random() * (b - a)
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

/** Đốm tròn mềm (vẽ trên canvas) cho hơi nước, bông tuyết, quầng sáng mặt trời. */
function softDot(inner: string, outer: string): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  grad.addColorStop(0, inner)
  grad.addColorStop(0.5, inner)
  grad.addColorStop(1, outer)
  g.fillStyle = grad
  g.fillRect(0, 0, 64, 64)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/** Vân nước chảy trên sông (dịch chuyển theo thời gian). */
function stripes(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 16
  c.height = 64
  const g = c.getContext('2d')!
  g.fillStyle = '#4fa8e8'
  g.fillRect(0, 0, 16, 64)
  g.fillStyle = '#a9dcff'
  for (let y = 0; y < 64; y += 16) g.fillRect(0, y, 16, 4)
  const tex = new THREE.CanvasTexture(c)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

export type WeatherCallbacks = {
  onEvent: (e: WeatherEvent) => void
  /** Bé chạm vào mặt trời (React bật/tắt nắng, như nút ☀️). */
  onSunTap: () => void
}

export function createWeatherScene(host: HTMLElement, initial: WeatherState, { onEvent, onSunTap }: WeatherCallbacks): WeatherHandle {
  let state = { ...initial }

  const renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  host.appendChild(renderer.domElement)
  renderer.domElement.style.touchAction = 'none'

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200)

  const hemi = new THREE.HemisphereLight(0xffffff, 0x6a8f5a, 1.6)
  scene.add(hemi)
  const sunLight = new THREE.DirectionalLight(0xfff2cc, 1.6)
  sunLight.position.set(-6, 12, 8)
  scene.add(sunLight)

  const disposables: { dispose: () => void }[] = []
  const track = <T extends { dispose: () => void }>(x: T): T => {
    disposables.push(x)
    return x
  }
  const lambert = (color: THREE.ColorRepresentation, extra: THREE.MeshLambertMaterialParameters = {}) =>
    track(new THREE.MeshLambertMaterial({ color, ...extra }))

  // ---------- Mặt đất, biển, núi ----------

  const sea = new THREE.Mesh(track(new THREE.BoxGeometry(SEA_MAX - SEA_MIN + 2, 1, 12)), lambert(0x2f8fdc))
  sea.position.set((SEA_MIN + SEA_MAX) / 2 - 1, -0.6, 0)
  scene.add(sea)

  // Sóng nhỏ trên mặt biển (vài dải sáng nhấp nhô).
  const waves: THREE.Mesh[] = []
  const waveMat = lambert(0x8fd0ff, { transparent: true, opacity: 0.8 })
  const waveGeo = track(new THREE.BoxGeometry(1.6, 0.06, 0.18))
  for (let i = 0; i < 14; i++) {
    const w = new THREE.Mesh(waveGeo, waveMat)
    w.position.set(rand(SEA_MIN + 1, SEA_MAX - 0.8), -0.08, rand(-4, 4))
    w.userData.phase = rand(0, Math.PI * 2)
    waves.push(w)
    scene.add(w)
  }

  const beach = new THREE.Mesh(track(new THREE.BoxGeometry(2.2, 1, 12)), lambert(0xf3d98b))
  beach.position.set(SEA_MAX + 0.6, -0.45, 0)
  scene.add(beach)

  const groundMat = lambert(0x7cc95b)
  const ground = new THREE.Mesh(track(new THREE.BoxGeometry(20, 1, 12)), groundMat)
  ground.position.set(SEA_MAX + 1.7 + 10, -0.4, 0)
  scene.add(ground)

  // Lớp tuyết phủ trên đất (hiện dần khi có tuyết).
  const snowGroundMat = lambert(0xffffff, { transparent: true, opacity: 0 })
  const snowGround = new THREE.Mesh(track(new THREE.BoxGeometry(20, 0.05, 12)), snowGroundMat)
  snowGround.position.set(ground.position.x, 0.12, 0)
  scene.add(snowGround)

  // Núi: hai khối nón, đỉnh có mũ tuyết (hiện khi có tuyết).
  const mountainMat = lambert(0x8d7b6a, { flatShading: true })
  const capMat = lambert(0xffffff, { transparent: true, opacity: 0, flatShading: true })
  const mountains: { x: number; z: number; h: number; r: number }[] = [
    { x: MOUNTAIN_X, z: -2.5, h: 6.5, r: 3.4 },
    { x: MOUNTAIN_X + 3.2, z: -1, h: 4.8, r: 2.8 },
  ]
  for (const m of mountains) {
    const body = new THREE.Mesh(track(new THREE.ConeGeometry(m.r, m.h, 7)), mountainMat)
    body.position.set(m.x, m.h / 2 - 0.1, m.z)
    scene.add(body)
    const capH = m.h * 0.32
    const cap = new THREE.Mesh(track(new THREE.ConeGeometry(m.r * 0.33, capH, 7)), capMat)
    cap.position.set(m.x, m.h - capH / 2 - 0.08, m.z)
    cap.scale.setScalar(1.04)
    scene.add(cap)
  }

  // Hồ nước giữa đồng cỏ, đầy lên khi mưa.
  const lakeMat = lambert(0x3d9be0, { transparent: true, opacity: 0.95 })
  const lake = new THREE.Mesh(track(new THREE.CylinderGeometry(1, 1, 0.08, 32)), lakeMat)
  lake.position.set(1.8, 0.12, 1.2)
  scene.add(lake)

  // Sông nhỏ từ hồ chảy ra biển.
  const riverTex = track(stripes())
  riverTex.repeat.set(1, 4)
  const riverMat = track(new THREE.MeshLambertMaterial({ map: riverTex, transparent: true, opacity: 0 }))
  const riverLen = lake.position.x - SEA_MAX + 0.4
  const river = new THREE.Mesh(track(new THREE.PlaneGeometry(riverLen, 0.7)), riverMat)
  river.rotation.x = -Math.PI / 2
  river.rotation.z = Math.PI / 2 // vân chạy dọc theo chiều dài sông
  river.position.set((lake.position.x + SEA_MAX) / 2 - 0.4, 0.135, lake.position.z + 0.3)
  riverTex.rotation = Math.PI / 2
  scene.add(river)

  // Cây và hoa (lớn lên khi được tưới mưa).
  const trunkMat = lambert(0x8d5a3b)
  const leafMat = lambert(0x3f9d45, { flatShading: true })
  const trees: THREE.Group[] = []
  for (const [x, z, s] of [
    [-0.8, -2.6, 1],
    [3.8, -3.4, 1.2],
    [4.6, 2.6, 0.9],
  ] as const) {
    const tree = new THREE.Group()
    const trunk = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.24, 1.2, 8)), trunkMat)
    trunk.position.y = 0.6
    const crown = new THREE.Mesh(track(new THREE.IcosahedronGeometry(0.9, 0)), leafMat)
    crown.position.y = 1.7
    tree.add(trunk, crown)
    tree.position.set(x, 0.1, z)
    tree.userData.base = s
    tree.scale.setScalar(s * 0.75)
    trees.push(tree)
    scene.add(tree)
  }

  const flowers: THREE.Group[] = []
  const stemMat = lambert(0x2e7d32)
  const centerMat = lambert(0xffeb3b)
  const petalColors = [0xff5c8a, 0xff8a3d, 0xba68c8, 0xffffff, 0xff5252]
  const stemGeo = track(new THREE.CylinderGeometry(0.035, 0.035, 0.6, 6))
  const centerGeo = track(new THREE.SphereGeometry(0.09, 10, 8))
  const petalGeo = track(new THREE.SphereGeometry(0.1, 10, 8))
  for (let i = 0; i < 16; i++) {
    const f = new THREE.Group()
    const stem = new THREE.Mesh(stemGeo, stemMat)
    stem.position.y = 0.3
    const center = new THREE.Mesh(centerGeo, centerMat)
    center.position.y = 0.62
    f.add(stem, center)
    const pMat = lambert(petalColors[i % petalColors.length])
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2
      const p = new THREE.Mesh(petalGeo, pMat)
      p.position.set(Math.cos(a) * 0.14, 0.62, Math.sin(a) * 0.14)
      p.scale.set(1, 0.5, 1)
      f.add(p)
    }
    const angle = rand(0, Math.PI * 2)
    const dist = rand(1.8, 3.2)
    f.position.set(lake.position.x + Math.cos(angle) * dist * 1.2, 0.1, lake.position.z + Math.sin(angle) * dist * 0.8)
    f.scale.setScalar(0.001)
    flowers.push(f)
    scene.add(f)
  }

  // ---------- Mặt trời ----------

  const sunGroup = new THREE.Group()
  const SUN_BRIGHT = new THREE.Color(0xffd23f)
  const RAY_BRIGHT = new THREE.Color(0xffc107)
  const SUN_PALE = new THREE.Color(0xd9d4c0)
  const sunCoreMat = track(new THREE.MeshBasicMaterial({ color: 0xffd23f }))
  const sunCore = new THREE.Mesh(track(new THREE.SphereGeometry(1, 24, 16)), sunCoreMat)
  const glowTex = track(softDot('rgba(255,230,120,0.9)', 'rgba(255,200,60,0)'))
  const glowMat = track(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false }))
  const glow = new THREE.Sprite(glowMat)
  glow.scale.setScalar(4.2)
  const rays = new THREE.Group()
  const rayMat = track(new THREE.MeshBasicMaterial({ color: 0xffc107 }))
  const rayGeo = track(new THREE.ConeGeometry(0.18, 0.7, 6))
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2
    const r = new THREE.Mesh(rayGeo, rayMat)
    r.position.set(Math.cos(a) * 1.55, Math.sin(a) * 1.55, 0)
    r.rotation.z = a - Math.PI / 2
    rays.add(r)
  }
  sunGroup.add(glow, sunCore, rays)
  sunGroup.position.set(-10, 11.5, -8)
  scene.add(sunGroup)

  // ---------- Cầu vồng ----------

  const rainbow = new THREE.Group()
  const rainbowColors = [0xff3b30, 0xff9500, 0xffcc00, 0x34c759, 0x00a2ff, 0x3f51b5, 0x9c27b0]
  const rainbowMats: THREE.MeshBasicMaterial[] = []
  rainbowColors.forEach((c, i) => {
    const m = track(new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false }))
    rainbowMats.push(m)
    const arc = new THREE.Mesh(track(new THREE.TorusGeometry(6.6 - i * 0.26, 0.13, 6, 48, Math.PI)), m)
    rainbow.add(arc)
  })
  rainbow.position.set(2.5, 0, -7)
  scene.add(rainbow)
  let rainbowAmount = 0

  // ---------- Hạt: hơi nước, mưa, tuyết ----------

  const vaporTex = track(softDot('rgba(255,255,255,0.95)', 'rgba(255,255,255,0)'))
  const vaporPos = new Float32Array(VAPOR_POOL * 3)
  const vaporGeo = track(new THREE.BufferGeometry())
  vaporGeo.setAttribute('position', new THREE.BufferAttribute(vaporPos, 3))
  const vaporMat = track(new THREE.PointsMaterial({ size: 0.55, map: vaporTex, transparent: true, depthWrite: false, opacity: 0.85 }))
  const vaporPoints = new THREE.Points(vaporGeo, vaporMat)
  vaporPoints.frustumCulled = false
  scene.add(vaporPoints)
  const vapors: Drop[] = Array.from({ length: VAPOR_POOL }, () => ({ x: 0, y: -100, z: 0, vy: 0, vx: 0, alive: false, cloud: null }))

  const rainPos = new Float32Array(RAIN_POOL * 6)
  const rainGeo = track(new THREE.BufferGeometry())
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3))
  const rainMat = track(new THREE.LineBasicMaterial({ color: 0x3f8fe0, transparent: true, opacity: 0.85 }))
  const rainLines = new THREE.LineSegments(rainGeo, rainMat)
  rainLines.frustumCulled = false
  scene.add(rainLines)
  const rains: Drop[] = Array.from({ length: RAIN_POOL }, () => ({ x: 0, y: -100, z: 0, vy: 0, vx: 0, alive: false, cloud: null }))

  const snowTex = track(softDot('rgba(255,255,255,1)', 'rgba(255,255,255,0)'))
  const snowPos = new Float32Array(SNOW_POOL * 3)
  const snowGeo = track(new THREE.BufferGeometry())
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3))
  const snowMat = track(new THREE.PointsMaterial({ size: 0.32, map: snowTex, transparent: true, depthWrite: false }))
  const snowPoints = new THREE.Points(snowGeo, snowMat)
  snowPoints.frustumCulled = false
  scene.add(snowPoints)
  const snows: Drop[] = Array.from({ length: SNOW_POOL }, () => ({ x: 0, y: -100, z: 0, vy: 0, vx: 0, alive: false, cloud: null }))

  // ---------- Mây ----------

  const cloudGeo = track(new THREE.IcosahedronGeometry(1, 2))
  const clouds: Cloud[] = []
  const WHITE = new THREE.Color(0xffffff)
  const GREY = new THREE.Color(0x9aa4b2)
  const DARK = new THREE.Color(0x4a5260)

  function makeCloud(x: number): Cloud {
    const group = new THREE.Group()
    const material = track(new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 1 }))
    const puffs: [number, number, number, number][] = [
      [0, 0, 0, 1],
      [-1.1, -0.25, 0.1, 0.75],
      [1.1, -0.2, 0, 0.8],
      [-0.5, 0.45, -0.2, 0.7],
      [0.6, 0.4, 0.15, 0.72],
      [0, -0.3, 0.55, 0.65],
    ]
    for (const [px, py, pz, s] of puffs) {
      const m = new THREE.Mesh(cloudGeo, material)
      m.position.set(px, py, pz)
      m.scale.setScalar(s)
      group.add(m)
    }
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

  // ---------- Tia chớp ----------

  const boltMat = track(new THREE.LineBasicMaterial({ color: 0xfff59d, transparent: true, opacity: 1 }))
  const boltGeo = track(new THREE.BufferGeometry())
  const bolt = new THREE.Line(boltGeo, boltMat)
  bolt.visible = false
  bolt.frustumCulled = false
  scene.add(bolt)
  let boltTime = 0
  let flash = 0

  function strike(c: Cloud) {
    const pts: THREE.Vector3[] = []
    let x = c.group.position.x
    const z = c.group.position.z + 0.6
    for (let y = c.group.position.y - 0.6; y > 0.1; y -= 0.7) {
      pts.push(new THREE.Vector3(x, y, z))
      x += rand(-0.5, 0.5)
    }
    pts.push(new THREE.Vector3(x, 0.1, z))
    boltGeo.setFromPoints(pts)
    bolt.visible = true
    boltTime = 0.45
    flash = 1
    thunder()
  }

  /** Tiếng sấm: tiếng ồn trắng qua bộ lọc thấp, to rồi nhỏ dần. */
  function thunder() {
    {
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

  // ---------- Chạm ----------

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
      const center = c.group.position
      const r = 1.6 * Math.max(0.6, c.shown) + 0.4
      const d = raycaster.ray.distanceToPoint(center)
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
    if (raycaster.intersectObject(sunGroup, true).length > 0) {
      sunGroup.userData.wobble = 0.5
      onSunTap()
      return
    }
    const seaHit = raycaster.intersectObjects([sea, ...waves], false)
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

  function spawnVapor(x: number, z: number) {
    const v = vapors.find((p) => !p.alive)
    if (!v) return
    v.alive = true
    v.x = x
    v.z = z
    v.y = 0
    v.vy = rand(1.2, 1.9)
    v.vx = rand(-0.15, 0.15)
  }

  function spawnDrop(c: Cloud) {
    const pool = state.cold ? snows : rains
    const d = pool.find((p) => !p.alive)
    if (!d) return
    const s = Math.max(0.6, c.shown)
    d.alive = true
    d.cloud = c
    d.x = c.group.position.x + rand(-1.5, 1.5) * s
    d.z = c.group.position.z + rand(-0.7, 0.9)
    d.y = c.group.position.y - 0.5 * s
    d.vy = state.cold ? rand(0.9, 1.4) : rand(9, 12)
    d.vx = state.wind ? (state.cold ? 1.2 : 0.8) : 0
  }

  /** Giọt mưa / bông tuyết chạm đất: đất được tưới hoặc phủ tuyết. */
  function land(x: number, snow: boolean) {
    if (x < SEA_MAX) return // rơi xuống biển
    if (snow) snowCover = clamp01(snowCover + 0.0016)
    else {
      lakeLevel = clamp01(lakeLevel + 0.0012)
      growth = clamp01(growth + 0.0011)
    }
  }

  // ---------- Kích thước, khung hình ----------

  // ---------- Máy quay: vuốt để xoay cảnh quanh tâm (có giới hạn để không lạc khỏi cảnh) ----------

  const TARGET = new THREE.Vector3(0, 3.6, 0)
  const YAW_MAX = THREE.MathUtils.degToRad(75)
  const PITCH_MIN = THREE.MathUtils.degToRad(2)
  const PITCH_MAX = THREE.MathUtils.degToRad(48)
  const PITCH_START = THREE.MathUtils.degToRad(9)
  let dist = 17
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
    const needHalfWidth = camera.aspect < 1 ? 10 : 12
    const vFov = THREE.MathUtils.degToRad(camera.fov)
    const distForWidth = needHalfWidth / (Math.tan(vFov / 2) * camera.aspect)
    dist = Math.min(60, Math.max(17, distForWidth))
    camera.updateProjectionMatrix()
    placeCamera()
  }
  const ro = new ResizeObserver(resize)
  ro.observe(host)
  resize()

  // Mây đầu tiên, nhỏ, trên biển.
  makeCloud(-7)

  // ---------- Vòng lặp ----------

  const skyDay = new THREE.Color(0x8fd3ff)
  const skyGrey = new THREE.Color(0x9fb0c0)
  const skyCold = new THREE.Color(0xcfe3f2)
  const skyStorm = new THREE.Color(0x56606e)
  const sky = new THREE.Color()
  const tmp = new THREE.Color()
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

    // Mặt trời: tắt nắng thì nhỏ lại, nhạt màu, tia ngừng quay (vẫn chạm được để bật lại).
    rays.rotation.z += dt * 0.4 * sunAmount
    const wob = (sunGroup.userData.wobble as number | undefined) ?? 0
    sunGroup.userData.wobble = Math.max(0, wob - dt)
    sunGroup.scale.setScalar(0.65 + sunAmount * 0.35 + Math.sin(wob * 20) * wob * 0.3)
    sunCoreMat.color.copy(SUN_PALE).lerp(SUN_BRIGHT, sunAmount)
    rayMat.color.copy(SUN_PALE).lerp(RAY_BRIGHT, sunAmount)
    glowMat.opacity = sunAmount
    sunLight.intensity = 0.5 + sunAmount * 1.3

    // Sóng.
    for (const w of waves) w.position.y = -0.08 + Math.sin(clock * 2 + (w.userData.phase as number)) * 0.06

    // Bốc hơi.
    const rate = sunAmount * (1 - coldAmount * 0.65) // hơi nước mỗi giây (tương đối)
    if (state.sun && rate > 0.2) {
      vaporTimer += dt * rate * 7
      while (vaporTimer > 1) {
        vaporTimer -= 1
        spawnVapor(rand(SEA_MIN + 3, SEA_MAX - 0.5), rand(-2.5, 2))
      }
      if (!evaporating) {
        evaporating = true
        say('evaporate', 20)
      }
    } else evaporating = false

    // Hơi nước bay lên, tới độ cao của mây thì gom vào mây.
    for (let i = 0; i < VAPOR_POOL; i++) {
      const v = vapors[i]
      if (v.alive) {
        v.y += v.vy * dt
        v.x += (v.vx + (state.wind ? 0.6 : 0)) * dt + Math.sin(clock * 3 + i) * dt * 0.2
        if (v.y >= CLOUD_Y - 0.8) {
          v.alive = false
          let c = cloudNear(v.x, 3.2)
          if (!c && clouds.length < MAX_CLOUDS && v.x < SEA_MAX + 2) {
            c = makeCloud(v.x)
            say('cloud', 20)
          }
          if (c) {
            const before = c.water
            c.water = Math.min(1, c.water + 0.035)
            if (before < 0.35 && c.water >= 0.35) say('cloud', 20)
            if (before < 0.85 && c.water >= 0.85) say('cloudFull', 15)
          }
        }
      }
      vaporPos[i * 3] = v.alive ? v.x : 0
      vaporPos[i * 3 + 1] = v.alive ? v.y : -100
      vaporPos[i * 3 + 2] = v.z
    }
    vaporGeo.attributes.position.needsUpdate = true

    // Mây.
    for (const c of [...clouds]) {
      if (state.wind) c.group.position.x += dt * 1.1
      // Gió đẩy mây vượt qua phía phải thì vòng lại từ bên trái.
      if (c.group.position.x > WRAP_X) c.group.position.x = -WRAP_X
      // Mây tới núi, đủ nước: lên cao, lạnh đi, đổ mưa.
      const nearMountain = Math.abs(c.group.position.x - MOUNTAIN_X) < 1.8
      const targetY = CLOUD_Y + (nearMountain ? 1.2 : 0)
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
      const s = (0.55 + c.shown * 1.05) * (1 + Math.sin(wobble * 25) * wobble * 0.25)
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
      if (d.alive) {
        d.y -= d.vy * dt
        d.x += d.vx * dt
        if (d.y <= 0.1) {
          d.alive = false
          land(d.x, false)
        }
      }
      const o = i * 6
      if (d.alive) {
        rainPos[o] = d.x
        rainPos[o + 1] = d.y
        rainPos[o + 2] = d.z
        rainPos[o + 3] = d.x - d.vx * 0.04
        rainPos[o + 4] = d.y + 0.35
        rainPos[o + 5] = d.z
      } else {
        rainPos.fill(0, o, o + 6)
        rainPos[o + 1] = rainPos[o + 4] = -100
      }
    }
    rainGeo.attributes.position.needsUpdate = true

    // Tuyết.
    for (let i = 0; i < SNOW_POOL; i++) {
      const d = snows[i]
      if (d.alive) {
        d.y -= d.vy * dt
        d.x += (d.vx + Math.sin(clock * 2 + i) * 0.5) * dt
        if (d.y <= 0.15) {
          d.alive = false
          land(d.x, true)
        }
      }
      snowPos[i * 3] = d.alive ? d.x : 0
      snowPos[i * 3 + 1] = d.alive ? d.y : -100
      snowPos[i * 3 + 2] = d.z
    }
    snowGeo.attributes.position.needsUpdate = true

    // Tuyết tan khi trời ấm và có nắng.
    if (!state.cold && snowCover > 0) {
      const before = snowCover
      snowCover = clamp01(snowCover - dt * 0.06 * (0.3 + sunAmount))
      lakeLevel = clamp01(lakeLevel + (before - snowCover) * 0.5)
      if (before > 0.25) say('melt', 25)
    }
    capMat.opacity = clamp01(snowCover * 2.2)
    snowGroundMat.opacity = clamp01((snowCover - 0.15) * 1.2) * 0.95
    groundMat.color.set(0x7cc95b).lerp(tmp.set(0xb7c9a8), coldAmount * 0.5)

    // Hồ: đầy lên khi mưa, chảy dần ra biển qua sông.
    const flowing = lakeLevel > 0.3
    if (flowing) lakeLevel = Math.max(0.15, lakeLevel - dt * 0.012)
    const lakeR = 0.9 + lakeLevel * 1.6
    lake.scale.set(lakeR * 1.3, 1, lakeR)
    riverMat.opacity += ((flowing ? 0.95 : 0) - riverMat.opacity) * Math.min(1, dt * 1.5)
    riverTex.offset.x -= dt * 0.6
    if (flowing && !riverAnnounced && lakeLevel > 0.45) {
      riverAnnounced = true
      say('river', 30)
    }
    if (!flowing) riverAnnounced = false
    lakeMat.color.set(0x3d9be0).lerp(tmp.set(0xdff1ff), clamp01(snowCover * 1.5))

    // Cây và hoa lớn lên khi được tưới.
    trees.forEach((t, i) => {
      const base = t.userData.base as number
      t.scale.setScalar(base * (0.75 + growth * 0.35))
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
    rainbowMats.forEach((m) => (m.opacity = rainbowAmount * 0.75))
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
    sky.lerp(WHITE, flash * 0.8)
    scene.background = sky
    hemi.intensity = 1.1 + sunAmount * 0.5 + flash * 2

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
      clouds.forEach((c) => c.material.dispose())
      disposables.forEach((d) => d.dispose())
      renderer.dispose()
      renderer.domElement.remove()
    },
  }
}
