// Hình các bạn đua: bạn thú dễ thương (đầu to, mắt to, má hồng, vẽ bằng code) ngồi trên xe. Mỗi bạn một loại xe:
// năm xe của Kenney Car Kit (CC0, /assets/race/car/) và một xe kart vẽ bằng code.
// Trên xe có mui thì bạn thú ló người lên khỏi mui như búp bê đồ chơi; trên xe kart thì ngồi hẳn trên ghế.
//
// Toạ độ của một bạn đua: đầu xe hướng +z, bánh xe chạm đất ở y = 0, xe dài khoảng CAR_LEN.

import * as THREE from 'three'
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'
import type { RacerId } from './characters'

export const CAR_LEN = 3.1

export type CarId = 'sedan-sports' | 'suv' | 'taxi' | 'van' | 'police' | 'kart'

export type RacerModel = {
  root: THREE.Group
  /** Khung xe (nảy, nghiêng). */
  car: THREE.Object3D
  /** Bánh xe (quay theo quãng đường đã chạy). */
  wheels: THREE.Object3D[]
  wheelR: number
  /** Bạn thú (lắc lư), đầu (gật gù). */
  rider: THREE.Group
  head: THREE.Group
}

// ---------- Vật liệu dùng chung ----------

const matCache = new Map<string, THREE.MeshStandardMaterial>()
function mat(color: string, rough = 0.55): THREE.MeshStandardMaterial {
  const key = `${color}|${rough}`
  let m = matCache.get(key)
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 })
    matCache.set(key, m)
  }
  return m
}

const geoCache = new Map<string, THREE.BufferGeometry>()
function geo(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = geoCache.get(key)
  if (!g) {
    g = make()
    geoCache.set(key, g)
  }
  return g
}
const sphere = () => geo('sphere', () => new THREE.SphereGeometry(1, 28, 20))
const cone = () => geo('cone', () => new THREE.ConeGeometry(1, 1, 18).translate(0, 0.5, 0))
const cyl = () => geo('cyl', () => new THREE.CylinderGeometry(1, 1, 1, 20))
const smile = () => geo('smile', () => new THREE.TorusGeometry(0.1, 0.022, 8, 20, Math.PI))

/** Huỷ các vật liệu, hình dùng chung (khi rời trò). */
export function disposeRacerModels() {
  for (const m of matCache.values()) m.dispose()
  for (const g of geoCache.values()) g.dispose()
  matCache.clear()
  geoCache.clear()
}

function part(g: THREE.BufferGeometry, m: THREE.Material, pos: [number, number, number], scale: [number, number, number] | number, rot?: [number, number, number]) {
  const mesh = new THREE.Mesh(g, m)
  mesh.position.set(...pos)
  if (typeof scale === 'number') mesh.scale.setScalar(scale)
  else mesh.scale.set(...scale)
  if (rot) mesh.rotation.set(...rot)
  mesh.castShadow = true
  return mesh
}

// ---------- Bạn thú ----------

type Look = {
  fur: string
  belly: string
  /** Mõm (to, nhô ra phía trước). */
  muzzle?: { color: string; len: number; w: number; y: number }
  nose: string
}

const LOOKS: Record<RacerId, Look> = {
  trex: { fur: '#7bd15a', belly: '#e6f7b0', muzzle: { color: '#8fdc6c', len: 0.34, w: 0.36, y: -0.12 }, nose: '#2e7d32' },
  velociraptor: { fur: '#a98be6', belly: '#efe6ff', muzzle: { color: '#b9a0ee', len: 0.36, w: 0.3, y: -0.1 }, nose: '#5e35b1' },
  triceratops: { fur: '#ffb05c', belly: '#fff0d6', muzzle: { color: '#ffc27d', len: 0.26, w: 0.34, y: -0.14 }, nose: '#a0522d' },
  horse: { fur: '#b07a4f', belly: '#f3dcc4', muzzle: { color: '#f0d2b4', len: 0.38, w: 0.34, y: -0.16 }, nose: '#5d4037' },
  fox: { fur: '#ff8a3d', belly: '#fff6ea', muzzle: { color: '#fff6ea', len: 0.24, w: 0.3, y: -0.14 }, nose: '#2b2b2b' },
  deer: { fur: '#d29a62', belly: '#fff3e0', muzzle: { color: '#f6e2c8', len: 0.22, w: 0.3, y: -0.15 }, nose: '#3e2723' },
}

const HEAD_R = 0.56

/** Một bạn thú (đầu, mình, tay). Gốc toạ độ ở đáy mình; đầu ở khoảng y = 0,95. */
function buildRider(id: RacerId): { rider: THREE.Group; head: THREE.Group } {
  const L = LOOKS[id]
  const rider = new THREE.Group()
  const fur = mat(L.fur)
  const belly = mat(L.belly)
  const white = mat('#ffffff', 0.3)
  const black = mat('#1d1d26', 0.3)
  const pink = mat('#ff8fab', 0.7)

  // Mình tròn, bụng sáng màu, hai tay ôm vô lăng phía trước.
  rider.add(part(sphere(), fur, [0, 0.32, 0], [0.34, 0.36, 0.3]))
  rider.add(part(sphere(), belly, [0, 0.3, 0.12], [0.24, 0.26, 0.2]))
  for (const sx of [-1, 1]) {
    rider.add(part(sphere(), fur, [sx * 0.3, 0.38, 0.22], [0.11, 0.11, 0.18], [0.5, 0, sx * -0.3]))
    rider.add(part(sphere(), belly, [sx * 0.25, 0.4, 0.4], 0.09))
  }

  const head = new THREE.Group()
  head.position.y = 0.95
  rider.add(head)
  head.add(part(sphere(), fur, [0, 0, 0], [HEAD_R, HEAD_R * 0.93, HEAD_R * 0.92]))

  // Mõm, mũi, miệng cười.
  const front = HEAD_R * 0.85
  if (L.muzzle) {
    const m = L.muzzle
    head.add(part(sphere(), mat(m.color), [0, m.y, front - 0.12 + m.len * 0.5], [m.w, m.w * 0.72, m.len + 0.12]))
  }
  // Mũi và miệng nằm trên mặt trước của mõm (mõm là hình bầu dục: tâm zc, bán kính rz theo chiều trước sau).
  const zc = L.muzzle ? front - 0.12 + L.muzzle.len * 0.5 : 0
  const rz = L.muzzle ? L.muzzle.len + 0.12 : front
  const my = L.muzzle?.y ?? -0.1
  const tip = zc + rz * 0.93
  const ny = my + 0.07
  if (id === 'fox' || id === 'deer') head.add(part(sphere(), mat(L.nose, 0.25), [0, ny, tip + 0.02], [0.08, 0.06, 0.06]))
  else for (const sx of [-1, 1]) head.add(part(sphere(), mat(L.nose), [sx * 0.08, ny, tip], 0.03))
  head.add(part(smile(), mat('#3b2a2a', 0.5), [0, my - 0.02, zc + rz * 0.97], 1, [Math.PI + 0.35, 0, 0]))

  // Mắt to: lòng trắng, con ngươi, chấm sáng.
  for (const sx of [-1, 1]) {
    const ex = sx * 0.21
    const ey = 0.1
    const ez = front - 0.04
    head.add(part(sphere(), white, [ex, ey, ez], [0.15, 0.17, 0.08]))
    head.add(part(sphere(), black, [ex + sx * 0.01, ey - 0.01, ez + 0.06], [0.1, 0.12, 0.05]))
    head.add(part(sphere(), mat('#ffffff', 0.1), [ex - 0.03, ey + 0.04, ez + 0.1], 0.035))
    // Má hồng.
    head.add(part(sphere(), pink, [sx * 0.36, -0.1, front - 0.2], [0.09, 0.06, 0.04], [0, sx * 0.6, 0]))
  }

  // Nét riêng của từng bạn.
  if (id === 'trex' || id === 'velociraptor') {
    // Gai (khủng long xanh) hoặc mào lông (khủng long tím) trên đầu.
    const crest = id === 'trex' ? ['#4caf50', '#4caf50', '#4caf50'] : ['#ff80ab', '#ffd54f', '#ff80ab']
    crest.forEach((c, i) => {
      const a = -0.5 + i * 0.5
      head.add(part(cone(), mat(c), [0, HEAD_R * 0.86 * Math.cos(a) - 0.02, -HEAD_R * 0.86 * Math.sin(a) * 0.9 - 0.05], [0.09, id === 'trex' ? 0.2 : 0.3, 0.09], [-a, 0, 0]))
    })
    if (id === 'trex') for (const sx of [-1, 1]) head.add(part(cone(), white, [sx * 0.07, my - 0.06, zc + rz * 0.9], [0.025, 0.05, 0.025], [Math.PI, 0, 0]))
  } else if (id === 'triceratops') {
    // Diềm cổ sau đầu, viền chấm, ba sừng.
    const frill = part(cyl(), mat('#ff8a3d'), [0, 0.18, -0.25], [0.68, 0.06, 0.6], [Math.PI / 2 - 0.35, 0, 0])
    head.add(frill)
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (0.1 + (i / 6) * 0.8)
      head.add(part(sphere(), mat('#ffd180'), [Math.cos(a) * 0.62, 0.2 + Math.sin(a) * 0.5, -0.4 + Math.sin(a) * 0.15], 0.07))
    }
    const horn = mat('#fff3d6', 0.4)
    for (const sx of [-1, 1]) head.add(part(cone(), horn, [sx * 0.2, 0.36, 0.3], [0.07, 0.34, 0.07], [0.8, 0, sx * -0.25]))
    head.add(part(cone(), horn, [0, ny + 0.02, tip - 0.08], [0.06, 0.18, 0.06], [0.5, 0, 0]))
  } else if (id === 'fox') {
    for (const sx of [-1, 1]) {
      head.add(part(cone(), fur, [sx * 0.3, 0.36, -0.02], [0.15, 0.38, 0.1], [0, 0, sx * -0.35]))
      head.add(part(cone(), mat('#3b2a2a'), [sx * 0.39, 0.6, -0.02], [0.07, 0.16, 0.05], [0, 0, sx * -0.35]))
      head.add(part(sphere(), belly, [sx * 0.3, -0.18, 0.32], [0.16, 0.12, 0.12]))
    }
  } else if (id === 'deer') {
    for (const sx of [-1, 1]) {
      head.add(part(sphere(), fur, [sx * 0.58, 0.16, -0.05], [0.24, 0.1, 0.13], [0, 0, sx * 0.35]))
      head.add(part(sphere(), mat('#ffb3a7'), [sx * 0.6, 0.15, -0.0], [0.16, 0.06, 0.07], [0, 0, sx * 0.35]))
      // Gạc nhỏ.
      const antler = mat('#8d6e63', 0.7)
      head.add(part(cyl(), antler, [sx * 0.2, 0.62, -0.08], [0.035, 0.32, 0.035], [0, 0, sx * -0.25]))
      head.add(part(cyl(), antler, [sx * 0.3, 0.7, -0.08], [0.03, 0.18, 0.03], [0, 0, sx * -1.1]))
    }
    for (const [x, y, z] of [[0.12, 0.42, 0.2], [-0.18, 0.38, 0.12], [0.02, 0.5, -0.05]] as [number, number, number][])
      head.add(part(sphere(), white, [x, y, z], [0.05, 0.03, 0.05]))
  } else if (id === 'horse') {
    const mane = mat('#5d3a22', 0.8)
    for (let i = 0; i < 5; i++) head.add(part(sphere(), mane, [0, 0.5 - i * 0.05, 0.12 - i * 0.16], [0.11, 0.13, 0.12]))
    for (const sx of [-1, 1]) head.add(part(cone(), fur, [sx * 0.22, 0.45, -0.05], [0.09, 0.22, 0.07], [0, 0, sx * -0.3]))
    head.add(part(sphere(), mane, [0.08, 0.45, 0.28], [0.12, 0.08, 0.1], [0.5, 0, 0.3]))
  }
  return { rider, head }
}

// ---------- Xe ----------

/** Xe kart vẽ bằng code: khung thấp màu tím, ghế, vô lăng, bốn bánh to. */
function buildKart(): { car: THREE.Group; wheels: THREE.Object3D[]; seatY: number; wheelR: number } {
  const car = new THREE.Group()
  const body = mat('#7e57c2', 0.35)
  const dark = mat('#2b2b33', 0.8)
  const accent = mat('#ffd54f', 0.4)
  const box = geo('rbox', () => {
    const g = new THREE.BoxGeometry(1, 1, 1, 2, 2, 2)
    // Bo góc nhẹ: đẩy các đỉnh về hình cầu một chút.
    const p = g.getAttribute('position') as THREE.BufferAttribute
    const v = new THREE.Vector3()
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i)
      const s = v.clone().normalize().multiplyScalar(0.62)
      v.lerp(s, 0.35)
      p.setXYZ(i, v.x, v.y, v.z)
    }
    g.computeVertexNormals()
    return g
  })
  car.add(part(box, body, [0, 0.36, 0], [1.25, 0.28, 2.6]))
  car.add(part(box, body, [0, 0.42, 1.2], [1.0, 0.26, 0.6]))
  car.add(part(box, accent, [0, 0.38, 1.55], [1.3, 0.18, 0.22]))
  car.add(part(box, accent, [0, 0.4, -1.32], [1.35, 0.2, 0.2]))
  car.add(part(box, dark, [0, 0.62, -0.35], [0.7, 0.5, 0.18]))
  // Vô lăng.
  car.add(part(cyl(), dark, [0, 0.7, 0.42], [0.04, 0.35, 0.04], [0.9, 0, 0]))
  car.add(part(geo('ring', () => new THREE.TorusGeometry(0.16, 0.035, 8, 20)), dark, [0, 0.85, 0.32], 1, [-0.6, 0, 0]))
  const wheels: THREE.Object3D[] = []
  const wheelR = 0.3
  const tire = geo('tire', () => new THREE.CylinderGeometry(1, 1, 1, 22).rotateZ(Math.PI / 2))
  for (const [x, z] of [[-0.72, 0.95], [0.72, 0.95], [-0.72, -0.95], [0.72, -0.95]]) {
    const w = new THREE.Group()
    w.position.set(x, wheelR, z)
    w.add(part(tire, dark, [0, 0, 0], [0.26, wheelR, wheelR]))
    w.add(part(tire, accent, [Math.sign(x) * 0.13, 0, 0], [0.02, wheelR * 0.5, wheelR * 0.5]))
    car.add(w)
    wheels.push(w)
  }
  return { car, wheels, seatY: 0.42, wheelR }
}

/** Xe Kenney: phóng cho dài CAR_LEN, bánh chạm đất; trả về độ cao mui để bạn thú ló lên. */
function buildKenneyCar(gltf: GLTF): { car: THREE.Group; wheels: THREE.Object3D[]; roofY: number; wheelR: number } {
  const src = cloneSkinned(gltf.scene)
  src.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(src)
  const size = box.getSize(new THREE.Vector3())
  const k = CAR_LEN / size.z
  const car = new THREE.Group()
  src.scale.multiplyScalar(k)
  src.position.set(-((box.min.x + box.max.x) / 2) * k, -box.min.y * k, -((box.min.z + box.max.z) / 2) * k)
  car.add(src)
  const wheels: THREE.Object3D[] = []
  src.traverse((o) => {
    const m = o as THREE.Mesh
    if (m.isMesh) {
      m.castShadow = true
      m.receiveShadow = true
    }
    if (/^wheel-(front|back)-(left|right)$/.test(o.name)) wheels.push(o)
  })
  let wheelR = 0.3 * k
  if (wheels[0]) {
    const wb = new THREE.Box3().setFromObject(wheels[0])
    wheelR = (wb.max.y - wb.min.y) / 2 / src.scale.y
  }
  return { car, wheels, roofY: size.y * k, wheelR }
}

/** Dựng một bạn đua: bạn thú `id` trên xe `carId` (`carGltf` là mô hình xe Kenney, không cần với xe kart). */
export function buildRacerModel(id: RacerId, carId: CarId, carGltf: GLTF | null): RacerModel {
  const root = new THREE.Group()
  const { rider, head } = buildRider(id)
  if (carId === 'kart' || !carGltf) {
    const k = buildKart()
    rider.scale.setScalar(0.95)
    rider.position.set(0, k.seatY, -0.3)
    rider.userData.baseY = rider.position.y
    k.car.add(rider)
    root.add(k.car)
    return { root, car: k.car, wheels: k.wheels, wheelR: k.wheelR, rider, head }
  }
  const c = buildKenneyCar(carGltf)
  // Bạn thú ló người lên khỏi mui (như búp bê ngồi trên xe đồ chơi), hơi lùi về sau.
  rider.scale.setScalar(1.05)
  rider.position.set(0, c.roofY - 0.42, -0.15)
  rider.userData.baseY = rider.position.y
  c.car.add(rider)
  root.add(c.car)
  return { root, car: c.car, wheels: c.wheels, wheelR: c.wheelR, rider, head }
}
