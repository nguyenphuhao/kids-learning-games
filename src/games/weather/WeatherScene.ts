// Cảnh 3D (three.js) của trò "Thời tiết vui": phong cảnh tự nhiên, mềm mại — bầu trời chuyển màu, biển có sóng,
// bãi cát, đồi cỏ có hồ, sông nhỏ, cây, hoa, dãy núi phía sau. Chỉ tải khi mở trò.
//
// Không có nút: bé chạm thẳng vào vật để thấy hiện tượng.
//   - Mặt trời: bật/tắt nắng. Có nắng và trời ấm thì nước biển bốc hơi (hạt trắng bay lên).
//   - Biển: có nắng thì bốc thêm một chùm hơi nước ngay chỗ chạm.
//   - Hơi nước lên cao gom lại thành mây; mây càng nhiều nước càng to và càng xám.
//   - Mây: đủ to thì mưa (trời lạnh thì thành tuyết); mây đen thật đầy thì sấm chớp rồi mưa.
//     Mây đầy nước quá thì tự đổ mưa.
//   - Cây: bật/tắt gió (cây nghiêng, mây bay sang phải; mây gặp núi thì lên cao, lạnh đi, đổ mưa).
//     Có gió thì các vệt gió trắng mờ (đường lượn sóng, có cái cuộn xoáy ở đuôi) bay từ biển vào đất liền.
//   - Núi: trời lạnh / ấm. Lạnh thì mưa thành tuyết, tuyết phủ trắng núi và đất; ấm có nắng thì tuyết tan.
//   - Hoa, hồ: nảy nhẹ và nghe một câu giải thích.
//   - Thành phố nhỏ bên phải (nhà cao tầng, nhà mái dốc, đường có xe chạy, người đi bộ): chạm vào nhà thì bật/tắt
//     đèn. Trời mưa thì đường ướt, người mở ô; tuyết thì mái nhà phủ trắng.
//   - Thú rừng (hươu, thỏ, cáo, gấu, chim) đi lại trong rừng, chim bay. Mưa / tuyết thì thú chạy vào trú dưới
//     gốc cây, chim đậu trên ngọn cây; trời lạnh có tuyết thì gấu về hang ở chân núi; tạnh thì ra chơi lại.
//     Chạm vào con nào thì con đó nhảy lên và nghe một câu về cách con vật sống.
//   - Khi có mây mưa, một lớp mây xám phủ rộng trên đất liền và mưa (tuyết) rơi khắp rừng, đồi và thành phố.
//   - Mưa làm hồ dâng lên, hoa lớn lên, nước theo sông chảy ra biển. Mưa có nắng thì có cầu vồng.
// Vật nào chạm vào cũng có vòng sáng lan ra và nảy nhẹ. Bàn tay nhỏ gợi ý vật nên chạm tiếp khi bé chờ lâu.
// Vuốt trên cảnh để xoay máy quay quanh cảnh (trái/phải tới 75°, lên/xuống 3°–45°); chạm nhẹ là chạm vật.
// Chụm / mở hai ngón tay (máy tính: lăn chuột) để zoom: phóng tới tầm mắt người đứng trên đồi cỏ, nhìn ngang ra
// biển, núi, thành phố; ở tầm mắt vuốt để quay đầu nhìn quanh (cả phía sau) và ngước lên thấy mây, mưa quanh mình.
// Cảnh báo sự kiện cho React (onEvent) để hiện chữ và đọc lời giải thích.

import * as THREE from 'three'
import { sfxOutput } from '../../audio/audio'
import { sfxPop } from '../../audio/sfx'

export type WeatherEvent =
  | 'evaporate'
  | 'sunOff'
  | 'needSun'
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
  | 'cold'
  | 'warm'
  | 'wind'
  | 'calm'
  | 'flower'
  | 'lake'
  | 'cityOn'
  | 'cityOff'
  | 'umbrella'
  | 'deer'
  | 'rabbit'
  | 'fox'
  | 'bear'
  | 'bird'
  | 'animalsHide'
  | 'animalsOut'
  | 'bearCave'

export type WeatherHandle = { destroy: () => void }

// ---------- Bố cục ----------

const SHORE_X = -3 // bờ biển (mặt nước ở y = 0)
const LAKE = { x: 2, z: 1.5 }
const RIVER_Z = 1.5
const PEAKS = [
  { x: 8.5, z: -5, h: 6.5, s: 2.6 },
  { x: 12.5, z: -3, h: 4.8, s: 2.1 },
  { x: 16, z: -9, h: 8, s: 3.4 },
  { x: 4.5, z: -10, h: 4, s: 2.8 },
]
const MOUNTAIN_X = 10.5
// Thành phố: khu đất phẳng phía trước bên phải, con đường chạy ngang qua (theo trục x) ở z = ROAD_Z.
const CITY = { x0: 10.8, x1: 21.8, z0: 3, z1: 10.6, y: 0.65 }
const ROAD_Z = 7.6
const ROAD_X0 = -2.2 // đường bắt đầu từ bãi cát
const ROAD_X1 = 34
const CLOUD_Y = 7.5
const MAX_CLOUDS = 3
const WRAP_X = 24 // mây bay qua cả thành phố rồi mới vòng lại
const MOUNTAIN_TAP_Y = 1.8 // chạm mặt đất cao hơn mức này là chạm núi

const VAPOR_POOL = 160
const RAIN_POOL = 2600
const SNOW_POOL = 1400
const GRASS_COUNT = 1400

type Cloud = {
  group: THREE.Group
  material: THREE.MeshStandardMaterial
  water: number // 0…1
  shown: number // kích thước đang hiện (đuổi theo water cho mượt)
  raining: number // giây mưa còn lại
  storm: boolean
  fade: number // 1: hiện hẳn; giảm dần khi tan hết nước
  bounce: number
}

type Drop = { x: number; y: number; z: number; vy: number; vx: number; alive: boolean; life: number; w: number }

const rand = (a: number, b: number) => a + Math.random() * (b - a)
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}

// ---------- Địa hình ----------

/** Độ sâu lòng hồ (0 ở ngoài, 1 ở giữa). */
const lakeBowl = (x: number, z: number) => Math.exp(-(((x - LAKE.x) / 2.8) ** 2 + ((z - LAKE.z) / 2.2) ** 2) * 1.6)
/** Lòng sông từ hồ ra biển. */
const riverBed = (x: number, z: number) => (x > SHORE_X - 1 && x < LAKE.x ? Math.exp(-(((z - RIVER_Z) / 0.45) ** 2)) * smooth(SHORE_X - 1, SHORE_X + 0.5, x) : 0)
/** Mức thuộc khu thành phố (1 ở trong, 0 ở ngoài, mép chuyển mềm). */
const cityZone = (x: number, z: number) => smooth(CITY.x0 - 1, CITY.x0 + 0.5, x) * (1 - smooth(CITY.x1 - 0.5, CITY.x1 + 1, x)) * smooth(CITY.z0 - 1, CITY.z0 + 0.3, z) * (1 - smooth(CITY.z1 - 0.3, CITY.z1 + 1, z))
/** Gần mặt đường. */
const nearRoad = (x: number, z: number, pad = 0.9) => x > ROAD_X0 - 0.5 && Math.abs(z - ROAD_Z) < pad
const mountainH = (x: number, z: number) => PEAKS.reduce((h, p) => Math.max(h, p.h * Math.exp(-((x - p.x) ** 2 + ((z - p.z) * 1.15) ** 2) / (2 * p.s * p.s))), 0)

/** Độ cao mặt đất tại (x, z). Bên trái bờ biển chìm dưới nước. */
function groundHeight(x: number, z: number): number {
  const land = smooth(SHORE_X - 1.5, SHORE_X + 2, x) // 0 dưới biển → 1 trên đất
  const keep = 1 - Math.max(lakeBowl(x, z), riverBed(x, z))
  const hills = (Math.sin(x * 0.45 + z * 0.3) * 0.28 + Math.sin(z * 0.62 - x * 0.2) * 0.22 + Math.sin(x * 1.3 + z * 1.1) * 0.06) * keep
  const back = smooth(-4, -16, z) * 1.2 // đất nhô dần lên phía sau
  let h = -0.9 + land * 1.5 + land * (hills + back)
  h -= lakeBowl(x, z) * 0.55 * land
  h -= riverBed(x, z) * 0.55 * land
  h += mountainH(x, z) * land
  const city = cityZone(x, z)
  return h + (CITY.y - h) * city
}

function softDot(inner: string, outer: string, size = 64): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  grad.addColorStop(0, inner)
  grad.addColorStop(0.4, inner)
  grad.addColorStop(1, outer)
  g.fillStyle = grad
  g.fillRect(0, 0, size, size)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/** Bàn tay gợi ý chạm (vẽ bằng emoji trên canvas). */
function handTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  g.font = '96px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.shadowColor = 'rgba(0,0,0,0.35)'
  g.shadowBlur = 8
  g.fillText('👆', 64, 70)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

export function createWeatherScene(host: HTMLElement, onEvent: (e: WeatherEvent) => void): WeatherHandle {
  const state = { sun: false, cold: false, wind: false }

  const renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  host.appendChild(renderer.domElement)
  renderer.domElement.style.touchAction = 'none'

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 400)
  scene.fog = new THREE.Fog(0xcfeaff, 30, 105)

  const disposables: { dispose: () => void }[] = []
  const track = <T extends { dispose: () => void }>(x: T): T => {
    disposables.push(x)
    return x
  }
  const soft = (color: THREE.ColorRepresentation, extra: THREE.MeshStandardMaterialParameters = {}) =>
    track(new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...extra }))

  // ---------- Ánh sáng ----------

  const hemi = new THREE.HemisphereLight(0xdff2ff, 0x6b8f4e, 1.3)
  scene.add(hemi)
  const sunLight = new THREE.DirectionalLight(0xfff0d2, 2.4)
  sunLight.position.set(-14, 22, 10)
  sunLight.target.position.set(2, 0, -2)
  sunLight.castShadow = true
  sunLight.shadow.mapSize.set(2048, 2048)
  const sc = sunLight.shadow.camera
  sc.left = -24
  sc.right = 24
  sc.top = 18
  sc.bottom = -18
  sc.near = 1
  sc.far = 80
  sunLight.shadow.bias = -0.0005
  sunLight.shadow.normalBias = 0.04
  scene.add(sunLight, sunLight.target)

  // ---------- Bầu trời: vòm chuyển màu từ chân trời lên đỉnh ----------

  const skyUniforms = { top: { value: new THREE.Color(0x3d9cf0) }, horizon: { value: new THREE.Color(0xcfeaff) } }
  const sky = new THREE.Mesh(
    track(new THREE.SphereGeometry(200, 32, 16)),
    track(
      new THREE.ShaderMaterial({
        uniforms: skyUniforms,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        vertexShader: 'varying vec3 vPos; void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader:
          'uniform vec3 top; uniform vec3 horizon; varying vec3 vPos; void main(){ float h = smoothstep(0.0, 0.7, normalize(vPos).y); gl_FragColor = vec4(mix(horizon, top, pow(h, 0.7)), 1.0); }',
      }),
    ),
  )
  scene.add(sky)

  // ---------- Mặt đất ----------

  const GX0 = -8
  // Mặt đất trải rộng ra xa (sương mù che dần) để xoay cảnh không thấy mép.
  const GX1 = 64
  const GZ0 = -90
  const GZ1 = 60
  const groundGeo = track(new THREE.PlaneGeometry(GX1 - GX0, GZ1 - GZ0, 220, 360))
  groundGeo.rotateX(-Math.PI / 2)
  groundGeo.translate((GX0 + GX1) / 2, 0, (GZ0 + GZ1) / 2)
  const gPos = groundGeo.attributes.position as THREE.BufferAttribute
  const vCount = gPos.count
  const baseColors = new Float32Array(vCount * 3)
  const heights = new Float32Array(vCount)
  const grassA = new THREE.Color(0x6cbf4a)
  const grassB = new THREE.Color(0x4ea53e)
  const grassC = new THREE.Color(0x8fcf5a)
  const sand = new THREE.Color(0xf0d898)
  const wetSand = new THREE.Color(0xc9b27a)
  const rock = new THREE.Color(0x8d8a80)
  const rockDark = new THREE.Color(0x6f6c66)
  const dirt = new THREE.Color(0x9a7b52)
  const seabedColor = new THREE.Color(0x1f6a8f)
  const pavement = new THREE.Color(0xcfcac0)
  const c = new THREE.Color()
  for (let i = 0; i < vCount; i++) {
    const x = gPos.getX(i)
    const z = gPos.getZ(i)
    const h = groundHeight(x, z)
    gPos.setY(i, h)
    heights[i] = h
    const n = Math.sin(x * 2.1 + z * 1.3) * 0.5 + Math.sin(x * 0.7 - z * 2.3) * 0.5
    c.copy(grassA).lerp(n > 0 ? grassC : grassB, Math.abs(n) * 0.8)
    // Cát ở bờ biển, đá trên núi, đất ở lòng hồ / sông.
    const beach = 1 - smooth(SHORE_X + 0.6, SHORE_X + 2.2, x)
    c.lerp(h < 0.05 ? wetSand : sand, beach)
    const m = mountainH(x, z)
    c.lerp(n > 0 ? rock : rockDark, smooth(1.4, 3.2, m) * 0.9)
    c.lerp(dirt, Math.max(lakeBowl(x, z), riverBed(x, z)) * 0.5 * (1 - beach))
    c.lerp(seabedColor, smooth(-0.3, -0.85, h)) // đáy biển cùng màu tấm đáy biển phía xa
    c.lerp(pavement, smooth(0.5, 0.95, cityZone(x, z)) * 0.85) // vỉa hè, sân trong thành phố
    baseColors[i * 3] = c.r
    baseColors[i * 3 + 1] = c.g
    baseColors[i * 3 + 2] = c.b
  }
  groundGeo.computeVertexNormals()
  const groundColors = new THREE.BufferAttribute(baseColors.slice(), 3)
  groundGeo.setAttribute('color', groundColors)
  const ground = new THREE.Mesh(groundGeo, soft(0xffffff, { vertexColors: true, roughness: 0.95 }))
  ground.receiveShadow = true
  ground.castShadow = true
  scene.add(ground)

  // ---------- Biển: mặt nước nhấp nhô ----------

  // Mặt biển chỉ trải tới gần bờ, không lan vào dưới đồi (lòng hồ thấp hơn mặt biển sẽ lộ nước biển).
  // Mép xa của biển trùng mép xa của đất (z = GZ0) để chân trời liền một đường.
  const seaGeo = track(new THREE.PlaneGeometry(200, 190, 100, 90))
  seaGeo.rotateX(-Math.PI / 2)
  seaGeo.translate(SHORE_X + 1.5 - 100, 0, GZ0 + 95)
  // Đáy biển: phẳng, rộng, nằm dưới mặt nước để nhìn xuyên nước không thấy khoảng trống.
  const seabed = new THREE.Mesh(track(new THREE.PlaneGeometry(200, 190)), soft(0x1f6a8f, { roughness: 1 }))
  seabed.rotation.x = -Math.PI / 2
  seabed.position.set(SHORE_X - 98.5, -0.95, GZ0 + 95)
  scene.add(seabed)
  const sPos = seaGeo.attributes.position as THREE.BufferAttribute
  const seaBase = Float32Array.from({ length: sPos.count * 2 }, (_, k) => (k % 2 === 0 ? sPos.getX(k >> 1) : sPos.getZ(k >> 1)))
  const seaMat = soft(0x2b8fd6, { roughness: 0.18, metalness: 0.05, transparent: true, opacity: 0.88 })
  const sea = new THREE.Mesh(seaGeo, seaMat)
  sea.receiveShadow = true
  scene.add(sea)

  // ---------- Hồ và sông ----------

  const waterMat = soft(0x3a9be0, { roughness: 0.15, transparent: true, opacity: 0.9 })
  const lake = new THREE.Mesh(track(new THREE.CircleGeometry(4.2, 48)), waterMat)
  lake.rotation.x = -Math.PI / 2
  lake.position.set(LAKE.x, 0, LAKE.z)
  lake.receiveShadow = true
  scene.add(lake)

  const riverTexCanvas = document.createElement('canvas')
  riverTexCanvas.width = 64
  riverTexCanvas.height = 16
  {
    const g = riverTexCanvas.getContext('2d')!
    g.fillStyle = '#3a9be0'
    g.fillRect(0, 0, 64, 16)
    g.fillStyle = 'rgba(200,235,255,0.7)'
    for (let x = 0; x < 64; x += 16) g.fillRect(x, 3 + (x % 32 === 0 ? 0 : 6), 7, 2)
  }
  const riverTex = track(new THREE.CanvasTexture(riverTexCanvas))
  riverTex.wrapS = riverTex.wrapT = THREE.RepeatWrapping
  riverTex.colorSpace = THREE.SRGBColorSpace
  riverTex.repeat.set(5, 1)
  const riverMat = soft(0xffffff, { map: riverTex, roughness: 0.15, transparent: true, opacity: 0 })
  const riverLen = LAKE.x - SHORE_X + 1.5
  const river = new THREE.Mesh(track(new THREE.PlaneGeometry(riverLen, 1.1)), riverMat)
  river.rotation.x = -Math.PI / 2
  river.position.set((LAKE.x + SHORE_X - 1.5) / 2, 0.12, RIVER_Z)
  scene.add(river)

  // ---------- Cỏ: các cọng nhỏ rải trên đồi ----------

  const grassGeo = track(new THREE.ConeGeometry(0.06, 0.38, 4))
  grassGeo.translate(0, 0.19, 0)
  const grassMesh = new THREE.InstancedMesh(grassGeo, soft(0xffffff, { roughness: 1 }), GRASS_COUNT)
  const dummy = new THREE.Object3D()
  const grassTint = [0x4f9e35, 0x63b443, 0x7cc24f, 0x3f8a2f].map((x) => new THREE.Color(x))
  for (let i = 0, placed = 0; placed < GRASS_COUNT && i < GRASS_COUNT * 20; i++) {
    const x = rand(SHORE_X + 1.5, 20)
    const z = rand(-12, 8)
    const h = groundHeight(x, z)
    if (h < 0.35 || mountainH(x, z) > 1.5 || lakeBowl(x, z) > 0.25 || riverBed(x, z) > 0.3) continue
    if (cityZone(x, z) > 0.2 || nearRoad(x, z)) continue
    dummy.position.set(x, h - 0.02, z)
    dummy.rotation.set(rand(-0.25, 0.25), rand(0, Math.PI), rand(-0.25, 0.25))
    dummy.scale.setScalar(rand(0.7, 1.4))
    dummy.updateMatrix()
    grassMesh.setMatrixAt(placed, dummy.matrix)
    grassMesh.setColorAt(placed, grassTint[placed % grassTint.length])
    placed++
  }
  scene.add(grassMesh)

  // ---------- Cây ----------

  type Tree = { group: THREE.Group; top: THREE.Group; base: number; shake: number }
  const trees: Tree[] = []
  const trunkMat = soft(0x7b5233)
  const leafMats = [soft(0x3e9b3f), soft(0x52ad45), soft(0x2f8136), soft(0x67b84a)]
  const trunkGeo = track(new THREE.CylinderGeometry(0.16, 0.24, 1.6, 10))
  trunkGeo.translate(0, 0.8, 0)
  const crownGeo = track(new THREE.IcosahedronGeometry(1, 3))
  const pineGeo = track(new THREE.ConeGeometry(1, 1.8, 14))
  const TREES: [number, number, number, 'round' | 'pine'][] = [
    [-0.8, -3.2, 1, 'round'],
    [3.8, -4.6, 1.15, 'round'],
    [5.6, 3.6, 0.95, 'round'],
    [-0.4, 5.2, 0.85, 'round'],
    [3.4, 10.8, 1, 'round'],
    [6.2, -1.2, 0.8, 'pine'],
    [1.5, -7.5, 1.1, 'pine'],
    [10.2, 1.5, 0.9, 'pine'],
    [22.8, 2.2, 1.2, 'pine'],
    [23.4, 9.2, 1, 'round'],
  ]
  for (const [x, z, s, kind] of TREES) {
    const group = new THREE.Group()
    const trunk = new THREE.Mesh(trunkGeo, trunkMat)
    trunk.castShadow = true
    const top = new THREE.Group()
    top.position.y = 0.2
    top.add(trunk)
    if (kind === 'round') {
      for (const [px, py, pz, r] of [
        [0, 2.2, 0, 1.05],
        [-0.6, 1.8, 0.2, 0.75],
        [0.6, 1.9, -0.1, 0.8],
        [0.1, 2.8, 0.1, 0.7],
      ]) {
        const m = new THREE.Mesh(crownGeo, leafMats[Math.floor(Math.random() * leafMats.length)])
        m.position.set(px, py, pz)
        m.scale.setScalar(r)
        m.castShadow = true
        top.add(m)
      }
    } else {
      for (const [py, r] of [
        [1.8, 1.0],
        [2.6, 0.78],
        [3.3, 0.55],
      ]) {
        const m = new THREE.Mesh(pineGeo, leafMats[2])
        m.position.y = py
        m.scale.setScalar(r)
        m.castShadow = true
        top.add(m)
      }
    }
    group.add(top)
    group.position.set(x, groundHeight(x, z) - 0.1, z)
    group.scale.setScalar(s * 0.85)
    group.userData.kind = 'tree'
    trees.push({ group, top, base: s * 0.85, shake: 0 })
    scene.add(group)
  }

  // ---------- Hoa ----------

  type Flower = { group: THREE.Group; bounce: number }
  const flowers: Flower[] = []
  const stemGeo = track(new THREE.CylinderGeometry(0.035, 0.04, 0.6, 6))
  stemGeo.translate(0, 0.3, 0)
  const petalGeo = track(new THREE.SphereGeometry(0.11, 12, 8))
  const centerGeo = track(new THREE.SphereGeometry(0.09, 12, 8))
  const stemMat = soft(0x2e7d32)
  const centerMat = soft(0xffd54f)
  const petalMats = [0xff6f91, 0xff9f43, 0xb388ff, 0xffffff, 0xff5252, 0xffe066].map((x) => soft(x, { roughness: 0.6 }))
  for (let i = 0, tries = 0; flowers.length < 22 && tries < 2000; tries++) {
    const x = rand(-0.5, 9)
    const z = rand(-3, 7)
    const h = groundHeight(x, z)
    if (h < 0.4 || lakeBowl(x, z) > 0.12 || riverBed(x, z) > 0.1 || mountainH(x, z) > 0.8) continue
    if (TREES.some(([tx, tz]) => Math.hypot(tx - x, tz - z) < 1.3)) continue
    if (nearRoad(x, z, 1.1)) continue
    const f = new THREE.Group()
    f.add(new THREE.Mesh(stemGeo, stemMat))
    const center = new THREE.Mesh(centerGeo, centerMat)
    center.position.y = 0.62
    f.add(center)
    const pm = petalMats[i++ % petalMats.length]
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2
      const p = new THREE.Mesh(petalGeo, pm)
      p.position.set(Math.cos(a) * 0.14, 0.62, Math.sin(a) * 0.14)
      p.scale.set(1, 0.55, 1)
      f.add(p)
    }
    f.position.set(x, h - 0.03, z)
    f.scale.setScalar(0.001)
    f.userData.kind = 'flower'
    flowers.push({ group: f, bounce: 0 })
    scene.add(f)
  }


  // ---------- Thành phố ----------

  const cityLights = { on: false, amount: 0 }
  type Building = { group: THREE.Group; bounce: number; height: number }
  const buildings: Building[] = []
  const lightMats: THREE.MeshStandardMaterial[] = [] // cửa sổ, đèn xe: sáng theo đèn thành phố
  const roofMats: THREE.MeshStandardMaterial[] = [] // mái dốc: trắng dần khi có tuyết
  const snowCaps: THREE.Mesh[] = [] // lớp tuyết trên mái bằng
  const snowCapMat = soft(0xffffff, { roughness: 0.9 })

  /** Mặt tường có lưới cửa sổ: map (tường sáng, kính tối) và emissiveMap (chỉ kính sáng). */
  function windowTextures(cols: number, rows: number): [THREE.CanvasTexture, THREE.CanvasTexture] {
    const make = (wall: string, glass: string) => {
      const cv = document.createElement('canvas')
      cv.width = cols * 16
      cv.height = rows * 16
      const g = cv.getContext('2d')!
      g.fillStyle = wall
      g.fillRect(0, 0, cv.width, cv.height)
      g.fillStyle = glass
      for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) g.fillRect(k * 16 + 4, r * 16 + 4, 8, 9)
      const tex = track(new THREE.CanvasTexture(cv))
      tex.colorSpace = THREE.SRGBColorSpace
      return tex
    }
    return [make('#ffffff', '#5d6f84'), make('#000000', '#ffffff')]
  }

  const BUILDINGS: [number, number, number, number, number, number, 'flat' | 'pitched'][] = [
    [12.3, 4.6, 1.6, 1.5, 2.4, 0xf6c27a, 'flat'],
    [14.3, 4.2, 1.4, 1.4, 3.8, 0x9fc8e8, 'flat'],
    [16.2, 4.8, 1.8, 1.5, 2.0, 0xf4a6a6, 'flat'],
    [18.3, 4.3, 1.5, 1.5, 3.1, 0xb7dba0, 'flat'],
    [20.3, 4.9, 1.6, 1.4, 1.6, 0xd9c1ef, 'flat'],
    [12.9, 9.5, 1.3, 1.2, 1.0, 0xfff3d6, 'pitched'],
    [15.4, 9.7, 1.3, 1.2, 1.1, 0xffe0b2, 'pitched'],
    [17.9, 9.4, 1.3, 1.2, 1.0, 0xe3f2fd, 'pitched'],
    [20.3, 9.6, 1.2, 1.1, 0.9, 0xffccbc, 'pitched'],
  ]
  const roofGeo = track(new THREE.ConeGeometry(1, 1, 4))
  roofGeo.rotateY(Math.PI / 4)
  for (const [x, z, w, d, h, color, roof] of BUILDINGS) {
    const group = new THREE.Group()
    const [map, glow] = windowTextures(Math.max(2, Math.round(w * 1.8)), Math.max(1, Math.round(h * 1.7)))
    const wall = soft(color, { map, emissiveMap: glow, emissive: 0xffd36b, emissiveIntensity: 0, roughness: 0.8 })
    lightMats.push(wall)
    const top = soft(new THREE.Color(color).multiplyScalar(0.8), { roughness: 0.9 })
    const body = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, d)), [wall, wall, top, top, wall, wall])
    body.position.y = h / 2
    body.castShadow = true
    body.receiveShadow = true
    group.add(body)
    if (roof === 'pitched') {
      const roofMat = soft(0xd9534f, { roughness: 0.7 })
      roofMats.push(roofMat)
      const r = new THREE.Mesh(roofGeo, roofMat)
      r.scale.set(Math.max(w, d) * 0.78, 0.8, Math.max(w, d) * 0.78)
      r.position.y = h + 0.4
      r.castShadow = true
      group.add(r)
    } else {
      const cap = new THREE.Mesh(track(new THREE.BoxGeometry(w + 0.06, 0.16, d + 0.06)), snowCapMat)
      cap.position.y = h + 0.08
      cap.scale.y = 0.001
      cap.visible = false
      snowCaps.push(cap)
      group.add(cap)
    }
    group.position.set(x, CITY.y - 0.02, z)
    group.userData.kind = 'building'
    buildings.push({ group, bounce: 0, height: h })
    scene.add(group)
  }

  // Đường: dải nhựa bám theo mặt đất, có vạch giữa; ướt thì sẫm và bóng hơn.
  const ROAD_W = 1.4
  const roadLen = ROAD_X1 - ROAD_X0
  const roadGeo = track(new THREE.PlaneGeometry(roadLen, ROAD_W, Math.round(roadLen * 2), 2))
  roadGeo.rotateX(-Math.PI / 2)
  roadGeo.translate((ROAD_X0 + ROAD_X1) / 2, 0, ROAD_Z)
  const rPos = roadGeo.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < rPos.count; i++) rPos.setY(i, groundHeight(rPos.getX(i), rPos.getZ(i)) + 0.05)
  roadGeo.computeVertexNormals()
  const lineCanvas = document.createElement('canvas')
  lineCanvas.width = 64
  lineCanvas.height = 16
  const lg = lineCanvas.getContext('2d')!
  lg.fillStyle = '#ffffff'
  lg.fillRect(0, 0, 64, 16)
  lg.fillStyle = '#f5f0dc'
  lg.fillRect(4, 7, 30, 2)
  const roadTex = track(new THREE.CanvasTexture(lineCanvas))
  roadTex.wrapS = THREE.RepeatWrapping
  roadTex.repeat.set(roadLen / 1.6, 1)
  roadTex.colorSpace = THREE.SRGBColorSpace
  const ROAD_DRY = new THREE.Color(0x6d6d72)
  const ROAD_WET = new THREE.Color(0x3d4350)
  const roadMat = soft(ROAD_DRY, { map: roadTex, roughness: 0.9 })
  const road = new THREE.Mesh(roadGeo, roadMat)
  road.receiveShadow = true
  scene.add(road)

  // Xe chạy hai chiều; tới đầu đường thì thu nhỏ biến mất rồi hiện lại ở đầu kia.
  type Car = { group: THREE.Group; x: number; dir: 1 | -1; speed: number; z: number }
  const cars: Car[] = []
  const wheelGeo = track(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 12))
  wheelGeo.rotateX(Math.PI / 2)
  const wheelMat = soft(0x2b2b2b)
  const glassMat = soft(0xbfe3f5, { roughness: 0.2 })
  const headMat = soft(0xfff6d0, { emissive: 0xfff2b0, emissiveIntensity: 0 })
  lightMats.push(headMat)
  const carBodyGeo = track(new THREE.BoxGeometry(0.95, 0.3, 0.46))
  const carCabGeo = track(new THREE.BoxGeometry(0.5, 0.26, 0.42))
  const headGeo = track(new THREE.SphereGeometry(0.05, 8, 6))
  for (const [x, dir, color, speed] of [
    [2, 1, 0xff5a5f, 2.2],
    [16, 1, 0x3fa7ff, 1.8],
    [9, -1, 0xffc93c, 2],
    [25, -1, 0x7ed957, 2.4],
  ] as [number, 1 | -1, number, number][]) {
    const group = new THREE.Group()
    const inner = new THREE.Group()
    const bodyM = new THREE.Mesh(carBodyGeo, soft(color, { roughness: 0.4 }))
    bodyM.position.y = 0.27
    bodyM.castShadow = true
    const cab = new THREE.Mesh(carCabGeo, glassMat)
    cab.position.set(-0.05, 0.53, 0)
    inner.add(bodyM, cab)
    for (const [wx, wz] of [
      [0.3, 0.22],
      [-0.3, 0.22],
      [0.3, -0.22],
      [-0.3, -0.22],
    ]) {
      const wh = new THREE.Mesh(wheelGeo, wheelMat)
      wh.position.set(wx, 0.12, wz)
      inner.add(wh)
    }
    for (const hz of [0.13, -0.13]) {
      const hl = new THREE.Mesh(headGeo, headMat)
      hl.position.set(0.48, 0.3, hz)
      inner.add(hl)
    }
    inner.rotation.y = dir === 1 ? 0 : Math.PI
    group.add(inner)
    group.userData.kind = 'building'
    const z = ROAD_Z + (dir === 1 ? 0.33 : -0.33)
    cars.push({ group, x, dir, speed, z })
    scene.add(group)
  }

  // Người đi bộ trên vỉa hè; trời mưa thì mở ô.
  type Walker = { group: THREE.Group; umbrella: THREE.Group; x: number; z: number; dir: 1 | -1; speed: number }
  const walkers: Walker[] = []
  const personBodyGeo = track(new THREE.CylinderGeometry(0.1, 0.14, 0.42, 10))
  personBodyGeo.translate(0, 0.21, 0)
  const headGeoP = track(new THREE.SphereGeometry(0.11, 12, 10))
  const skinMat = soft(0xf2c9a0)
  const canopyGeo = track(new THREE.SphereGeometry(0.42, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2.4))
  const stickGeo = track(new THREE.CylinderGeometry(0.015, 0.015, 0.5, 6))
  stickGeo.translate(0, 0.25, 0)
  const stickMat = soft(0x444444)
  for (const [x, z, dir, shirt, umb] of [
    [12, 6.55, 1, 0xe74c3c, 0xffd23f],
    [17.5, 6.55, -1, 0x3498db, 0xff6fb5],
    [14.5, 8.7, -1, 0x27ae60, 0x6ec6ff],
    [19.5, 8.7, 1, 0x9b59b6, 0xff8a3d],
  ] as [number, number, 1 | -1, number, number][]) {
    const group = new THREE.Group()
    const body = new THREE.Mesh(personBodyGeo, soft(shirt))
    body.castShadow = true
    const head = new THREE.Mesh(headGeoP, skinMat)
    head.position.y = 0.53
    const umbrella = new THREE.Group()
    umbrella.add(new THREE.Mesh(stickGeo, stickMat))
    const canopy = new THREE.Mesh(canopyGeo, soft(umb, { roughness: 0.6, side: THREE.DoubleSide }))
    canopy.position.y = 0.42
    canopy.castShadow = true
    umbrella.add(canopy)
    umbrella.position.set(0.04, 0.42, 0)
    umbrella.scale.setScalar(0.001)
    group.add(body, head, umbrella)
    group.userData.kind = 'building'
    walkers.push({ group, umbrella, x, z, dir, speed: 0.45 + Math.random() * 0.2 })
    scene.add(group)
  }
  let umbrellaAmount = 0
  let roadWet = 0
  let umbrellaAnnounced = false


  // ---------- Thú rừng ----------

  type AnimalKind = 'deer' | 'rabbit' | 'fox' | 'bear'
  type Animal = {
    kind: AnimalKind
    group: THREE.Group
    legs: THREE.Object3D[]
    x: number
    z: number
    tx: number
    tz: number
    heading: number
    speed: number
    size: number
    jump: number
    pause: number
    phase: number
    mode: 'wander' | 'shelter' | 'cave' | 'inCave'
    arrived: boolean
  }
  const animals: Animal[] = []
  const blackMat = soft(0x1d1d1d, { roughness: 0.4 })
  const whiteMat = soft(0xfaf7f0)
  const ballGeo = track(new THREE.SphereGeometry(1, 18, 12))
  const legGeo = track(new THREE.CylinderGeometry(1, 0.85, 1, 8))
  legGeo.translate(0, -0.5, 0) // trục quay ở đầu trên chân
  const coneGeo = track(new THREE.ConeGeometry(1, 1, 10))

  const ball = (parent: THREE.Object3D, mat: THREE.Material, x: number, y: number, z: number, sx: number, sy = sx, sz = sx) => {
    const m = new THREE.Mesh(ballGeo, mat)
    m.position.set(x, y, z)
    m.scale.set(sx, sy, sz)
    m.castShadow = true
    parent.add(m)
    return m
  }
  const cone = (parent: THREE.Object3D, mat: THREE.Material, x: number, y: number, z: number, r: number, h: number, rx = 0, rz = 0) => {
    const m = new THREE.Mesh(coneGeo, mat)
    m.position.set(x, y, z)
    m.scale.set(r, h, r)
    m.rotation.set(rx, 0, rz)
    m.castShadow = true
    parent.add(m)
    return m
  }
  /** Bốn chân (trục quay ở hông) — xoay quanh z để bước. */
  const fourLegs = (parent: THREE.Object3D, mat: THREE.Material, hipY: number, dx: number, dz: number, len: number, r: number) =>
    [
      [dx, dz],
      [-dx, -dz],
      [dx, -dz],
      [-dx, dz],
    ].map(([lx, lz]) => {
      const leg = new THREE.Mesh(legGeo, mat)
      leg.position.set(lx, hipY, lz)
      leg.scale.set(r, len, r)
      leg.castShadow = true
      parent.add(leg)
      return leg
    })
  /** Hai mắt đen nhỏ ở hai bên đầu. */
  const eyes = (parent: THREE.Object3D, x: number, y: number, z: number, r: number) => {
    ball(parent, blackMat, x, y, z, r)
    ball(parent, blackMat, x, y, -z, r)
  }

  // Mô hình đều quay mặt về +x, chân chạm đất ở y = 0.
  function makeDeer(): [THREE.Group, THREE.Object3D[]] {
    const g = new THREE.Group()
    const fur = soft(0xb5773d)
    const dark = soft(0x7a4f27)
    ball(g, fur, 0, 0.78, 0, 0.5, 0.3, 0.26)
    const legs = fourLegs(g, dark, 0.62, 0.3, 0.13, 0.62, 0.05)
    const neck = new THREE.Mesh(legGeo, fur)
    neck.position.set(0.36, 0.86, 0)
    neck.scale.set(0.09, -0.42, 0.09)
    neck.rotation.z = -0.55
    g.add(neck)
    ball(g, fur, 0.6, 1.2, 0, 0.19, 0.14, 0.13)
    ball(g, blackMat, 0.78, 1.17, 0, 0.035)
    eyes(g, 0.68, 1.25, 0.09, 0.025)
    cone(g, fur, 0.5, 1.33, 0.1, 0.05, 0.14, 0.5, 0.4)
    cone(g, fur, 0.5, 1.33, -0.1, 0.05, 0.14, -0.5, 0.4)
    for (const sz of [0.06, -0.06]) {
      const antler = new THREE.Mesh(legGeo, dark)
      antler.position.set(0.56, 1.32, sz)
      antler.scale.set(0.018, -0.26, 0.018)
      antler.rotation.set(sz > 0 ? -0.35 : 0.35, 0, 0.3)
      g.add(antler)
    }
    ball(g, whiteMat, -0.5, 0.88, 0, 0.07)
    return [g, legs]
  }
  function makeRabbit(color: number): [THREE.Group, THREE.Object3D[]] {
    const g = new THREE.Group()
    const fur = soft(color)
    const pink = soft(0xffb3c1)
    ball(g, fur, 0, 0.24, 0, 0.27, 0.23, 0.21)
    ball(g, fur, 0.24, 0.43, 0, 0.16)
    for (const sz of [0.06, -0.06]) {
      ball(g, fur, 0.2, 0.68, sz, 0.045, 0.16, 0.06)
      ball(g, pink, 0.215, 0.68, sz, 0.02, 0.12, 0.035)
    }
    eyes(g, 0.36, 0.47, 0.08, 0.025)
    ball(g, pink, 0.4, 0.42, 0, 0.025)
    ball(g, whiteMat, -0.27, 0.28, 0, 0.07)
    const legs = [ball(g, fur, 0.14, 0.05, 0.1, 0.07, 0.05, 0.05), ball(g, fur, 0.14, 0.05, -0.1, 0.07, 0.05, 0.05)]
    return [g, legs]
  }
  function makeFox(): [THREE.Group, THREE.Object3D[]] {
    const g = new THREE.Group()
    const fur = soft(0xe8742a)
    const dark = soft(0x3a2a20)
    ball(g, fur, 0, 0.46, 0, 0.4, 0.19, 0.17)
    ball(g, whiteMat, 0.18, 0.4, 0, 0.18, 0.12, 0.12)
    const legs = fourLegs(g, dark, 0.38, 0.24, 0.09, 0.38, 0.04)
    ball(g, fur, 0.44, 0.62, 0, 0.17, 0.14, 0.15)
    cone(g, whiteMat, 0.62, 0.58, 0, 0.07, 0.2, 0, -Math.PI / 2)
    ball(g, blackMat, 0.72, 0.58, 0, 0.03)
    eyes(g, 0.56, 0.68, 0.08, 0.022)
    cone(g, fur, 0.4, 0.8, 0.08, 0.06, 0.16, 0.25, 0)
    cone(g, fur, 0.4, 0.8, -0.08, 0.06, 0.16, -0.25, 0)
    const tail = ball(g, fur, -0.55, 0.52, 0, 0.3, 0.11, 0.11)
    tail.rotation.z = 0.45
    ball(g, whiteMat, -0.8, 0.64, 0, 0.09, 0.07, 0.07)
    return [g, legs]
  }
  function makeBear(): [THREE.Group, THREE.Object3D[]] {
    const g = new THREE.Group()
    const fur = soft(0x6b4423)
    const muzzle = soft(0xb58a5e)
    ball(g, fur, 0, 0.72, 0, 0.58, 0.44, 0.42)
    const legs = fourLegs(g, fur, 0.5, 0.32, 0.22, 0.5, 0.13)
    ball(g, fur, 0.6, 1.0, 0, 0.29)
    ball(g, fur, 0.55, 1.25, 0.17, 0.09)
    ball(g, fur, 0.55, 1.25, -0.17, 0.09)
    ball(g, muzzle, 0.84, 0.94, 0, 0.12, 0.09, 0.1)
    ball(g, blackMat, 0.95, 0.97, 0, 0.04)
    eyes(g, 0.8, 1.08, 0.12, 0.03)
    return [g, legs]
  }

  /** Chỗ thú được đi: đồi cỏ, tránh hồ, sông, núi cao, đường và thành phố. */
  function okSpot(x: number, z: number) {
    const h = groundHeight(x, z)
    return h > 0.4 && lakeBowl(x, z) < 0.12 && riverBed(x, z) < 0.1 && mountainH(x, z) < 0.7 && !nearRoad(x, z, 1.2) && cityZone(x, z) < 0.05
  }
  function wanderTarget(a: Animal) {
    for (let i = 0; i < 40; i++) {
      const x = THREE.MathUtils.clamp(a.x + rand(-3.5, 3.5), -0.8, 10.2)
      const z = THREE.MathUtils.clamp(a.z + rand(-3, 3), -6, 6.6)
      if (okSpot(x, z)) {
        a.tx = x
        a.tz = z
        return
      }
    }
    a.tx = a.x
    a.tz = a.z
  }
  const ANIMALS: [AnimalKind, number, number, number, number, number?][] = [
    ['deer', 4.5, -2.5, 1.1, 0.75],
    ['rabbit', 1.5, 4.5, 0.75, 1.1, 0xf2efe9],
    ['rabbit', 7.5, 3.2, 0.7, 1.1, 0xb9a48c],
    ['fox', 0.5, -1.5, 1.0, 1.0],
    ['bear', 8.5, 0.8, 1.0, 0.55],
  ]
  for (const [kind, x, z, size, speed, color] of ANIMALS) {
    const [group, legs] = kind === 'deer' ? makeDeer() : kind === 'rabbit' ? makeRabbit(color ?? 0xffffff) : kind === 'fox' ? makeFox() : makeBear()
    group.userData.kind = 'animal'
    group.scale.setScalar(size)
    scene.add(group)
    const a: Animal = { kind, group, legs, x, z, tx: x, tz: z, heading: rand(0, Math.PI * 2), speed, size, jump: 0, pause: rand(0, 2), phase: rand(0, 10), mode: 'wander', arrived: true }
    animals.push(a)
  }

  // Chim: bay vòng trên rừng, vỗ cánh; mưa thì về đậu trên ngọn cây.
  type Bird = { group: THREE.Group; wings: THREE.Object3D[]; pos: THREE.Vector3; angle: number; radius: number; h: number; cx: number; cz: number; dir: 1 | -1; perch: THREE.Vector3; jump: number; heading: number }
  const birds: Bird[] = []
  for (const [color, cx, cz, radius, h, dir] of [
    [0x3f9cff, 3.5, -1, 4.5, 5.2, 1],
    [0xff5a5f, 5.5, 1.5, 3.2, 4.4, -1],
  ] as [number, number, number, number, number, 1 | -1][]) {
    const group = new THREE.Group()
    const mat = soft(color)
    ball(group, mat, 0, 0, 0, 0.17, 0.12, 0.12)
    ball(group, mat, 0.15, 0.08, 0, 0.09)
    cone(group, soft(0xffb020), 0.26, 0.07, 0, 0.035, 0.1, 0, -Math.PI / 2)
    eyes(group, 0.2, 0.11, 0.06, 0.015)
    cone(group, mat, -0.2, 0.02, 0, 0.06, 0.16, 0, Math.PI / 2)
    const wings = [1, -1].map((side) => {
      const pivot = new THREE.Group()
      pivot.position.set(0, 0.05, side * 0.08)
      ball(pivot, mat, 0, 0, side * 0.16, 0.11, 0.02, 0.17)
      group.add(pivot)
      return pivot
    })
    group.userData.kind = 'animal'
    group.scale.setScalar(1.2)
    scene.add(group)
    const angle = rand(0, Math.PI * 2)
    birds.push({ group, wings, pos: new THREE.Vector3(cx + Math.cos(angle) * radius, h, cz + Math.sin(angle) * radius), angle, radius, h, cx, cz, dir, perch: new THREE.Vector3(), jump: 0, heading: 0 })
  }

  // Hang gấu ở chân núi trước mặt.
  const CAVE = new THREE.Vector3(8.2, groundHeight(8.2, -1.25) - 0.05, -1.25)
  const caveGroup = new THREE.Group()
  const caveHole = new THREE.Mesh(track(new THREE.CircleGeometry(0.62, 24, 0, Math.PI)), soft(0x231c18, { roughness: 1 }))
  caveHole.position.z = 0.02
  const caveArch = new THREE.Mesh(track(new THREE.TorusGeometry(0.66, 0.15, 8, 18, Math.PI)), soft(0x8a847a, { roughness: 1 }))
  caveArch.castShadow = true
  caveGroup.add(caveHole, caveArch)
  caveGroup.position.copy(CAVE)
  caveGroup.rotation.x = -0.25
  scene.add(caveGroup)
  const CAVE_MOUTH = { x: CAVE.x, z: CAVE.z + 0.7 }
  let wasSheltering = false
  let hideAnnounced = false

  // ---------- Mặt trời ----------

  const SUN_BRIGHT = new THREE.Color(0xffd54a)
  const SUN_PALE = new THREE.Color(0xe7e2cf)
  const sunGroup = new THREE.Group()
  const sunMat = track(new THREE.MeshBasicMaterial({ color: 0xffd54a, fog: false }))
  const sunCore = new THREE.Mesh(track(new THREE.SphereGeometry(1.5, 32, 20)), sunMat)
  const glowMat = track(
    new THREE.SpriteMaterial({
      map: track(softDot('rgba(255,236,150,0.9)', 'rgba(255,210,90,0)')),
      transparent: true,
      depthWrite: false,
      fog: false,
    }),
  )
  const glow = new THREE.Sprite(glowMat)
  glow.scale.setScalar(9)
  const haloMat = track(
    new THREE.SpriteMaterial({ map: track(softDot('rgba(255,250,220,0.35)', 'rgba(255,240,180,0)')), transparent: true, depthWrite: false, fog: false }),
  )
  const halo = new THREE.Sprite(haloMat)
  halo.scale.setScalar(16)
  sunGroup.add(halo, glow, sunCore)
  sunGroup.position.set(5, 12.5, -18)
  sunGroup.userData.kind = 'sun'
  scene.add(sunGroup)
  let sunBounce = 0

  // ---------- Cầu vồng ----------

  const rainbow = new THREE.Group()
  const rainbowColors = [0xff4b3e, 0xff9a3c, 0xffd93d, 0x5ccb5f, 0x3fa7ff, 0x5b5fd6, 0xa45be0]
  const rainbowMats = rainbowColors.map((col) =>
    track(new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0, depthWrite: false, fog: false })),
  )
  rainbowMats.forEach((m, i) => rainbow.add(new THREE.Mesh(track(new THREE.TorusGeometry(10 - i * 0.32, 0.17, 8, 80, Math.PI)), m)))
  rainbow.position.set(4, -0.5, -14)
  rainbow.visible = false
  scene.add(rainbow)
  let rainbowAmount = 0

  // ---------- Hạt: hơi nước, mưa, tuyết ----------

  const makePoints = (n: number, size: number, tex: THREE.Texture, opacity: number) => {
    const pos = new Float32Array(n * 3).fill(-100)
    const geo = track(new THREE.BufferGeometry())
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    const mat = track(new THREE.PointsMaterial({ size, map: tex, transparent: true, depthWrite: false, opacity }))
    const pts = new THREE.Points(geo, mat)
    pts.frustumCulled = false
    scene.add(pts)
    return { pos, geo, mat }
  }
  const vaporP = makePoints(VAPOR_POOL, 0.75, track(softDot('rgba(255,255,255,0.9)', 'rgba(255,255,255,0)')), 0.8)
  const snowP = makePoints(SNOW_POOL, 0.32, track(softDot('rgba(255,255,255,1)', 'rgba(255,255,255,0)')), 1)

  const rainPos = new Float32Array(RAIN_POOL * 6).fill(-100)
  const rainGeo = track(new THREE.BufferGeometry())
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3))
  const rainMat = track(new THREE.LineBasicMaterial({ color: 0x9fd0ff, transparent: true, opacity: 0.75 }))
  const rainLines = new THREE.LineSegments(rainGeo, rainMat)
  rainLines.frustumCulled = false
  scene.add(rainLines)

  const newDrops = (n: number): Drop[] => Array.from({ length: n }, () => ({ x: 0, y: -100, z: 0, vy: 0, vx: 0, alive: false, life: 0, w: 1 }))
  const vapors = newDrops(VAPOR_POOL)
  const rains = newDrops(RAIN_POOL)
  const snows = newDrops(SNOW_POOL)

  // ---------- Mây: nhiều cụm bông tròn ----------

  const puffGeo = track(new THREE.IcosahedronGeometry(1, 3))
  const clouds: Cloud[] = []
  const WHITE = new THREE.Color(0xffffff)
  const GREY = new THREE.Color(0xaab3bf)
  const DARK = new THREE.Color(0x535b67)
  const PUFFS: [number, number, number, number][] = [
    [0, 0.1, 0, 1.15],
    [-1.25, -0.15, 0.15, 0.85],
    [1.3, -0.1, 0, 0.9],
    [-0.55, 0.55, -0.25, 0.8],
    [0.7, 0.5, 0.2, 0.78],
    [0, -0.3, 0.6, 0.75],
    [-2.0, -0.35, -0.1, 0.6],
    [2.05, -0.3, 0.1, 0.62],
    [0.2, 0.15, -0.7, 0.85],
  ]

  function makeCloud(x: number): Cloud {
    const group = new THREE.Group()
    const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 1, emissive: 0xffffff, emissiveIntensity: 0.12 })
    for (const [px, py, pz, s] of PUFFS) {
      const m = new THREE.Mesh(puffGeo, material)
      m.position.set(px, py, pz)
      m.scale.set(s, s * 0.82, s)
      m.castShadow = true
      group.add(m)
    }
    group.position.set(x, CLOUD_Y + rand(-0.5, 0.7), rand(-3, 0))
    group.scale.setScalar(0.01)
    group.userData.kind = 'cloud'
    scene.add(group)
    const cl: Cloud = { group, material, water: 0.05, shown: 0, raining: 0, storm: false, fade: 1, bounce: 0 }
    group.userData.cloud = cl
    clouds.push(cl)
    return cl
  }

  function removeCloud(cl: Cloud) {
    scene.remove(cl.group)
    cl.material.dispose()
    clouds.splice(clouds.indexOf(cl), 1)
  }

  function cloudNear(x: number, range: number): Cloud | null {
    let best: Cloud | null = null
    let d = range
    for (const cl of clouds) {
      const dd = Math.abs(cl.group.position.x - x)
      if (dd < d && cl.raining <= 0 && cl.water < 1) {
        d = dd
        best = cl
      }
    }
    return best
  }

  const cloudScale = (shown: number) => 0.55 + shown * 1.05

  // Lớp mây phủ: các cụm mây xám trải trên đất liền, hiện ra khi có mây đang mưa để mưa phủ cả rừng và phố.
  const overcastMat = track(new THREE.MeshStandardMaterial({ color: 0xa9b2bd, roughness: 1, transparent: true, opacity: 0, emissive: 0xffffff, emissiveIntensity: 0.18 }))
  const overcast: { group: THREE.Group; base: number; y: number }[] = []
  for (let i = 0; i < 8; i++) {
    const group = new THREE.Group()
    for (const [px, py, pz, s] of PUFFS) {
      const m = new THREE.Mesh(puffGeo, overcastMat)
      m.position.set(px, py, pz)
      m.scale.set(s, s * 0.7, s)
      group.add(m)
    }
    const base = rand(0.95, 1.25)
    const y = CLOUD_Y + rand(1.2, 2.2)
    group.position.set(SHORE_X + 0.5 + i * ((CITY.x1 + 1 - SHORE_X) / 7), y, i % 2 ? rand(4, 8) : rand(-5, -1))
    group.scale.setScalar(0.001)
    group.visible = false
    scene.add(group)
    overcast.push({ group, base, y })
  }
  let overcastAmount = 0
  let areaDropAcc = 0

  // ---------- Vệt gió: dải trắng mờ lượn sóng bay theo chiều gió ----------

  /** Dải mỏng dọc theo đường lượn sóng (có thể cuộn một vòng ở cuối), mờ dần ở hai đầu. */
  function windRibbon(len: number, amp: number, curl: boolean): THREE.BufferGeometry {
    const pts: THREE.Vector2[] = []
    const N = 40
    for (let i = 0; i <= N; i++) {
      const t = i / N
      pts.push(new THREE.Vector2(t * len, Math.sin(t * Math.PI * 2) * amp))
    }
    if (curl) {
      const end = pts[pts.length - 1]
      const r = amp * 1.3 + 0.12
      const cx = end.x
      const cy = end.y + r
      for (let i = 1; i <= 24; i++) {
        const a = -Math.PI / 2 + (i / 24) * Math.PI * 1.6
        pts.push(new THREE.Vector2(cx + Math.cos(a) * r, cy + Math.sin(a) * r))
      }
    }
    const pos: number[] = []
    const col: number[] = []
    const idx: number[] = []
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)]
      const b = pts[Math.min(pts.length - 1, i + 1)]
      const dx = b.x - a.x
      const dy = b.y - a.y
      const l = Math.hypot(dx, dy) || 1
      const t = i / (pts.length - 1)
      const w = 0.05 * Math.sin(Math.PI * t) + 0.012
      const nx = (-dy / l) * w
      const ny = (dx / l) * w
      pos.push(pts[i].x + nx, pts[i].y + ny, 0, pts[i].x - nx, pts[i].y - ny, 0)
      const alpha = Math.sin(Math.PI * t) ** 0.7
      col.push(1, 1, 1, alpha, 1, 1, 1, alpha)
      if (i > 0) {
        const k = i * 2
        idx.push(k - 2, k - 1, k, k - 1, k + 1, k)
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4))
    g.setIndex(idx)
    return track(g)
  }
  const windGeos = [windRibbon(3.2, 0.22, false), windRibbon(2.6, 0.3, true), windRibbon(3.8, 0.16, false), windRibbon(2.8, 0.26, true)]
  type Gust = { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; life: number; span: number; speed: number; alive: boolean }
  const gusts: Gust[] = []
  for (let i = 0; i < 16; i++) {
    const mat = track(new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }))
    const mesh = new THREE.Mesh(windGeos[i % windGeos.length], mat)
    mesh.visible = false
    mesh.renderOrder = 2
    scene.add(mesh)
    gusts.push({ mesh, mat, life: 0, span: 1, speed: 4, alive: false })
  }
  let windShown = 0
  let gustTimer = 0
  function spawnGust() {
    const g = gusts.find((x) => !x.alive)
    if (!g) return
    const x = rand(SHORE_X - 8, 19)
    const z = rand(-5, 10)
    g.alive = true
    g.life = 0
    g.span = rand(2.2, 3.4)
    g.speed = rand(3.5, 5)
    g.mesh.position.set(x, Math.max(0, groundHeight(x, z)) + rand(1.2, 3.6), z)
    g.mesh.scale.setScalar(rand(0.85, 1.25))
    g.mesh.visible = true
  }

  // ---------- Tia chớp ----------

  const boltMat = track(new THREE.LineBasicMaterial({ color: 0xfff7b0, transparent: true }))
  const boltGeo = track(new THREE.BufferGeometry())
  const bolt = new THREE.Line(boltGeo, boltMat)
  bolt.visible = false
  bolt.frustumCulled = false
  scene.add(bolt)
  const boltGlowMat = track(new THREE.LineBasicMaterial({ color: 0xfff176, transparent: true, opacity: 0.4 }))
  const boltGlow = new THREE.Line(boltGeo, boltGlowMat)
  boltGlow.scale.set(1.01, 1, 1.01)
  bolt.add(boltGlow)
  let boltTime = 0
  let flash = 0

  function strike(cl: Cloud) {
    const pts: THREE.Vector3[] = []
    let x = cl.group.position.x
    const z = cl.group.position.z + 0.8
    const bottom = Math.max(0, groundHeight(x, z))
    for (let y = cl.group.position.y - 0.6; y > bottom; y -= rand(0.5, 0.9)) {
      pts.push(new THREE.Vector3(x, y, z))
      x += rand(-0.55, 0.55)
    }
    pts.push(new THREE.Vector3(x, bottom, z))
    boltGeo.setFromPoints(pts)
    bolt.visible = true
    boltTime = 0.45
    flash = 1
    thunder()
  }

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

  // ---------- Vòng sáng khi chạm ----------

  const rippleMat = track(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, fog: false }))
  const ripple = new THREE.Mesh(track(new THREE.RingGeometry(0.5, 0.62, 48)), rippleMat)
  ripple.visible = false
  scene.add(ripple)
  let rippleTime = 0
  function showRipple(p: THREE.Vector3, size: number) {
    ripple.position.copy(p)
    ripple.quaternion.copy(camera.quaternion)
    ripple.userData.size = size
    ripple.visible = true
    rippleTime = 0.6
  }

  // ---------- Bàn tay gợi ý ----------

  const handMat = track(new THREE.SpriteMaterial({ map: track(handTexture()), transparent: true, depthTest: false, opacity: 0, fog: false }))
  const hand = new THREE.Sprite(handMat)
  hand.scale.setScalar(1.6)
  hand.renderOrder = 10
  scene.add(hand)
  const tried = new Set<string>()
  let idle = 0

  // ---------- Sự kiện cho React ----------

  const lastSaid = new Map<WeatherEvent, number>()
  let clock = 0
  function say(e: WeatherEvent, gap = 12) {
    const t = lastSaid.get(e)
    if (gap > 0 && t !== undefined && clock - t < gap) return
    lastSaid.set(e, clock)
    onEvent(e)
  }

  // ---------- Trạng thái mô phỏng ----------

  let snowCover = 0
  let lakeLevel = 0.15
  let growth = 0
  let vaporTimer = 0
  let evaporating = false
  let grewAnnounced = false
  let riverAnnounced = false

  function startRain(cl: Cloud, storm: boolean) {
    cl.raining = 3 + cl.water * 3
    cl.storm = storm
    if (storm) {
      strike(cl)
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
    v.y = 0.1
    v.vy = rand(1.2, 1.9)
    v.vx = rand(-0.15, 0.15)
  }

  function spawnDrop(cl: Cloud) {
    const pool = state.cold ? snows : rains
    const d = pool.find((p) => !p.alive)
    if (!d) return
    const s = cloudScale(cl.shown)
    d.alive = true
    d.x = cl.group.position.x + rand(-1.8, 1.8) * s
    d.z = cl.group.position.z + rand(-0.9, 0.9) * s
    d.y = cl.group.position.y - 0.4 * s
    d.vy = state.cold ? rand(0.9, 1.4) : rand(10, 13)
    d.vx = state.wind ? (state.cold ? 1.4 : 1) : 0
    d.w = 1
  }

  /** Giọt mưa / bông tuyết rơi từ lớp mây phủ, rải khắp đất liền từ bờ biển tới hết thành phố. */
  function spawnAreaDrop() {
    const pool = state.cold ? snows : rains
    const d = pool.find((p) => !p.alive)
    if (!d) return
    d.alive = true
    d.x = rand(SHORE_X - 1.5, CITY.x1 + 2)
    d.z = rand(-8, 12)
    d.y = CLOUD_Y + rand(0, 1.4)
    d.vy = state.cold ? rand(0.9, 1.4) : rand(10, 13)
    d.vx = state.wind ? (state.cold ? 1.4 : 1) : 0
    d.w = 0.15 // mưa diện rộng làm hồ đầy / hoa lớn chậm hơn mưa ngay dưới mây
  }

  const surfaceY = (x: number, z: number) => Math.max(x < SHORE_X + 1 ? 0 : -10, groundHeight(x, z))

  function land(x: number, snow: boolean, w: number) {
    if (x < SHORE_X) return
    if (snow) snowCover = clamp01(snowCover + 0.0016 * w)
    else {
      lakeLevel = clamp01(lakeLevel + 0.001 * w)
      growth = clamp01(growth + 0.0009 * w)
    }
  }

  // ---------- Chạm vật ----------

  const toggleSun = () => {
    state.sun = !state.sun
    sunBounce = 0.6
    say(state.sun ? 'evaporate' : 'sunOff', 0)
  }
  const toggleWind = (t: Tree) => {
    state.wind = !state.wind
    t.shake = 1
    say(state.wind ? 'wind' : 'calm', 0)
  }
  const toggleCold = () => {
    state.cold = !state.cold
    say(state.cold ? 'cold' : 'warm', 0)
  }

  const raycaster = new THREE.Raycaster()
  const pointer = new THREE.Vector2()
  const tapTargets = (): THREE.Object3D[] => [sunGroup, ...clouds.map((cl) => cl.group), ...trees.map((t) => t.group), ...flowers.map((f) => f.group), ...buildings.map((b) => b.group), ...cars.map((c) => c.group), ...walkers.map((w) => w.group), lake, ground, sea]

  function kindOf(o: THREE.Object3D | null): { kind: string; root: THREE.Object3D } | null {
    for (let x = o; x; x = x.parent) if (x.userData.kind) return { kind: x.userData.kind as string, root: x }
    return null
  }

  const onTap = (ev: PointerEvent) => {
    const rect = renderer.domElement.getBoundingClientRect()
    pointer.set(((ev.clientX - rect.left) / rect.width) * 2 - 1, -((ev.clientY - rect.top) / rect.height) * 2 + 1)
    raycaster.setFromCamera(pointer, camera)
    idle = 0

    // Mây: vùng chạm nới rộng (so khoảng cách tia tới tâm mây) để bé nhỏ chạm dễ.
    let hitCloud: Cloud | null = null
    let best = Infinity
    for (const cl of clouds) {
      const r = 1.9 * cloudScale(Math.max(0.3, cl.shown)) + 0.3
      const d = raycaster.ray.distanceToPoint(cl.group.position)
      if (d < r && d < best) {
        best = d
        hitCloud = cl
      }
    }
    if (hitCloud) {
      tried.add('cloud')
      showRipple(hitCloud.group.position, cloudScale(hitCloud.shown) * 2)
      if (hitCloud.raining > 0) return
      hitCloud.bounce = 0.5
      sfxPop()
      if (hitCloud.water >= 0.85 && !state.cold) startRain(hitCloud, true)
      else if (hitCloud.water >= 0.35) startRain(hitCloud, false)
      else say('cloudSmall', 0)
      return
    }
    // Thú rừng: vùng chạm nới rộng quanh thân để bé dễ chạm trúng.
    {
      let hitA: Animal | null = null
      let hitB: Bird | null = null
      let bestA = Infinity
      const center = new THREE.Vector3()
      for (const a of animals) {
        if (!a.group.visible) continue
        center.set(a.x, a.group.position.y + 0.5 * a.size, a.z)
        const d = raycaster.ray.distanceToPoint(center)
        if (d < 0.45 * a.size + 0.3 && d < bestA) {
          bestA = d
          hitA = a
        }
      }
      for (const b of birds) {
        const d = raycaster.ray.distanceToPoint(b.group.position)
        if (d < 0.7 && d < bestA) {
          bestA = d
          hitB = b
          hitA = null
        }
      }
      if (hitA || hitB) {
        tried.add('animal')
        sfxPop()
        if (hitA) {
          hitA.jump = 0.6
          showRipple(hitA.group.position, 0.9 * hitA.size)
          say(hitA.kind, 0)
        } else if (hitB) {
          hitB.jump = 0.6
          showRipple(hitB.group.position, 0.7)
          say('bird', 0)
        }
        return
      }
      const bear = animals.find((a) => a.kind === 'bear')
      if (bear?.mode === 'inCave' && raycaster.ray.distanceToPoint(CAVE) < 1) {
        showRipple(CAVE, 1)
        sfxPop()
        say('bearCave', 0)
        return
      }
    }
    // Mặt trời cũng có vùng chạm nới rộng.
    if (raycaster.ray.distanceToPoint(sunGroup.position) < 3.2) {
      tried.add('sun')
      showRipple(sunGroup.position, 3)
      sfxPop()
      toggleSun()
      return
    }

    const hits = raycaster.intersectObjects(tapTargets(), true)
    for (const h of hits) {
      const k = kindOf(h.object)
      const obj = h.object
      if (k?.kind === 'tree') {
        tried.add('tree')
        showRipple(h.point, 1.4)
        sfxPop()
        toggleWind(trees.find((t) => t.group === k.root)!)
        return
      }
      if (k?.kind === 'building') {
        tried.add('city')
        const b = buildings.find((x) => x.group === k.root)
        if (b) b.bounce = 0.5
        showRipple(h.point, 1.2)
        sfxPop()
        cityLights.on = !cityLights.on
        say(cityLights.on ? 'cityOn' : 'cityOff', 0)
        return
      }
      if (k?.kind === 'flower') {
        const f = flowers.find((x) => x.group === k.root)!
        if (f.group.scale.x < 0.2) continue // hoa chưa mọc: chạm xuyên xuống đất
        f.bounce = 0.6
        showRipple(h.point, 0.8)
        sfxPop()
        say('flower', 0)
        return
      }
      if (obj === lake) {
        if (h.point.y < lake.position.y - 0.01) continue
        showRipple(h.point, 1.2)
        sfxPop()
        say('lake', 0)
        return
      }
      if (obj === sea) {
        showRipple(h.point, 1.2)
        if (!state.sun) {
          say('needSun', 0)
          return
        }
        for (let i = 0; i < 8; i++) spawnVapor(h.point.x + rand(-0.7, 0.7), h.point.z + rand(-0.7, 0.7))
        say('evaporate', 0)
        return
      }
      if (obj === ground) {
        if (h.point.y > MOUNTAIN_TAP_Y && mountainH(h.point.x, h.point.z) > 1) {
          tried.add('mountain')
          showRipple(h.point, 1.6)
          sfxPop()
          toggleCold()
        } else if (h.point.y < 0) continue // dưới mặt biển: để tia gặp mặt nước
        else showRipple(h.point, 0.8)
        return
      }
    }
  }

  // ---------- Vuốt xoay ----------

  const DRAG_PX = 10
  let drag: { id: number; x: number; y: number; lastX: number; lastY: number; moved: boolean } | null = null
  // Các ngón tay đang chạm, để nhận chụm / mở hai ngón (zoom).
  const pointers = new Map<number, { x: number; y: number }>()
  let pinch: { d0: number; z0: number } | null = null
  const pinchDist = () => {
    const [a, b] = [...pointers.values()]
    return Math.hypot(a.x - b.x, a.y - b.y)
  }
  const onPointerDown = (ev: PointerEvent) => {
    pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY })
    renderer.domElement.setPointerCapture(ev.pointerId)
    if (pointers.size === 2) {
      pinch = { d0: Math.max(1, pinchDist()), z0: zoomGoal }
      if (drag) drag.moved = true // đang chụm thì không tính là chạm vật
      return
    }
    if (drag) return
    drag = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, lastX: ev.clientX, lastY: ev.clientY, moved: false }
  }
  const onPointerMove = (ev: PointerEvent) => {
    const pt = pointers.get(ev.pointerId)
    if (pt) {
      pt.x = ev.clientX
      pt.y = ev.clientY
    }
    if (pinch && pointers.size >= 2) {
      idle = 0
      zoomGoal = clamp01(pinch.z0 + (pinchDist() - pinch.d0) / 260)
      return
    }
    if (!drag || ev.pointerId !== drag.id) return
    if (!drag.moved && Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) < DRAG_PX) return
    drag.moved = true
    idle = 0
    const k = Math.PI / Math.max(300, renderer.domElement.clientWidth)
    yawGoal -= (ev.clientX - drag.lastX) * k
    pitchGoal += (ev.clientY - drag.lastY) * k
    clampView()
    drag.lastX = ev.clientX
    drag.lastY = ev.clientY
  }
  const onPointerUp = (ev: PointerEvent) => {
    pointers.delete(ev.pointerId)
    if (pointers.size < 2 && pinch) {
      pinch = null
      // Ngón còn lại tiếp tục vuốt xoay từ chỗ nó đang đứng, không giật.
      const rest = drag && pointers.get(drag.id)
      if (drag && rest) {
        drag.lastX = rest.x
        drag.lastY = rest.y
      }
    }
    if (!drag || ev.pointerId !== drag.id) return
    const tapped = !drag.moved && ev.type === 'pointerup'
    drag = null
    if (tapped) onTap(ev)
  }
  renderer.domElement.addEventListener('pointerdown', onPointerDown)
  renderer.domElement.addEventListener('pointermove', onPointerMove)
  renderer.domElement.addEventListener('pointerup', onPointerUp)
  renderer.domElement.addEventListener('pointercancel', onPointerUp)
  const onWheel = (ev: WheelEvent) => {
    ev.preventDefault()
    idle = 0
    zoomGoal = clamp01(zoomGoal - ev.deltaY * 0.0012)
  }
  renderer.domElement.addEventListener('wheel', onWheel, { passive: false })

  // ---------- Máy quay ----------

  // Toàn cảnh: máy quay quay quanh BASE_TARGET ở khoảng cách baseDist. Zoom hết cỡ: đứng ở EYE (tầm mắt người,
  // trên đồi cỏ giữa hồ và thành phố), máy quay gần như trùng mắt nên vuốt là quay đầu nhìn quanh.
  const BASE_TARGET = new THREE.Vector3(7, 3.4, 1.5)
  const TARGET = new THREE.Vector3()
  const EYE = new THREE.Vector3(8.4, groundHeight(8.4, 6.2) + 1.6, 6.2) // chỗ trống gần đường, thấy biển, núi, phố
  const EYE_DIST = 0.6
  const YAW_MAX = THREE.MathUtils.degToRad(75)
  const PITCH_MIN = THREE.MathUtils.degToRad(3)
  const PITCH_MAX = THREE.MathUtils.degToRad(45)
  const EYE_PITCH_MIN = THREE.MathUtils.degToRad(-40) // ngước lên nhìn mây
  const EYE_PITCH_MAX = THREE.MathUtils.degToRad(35)
  const PITCH_START = THREE.MathUtils.degToRad(13)
  let baseDist = 22
  let yaw = 0
  let pitch = PITCH_START
  let yawGoal = 0
  let pitchGoal = PITCH_START
  let zoom = 0 // 0: toàn cảnh, 1: tầm mắt
  let zoomGoal = 0

  /** Khoảng cách máy quay theo zoom (đổi theo cấp số nhân cho cảm giác phóng đều) và mức "đã vào tầm mắt" 0…1. */
  const zoomDist = () => baseDist * Math.pow(EYE_DIST / baseDist, zoom)
  const eyeness = () => clamp01((baseDist - zoomDist()) / (baseDist - EYE_DIST))

  /** Giới hạn góc nhìn theo mức zoom: ở tầm mắt được quay đầu cả vòng và ngước lên trời. */
  function clampView() {
    const t = eyeness()
    pitchGoal = THREE.MathUtils.clamp(pitchGoal, THREE.MathUtils.lerp(PITCH_MIN, EYE_PITCH_MIN, t), THREE.MathUtils.lerp(PITCH_MAX, EYE_PITCH_MAX, t))
    if (t < 0.9) {
      const lim = THREE.MathUtils.lerp(YAW_MAX, Math.PI, t / 0.9)
      // Lùi ra khi đang quay ngoảnh sau: đưa góc về khoảng -π…π trước khi kẹp để máy quay quay về đường ngắn nhất.
      if (Math.abs(yawGoal) > Math.PI) {
        const wrap = Math.round(yawGoal / (Math.PI * 2)) * Math.PI * 2
        yawGoal -= wrap
        yaw -= wrap
      }
      yawGoal = THREE.MathUtils.clamp(yawGoal, -lim, lim)
    }
  }

  function placeCamera() {
    const d = zoomDist()
    TARGET.lerpVectors(BASE_TARGET, EYE, eyeness())
    const flat = d * Math.cos(pitch)
    camera.position.set(TARGET.x + flat * Math.sin(yaw), TARGET.y + d * Math.sin(pitch), TARGET.z + flat * Math.cos(yaw))
    // Không để máy quay chui xuống đất hay xuống biển khi zoom và ngước lên.
    const floor = Math.max(0, groundHeight(camera.position.x, camera.position.z)) + 0.45
    if (camera.position.y < floor) camera.position.y = floor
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
    if (camera.aspect < 1) BASE_TARGET.set(6.5, 4.2, 2.5)
    else BASE_TARGET.set(7, 3.4, 1.5)
    const needHalfWidth = camera.aspect < 1 ? 9.5 : 15.5
    const vFov = THREE.MathUtils.degToRad(camera.fov)
    baseDist = Math.min(60, Math.max(20, needHalfWidth / (Math.tan(vFov / 2) * camera.aspect)))
    // Màn dọc: lần đầu nhìn từ cao hơn để mặt đất trải dài kín màn, không chừa khoảng cỏ trống lớn ở dưới.
    if (!pitchSet) {
      pitchSet = true
      pitch = pitchGoal = camera.aspect < 1 ? THREE.MathUtils.degToRad(19) : PITCH_START
    }
    camera.updateProjectionMatrix()
    placeCamera()
  }
  let pitchSet = false
  const ro = new ResizeObserver(resize)
  ro.observe(host)
  resize()

  makeCloud(-5)

  // ---------- Vòng lặp ----------

  const skyTopDay = new THREE.Color(0x3d9cf0)
  const skyHorDay = new THREE.Color(0xcfeaff)
  const skyTopGrey = new THREE.Color(0x7d8b99)
  const skyHorGrey = new THREE.Color(0xc4ccd4)
  const skyTopCold = new THREE.Color(0x8fb6d8)
  const skyHorCold = new THREE.Color(0xeef5fb)
  const skyStorm = new THREE.Color(0x3f4652)
  const SEA_DAY = new THREE.Color(0x2b8fd6)
  const SEA_GREY = new THREE.Color(0x4f7896)
  const WATER = new THREE.Color(0x3a9be0)
  const ICE = new THREE.Color(0xe3f4ff)
  const SNOW = new THREE.Color(0xffffff)
  const FROST = new THREE.Color(0xa9b8a0)
  const tmp = new THREE.Color()
  const tmp2 = new THREE.Color()
  let sunAmount = 0
  let coldAmount = 0
  let paintedSnow = -1
  let paintedCold = -1
  const handTarget = new THREE.Vector3()

  const timer = new THREE.Timer()
  let raf = 0
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick)
    timer.update(now)
    const dt = Math.min(0.05, timer.getDelta())
    clock += dt
    idle += dt

    const ease = Math.min(1, dt * 8)
    if (Math.abs(zoomGoal - zoom) > 1e-4) {
      zoom += (zoomGoal - zoom) * Math.min(1, dt * 6)
      // Đang zoom thì góc nhìn dần về tư thế tự nhiên: toàn cảnh nhìn chếch xuống, tầm mắt nhìn ngang.
      const natural = THREE.MathUtils.lerp(PITCH_START, THREE.MathUtils.degToRad(3), eyeness())
      pitchGoal += (natural - pitchGoal) * Math.min(1, dt * 4)
      clampView()
    }
    if (Math.abs(yawGoal - yaw) > 1e-4 || Math.abs(pitchGoal - pitch) > 1e-4 || Math.abs(zoomGoal - zoom) > 1e-4) {
      yaw += (yawGoal - yaw) * ease
      pitch += (pitchGoal - pitch) * ease
      placeCamera()
    }

    sunAmount += ((state.sun ? 1 : 0) - sunAmount) * Math.min(1, dt * 2.5)
    coldAmount += ((state.cold ? 1 : 0) - coldAmount) * Math.min(1, dt * 2)

    // Mặt trời: nắng thì sáng rực, có quầng; tắt nắng thì nhạt, nhỏ lại. Chạm vào thì nảy.
    sunBounce = Math.max(0, sunBounce - dt)
    const pulse = 1 + Math.sin(clock * 2) * 0.04 * sunAmount
    sunGroup.scale.setScalar((0.72 + sunAmount * 0.28) * pulse * (1 + Math.sin(sunBounce * 18) * sunBounce * 0.35))
    sunMat.color.copy(SUN_PALE).lerp(SUN_BRIGHT, sunAmount)
    glowMat.opacity = 0.25 + sunAmount * 0.75
    haloMat.opacity = sunAmount
    sunLight.intensity = 0.8 + sunAmount * 1.9

    // Biển: sóng nhấp nhô.
    for (let i = 0; i < sPos.count; i++) {
      const x = seaBase[i * 2]
      const z = seaBase[i * 2 + 1]
      sPos.setY(i, Math.sin(x * 0.5 + clock * 1.6) * 0.07 + Math.sin(z * 0.7 + x * 0.3 + clock * 1.1) * 0.05 + (state.wind ? Math.sin(x * 1.3 - clock * 3) * 0.05 : 0))
    }
    sPos.needsUpdate = true
    seaGeo.computeVertexNormals()

    // Bốc hơi.
    const rate = sunAmount * (1 - coldAmount * 0.65)
    if (state.sun && rate > 0.2) {
      vaporTimer += dt * rate * 7
      while (vaporTimer > 1) {
        vaporTimer -= 1
        spawnVapor(rand(SHORE_X - 7, SHORE_X - 0.8), rand(-4, 3))
      }
      if (!evaporating) evaporating = true
    } else evaporating = false

    for (let i = 0; i < VAPOR_POOL; i++) {
      const v = vapors[i]
      if (v.alive) {
        v.y += v.vy * dt
        v.x += (v.vx + (state.wind ? 0.7 : 0)) * dt + Math.sin(clock * 3 + i) * dt * 0.2
        if (v.y >= CLOUD_Y - 0.8) {
          v.alive = false
          let cl = cloudNear(v.x, 3.6)
          if (!cl && clouds.length < MAX_CLOUDS && v.x < SHORE_X + 3) {
            cl = makeCloud(v.x)
            say('cloud', 20)
          }
          if (cl) {
            const before = cl.water
            cl.water = Math.min(1, cl.water + 0.035)
            if (before < 0.35 && cl.water >= 0.35) say('cloud', 20)
            if (before < 0.85 && cl.water >= 0.85) say('cloudFull', 15)
          }
        }
      }
      vaporP.pos[i * 3] = v.alive ? v.x : 0
      vaporP.pos[i * 3 + 1] = v.alive ? v.y : -100
      vaporP.pos[i * 3 + 2] = v.z
    }
    vaporP.geo.attributes.position.needsUpdate = true

    // Mây.
    for (const cl of [...clouds]) {
      if (state.wind) cl.group.position.x += dt * 1.2
      if (cl.group.position.x > WRAP_X) cl.group.position.x = -WRAP_X
      const nearMountain = Math.abs(cl.group.position.x - MOUNTAIN_X) < 2.4
      const targetY = CLOUD_Y + (nearMountain ? 1.5 : 0)
      cl.group.position.y += (targetY - cl.group.position.y) * Math.min(1, dt)
      if (cl.raining <= 0) {
        if (nearMountain && cl.water >= 0.45) {
          startRain(cl, false)
          say('mountain', 15)
        } else if (cl.water >= 1) startRain(cl, !state.cold)
      }
      if (cl.raining > 0) {
        cl.raining -= dt
        cl.water = Math.max(0, cl.water - dt * 0.12)
        const n = state.cold ? 2.5 : 12
        for (let k = 0; k < Math.ceil(n * dt * 60 * 0.25); k++) spawnDrop(cl)
        if (cl.storm && Math.random() < dt * 0.5) strike(cl)
        if (cl.water <= 0.02) cl.raining = 0
      }
      if (cl.raining <= 0) cl.storm = false

      cl.shown += (cl.water - cl.shown) * Math.min(1, dt * 2)
      cl.bounce = Math.max(0, cl.bounce - dt)
      const s = cloudScale(cl.shown) * (1 + Math.sin(cl.bounce * 22) * cl.bounce * 0.3)
      if (cl.water <= 0.03 && cl.raining <= 0 && clouds.length > 1) cl.fade -= dt * 0.6
      else cl.fade = Math.min(1, cl.fade + dt)
      cl.group.scale.setScalar(s * Math.max(0.01, cl.fade))
      cl.group.position.y += Math.sin(clock * 0.8 + cl.group.position.x) * dt * 0.08
      cl.material.opacity = clamp01(cl.fade)
      if (cl.shown < 0.5) tmp.copy(WHITE).lerp(GREY, cl.shown / 0.5)
      else tmp.copy(GREY).lerp(DARK, (cl.shown - 0.5) / 0.5)
      cl.material.color.copy(tmp)
      cl.material.emissiveIntensity = 0.12 * (1 - cl.shown)
      if (cl.fade <= 0) removeCloud(cl)
    }

    // Lớp mây phủ và mưa diện rộng.
    const anyRain = clouds.some((cl) => cl.raining > 0)
    overcastAmount += ((anyRain ? 1 : 0) - overcastAmount) * Math.min(1, dt * (anyRain ? 1.2 : 0.4))
    overcastMat.opacity = overcastAmount * 0.88
    overcastMat.color.setHex(clouds.some((cl) => cl.storm) ? 0x737b86 : 0xa9b2bd)
    overcast.forEach((o, i) => {
      o.group.visible = overcastAmount > 0.01
      o.group.scale.setScalar(Math.max(0.001, o.base * (0.4 + overcastAmount * 0.6)))
      o.group.position.y = o.y + Math.sin(clock * 0.6 + i) * 0.15
      if (state.wind) {
        o.group.position.x += dt * 0.6
        if (o.group.position.x > CITY.x1 + 3) o.group.position.x = SHORE_X - 1
      }
    })
    if (anyRain && overcastAmount > 0.3) {
      const perSec = state.cold ? 120 : 1000 // giọt rơi ~0,7 s, bông tuyết ~6 s: luôn có vài trăm hạt trên không
      areaDropAcc += perSec * overcastAmount * dt
      for (; areaDropAcc >= 1; areaDropAcc--) spawnAreaDrop()
    }

    // Mưa.
    for (let i = 0; i < RAIN_POOL; i++) {
      const d = rains[i]
      const o = i * 6
      if (d.alive) {
        d.y -= d.vy * dt
        d.x += d.vx * dt
        if (d.y <= surfaceY(d.x, d.z)) {
          d.alive = false
          land(d.x, false, d.w)
        }
      }
      if (d.alive) {
        rainPos[o] = d.x
        rainPos[o + 1] = d.y
        rainPos[o + 2] = d.z
        rainPos[o + 3] = d.x - d.vx * 0.04
        rainPos[o + 4] = d.y + 0.45
        rainPos[o + 5] = d.z
      } else {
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
        if (d.y <= surfaceY(d.x, d.z) + 0.05) {
          d.alive = false
          land(d.x, true, d.w)
        }
      }
      snowP.pos[i * 3] = d.alive ? d.x : 0
      snowP.pos[i * 3 + 1] = d.alive ? d.y : -100
      snowP.pos[i * 3 + 2] = d.z
    }
    snowP.geo.attributes.position.needsUpdate = true

    // Tuyết tan khi trời ấm và có nắng.
    if (!state.cold && snowCover > 0) {
      const before = snowCover
      snowCover = clamp01(snowCover - dt * 0.06 * (0.3 + sunAmount))
      lakeLevel = clamp01(lakeLevel + (before - snowCover) * 0.5)
      if (before > 0.25) say('melt', 25)
    }

    // Tô lại màu đất khi tuyết / lạnh đổi đáng kể: tuyết phủ từ đỉnh núi xuống, cỏ úa khi lạnh.
    if (Math.abs(snowCover - paintedSnow) > 0.01 || Math.abs(coldAmount - paintedCold) > 0.02) {
      paintedSnow = snowCover
      paintedCold = coldAmount
      const arr = groundColors.array as Float32Array
      for (let i = 0; i < vCount; i++) {
        tmp2.setRGB(baseColors[i * 3], baseColors[i * 3 + 1], baseColors[i * 3 + 2])
        const h = heights[i]
        if (h > 0.1) tmp2.lerp(FROST, coldAmount * 0.35)
        const snowLine = 7 - snowCover * 7.5 // tuyết xuống thấp dần
        const sAmt = h > 0.05 ? smooth(snowLine, snowLine + 1, h) * clamp01(snowCover * 3) : 0
        tmp2.lerp(SNOW, sAmt * 0.95)
        arr[i * 3] = tmp2.r
        arr[i * 3 + 1] = tmp2.g
        arr[i * 3 + 2] = tmp2.b
      }
      groundColors.needsUpdate = true
      grassMesh.scale.y = Math.max(0.05, 1 - clamp01(snowCover * 1.6))
    }

    // Hồ dâng lên khi mưa, chảy ra biển qua sông.
    const flowing = lakeLevel > 0.3
    if (flowing) lakeLevel = Math.max(0.15, lakeLevel - dt * 0.012)
    if (flowing && !riverAnnounced && lakeLevel > 0.45) {
      riverAnnounced = true
      say('river', 30)
    }
    if (!flowing) riverAnnounced = false
    lake.position.y = groundHeight(LAKE.x, LAKE.z) + 0.05 + lakeLevel * 0.45
    const frozen = clamp01(snowCover * 1.5)
    waterMat.color.copy(WATER).lerp(ICE, frozen)
    riverMat.opacity += ((flowing ? 0.95 : 0) - riverMat.opacity) * Math.min(1, dt * 1.5)
    riverTex.offset.x += dt * 0.5
    river.visible = riverMat.opacity > 0.02

    // Cây lắc khi có gió hoặc khi bé chạm; lớn hơn chút khi được tưới.
    trees.forEach((t, i) => {
      t.shake = Math.max(0, t.shake - dt * 1.2)
      t.group.scale.setScalar(t.base * (1 + growth * 0.2))
      const sway = (state.wind ? Math.sin(clock * 3 + i) * 0.06 + 0.06 : 0) + Math.sin(clock * 18) * t.shake * 0.12
      t.top.rotation.z = -sway
    })
    flowers.forEach((f, i) => {
      const own = clamp01(growth * 1.6 - (i / flowers.length) * 0.6)
      const target = state.cold && snowCover > 0.4 ? 0.001 : Math.max(0.001, own)
      f.bounce = Math.max(0, f.bounce - dt)
      const s = f.group.scale.x + (target - f.group.scale.x) * Math.min(1, dt * 2)
      f.group.scale.set(s, s * (1 + Math.sin(f.bounce * 20) * f.bounce * 0.4), s)
      f.group.rotation.z = state.wind ? Math.sin(clock * 4 + i) * 0.15 : 0
    })
    if (growth > 0.55 && !grewAnnounced) {
      grewAnnounced = true
      say('grow', 30)
    }

    // Cầu vồng.
    const rainingNow = clouds.some((cl) => cl.raining > 0) && !state.cold
    const wantRainbow = rainingNow && state.sun ? 1 : 0
    const beforeRb = rainbowAmount
    rainbowAmount += (wantRainbow - rainbowAmount) * Math.min(1, dt * (wantRainbow ? 0.8 : 0.4))
    if (beforeRb < 0.5 && rainbowAmount >= 0.5) say('rainbow', 15)
    rainbowMats.forEach((m) => (m.opacity = rainbowAmount * 0.55))
    rainbow.visible = rainbowAmount > 0.01

    // Thành phố: đèn, đường ướt, ô, tuyết trên mái, xe và người di chuyển.
    const fallingSnow = clouds.some((cl) => cl.raining > 0) && state.cold
    cityLights.amount += ((cityLights.on ? 1 : 0) - cityLights.amount) * Math.min(1, dt * 4)
    const dim = Math.max(1 - sunAmount, rainingNow ? 0.6 : 0)
    lightMats.forEach((m) => (m.emissiveIntensity = cityLights.amount * (0.9 + dim * 0.9)))
    roadWet = rainingNow ? Math.min(1, roadWet + dt * 0.5) : Math.max(0, roadWet - dt * (0.03 + sunAmount * 0.08))
    roadMat.color.copy(ROAD_DRY).lerp(ROAD_WET, roadWet)
    roadMat.roughness = 0.9 - roadWet * 0.65
    const wantUmb = rainingNow || fallingSnow ? 1 : 0
    umbrellaAmount += (wantUmb - umbrellaAmount) * Math.min(1, dt * 2.5)
    if (wantUmb && umbrellaAmount > 0.5 && !umbrellaAnnounced) {
      umbrellaAnnounced = true
      say('umbrella', 40)
    }
    const roofSnow = clamp01(snowCover * 3)
    roofMats.forEach((m) => m.color.setHex(0xd9534f).lerp(WHITE, roofSnow * 0.9))
    snowCaps.forEach((cap) => {
      cap.visible = roofSnow > 0.02
      cap.scale.y = Math.max(0.001, roofSnow)
    })
    buildings.forEach((b) => {
      b.bounce = Math.max(0, b.bounce - dt)
      const k = 1 + Math.sin(b.bounce * 22) * b.bounce * 0.12
      b.group.scale.set(1 / Math.sqrt(k), k, 1 / Math.sqrt(k))
    })
    cars.forEach((car) => {
      car.x += car.dir * car.speed * dt * (1 - roadWet * 0.35)
      if (car.dir === 1 && car.x > ROAD_X1 - 0.5) car.x = ROAD_X0 + 0.5
      if (car.dir === -1 && car.x < ROAD_X0 + 0.5) car.x = ROAD_X1 - 0.5
      const edge = Math.min(car.x - ROAD_X0, ROAD_X1 - car.x)
      car.group.scale.setScalar(smooth(0.5, 2, edge))
      car.group.position.set(car.x, groundHeight(car.x, car.z) + 0.05, car.z)
    })
    walkers.forEach((w, i) => {
      w.x += w.dir * w.speed * dt * (1 - umbrellaAmount * 0.3)
      if (w.x > CITY.x1 - 1) w.dir = -1
      if (w.x < CITY.x0 + 0.6) w.dir = 1
      w.group.position.set(w.x, CITY.y + Math.abs(Math.sin(clock * 7 + i)) * 0.05, w.z)
      w.group.rotation.y = w.dir === 1 ? 0 : Math.PI
      w.umbrella.scale.set(Math.max(0.001, umbrellaAmount), Math.max(0.001, umbrellaAmount), Math.max(0.001, umbrellaAmount))
    })

    // Thú rừng: mưa / tuyết thì vào trú, lạnh có tuyết thì gấu về hang, tạnh thì ra chơi.
    const shelterNow = rainingNow || fallingSnow
    const bearSleeps = state.cold && (fallingSnow || snowCover > 0.15)
    const shelterTrees = trees.filter((t) => t.group.position.x < CITY.x0 - 0.5)
    if (wasSheltering && !shelterNow) {
      hideAnnounced = false
      say('animalsOut', 30)
    }
    wasSheltering = shelterNow
    for (const a of animals) {
      if (a.kind === 'bear' && bearSleeps && a.mode !== 'cave' && a.mode !== 'inCave') {
        a.mode = 'cave'
        a.tx = CAVE_MOUTH.x
        a.tz = CAVE_MOUTH.z
        a.arrived = false
      } else if (a.kind === 'bear' && !state.cold && (a.mode === 'cave' || a.mode === 'inCave')) {
        a.mode = 'wander'
        a.group.visible = true
        a.x = CAVE_MOUTH.x
        a.z = CAVE_MOUTH.z
        wanderTarget(a)
        a.arrived = false
      } else if (shelterNow && a.mode === 'wander') {
        a.mode = 'shelter'
        let best = shelterTrees[0]
        for (const t of shelterTrees) if (Math.hypot(t.group.position.x - a.x, t.group.position.z - a.z) < Math.hypot(best.group.position.x - a.x, best.group.position.z - a.z)) best = t
        const ang = rand(-0.9, 0.9) + Math.PI / 2
        a.tx = best.group.position.x + Math.cos(ang) * 0.75
        a.tz = best.group.position.z + Math.sin(ang) * 0.75
        a.arrived = false
      } else if (!shelterNow && a.mode === 'shelter') {
        a.mode = 'wander'
        wanderTarget(a)
        a.arrived = false
      }
      if (a.mode === 'inCave') continue

      // Đi tới đích; đi lang thang thì tới nơi đứng nghỉ một lúc rồi đi tiếp.
      const dx = a.tx - a.x
      const dz = a.tz - a.z
      const dd = Math.hypot(dx, dz)
      let moving = false
      if (dd > 0.06) {
        const step = Math.min(dd, a.speed * (a.mode === 'wander' ? 1 : 2.2) * dt)
        a.x += (dx / dd) * step
        a.z += (dz / dd) * step
        let turn = Math.atan2(-dz, dx) - a.heading
        turn = Math.atan2(Math.sin(turn), Math.cos(turn))
        a.heading += turn * Math.min(1, dt * 6)
        moving = true
      } else if (!a.arrived) {
        a.arrived = true
        a.pause = rand(1, 3)
        if (a.mode === 'cave') {
          a.mode = 'inCave'
          a.group.visible = false
          say('bearCave', 30)
          continue
        }
        if (a.mode === 'shelter' && !hideAnnounced) {
          hideAnnounced = true
          say('animalsHide', 30)
        }
      } else if (a.mode === 'wander') {
        a.pause -= dt
        if (a.pause <= 0) {
          wanderTarget(a)
          a.arrived = false
        }
      }
      a.phase += dt * (moving ? 1 : 0.15)
      a.jump = Math.max(0, a.jump - dt)
      const leap = a.jump > 0 ? Math.sin(Math.PI * (1 - a.jump / 0.6)) * 0.55 * a.size : 0
      const hop = a.kind === 'rabbit' && moving ? Math.abs(Math.sin(a.phase * 9)) * 0.22 : 0
      a.group.position.set(a.x, groundHeight(a.x, a.z) - 0.02 + leap + hop, a.z)
      a.group.rotation.y = a.heading
      a.legs.forEach((leg, i) => {
        if (a.kind !== 'rabbit') leg.rotation.z = moving ? Math.sin(a.phase * 10 + (i % 2 ? Math.PI : 0)) * 0.5 : 0
      })
      const crouch = a.mode === 'shelter' && a.arrived ? 0.85 : 1
      const breathe = 1 + Math.sin(clock * 2 + a.phase) * 0.015
      a.group.scale.set(a.size, a.size * crouch * breathe, a.size)
    }
    for (const b of birds) {
      const target = new THREE.Vector3()
      let perched = false
      if (shelterNow) {
        const t = shelterTrees[birds.indexOf(b) * 3 % shelterTrees.length]
        target.copy(t.group.position).add(new THREE.Vector3(0, 3.35 * t.group.scale.y, 0))
        perched = b.pos.distanceTo(target) < 0.08
      } else {
        b.angle += dt * 0.55 * b.dir
        target.set(b.cx + Math.cos(b.angle) * b.radius, b.h + Math.sin(clock * 1.3 + b.cx) * 0.3, b.cz + Math.sin(b.angle) * b.radius)
      }
      const before = b.pos.clone()
      const gap = b.pos.distanceTo(target)
      if (gap > 0.001) b.pos.lerp(target, Math.min(1, (4.5 * dt) / gap))
      const vx = b.pos.x - before.x
      const vz = b.pos.z - before.z
      if (Math.hypot(vx, vz) > 1e-4) {
        let turn = Math.atan2(-vz, vx) - b.heading
        turn = Math.atan2(Math.sin(turn), Math.cos(turn))
        b.heading += turn * Math.min(1, dt * 8)
      }
      b.jump = Math.max(0, b.jump - dt)
      const leap = b.jump > 0 ? Math.sin(Math.PI * (1 - b.jump / 0.6)) * 0.5 : 0
      b.group.position.copy(b.pos).add(new THREE.Vector3(0, leap, 0))
      b.group.rotation.y = b.heading
      const flap = perched && b.jump <= 0 ? 0.05 : Math.sin(clock * 16 + b.cx) * 0.75
      b.wings[0].rotation.x = -flap
      b.wings[1].rotation.x = flap
    }

    // Vệt gió: có gió thì liên tục thổi ra vệt mới; tắt gió thì các vệt đang bay mờ dần.
    windShown += ((state.wind ? 1 : 0) - windShown) * Math.min(1, dt * 2)
    if (state.wind) {
      gustTimer -= dt
      if (gustTimer <= 0) {
        gustTimer = rand(0.18, 0.4)
        spawnGust()
      }
    }
    for (const g of gusts) {
      if (!g.alive) continue
      g.life += dt
      g.mesh.position.x += g.speed * dt
      g.mesh.position.y += Math.sin(clock * 2 + g.span * 3) * dt * 0.15
      g.mat.opacity = Math.sin(Math.PI * Math.min(1, g.life / g.span)) * 0.8 * windShown
      if (g.life >= g.span) {
        g.alive = false
        g.mesh.visible = false
      }
    }

    // Chớp.
    if (boltTime > 0) {
      boltTime -= dt
      const a = clamp01(boltTime / 0.45) * (Math.random() > 0.3 ? 1 : 0.3)
      boltMat.opacity = a
      boltGlowMat.opacity = a * 0.4
      if (boltTime <= 0) bolt.visible = false
    }
    flash = Math.max(0, flash - dt * 3)

    // Vòng sáng chạm.
    if (rippleTime > 0) {
      rippleTime -= dt
      const t = 1 - rippleTime / 0.6
      ripple.scale.setScalar((ripple.userData.size as number) * (0.4 + t))
      rippleMat.opacity = 0.9 * (1 - t)
      if (rippleTime <= 0) ripple.visible = false
    }

    // Bàn tay gợi ý: chỉ vào vật chưa chạm khi bé chờ lâu (mặt trời → mây đủ to → cây → núi).
    let want: THREE.Vector3 | null = null
    if (idle > (tried.size === 0 ? 1.5 : 7)) {
      const bigCloud = clouds.find((cl) => cl.water >= 0.35 && cl.raining <= 0)
      if (!tried.has('sun')) want = handTarget.copy(sunGroup.position).add(new THREE.Vector3(0.8, -2.6, 2))
      else if (bigCloud && !tried.has('cloud')) want = handTarget.copy(bigCloud.group.position).add(new THREE.Vector3(0.4, -1.8, 1.5))
      else if (!tried.has('tree')) want = handTarget.copy(trees[0].group.position).add(new THREE.Vector3(0.3, 2.2, 1.2))
      else if (!tried.has('mountain')) want = handTarget.set(PEAKS[0].x, PEAKS[0].h - 1.5, PEAKS[0].z + 2)
      else if (!tried.has('city')) want = handTarget.copy(buildings[1].group.position).add(new THREE.Vector3(0.2, buildings[1].height * 0.5, 1.4))
    }
    handMat.opacity += ((want ? 1 : 0) - handMat.opacity) * Math.min(1, dt * 4)
    if (want) hand.position.copy(want).add(new THREE.Vector3(0, Math.sin(clock * 5) * 0.25, 0))
    hand.visible = handMat.opacity > 0.02

    // Bầu trời.
    const anyStorm = clouds.some((cl) => cl.storm)
    // Tắt nắng: trời nhạt đi một chút, không xám xịt (bé mở trò sẽ thấy trời này trước).
    const grey = Math.max((1 - sunAmount) * 0.5, rainingNow ? 0.55 : 0)
    const top = skyUniforms.top.value
    const hor = skyUniforms.horizon.value
    top.copy(skyTopDay).lerp(skyTopGrey, grey).lerp(skyTopCold, coldAmount * 0.5)
    hor.copy(skyHorDay).lerp(skyHorGrey, grey).lerp(skyHorCold, coldAmount * 0.5)
    if (anyStorm) {
      top.lerp(skyStorm, 0.6)
      hor.lerp(skyStorm, 0.4)
    }
    top.lerp(WHITE, flash * 0.6)
    hor.lerp(WHITE, flash * 0.6)
    ;(scene.fog as THREE.Fog).color.copy(hor)
    seaMat.color.copy(SEA_DAY).lerp(SEA_GREY, grey * 0.6)
    hemi.intensity = 0.9 + sunAmount * 0.5 + flash * 1.2

    renderer.render(scene, camera)
  }
  raf = requestAnimationFrame(tick)

  return {
    destroy() {
      cancelAnimationFrame(raf)
      ro.disconnect()
      renderer.domElement.removeEventListener('pointerdown', onPointerDown)
      renderer.domElement.removeEventListener('pointermove', onPointerMove)
      renderer.domElement.removeEventListener('pointerup', onPointerUp)
      renderer.domElement.removeEventListener('pointercancel', onPointerUp)
      renderer.domElement.removeEventListener('wheel', onWheel)
      ;[...clouds].forEach(removeCloud)
      grassMesh.dispose()
      disposables.forEach((d) => d.dispose())
      renderer.dispose()
      renderer.domElement.remove()
    },
  }
}
