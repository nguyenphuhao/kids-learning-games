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
//   - Bến cảng: cầu tàu gỗ, tàu cá, thuyền buồm, hải đăng. Chạm tàu cá: kéo còi, ra khơi thả lưới, về bến dỡ
//     thùng cá. Chạm thuyền buồm: giương buồm đi một vòng (có gió chạy nhanh, buồm căng). Có bão thì tàu về bến.
//     Chạm hải đăng: đèn quét sáng; ban đêm hải đăng tự quét.
//   - Ngày – đêm: bắt đầu ở một buổi ngẫu nhiên, trời tự chuyển; chạm mặt trời tua tới đêm, chạm trăng tua tới sáng.
//     Đêm có trăng, sao, phố tự lên đèn.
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
  | 'sunrise'
  | 'boatGo'
  | 'boatFish'
  | 'boatBack'
  | 'boatStorm'
  | 'sail'
  | 'sailCalm'
  | 'lighthouse'
  | 'sunset'
  | 'night'
  | 'moon'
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
  | 'fish'
  | 'duck'
  | 'butterfly'
  | 'car'
  | 'carWet'
  | 'walker'
  | 'chimney'
  | 'whale'
  | 'plane'
  | 'balloon'
  | 'flock'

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
  const state = { cold: false, wind: false }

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
    if (h < 0.35 || mountainH(x, z) > 1.5 || lakeBowl(x, z) > 0.06 || riverBed(x, z) > 0.3) continue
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
    [7.4, 11.4, 1, 'round'], // đứng lệch sang phải để không che hồ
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


  // ---------- Bến cảng: cầu tàu, tàu cá, thuyền buồm, hải đăng ----------

  /** Độ cao mặt biển (sóng) tại (x, z) — dùng chung cho mặt nước và tàu. */
  const seaWave = (x: number, z: number) =>
    Math.sin(x * 0.5 + clock * 1.6) * 0.07 + Math.sin(z * 0.7 + x * 0.3 + clock * 1.1) * 0.05 + (state.wind ? Math.sin(x * 1.3 - clock * 3) * 0.05 : 0)

  const PIER = { x0: SHORE_X + 0.4, x1: SHORE_X - 4.4, z: 3.6, w: 1.3, y: 0.42 }
  const woodMat = soft(0xa0703f, { roughness: 0.9 })
  const woodDark = soft(0x6e4a28, { roughness: 0.9 })
  const pierGroup = new THREE.Group()
  const deck = new THREE.Mesh(track(new THREE.BoxGeometry(PIER.x0 - PIER.x1, 0.14, PIER.w)), woodMat)
  deck.position.set((PIER.x0 + PIER.x1) / 2, PIER.y, PIER.z)
  deck.castShadow = true
  deck.receiveShadow = true
  pierGroup.add(deck)
  const postGeo = track(new THREE.CylinderGeometry(0.08, 0.08, 1.6, 8))
  for (let x = PIER.x1 + 0.2; x < PIER.x0; x += 1.1)
    for (const dz of [-PIER.w / 2 + 0.08, PIER.w / 2 - 0.08]) {
      const post = new THREE.Mesh(postGeo, woodDark)
      post.position.set(x, PIER.y - 0.6, PIER.z + dz)
      pierGroup.add(post)
    }
  scene.add(pierGroup)
  // Thùng cá dỡ lên cầu tàu (hiện dần theo số chuyến).
  const crates: THREE.Mesh[] = []
  const crateGeo = track(new THREE.BoxGeometry(0.34, 0.24, 0.34))
  for (let i = 0; i < 4; i++) {
    const c = new THREE.Mesh(crateGeo, soft(0x5b8fd1))
    c.position.set(PIER.x0 - 0.5 - (i % 2) * 0.42, PIER.y + 0.19 + Math.floor(i / 2) * 0.25, PIER.z + 0.3)
    c.castShadow = true
    c.visible = false
    scene.add(c)
    crates.push(c)
  }
  let cratesShown = 0

  /** Thân tàu: hình nhìn ngang (mũi nhọn về +x) đùn theo bề ngang. */
  function hullGeo(len: number, h: number, w: number) {
    const sh = new THREE.Shape()
    sh.moveTo(-len / 2, h)
    sh.lineTo(len / 2 + 0.2, h)
    sh.lineTo(len / 2 - 0.15, 0)
    sh.lineTo(-len / 2 + 0.1, 0)
    sh.closePath()
    const g = track(new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false }))
    g.translate(0, -0.15, -w / 2)
    return g
  }

  type Boat = {
    kind: 'fish' | 'sail'
    group: THREE.Group
    x: number
    z: number
    heading: number
    dock: { x: number; z: number; heading: number }
    route: { x: number; z: number }[]
    mode: 'docked' | 'out' | 'fishing' | 'return'
    wait: number
    bounce: number
    extra: THREE.Object3D // lưới (tàu cá) / buồm (thuyền buồm)
  }
  const boats: Boat[] = []

  // Tàu cá.
  {
    const group = new THREE.Group()
    const hull = new THREE.Mesh(hullGeo(2, 0.55, 0.85), soft(0xd94848, { roughness: 0.6 }))
    hull.castShadow = true
    const stripe = new THREE.Mesh(track(new THREE.BoxGeometry(2.05, 0.08, 0.87)), whiteMat)
    stripe.position.set(0.05, 0.3, 0)
    const cabin = new THREE.Mesh(track(new THREE.BoxGeometry(0.6, 0.5, 0.6)), whiteMat)
    cabin.position.set(-0.4, 0.65, 0)
    cabin.castShadow = true
    const roof = new THREE.Mesh(track(new THREE.BoxGeometry(0.72, 0.08, 0.72)), soft(0x2f6fd1))
    roof.position.set(-0.4, 0.94, 0)
    const mast = new THREE.Mesh(track(new THREE.CylinderGeometry(0.03, 0.03, 1.1, 6)), woodDark)
    mast.position.set(0.35, 0.95, 0)
    const net = new THREE.Mesh(track(new THREE.SphereGeometry(0.7, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)), soft(0x2e8b57, { transparent: true, opacity: 0.55, wireframe: true }))
    net.position.set(-1.4, 0.1, 0)
    net.visible = false
    group.add(hull, stripe, cabin, roof, mast, net)
    group.userData.kind = 'boat'
    scene.add(group)
    const dock = { x: PIER.x1 + 1.6, z: PIER.z - 1.05, heading: Math.PI } // mũi quay ra biển
    boats.push({ kind: 'fish', group, x: dock.x, z: dock.z, heading: dock.heading, dock, route: [], mode: 'docked', wait: 0, bounce: 0, extra: net })
  }
  // Thuyền buồm.
  {
    const group = new THREE.Group()
    const hull = new THREE.Mesh(hullGeo(1.5, 0.4, 0.6), whiteMat)
    hull.castShadow = true
    const mast = new THREE.Mesh(track(new THREE.CylinderGeometry(0.03, 0.03, 2.1, 6)), woodDark)
    mast.position.set(0.1, 1.25, 0)
    const sailShape = new THREE.Shape()
    sailShape.moveTo(0, 0)
    sailShape.lineTo(0, 1.7)
    sailShape.lineTo(-1.05, 0)
    sailShape.closePath()
    const sail = new THREE.Mesh(track(new THREE.ShapeGeometry(sailShape)), soft(0xffb020, { side: THREE.DoubleSide, roughness: 0.8 }))
    sail.position.set(0.06, 0.35, 0)
    sail.castShadow = true
    const flag = new THREE.Mesh(track(new THREE.PlaneGeometry(0.3, 0.16)), soft(0xff4d6d, { side: THREE.DoubleSide }))
    flag.position.set(-0.05, 2.25, 0)
    group.add(hull, mast, sail, flag)
    group.userData.kind = 'boat'
    scene.add(group)
    const dock = { x: PIER.x1 + 1.3, z: PIER.z + 1.0, heading: Math.PI }
    boats.push({ kind: 'sail', group, x: dock.x, z: dock.z, heading: dock.heading, dock, route: [], mode: 'docked', wait: 0, bounce: 0, extra: sail })
  }

  // Hải đăng trên mỏm đá ngoài khơi.
  const LIGHTHOUSE = new THREE.Vector3(SHORE_X - 5.5, 0, -4.5)
  const lighthouse = new THREE.Group()
  const lhRock = new THREE.Mesh(track(new THREE.IcosahedronGeometry(1, 1)), soft(0x8a847a, { roughness: 1, flatShading: true }))
  lhRock.scale.set(1.5, 0.7, 1.3)
  lhRock.position.y = -0.1
  lhRock.castShadow = true
  lhRock.receiveShadow = true
  lighthouse.add(lhRock)
  const towerGeo = track(new THREE.CylinderGeometry(0.32, 0.46, 0.85, 16))
  for (let i = 0; i < 3; i++) {
    const band = new THREE.Mesh(towerGeo, i % 2 ? soft(0xd93636) : whiteMat)
    band.scale.set(1 - i * 0.12, 1, 1 - i * 0.12)
    band.position.y = 0.75 + i * 0.85
    band.castShadow = true
    lighthouse.add(band)
  }
  const lampMat = soft(0xfff3b0, { emissive: 0xffe066, emissiveIntensity: 0.3 })
  const lamp = new THREE.Mesh(track(new THREE.CylinderGeometry(0.26, 0.26, 0.4, 12)), lampMat)
  lamp.position.y = 3.15
  const cap = new THREE.Mesh(track(new THREE.ConeGeometry(0.36, 0.4, 12)), soft(0xd93636))
  cap.position.y = 3.55
  lighthouse.add(lamp, cap)
  const beamGeo = track(new THREE.ConeGeometry(1.1, 14, 20, 1, true))
  beamGeo.translate(0, -7, 0)
  beamGeo.rotateZ(Math.PI / 2) // đỉnh nón ở đèn, loe ra theo +x
  const beamMat = track(new THREE.MeshBasicMaterial({ color: 0xfff0a0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }))
  const beam = new THREE.Mesh(beamGeo, beamMat)
  beam.position.y = 3.15
  lighthouse.add(beam)
  lighthouse.position.copy(LIGHTHOUSE)
  lighthouse.userData.kind = 'lighthouse'
  scene.add(lighthouse)
  let beamTime = 0

  /** Còi tàu: hai nốt trầm kéo dài (tổng hợp bằng Web Audio). */
  function horn() {
    const o = sfxOutput()
    if (!o || o.ctx.state !== 'running') return
    const { ctx, out } = o
    const t = ctx.currentTime
    const g = ctx.createGain()
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = 900
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.35, t + 0.08)
    g.gain.setValueAtTime(0.35, t + 0.75)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1)
    for (const fr of [155, 196]) {
      const osc = ctx.createOscillator()
      osc.type = 'sawtooth'
      osc.frequency.value = fr
      osc.connect(f)
      osc.start(t)
      osc.stop(t + 1.15)
    }
    f.connect(g).connect(out)
  }

  const FISH_SPOTS = [
    { x: SHORE_X - 7.5, z: -8.5 },
    { x: SHORE_X - 8, z: 0.5 },
    { x: SHORE_X - 3.5, z: -9 },
  ]
  function sendBoat(b: Boat) {
    if (b.kind === 'fish') {
      const spot = FISH_SPOTS[Math.floor(Math.random() * FISH_SPOTS.length)]
      b.route = [{ x: b.dock.x - 2.5, z: b.dock.z - 0.5 }, spot]
      b.mode = 'out'
      horn()
      say('boatGo', 0)
    } else {
      const cx = SHORE_X - 8.5
      const cz = -1.5
      const r = 2.8
      b.route = [{ x: b.dock.x - 2.5, z: b.dock.z + 0.3 }]
      for (let i = 0; i <= 8; i++) {
        const a = Math.PI * 0.5 + (i / 8) * Math.PI * 2
        b.route.push({ x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r })
      }
      b.route.push({ x: b.dock.x - 2.5, z: b.dock.z + 0.3 }, { x: b.dock.x, z: b.dock.z })
      b.mode = 'out'
      say(state.wind ? 'sail' : 'sailCalm', 0)
    }
  }
  function returnBoat(b: Boat) {
    b.route = [{ x: b.dock.x - 2.5, z: b.dock.z }, { x: b.dock.x, z: b.dock.z }]
    b.mode = 'return'
  }

  // ---------- Thêm tương tác: cá và vịt ở hồ, bướm, xe bấm còi, người vẫy tay, khói ống khói ----------

  /** Tiếng kêu ngắn tổng hợp (vịt kêu, còi xe): vài nốt nối nhau. */
  function beep(type: OscillatorType, notes: [number, number, number][], vol = 0.18, cutoff = 2400) {
    const o = sfxOutput()
    if (!o || o.ctx.state !== 'running') return
    const { ctx, out } = o
    const t0 = ctx.currentTime
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = cutoff
    f.connect(out)
    for (const [freq, start, len] of notes) {
      const g = ctx.createGain()
      g.gain.setValueAtTime(0.0001, t0 + start)
      g.gain.exponentialRampToValueAtTime(vol, t0 + start + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + start + len)
      const osc = ctx.createOscillator()
      osc.type = type
      osc.frequency.setValueAtTime(freq, t0 + start)
      osc.frequency.exponentialRampToValueAtTime(freq * 0.8, t0 + start + len)
      osc.connect(g).connect(f)
      osc.start(t0 + start)
      osc.stop(t0 + start + len + 0.05)
    }
  }
  const quack = () =>
    beep('sawtooth', [
      [620, 0, 0.14],
      [560, 0.18, 0.16],
    ], 0.12, 1500)
  const honk = () =>
    beep('square', [
      [440, 0, 0.12],
      [440, 0.18, 0.16],
    ], 0.1, 1800)

  // Cá: nhảy vọt lên khỏi mặt hồ rồi lặn xuống.
  const fishMat = soft(0xff8c42, { roughness: 0.5 })
  const fish = new THREE.Group()
  const fishInner = new THREE.Group()
  ball(fishInner, fishMat, 0, 0, 0, 0.3, 0.16, 0.12)
  cone(fishInner, fishMat, -0.36, 0, 0, 0.12, 0.2, 0, Math.PI / 2)
  eyes(fishInner, 0.2, 0.05, 0.06, 0.02)
  fish.add(fishInner)
  fish.visible = false
  scene.add(fish)
  const fishJump = { t: 1, x: 0, z: 0, dx: 0, dz: 0 }
  function jumpFish() {
    const a = rand(0, Math.PI * 2)
    const r = rand(0, 0.6)
    const dir = rand(0, Math.PI * 2)
    fishJump.t = 0
    fishJump.x = LAKE.x + Math.cos(a) * r - Math.cos(dir) * 0.55
    fishJump.z = LAKE.z + Math.sin(a) * r - Math.sin(dir) * 0.55
    fishJump.dx = Math.cos(dir) * 1.1
    fishJump.dz = Math.sin(dir) * 1.1
    fish.rotation.y = Math.atan2(-fishJump.dz, fishJump.dx)
    fish.visible = true
  }

  // Vịt mẹ và vịt con bơi vòng quanh hồ.
  type Duck = { group: THREE.Group; a: number; r: number; size: number; bounce: number }
  const ducks: Duck[] = []
  for (const [color, a, size] of [
    [0xfaf7f0, 0, 1],
    [0xffd54f, -0.45, 0.6],
  ] as [number, number, number][]) {
    const group = new THREE.Group()
    const mat = soft(color)
    ball(group, mat, 0, 0.12, 0, 0.3, 0.18, 0.22)
    ball(group, mat, 0.22, 0.36, 0, 0.13)
    cone(group, soft(0xff9800), 0.38, 0.34, 0, 0.05, 0.14, 0, -Math.PI / 2)
    eyes(group, 0.3, 0.4, 0.07, 0.018)
    cone(group, mat, -0.3, 0.2, 0, 0.08, 0.14, 0, Math.PI / 2.6)
    group.scale.setScalar(size * 1.3)
    scene.add(group)
    ducks.push({ group, a, r: 1, size, bounce: 0 })
  }

  // Bướm: bay lên từ bông hoa bé chạm, lượn vài vòng rồi đậu lại.
  type Butterfly = { group: THREE.Group; wings: THREE.Object3D[]; life: number; flower: THREE.Vector3; seed: number }
  const butterflies: Butterfly[] = []
  const wingGeo = track(new THREE.CircleGeometry(0.2, 12))
  for (const color of [0xff6fb5, 0xffd23f, 0x6ec6ff, 0xb388ff, 0xff8a3d, 0x7ed957]) {
    const group = new THREE.Group()
    const mat = soft(color, { side: THREE.DoubleSide, roughness: 0.6 })
    ball(group, blackMat, 0, 0, 0, 0.12, 0.03, 0.03)
    const wings = [1, -1].map((side) => {
      const pivot = new THREE.Group()
      const w = new THREE.Mesh(wingGeo, mat)
      w.rotation.x = -Math.PI / 2
      w.position.z = side * 0.18
      pivot.add(w)
      group.add(pivot)
      return pivot
    })
    group.visible = false
    scene.add(group)
    butterflies.push({ group, wings, life: 0, flower: new THREE.Vector3(), seed: rand(0, 10) })
  }
  const BUTTERFLY_LIFE = 9
  function releaseButterflies(at: THREE.Vector3) {
    let n = 0
    for (const b of butterflies) {
      if (b.life > 0 || n >= 3) continue
      b.life = BUTTERFLY_LIFE
      b.flower.copy(at)
      b.seed = rand(0, 10)
      b.group.visible = true
      n++
    }
    return n > 0
  }

  // Xe: bé chạm thì bấm còi và nảy lên; người đi bộ: dừng lại, quay ra vẫy tay.
  const carState = cars.map(() => ({ hop: 0 }))
  cars.forEach((c) => (c.group.userData.kind = 'car'))
  const armGeo = track(new THREE.CylinderGeometry(0.03, 0.03, 0.28, 6))
  armGeo.translate(0, -0.14, 0)
  const walkerState = walkers.map((w) => {
    w.group.userData.kind = 'walker'
    const arms = [1, -1].map((side) => {
      const pivot = new THREE.Group()
      pivot.position.set(0, 0.4, side * 0.13)
      pivot.add(new THREE.Mesh(armGeo, skinMat))
      w.group.add(pivot)
      return pivot
    })
    return { arms, wave: 0 }
  })

  // Ống khói trên các nhà mái dốc: trời lạnh thì nhả khói (nhà đốt lò sưởi).
  type Puff = { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; life: number; x: number; y: number; z: number }
  type Chimney = { top: THREE.Vector3; timer: number; puffs: Puff[] }
  const chimneys: Chimney[] = []
  const chimneyGeo = track(new THREE.BoxGeometry(0.2, 0.7, 0.2))
  const chimneyMat = soft(0x9c4a3a, { roughness: 0.9 })
  BUILDINGS.forEach(([x, z, w, d, h, , roofKind], i) => {
    if (roofKind !== 'pitched') return
    const ch = new THREE.Mesh(chimneyGeo, chimneyMat)
    ch.position.set(w * 0.22, h + 0.55, -d * 0.15)
    ch.castShadow = true
    buildings[i].group.add(ch)
    const puffs: Puff[] = []
    for (let k = 0; k < 6; k++) {
      const mat = soft(0xe8e8e8, { transparent: true, opacity: 0, depthWrite: false, roughness: 1 })
      const mesh = new THREE.Mesh(ballGeo, mat)
      mesh.visible = false
      scene.add(mesh)
      puffs.push({ mesh, mat, life: 0, x: 0, y: 0, z: 0 })
    }
    chimneys.push({ top: new THREE.Vector3(x + w * 0.22, CITY.y + h + 0.95, z - d * 0.15), timer: rand(0, 0.6), puffs })
  })

  // ---------- Sự kiện ngẫu nhiên: cá voi, máy bay, khinh khí cầu, đàn chim ----------

  type Visitor = { group: THREE.Group; active: boolean; t: number; x: number; y: number; tap: number }
  const visitor = (group: THREE.Group): Visitor => {
    group.visible = false
    scene.add(group)
    return { group, active: false, t: 0, x: 0, y: 0, tap: 0 }
  }

  // Cá voi ngoi lên giữa biển, phun vòi nước.
  const whaleMat = soft(0x3d5a78, { roughness: 0.5 })
  const whaleG = new THREE.Group()
  ball(whaleG, whaleMat, 0, 0, 0, 1.5, 0.55, 0.6)
  cone(whaleG, whaleMat, -1.6, 0.3, 0, 0.35, 0.5, 0, Math.PI / 2.4)
  eyes(whaleG, 1.05, 0.15, 0.4, 0.06)
  const whale = visitor(whaleG)
  const SPOUT_N = 36
  const spoutMat = track(new THREE.PointsMaterial({ color: 0xe8f6ff, size: 0.22, transparent: true, opacity: 0.85, depthWrite: false }))
  const spoutPos = new Float32Array(SPOUT_N * 3)
  const spoutVel = new Float32Array(SPOUT_N * 3)
  const spoutGeo = track(new THREE.BufferGeometry())
  spoutGeo.setAttribute('position', new THREE.BufferAttribute(spoutPos, 3))
  const spout = new THREE.Points(spoutGeo, spoutMat)
  spout.frustumCulled = false
  spout.visible = false
  scene.add(spout)
  let spoutTime = 0
  function startSpout() {
    spoutTime = 2.2
    spout.visible = true
    for (let i = 0; i < SPOUT_N; i++) spoutPos[i * 3 + 1] = -100
  }

  // Máy bay bay ngang trời; ban đêm có đèn nháy.
  const planeG = new THREE.Group()
  const planeWhite = soft(0xf4f6f8, { roughness: 0.4 })
  const planeBlue = soft(0x2f6fd0, { roughness: 0.4 })
  ball(planeG, planeWhite, 0, 0, 0, 1.1, 0.2, 0.2)
  ball(planeG, planeBlue, 0, 0, 0, 0.3, 0.04, 1.2)
  ball(planeG, planeBlue, -0.95, 0.25, 0, 0.18, 0.25, 0.03)
  ball(planeG, planeBlue, -0.95, 0.05, 0, 0.15, 0.03, 0.4)
  const blinkMat = track(new THREE.MeshBasicMaterial({ color: 0xff3b30, fog: false }))
  const blink = new THREE.Mesh(ballGeo, blinkMat)
  blink.scale.setScalar(0.09)
  blink.position.set(0, 0.22, 0)
  planeG.add(blink)
  planeG.scale.setScalar(1.3)
  const plane = visitor(planeG)

  // Khinh khí cầu sọc màu trôi chậm, có gió thì trôi nhanh hơn.
  const balloonCanvas = document.createElement('canvas')
  balloonCanvas.width = 128
  balloonCanvas.height = 8
  {
    const g = balloonCanvas.getContext('2d')!
    const cols = ['#ff5a5f', '#ffd23f', '#3fa7ff', '#7ed957']
    for (let k = 0; k < 8; k++) {
      g.fillStyle = cols[k % cols.length]
      g.fillRect(k * 16, 0, 16, 8)
    }
  }
  const balloonTex = track(new THREE.CanvasTexture(balloonCanvas))
  balloonTex.colorSpace = THREE.SRGBColorSpace
  const balloonG = new THREE.Group()
  const envelope = new THREE.Mesh(track(new THREE.SphereGeometry(1, 24, 16)), soft(0xffffff, { map: balloonTex, roughness: 0.7 }))
  envelope.scale.set(1, 1.15, 1)
  envelope.castShadow = true
  balloonG.add(envelope)
  cone(balloonG, soft(0xffd23f), 0, -1.05, 0, 0.55, 0.5, Math.PI)
  const basket = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.32, 0.42)), soft(0x8d5a2b, { roughness: 0.9 }))
  basket.position.y = -1.75
  balloonG.add(basket)
  const flameMat = track(new THREE.MeshBasicMaterial({ color: 0xffa030, transparent: true, opacity: 0, fog: false }))
  const flame = new THREE.Mesh(ballGeo, flameMat)
  flame.scale.set(0.12, 0.25, 0.12)
  flame.position.y = -1.35
  balloonG.add(flame)
  const balloon = visitor(balloonG)

  // Đàn chim bay thành hình chữ V.
  const flockG = new THREE.Group()
  const flockWings: THREE.Object3D[] = []
  const flockMat = soft(0x45465a)
  for (let k = 0; k < 7; k++) {
    const row = Math.ceil(k / 2)
    const side = k === 0 ? 0 : k % 2 ? 1 : -1
    const bird = new THREE.Group()
    bird.position.set(-row * 0.8, 0, side * row * 0.7)
    ball(bird, flockMat, 0, 0, 0, 0.18, 0.08, 0.08)
    for (const s of [1, -1]) {
      const pivot = new THREE.Group()
      ball(pivot, flockMat, 0, 0, s * 0.2, 0.1, 0.015, 0.22)
      bird.add(pivot)
      flockWings.push(pivot)
    }
    flockG.add(bird)
  }
  flockG.scale.setScalar(1.3)
  const flock = visitor(flockG)

  const SKY_X0 = -20
  const SKY_X1 = 42
  let eventTimer = rand(10, 20)
  let rainTimer = rand(40, 80)
  function startVisitor(kind: 'whale' | 'plane' | 'balloon' | 'flock') {
    if (kind === 'whale') {
      whale.active = true
      whale.t = 0
      whale.x = rand(SHORE_X - 12, SHORE_X - 6)
      whale.y = rand(-7, 1)
      whale.group.rotation.y = Math.random() < 0.5 ? 0.3 : Math.PI - 0.3
    } else {
      const v = kind === 'plane' ? plane : kind === 'balloon' ? balloon : flock
      v.active = true
      v.t = 0
      v.x = SKY_X0
      v.y = kind === 'plane' ? 11 : kind === 'balloon' ? 8.8 : 9.4
    }
  }
  function randomEvent() {
    const options: ('whale' | 'plane' | 'balloon' | 'flock')[] = []
    const stormy = clouds.some((cl) => cl.raining > 0)
    if (!whale.active) options.push('whale')
    if (!plane.active) options.push('plane')
    if (!balloon.active && !stormy && sunAmount > 0.4) options.push('balloon')
    if (!flock.active && !stormy && sunAmount > 0.3) options.push('flock')
    if (options.length) startVisitor(options[Math.floor(Math.random() * options.length)])
  }

  /** Hồ: cá nhảy lên; hồ đóng băng thì chỉ nói về hồ. */
  function tapLake() {
    if (snowCover * 1.5 < 0.5) {
      jumpFish()
      say('fish', 0)
    } else say('lake', 0)
  }

  /** Chạm các vật nhỏ bằng vùng chạm nới rộng; trả về true nếu đã xử lý. */
  function tapExtras(ray: THREE.Ray): boolean {
    const p = new THREE.Vector3()
    if (whale.active && ray.distanceToPoint(p.set(whale.x, whale.group.position.y + 0.3, whale.y)) < 2) {
      startSpout()
      showRipple(p, 2)
      sfxPop()
      say('whale', 0)
      return true
    }
    if (plane.active && ray.distanceToPoint(plane.group.position) < 2.2) {
      plane.tap = 1
      showRipple(plane.group.position, 2)
      sfxPop()
      say('plane', 0)
      return true
    }
    if (balloon.active && ray.distanceToPoint(p.copy(balloon.group.position).setY(balloon.group.position.y - 0.5)) < 2) {
      balloon.tap = 2
      showRipple(balloon.group.position, 2.2)
      sfxPop()
      say('balloon', 0)
      return true
    }
    if (flock.active && ray.distanceToPoint(p.copy(flock.group.position).setX(flock.group.position.x - 1.5)) < 2.5) {
      flock.tap = 2
      showRipple(p, 2.2)
      sfxPop()
      say('flock', 0)
      return true
    }
    for (const d of ducks) {
      if (!d.group.visible) continue
      if (ray.distanceToPoint(p.copy(d.group.position).setY(d.group.position.y + 0.3)) < 0.5 + 0.3 * d.size) {
        d.bounce = 0.6
        showRipple(p, 0.9)
        quack()
        say('duck', 0)
        return true
      }
    }
    if (ray.distanceToPoint(p.set(LAKE.x, lake.position.y, LAKE.z)) < 0.8) {
      showRipple(p, 1.2)
      sfxPop()
      tapLake()
      return true
    }
    for (let i = 0; i < walkers.length; i++) {
      const w = walkers[i]
      if (ray.distanceToPoint(p.copy(w.group.position).setY(w.group.position.y + 0.35)) < 0.5) {
        tried.add('city')
        walkerState[i].wave = 2.5
        showRipple(p, 0.8)
        sfxPop()
        say('walker', 0)
        return true
      }
    }
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i]
      if (c.group.scale.x < 0.5) continue
      if (ray.distanceToPoint(p.copy(c.group.position).setY(c.group.position.y + 0.3)) < 0.6) {
        tried.add('city')
        carState[i].hop = 0.5
        showRipple(p, 0.9)
        honk()
        say(roadWet > 0.3 ? 'carWet' : 'car', 0)
        return true
      }
    }
    // Hoa nhỏ nên cũng nới vùng chạm quanh bông hoa.
    let bestF: Flower | null = null
    let bestD = 0.5
    for (const f of flowers) {
      if (f.group.scale.x < 0.2) continue
      const d = ray.distanceToPoint(p.copy(f.group.position).setY(f.group.position.y + 0.62 * f.group.scale.y))
      if (d < bestD) {
        bestD = d
        bestF = f
      }
    }
    if (bestF) {
      bestF.bounce = 0.6
      showRipple(bestF.group.position, 0.8)
      sfxPop()
      say(releaseButterflies(bestF.group.position) ? 'butterfly' : 'flower', 0)
      return true
    }
    return false
  }

  /** Cập nhật mọi thứ ở phần này mỗi khung hình. */
  function updateExtras(dt: number) {
    // Cá nhảy.
    const lakeY = lake.position.y
    if (fishJump.t < 1) {
      fishJump.t = Math.min(1, fishJump.t + dt / 1.1)
      const t = fishJump.t
      fish.position.set(fishJump.x + fishJump.dx * t, lakeY - 0.15 + Math.sin(Math.PI * t) * 1.3, fishJump.z + fishJump.dz * t)
      fishInner.rotation.z = Math.cos(Math.PI * t) * 0.9
      if (t >= 1) {
        fish.visible = false
        showRipple(fish.position.setY(lakeY + 0.02), 0.7)
      }
    }

    // Vịt: bơi vòng; hồ đóng băng thì lên bờ trốn rét (ẩn đi).
    const frozen = clamp01(snowCover * 1.5)
    for (const d of ducks) {
      d.a += dt * 0.22
      d.bounce = Math.max(0, d.bounce - dt)
      // Bơi theo vòng bầu dục nằm gọn trong lòng hồ.
      const x = LAKE.x + Math.cos(d.a) * 1.5 * d.r
      const z = LAKE.z + Math.sin(d.a) * 1.1 * d.r
      const tx = -Math.sin(d.a) * 1.5
      const tz = Math.cos(d.a) * 1.1
      const hop = d.bounce > 0 ? Math.sin(Math.PI * (1 - d.bounce / 0.6)) * 0.35 : 0
      d.group.position.set(x, lakeY - 0.04 + Math.sin(clock * 2.5 + d.a * 3) * 0.02 + hop, z)
      d.group.rotation.y = Math.atan2(-tz, tx)
      d.group.rotation.z = d.bounce > 0 ? Math.sin(d.bounce * 25) * 0.2 : 0
      const s = d.size * 1.3 * (1 - smooth(0.4, 0.7, frozen))
      d.group.visible = s > 0.02
      d.group.scale.setScalar(Math.max(0.001, s))
    }

    // Bướm: lượn quanh bông hoa, cuối đời thì sà xuống đậu rồi biến mất.
    for (const b of butterflies) {
      if (b.life <= 0) continue
      b.life -= dt
      const age = BUTTERFLY_LIFE - b.life
      const up = smooth(0, 1.5, age) * (1 - smooth(BUTTERFLY_LIFE - 2, BUTTERFLY_LIFE - 0.3, age))
      const a = age * 1.6 + b.seed
      b.group.position.set(b.flower.x + Math.sin(a) * 1.3 * up, b.flower.y + 0.7 + up * (1.2 + Math.sin(a * 1.7) * 0.4), b.flower.z + Math.cos(a * 0.8) * 1.1 * up)
      b.group.rotation.y = -a
      const flap = Math.sin(clock * 28 + b.seed) * 0.9 * (up > 0.05 ? 1 : 0.3)
      b.wings[0].rotation.x = -flap
      b.wings[1].rotation.x = flap
      if (b.life <= 0) b.group.visible = false
    }

    // Xe nảy khi bấm còi.
    cars.forEach((c, i) => {
      const st = carState[i]
      st.hop = Math.max(0, st.hop - dt)
      if (st.hop > 0) c.group.position.y += Math.sin(Math.PI * (1 - st.hop / 0.5)) * 0.3
    })

    // Người đi bộ: vung tay khi đi; được chạm thì dừng, quay ra vẫy tay và nhảy nhẹ.
    walkers.forEach((w, i) => {
      const st = walkerState[i]
      if (st.wave > 0) {
        st.wave -= dt
        const dx = camera.position.x - w.x
        const dz = camera.position.z - w.z
        w.group.rotation.y = Math.atan2(-dz, dx)
        st.arms[0].rotation.set(-2.5 + Math.sin(clock * 14) * 0.4, 0, 0)
        st.arms[1].rotation.set(0, 0, 0)
        const age = 2.5 - st.wave
        if (age < 0.5) w.group.position.y += Math.sin(Math.PI * (age / 0.5)) * 0.25
      } else {
        const swing = Math.sin(clock * 7 + i) * 0.5
        st.arms[0].rotation.set(0, 0, swing)
        st.arms[1].rotation.set(0, 0, -swing)
      }
    })

    // Khói ống khói khi trời lạnh.
    const smoky = state.cold
    if (smoky) say('chimney', 60)
    for (const ch of chimneys) {
      ch.timer -= dt
      if (smoky && ch.timer <= 0) {
        ch.timer = rand(0.45, 0.7)
        const puff = ch.puffs.find((pf) => pf.life <= 0)
        if (puff) {
          puff.life = 3
          puff.x = ch.top.x
          puff.y = ch.top.y
          puff.z = ch.top.z
          puff.mesh.visible = true
        }
      }
      for (const pf of ch.puffs) {
        if (pf.life <= 0) continue
        pf.life -= dt
        const age = 3 - pf.life
        pf.y += dt * 0.8
        pf.x += dt * (0.15 + (state.wind ? 1 : 0))
        pf.mesh.position.set(pf.x + Math.sin(age * 2) * 0.08, pf.y, pf.z)
        pf.mesh.scale.setScalar(0.14 + age * 0.13)
        pf.mat.opacity = 0.65 * smooth(0, 0.3, age) * (1 - age / 3)
        if (pf.life <= 0) pf.mesh.visible = false
      }
    }

    // Sự kiện ngẫu nhiên.
    eventTimer -= dt
    if (eventTimer <= 0) {
      eventTimer = rand(25, 50)
      randomEvent()
    }

    // Cá voi: ngoi lên, phun nước, rồi lặn.
    if (whale.active) {
      whale.t += dt
      const WHALE_TIME = 9
      const rise = smooth(0, 1.5, whale.t) * (1 - smooth(WHALE_TIME - 1.5, WHALE_TIME, whale.t))
      const sea0 = seaWave(whale.x, whale.y)
      whale.group.visible = rise > 0.01
      whale.group.position.set(whale.x, sea0 - 0.75 + rise * 0.7, whale.y)
      if (whale.t > 1.6 && whale.t - dt <= 1.6) startSpout()
      if (whale.t >= WHALE_TIME) {
        whale.active = false
        whale.group.visible = false
      }
    }
    if (spoutTime > 0) {
      spoutTime -= dt
      const top = new THREE.Vector3(whale.x + 0.6, whale.group.position.y + 0.5, whale.y)
      for (let i = 0; i < SPOUT_N; i++) {
        if (spoutPos[i * 3 + 1] < top.y - 0.3 && spoutTime > 0.6) {
          spoutPos[i * 3] = top.x
          spoutPos[i * 3 + 1] = top.y
          spoutPos[i * 3 + 2] = top.z
          spoutVel[i * 3] = rand(-0.5, 0.5)
          spoutVel[i * 3 + 1] = rand(3, 4.5)
          spoutVel[i * 3 + 2] = rand(-0.5, 0.5)
          continue
        }
        spoutVel[i * 3 + 1] -= 9 * dt
        spoutPos[i * 3] += spoutVel[i * 3] * dt
        spoutPos[i * 3 + 1] += spoutVel[i * 3 + 1] * dt
        spoutPos[i * 3 + 2] += spoutVel[i * 3 + 2] * dt
      }
      spoutGeo.attributes.position.needsUpdate = true
      if (spoutTime <= 0) spout.visible = false
    }

    // Máy bay, khinh khí cầu, đàn chim bay ngang trời rồi đi mất.
    if (plane.active) {
      plane.x += dt * 5
      plane.tap = Math.max(0, plane.tap - dt)
      plane.group.visible = true
      plane.group.position.set(plane.x, plane.y + Math.sin(clock) * 0.15, -18)
      plane.group.rotation.x = Math.sin(plane.tap * Math.PI * 2) * 0.5 // chạm: lắc cánh chào
      blink.visible = Math.sin(clock * 6) > 0.3
      if (plane.x > SKY_X1 + 10) plane.active = plane.group.visible = false
    }
    if (balloon.active) {
      balloon.x += dt * (state.wind ? 2 : 0.8)
      balloon.tap = Math.max(0, balloon.tap - dt)
      if (balloon.tap > 0) balloon.y = Math.min(10.5, balloon.y + dt * 0.8)
      else balloon.y += (8.8 - balloon.y) * dt * 0.05
      flameMat.opacity = balloon.tap > 0 ? 0.6 + Math.random() * 0.4 : 0
      balloon.group.visible = true
      balloon.group.position.set(balloon.x, balloon.y + Math.sin(clock * 0.8) * 0.2, -9)
      if (balloon.x > SKY_X1) balloon.active = balloon.group.visible = false
    }
    if (flock.active) {
      flock.tap = Math.max(0, flock.tap - dt)
      flock.x += dt * (3.2 + flock.tap * 1.5)
      flock.group.visible = true
      flock.group.position.set(flock.x, flock.y + Math.sin(clock * 1.2) * 0.25, -12)
      const flap = Math.sin(clock * (flock.tap > 0 ? 22 : 11)) * 0.7
      flockWings.forEach((w, k) => (w.rotation.x = k % 2 ? flap : -flap))
      if (flock.x > SKY_X1 + 6) flock.active = flock.group.visible = false
    }
  }

  // ---------- Mặt trời ----------

  const SUN_BRIGHT = new THREE.Color(0xffd54a)
  const SUN_SETTING = new THREE.Color(0xff8a3d)
  const SUNSET_LIGHT = new THREE.Color(0xffa060)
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

  // ---------- Ngày – đêm: mặt trăng, sao ----------
  // dayT: 0 mặt trời mọc, 0,25 trưa, 0,5 lặn, 0,75 nửa đêm. Mỗi lần mở trò bắt đầu ở một buổi ngẫu nhiên,
  // rồi trời tự chuyển dần (DAY_SECONDS giây một vòng). Chạm mặt trời thì tua nhanh tới đêm, chạm trăng thì tới sáng.
  const DAY_SECONDS = 300
  let dayT = [0.04, 0.16, 0.3, 0.44, 0.7][Math.floor(Math.random() * 5)]
  let dayGoal: number | null = null // đích khi đang tua nhanh
  /** Vị trí trên cung trời: mọc bên trái (phía biển), lên cao giữa trời, lặn bên phải (sau núi). */
  const skyArc = (t: number, out: THREE.Vector3) => {
    const a = t * Math.PI * 2
    // Xa phía sau biển (z = -60): lúc thấp mặt trời chìm dần sau đường chân trời.
    return out.set(5 - Math.cos(a) * 42, -3 + Math.sin(a) * 19, -60)
  }
  const moonGroup = new THREE.Group()
  const moonMat = track(new THREE.MeshBasicMaterial({ color: 0xf4f1de, fog: false }))
  moonGroup.add(new THREE.Mesh(track(new THREE.SphereGeometry(1.1, 28, 18)), moonMat))
  const moonGlowMat = track(new THREE.SpriteMaterial({ map: track(softDot('rgba(220,230,255,0.55)', 'rgba(200,215,255,0)')), transparent: true, depthWrite: false, fog: false }))
  const moonGlow = new THREE.Sprite(moonGlowMat)
  moonGlow.scale.setScalar(7)
  moonGroup.add(moonGlow)
  moonGroup.userData.kind = 'moon'
  moonGroup.scale.setScalar(2.2)
  scene.add(moonGroup)
  const STAR_COUNT = 420
  const starPos = new Float32Array(STAR_COUNT * 3)
  for (let i = 0; i < STAR_COUNT; i++) {
    const az = Math.random() * Math.PI * 2
    const el = Math.asin(Math.random() * 0.95 + 0.05)
    starPos[i * 3] = Math.cos(el) * Math.cos(az) * 170
    starPos[i * 3 + 1] = Math.sin(el) * 170
    starPos[i * 3 + 2] = Math.cos(el) * Math.sin(az) * 170
  }
  const starGeo = track(new THREE.BufferGeometry())
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3))
  const starMat = track(new THREE.PointsMaterial({ color: 0xffffff, size: 1.3, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }))
  const stars = new THREE.Points(starGeo, starMat)
  scene.add(stars)
  let nightAmount = 0
  let wasNight: boolean | null = null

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
  let lakeLevel = 0.3
  let growth = 0.4 // đầu trò đã có ít hoa nở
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

  /** Tua nhanh thời gian tới đích (luôn đi tới, qua hoàng hôn hoặc bình minh). */
  const fastForward = (goal: number) => {
    dayGoal = goal
  }
  const tapSun = () => {
    sunBounce = 0.6
    fastForward(0.62)
    say('sunset', 0)
  }
  const tapMoon = () => {
    fastForward(0.02)
    say('moon', 0)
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
  const tapTargets = (): THREE.Object3D[] => [ ...clouds.map((cl) => cl.group), ...trees.map((t) => t.group), ...flowers.map((f) => f.group), ...buildings.map((b) => b.group), lake, ...(river.visible ? [river] : []), ground, sea]

  function kindOf(o: THREE.Object3D | null): { kind: string; root: THREE.Object3D } | null {
    for (let x = o; x; x = x.parent) if (x.userData.kind) return { kind: x.userData.kind as string, root: x }
    return null
  }

  const onTap = (ev: PointerEvent) => {
    const rect = renderer.domElement.getBoundingClientRect()
    pointer.set(((ev.clientX - rect.left) / rect.width) * 2 - 1, -((ev.clientY - rect.top) / rect.height) * 2 + 1)
    raycaster.setFromCamera(pointer, camera)
    idle = 0

    // Vật nhỏ (vịt, xe, người, cá voi, máy bay…) xét trước mây vì vùng chạm nhỏ hơn.
    if (tapExtras(raycaster.ray)) return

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
    // Bến cảng: tàu, hải đăng (vùng chạm nới rộng).
    {
      let hitBoat: Boat | null = null
      let bestB = Infinity
      const c = new THREE.Vector3()
      for (const b of boats) {
        c.set(b.x, 0.5, b.z)
        const d = raycaster.ray.distanceToPoint(c)
        if (d < 1.3 && d < bestB) {
          bestB = d
          hitBoat = b
        }
      }
      if (hitBoat) {
        tried.add('boat')
        hitBoat.bounce = 0.6
        showRipple(c.set(hitBoat.x, 0.2, hitBoat.z), 1.4)
        sfxPop()
        if (hitBoat.mode === 'docked') sendBoat(hitBoat)
        else if (hitBoat.kind === 'fish') {
          horn()
          say(hitBoat.mode === 'fishing' ? 'boatFish' : 'boatGo', 0)
        } else say(state.wind ? 'sail' : 'sailCalm', 0)
        return
      }
      if (raycaster.ray.distanceToPoint(c.copy(LIGHTHOUSE).setY(1.8)) < 1.4) {
        tried.add('lighthouse')
        beamTime = 9
        showRipple(c, 1.5)
        sfxPop()
        say('lighthouse', 0)
        return
      }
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
    if (sunGroup.visible && sunGroup.position.y > 0 && raycaster.ray.distanceToPoint(sunGroup.position) < 6.5) {
      tried.add('sun')
      showRipple(sunGroup.position, 6)
      sfxPop()
      tapSun()
      return
    }
    if (moonGroup.visible && moonGroup.position.y > 0 && raycaster.ray.distanceToPoint(moonGroup.position) < 5.5) {
      tried.add('sun')
      showRipple(moonGroup.position, 5)
      sfxPop()
      tapMoon()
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
        say(releaseButterflies(f.group.position) ? 'butterfly' : 'flower', 0)
        return
      }
      if (obj === lake) {
        if (h.point.y < lake.position.y - 0.01) continue
        showRipple(h.point, 1.2)
        sfxPop()
        tapLake()
        return
      }
      if (obj === river) {
        showRipple(h.point, 1)
        sfxPop()
        say('river', 0)
        return
      }
      if (obj === sea) {
        showRipple(h.point, 1.2)
        if (sunAmount < 0.3) {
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
    else BASE_TARGET.set(5.6, 3.2, 2)
    const needHalfWidth = camera.aspect < 1 ? 9.5 : 17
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
  const skyTopNight = new THREE.Color(0x0b1433)
  const skyHorNight = new THREE.Color(0x24345e)
  const skyTopDusk = new THREE.Color(0x6a5a9e)
  const skyHorDusk = new THREE.Color(0xffa76b)
  const SEA_NIGHT = new THREE.Color(0x0f2a48)
  const NIGHT_SKY_LIGHT = new THREE.Color(0x5a6fb0)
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

    // Thời gian trong ngày: trôi chậm, hoặc tua nhanh khi bé chạm mặt trời / mặt trăng.
    if (dayGoal !== null) {
      const left = (dayGoal - dayT + 1) % 1
      const step = dt * 0.16
      if (left <= step || left > 0.98) {
        dayT = dayGoal
        dayGoal = null
      } else dayT = (dayT + step) % 1
    } else dayT = (dayT + dt / DAY_SECONDS) % 1
    skyArc(dayT, sunGroup.position)
    skyArc((dayT + 0.5) % 1, moonGroup.position)
    const sunHeight = Math.sin(dayT * Math.PI * 2) // 1 trưa, -1 nửa đêm
    sunAmount = smooth(-0.05, 0.3, sunHeight) // độ sáng ban ngày
    nightAmount = 1 - smooth(-0.25, 0.05, sunHeight)
    const twilight = Math.exp(-((sunHeight / 0.22) ** 2)) // bình minh / hoàng hôn
    sunGroup.visible = sunHeight > -0.12
    moonGroup.visible = sunHeight < 0.12
    starMat.opacity = nightAmount * 0.9
    moonGlowMat.opacity = 0.4 + nightAmount * 0.6
    const isNight = sunHeight < -0.08
    if (wasNight !== null && isNight !== wasNight) {
      if (isNight) {
        cityLights.on = true
        say('night', 0)
      } else {
        cityLights.on = false
        say('sunrise', 0)
      }
    } else if (wasNight === null && isNight) cityLights.on = true
    wasNight = isNight
    // Ánh sáng chính đi theo mặt trời; ban đêm là ánh trăng xanh nhạt.
    if (sunHeight > -0.05) {
      // Hướng sáng chiếu từ phía trước cảnh (không ngược sáng): sáng sớm từ trái, trưa trên cao, chiều từ phải.
      const a = dayT * Math.PI * 2
      sunLight.position.set(-Math.cos(a) * 14, 8 + Math.max(0, sunHeight) * 16, 10).add(sunLight.target.position)
      sunLight.color.setHex(0xfff0d2).lerp(SUNSET_LIGHT, twilight * 0.8)
    } else {
      const a = (dayT + 0.5) * Math.PI * 2
      sunLight.position.set(-Math.cos(a) * 14, 8 + Math.max(0, -sunHeight) * 16, 10).add(sunLight.target.position)
      sunLight.color.setHex(0x9fb6ff)
    }
    coldAmount += ((state.cold ? 1 : 0) - coldAmount) * Math.min(1, dt * 2)

    // Mặt trời: nắng thì sáng rực, có quầng; tắt nắng thì nhạt, nhỏ lại. Chạm vào thì nảy.
    sunBounce = Math.max(0, sunBounce - dt)
    const pulse = 1 + Math.sin(clock * 2) * 0.04
    sunGroup.scale.setScalar(2.2 * pulse * (1 + twilight * 0.25) * (1 + Math.sin(sunBounce * 18) * sunBounce * 0.35))
    sunMat.color.copy(SUN_BRIGHT).lerp(SUN_SETTING, twilight)
    glowMat.opacity = 0.6 + sunAmount * 0.4
    haloMat.opacity = sunAmount
    sunLight.intensity = 0.7 + sunAmount * 1.85 + twilight * 0.3

    // Biển: sóng nhấp nhô.
    for (let i = 0; i < sPos.count; i++) {
      const x = seaBase[i * 2]
      const z = seaBase[i * 2 + 1]
      sPos.setY(i, seaWave(x, z))
    }
    sPos.needsUpdate = true
    seaGeo.computeVertexNormals()

    // Bốc hơi.
    const rate = sunAmount * (1 - coldAmount * 0.65)
    if (rate > 0.3) {
      vaporTimer += dt * rate * 3.5 // mây đầy chậm hơn để trời không mưa mãi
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
        }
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
      cl.material.emissiveIntensity = 0.12 * (1 - cl.shown) * (1 - nightAmount)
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
    const wantRainbow = rainingNow && sunAmount > 0.6 ? 1 : 0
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

    updateExtras(dt)

    // Trời không mưa mãi: thỉnh thoảng đám mây lớn nhất mới tự đổ mưa (bé chạm mây thì mưa ngay).
    rainTimer -= dt
    if (rainTimer <= 0) {
      rainTimer = rand(45, 90)
      const big = clouds.filter((cl) => cl.raining <= 0 && cl.water >= 0.6).sort((a, b) => b.water - a.water)[0]
      if (big && Math.random() < 0.5) startRain(big, !state.cold && big.water >= 0.9 && Math.random() < 0.4)
    }

    // Bến cảng: tàu chạy theo lộ trình; có bão thì về bến; hải đăng quét ban đêm hoặc khi bé chạm.
    const stormNow = clouds.some((cl) => cl.storm && cl.raining > 0)
    for (const b of boats) {
      if (stormNow && (b.mode === 'out' || b.mode === 'fishing')) {
        returnBoat(b)
        say('boatStorm', 20)
      }
      if (b.mode === 'fishing') {
        b.wait -= dt
        if (b.wait <= 0) returnBoat(b)
      } else if (b.mode !== 'docked') {
        const wp = b.route[0]
        const dx = wp.x - b.x
        const dz = wp.z - b.z
        const dd = Math.hypot(dx, dz)
        const speed = b.kind === 'sail' ? (state.wind ? 2.6 : 1.1) : 2
        if (dd < 0.15) {
          b.route.shift()
          if (b.route.length === 0) {
            if (b.mode === 'out' && b.kind === 'fish') {
              b.mode = 'fishing'
              b.wait = 6
              say('boatFish', 0)
            } else {
              // Về tới bến.
              b.mode = 'docked'
              b.x = b.dock.x
              b.z = b.dock.z
              if (b.kind === 'fish') {
                if (cratesShown < crates.length) crates[cratesShown++].visible = true
                say('boatBack', 0)
              }
            }
          }
        } else {
          const step = Math.min(dd, speed * dt)
          b.x += (dx / dd) * step
          b.z += (dz / dd) * step
          let turn = Math.atan2(-dz, dx) - b.heading
          turn = Math.atan2(Math.sin(turn), Math.cos(turn))
          b.heading += turn * Math.min(1, dt * 3)
        }
      }
      if (b.mode === 'docked') {
        let turn = b.dock.heading - b.heading
        turn = Math.atan2(Math.sin(turn), Math.cos(turn))
        b.heading += turn * Math.min(1, dt * 2)
      }
      b.bounce = Math.max(0, b.bounce - dt)
      const leap = Math.sin(b.bounce * 16) * b.bounce * 0.25
      b.group.position.set(b.x, seaWave(b.x, b.z) + leap, b.z)
      b.group.rotation.set(Math.sin(clock * 1.7 + b.x) * 0.05, b.heading, Math.sin(clock * 1.3 + b.z) * 0.04)
      if (b.kind === 'fish') b.extra.visible = b.mode === 'fishing'
      else {
        const full = state.wind && b.mode !== 'docked' ? 1 : 0.55
        b.extra.scale.x += (full - b.extra.scale.x) * Math.min(1, dt * 3)
      }
    }
    beamTime = Math.max(0, beamTime - dt)
    const beamOn = Math.max(nightAmount, clamp01(beamTime))
    beamMat.opacity = beamOn * 0.28
    beam.visible = beamOn > 0.01
    beam.rotation.y = clock * 1.4
    lampMat.emissiveIntensity = 0.3 + beamOn * 1.6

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
      if (bigCloud && !tried.has('cloud')) want = handTarget.copy(bigCloud.group.position).add(new THREE.Vector3(0.4, -1.8, 1.5))
      else if (!tried.has('tree')) want = handTarget.copy(trees[0].group.position).add(new THREE.Vector3(0.3, 2.2, 1.2))
      else if (!tried.has('mountain')) want = handTarget.set(PEAKS[0].x, PEAKS[0].h - 1.5, PEAKS[0].z + 2)
      else if (!tried.has('city')) want = handTarget.copy(buildings[1].group.position).add(new THREE.Vector3(0.2, buildings[1].height * 0.5, 1.4))
      else if (!tried.has('sun')) {
        const body = sunGroup.visible && sunGroup.position.y > 1 ? sunGroup : moonGroup
        want = handTarget.copy(body.position).add(new THREE.Vector3(2, -6, 4))
      }
    }
    handMat.opacity += ((want ? 1 : 0) - handMat.opacity) * Math.min(1, dt * 4)
    if (want) hand.position.copy(want).add(new THREE.Vector3(0, Math.sin(clock * 5) * 0.25, 0))
    hand.visible = handMat.opacity > 0.02

    // Bầu trời.
    const anyStorm = clouds.some((cl) => cl.storm)
    // Màu trời theo buổi: ngày xanh, bình minh / hoàng hôn cam tím, đêm xanh thẫm; mưa thì xám.
    const grey = rainingNow ? 0.55 : 0
    const top = skyUniforms.top.value
    const hor = skyUniforms.horizon.value
    const dusk = twilight * (1 - nightAmount * 0.6)
    top.copy(skyTopDay).lerp(skyTopDusk, dusk * 0.7).lerp(skyTopNight, nightAmount)
    hor.copy(skyHorDay).lerp(skyHorDusk, dusk * 0.85).lerp(skyHorNight, nightAmount)
    top.lerp(skyTopGrey, grey * (1 - nightAmount * 0.7)).lerp(skyTopCold, coldAmount * 0.4 * (1 - nightAmount))
    hor.lerp(skyHorGrey, grey * (1 - nightAmount * 0.7)).lerp(skyHorCold, coldAmount * 0.4 * (1 - nightAmount))
    if (anyStorm) {
      top.lerp(skyStorm, 0.6)
      hor.lerp(skyStorm, 0.4)
    }
    top.lerp(WHITE, flash * 0.6)
    hor.lerp(WHITE, flash * 0.6)
    ;(scene.fog as THREE.Fog).color.copy(hor)
    seaMat.color.copy(SEA_DAY).lerp(SEA_GREY, grey * 0.6).lerp(SEA_NIGHT, nightAmount * 0.8)
    hemi.intensity = 0.6 + sunAmount * 0.8 + flash * 1.2
    hemi.color.setHex(0xdff2ff).lerp(NIGHT_SKY_LIGHT, nightAmount)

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
