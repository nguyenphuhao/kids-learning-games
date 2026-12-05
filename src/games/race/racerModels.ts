// Hình các bạn đua: bạn thú dễ thương (đầu to, mắt to, má hồng, vẽ bằng code) ngồi trên xe. Mỗi bạn một loại xe:
// năm xe của Kenney Car Kit (CC0, /assets/race/car/) và một xe kart vẽ bằng code.
// Trên xe có mui thì bạn thú ló người lên khỏi mui như búp bê đồ chơi; trên xe kart thì ngồi hẳn trên ghế.
//
// Toạ độ của một bạn đua: đầu xe hướng +z, bánh xe chạm đất ở y = 0, xe dài khoảng CAR_LEN.

import * as THREE from 'three'
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'
import type { RacerId } from './characters'
import { itemById, type Outfit } from './shop'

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
  /** Đồ gắn trên xe cần chuyển động (bóng bay lắc lư, cờ bay phấp phới). */
  swing: THREE.Object3D[]
  /** Miệng cười (phóng to khi bạn thú quay lại cười). */
  mouth: THREE.Object3D
  /** Phao hai bên xe (hiện khi chạy trên nước) và cánh, đuôi (hiện khi bay); ẩn bằng cách thu nhỏ về 0. */
  floats: THREE.Group
  wings: THREE.Group
  /** Cánh quạt (quay): `boatProp` sau phao, `airProp` trước mũi xe. */
  boatProp: THREE.Object3D
  airProp: THREE.Object3D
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
  flagMats.clear()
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
function buildRider(id: RacerId, outfit: Outfit): { rider: THREE.Group; head: THREE.Group; mouth: THREE.Object3D } {
  const furItem = outfit.fur ? itemById(outfit.fur) : undefined
  const L = furItem?.color ? { ...LOOKS[id], fur: furItem.color } : LOOKS[id]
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
  const mouth = part(smile(), mat('#3b2a2a', 0.5), [0, my - 0.02, zc + rz * 0.97], 1, [Math.PI + 0.35, 0, 0])
  head.add(mouth)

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
  addHeadwear(head, outfit, id)
  if (outfit.extra === 'extra-scarf') {
    const c = mat(itemById('extra-scarf')!.color!, 0.8)
    rider.add(part(geo('scarf', () => new THREE.TorusGeometry(0.27, 0.07, 10, 24)), c, [0, 0.62, 0.02], 1, [Math.PI / 2, 0, 0]))
    rider.add(part(geo('scarfTail', () => new THREE.BoxGeometry(0.12, 0.3, 0.05)), c, [0.16, 0.5, -0.24], 1, [0.5, 0, 0.3]))
  }
  return { rider, head, mouth }
}

/** Mũ và kính trên đầu (toạ độ của đầu: tâm đầu ở gốc, mắt ở khoảng y = 0,1, z = 0,44). */
function addHeadwear(head: THREE.Group, outfit: Outfit, id: RacerId) {
  const top = HEAD_R * 0.9
  // Bạn có sừng, gạc, diềm thì mũ đội cao hơn một chút cho khỏi lấp.
  const lift = id === 'triceratops' ? 0.12 : id === 'deer' ? 0.06 : 0
  const hat = outfit.hat ? itemById(outfit.hat) : undefined
  if (hat) {
    const c = mat(hat.color!, 0.5)
    const g = new THREE.Group()
    g.position.y = top - 0.1 + lift
    if (hat.id === 'hat-cap') {
      g.add(part(geo('capDome', () => new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2)), c, [0, 0, 0], [0.4, 0.28, 0.4]))
      g.add(part(cyl(), c, [0, 0.01, 0.38], [0.3, 0.03, 0.22]))
      g.add(part(sphere(), mat('#ffffff', 0.4), [0, 0.28, 0], 0.05))
    } else if (hat.id === 'hat-bow') {
      for (const sx of [-1, 1]) g.add(part(cone(), c, [sx * 0.04, 0.05, 0], [0.12, 0.2, 0.08], [0, 0, sx * -Math.PI / 2]))
      g.add(part(sphere(), c, [0, 0.05, 0], 0.07))
      g.position.set(0.22, top - 0.06 + lift, 0.05)
      g.rotation.z = -0.4
    } else if (hat.id === 'hat-party') {
      g.add(part(cone(), c, [0, 0, 0], [0.18, 0.45, 0.18]))
      g.add(part(geo('band', () => new THREE.TorusGeometry(1, 0.08, 8, 24)), mat('#ffeb3b'), [0, 0.18, 0], [0.12, 0.12, 0.12], [Math.PI / 2, 0, 0]))
      g.add(part(sphere(), mat('#ff80ab'), [0, 0.47, 0], 0.06))
      g.rotation.z = 0.15
    } else if (hat.id === 'hat-flower') {
      const petal = mat('#ffffff', 0.6)
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2
        g.add(part(sphere(), petal, [Math.cos(a) * 0.1, 0.03, Math.sin(a) * 0.1], [0.08, 0.03, 0.08]))
      }
      g.add(part(sphere(), c, [0, 0.05, 0], 0.07))
      g.position.set(-0.24, top - 0.04 + lift, 0.08)
      g.rotation.set(0.4, 0, 0.5)
    } else if (hat.id === 'hat-crown') {
      g.add(part(geo('crownRing', () => new THREE.CylinderGeometry(1, 1, 1, 24, 1, true)), mat(hat.color!, 0.25), [0, 0.08, 0], [0.26, 0.16, 0.26]))
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2
        g.add(part(cone(), mat(hat.color!, 0.25), [Math.cos(a) * 0.24, 0.15, Math.sin(a) * 0.24], [0.06, 0.16, 0.06]))
        g.add(part(sphere(), mat(i % 2 ? '#e53935' : '#42a5f5', 0.2), [Math.cos(a) * 0.27, 0.08, Math.sin(a) * 0.27], 0.035))
      }
    }
    head.add(g)
  }
  const gl = outfit.glasses ? itemById(outfit.glasses) : undefined
  if (gl) {
    const c = mat(gl.color!, 0.3)
    const z = HEAD_R * 0.85 + 0.06
    for (const sx of [-1, 1]) {
      const x = sx * 0.21
      if (gl.id === 'glasses-round') head.add(part(geo('lensRing', () => new THREE.TorusGeometry(0.15, 0.022, 8, 24)), c, [x, 0.1, z], 1))
      else if (gl.id === 'glasses-sun') head.add(part(sphere(), c, [x, 0.1, z], [0.16, 0.13, 0.03]))
      else if (gl.id === 'glasses-heart') head.add(part(heartGeo(), c, [x, 0.04, z], 0.17))
      else if (gl.id === 'glasses-star') head.add(part(starGeo(), c, [x, 0.1, z], 0.2))
    }
    head.add(part(cyl(), c, [0, 0.13, z + 0.01], [0.015, 0.14, 0.015], [0, 0, Math.PI / 2]))
    for (const sx of [-1, 1]) head.add(part(cyl(), c, [sx * 0.4, 0.12, z - 0.22], [0.015, 0.4, 0.015], [Math.PI / 2, 0, 0]))
  }
}

const flagMats = new Map<string, THREE.MeshStandardMaterial>()
function flagMat(color: string) {
  let m = flagMats.get(color)
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: 0.7 })
    flagMats.set(color, m)
    matCache.set(`flag|${color}`, m)
  }
  return m
}

const heartGeo = () =>
  geo('heart', () => {
    const sh = new THREE.Shape()
    sh.moveTo(0, -0.4)
    sh.bezierCurveTo(-0.9, 0.2, -0.45, 0.85, 0, 0.45)
    sh.bezierCurveTo(0.45, 0.85, 0.9, 0.2, 0, -0.4)
    return new THREE.ExtrudeGeometry(sh, { depth: 0.12, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -0.06)
  })

const starGeo = () =>
  geo('star', () => {
    const sh = new THREE.Shape()
    for (let i = 0; i < 10; i++) {
      const a = Math.PI / 2 + (i / 10) * Math.PI * 2
      const r = i % 2 ? 0.4 : 0.85
      if (i === 0) sh.moveTo(Math.cos(a) * r, Math.sin(a) * r)
      else sh.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    }
    sh.closePath()
    return new THREE.ExtrudeGeometry(sh, { depth: 0.12, bevelEnabled: false }).translate(0, 0, -0.06)
  })

/** Đồ gắn lên xe: cờ cắm sau xe, bóng bay buộc vào xe, ngôi sao trên ăng-ten. `topY`: độ cao nóc xe ở phía sau. */
function addCarExtra(car: THREE.Group, outfit: Outfit, topY: number, backZ: number): THREE.Object3D[] {
  const item = outfit.extra ? itemById(outfit.extra) : undefined
  if (!item || item.id === 'extra-scarf') return []
  const pole = mat('#eceff1', 0.4)
  const g = new THREE.Group()
  g.position.set(0.35, topY, backZ)
  car.add(g)
  if (item.id === 'extra-flag') {
    g.add(part(cyl(), pole, [0, 0.6, 0], [0.025, 1.2, 0.025]))
    const flag = new THREE.Group()
    flag.position.y = 1.05
    const f = new THREE.Mesh(geo('flagTri', () => {
      const sh = new THREE.Shape()
      sh.moveTo(0, 0.18)
      sh.lineTo(0, -0.18)
      sh.lineTo(-0.55, 0)
      sh.closePath()
      return new THREE.ShapeGeometry(sh)
    }), flagMat(item.color!))
    f.rotation.y = Math.PI / 2
    flag.add(f)
    g.add(flag)
    return [flag]
  }
  if (item.id === 'extra-balloon') {
    const b = new THREE.Group()
    b.position.y = 1.4
    b.add(part(sphere(), mat(item.color!, 0.25), [0, 0, 0], [0.32, 0.38, 0.32]))
    b.add(part(cone(), mat(item.color!, 0.25), [0, -0.44, 0], [0.06, 0.08, 0.06]))
    g.add(part(cyl(), mat('#ffffff', 0.8), [0, 0.5, 0], [0.008, 1.0, 0.008]))
    g.add(b)
    return [b]
  }
  // Ngôi sao trên ăng-ten.
  g.add(part(cyl(), pole, [0, 0.45, 0], [0.02, 0.9, 0.02]))
  const st = new THREE.Group()
  st.position.y = 1.0
  st.add(part(starGeo(), mat(item.color!, 0.2), [0, 0, 0], 0.35))
  g.add(st)
  return [st]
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
function buildKenneyCar(gltf: GLTF): { car: THREE.Group; wheels: THREE.Object3D[]; roofY: number; wheelR: number; width: number } {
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
  return { car, wheels, roofY: size.y * k, wheelR, width: size.x * k }
}

/** Phao (hai ống phao cam sọc trắng hai bên xe, cánh quạt nhỏ phía sau) và cánh máy bay (hai cánh, đuôi, cánh quạt
 *  trước mũi). Vẽ bằng code, gắn lên xe; ẩn lúc đầu (thu nhỏ về 0). */
function addTransforms(car: THREE.Group, width: number, height: number) {
  const tube = geo('floatTube', () => new THREE.CapsuleGeometry(1, 2, 8, 18).rotateX(Math.PI / 2))
  const orange = mat('#ff9100', 0.45)
  const white = mat('#ffffff', 0.45)
  const dark = mat('#37474f', 0.5)
  const floats = new THREE.Group()
  // Ống phao dài khoảng 0,9 thân xe (hình viên nhộng cao 4 đơn vị theo trục z).
  const len = (CAR_LEN * 0.9) / 4
  for (const sx of [-1, 1]) {
    const f = new THREE.Group()
    f.position.set(sx * (width / 2 + 0.16), 0.3, 0)
    f.add(part(tube, orange, [0, 0, 0], [0.24, 0.24, len]))
    for (const z of [-0.55, 0.55]) f.add(part(cyl(), white, [0, 0, z * CAR_LEN * 0.5], [0.255, 0.16, 0.255], [Math.PI / 2, 0, 0]))
    floats.add(f)
  }
  const boatProp = new THREE.Group()
  boatProp.position.set(0, 0.28, -CAR_LEN / 2 - 0.12)
  for (let i = 0; i < 3; i++) boatProp.add(part(geo('blade', () => new THREE.BoxGeometry(0.08, 0.34, 0.03).translate(0, 0.17, 0)), dark, [0, 0, 0], 1, [0, 0, (i / 3) * Math.PI * 2]))
  boatProp.add(part(sphere(), dark, [0, 0, 0.04], 0.06))
  floats.add(boatProp)
  floats.scale.setScalar(0)
  car.add(floats)

  const wings = new THREE.Group()
  const wingGeo = geo('wing', () => {
    const sh = new THREE.Shape()
    sh.moveTo(0, -0.42)
    sh.lineTo(1.25, -0.2)
    sh.quadraticCurveTo(1.45, 0, 1.25, 0.18)
    sh.lineTo(0, 0.42)
    sh.closePath()
    return new THREE.ExtrudeGeometry(sh, { depth: 0.08, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }).rotateX(Math.PI / 2)
  })
  const wingMat = mat('#ffffff', 0.35)
  const tipMat = mat('#e53935', 0.4)
  const wy = height * 0.48
  for (const sx of [-1, 1]) {
    const w = part(wingGeo, wingMat, [sx * (width / 2 - 0.1), wy, 0.05], [sx, 1, 1], [0, 0, sx * 0.12])
    wings.add(w)
    wings.add(part(sphere(), tipMat, [sx * (width / 2 + 1.25), wy + 0.16, 0.05], [0.1, 0.06, 0.2]))
  }
  // Đuôi: cánh đứng và cánh ngang nhỏ phía sau.
  wings.add(part(geo('fin', () => {
    const sh = new THREE.Shape()
    sh.moveTo(0, 0)
    sh.lineTo(0.55, 0)
    sh.lineTo(0.75, 0.6)
    sh.lineTo(0.5, 0.6)
    sh.closePath()
    return new THREE.ExtrudeGeometry(sh, { depth: 0.06, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-0.03, 0, 0)
  }), tipMat, [0, height * 0.55, -CAR_LEN / 2 + 0.55], 1))
  wings.add(part(wingGeo, wingMat, [0, height * 0.55, -CAR_LEN / 2 + 0.05], [0.45, 1, 0.45]))
  wings.add(part(wingGeo, wingMat, [0, height * 0.55, -CAR_LEN / 2 + 0.05], [-0.45, 1, 0.45]))
  const airProp = new THREE.Group()
  airProp.position.set(0, height * 0.42, CAR_LEN / 2 + 0.1)
  for (let i = 0; i < 2; i++) airProp.add(part(geo('airBlade', () => new THREE.BoxGeometry(0.12, 0.62, 0.03).translate(0, 0.3, 0)), dark, [0, 0, 0], 1, [0, 0, i * Math.PI]))
  airProp.add(part(cone(), tipMat, [0, 0, 0], [0.11, 0.18, 0.11], [Math.PI / 2, 0, 0]))
  wings.add(airProp)
  wings.scale.setScalar(0)
  car.add(wings)
  return { floats, wings, boatProp, airProp }
}

/** Dựng một bạn đua: bạn thú `id` trên xe `carId` (`carGltf` là mô hình xe Kenney, không cần với xe kart). */
export function buildRacerModel(id: RacerId, carId: CarId, carGltf: GLTF | null, outfit: Outfit = {}): RacerModel {
  const root = new THREE.Group()
  const { rider, head, mouth } = buildRider(id, outfit)
  if (carId === 'kart' || !carGltf) {
    const k = buildKart()
    rider.scale.setScalar(0.95)
    rider.position.set(0, k.seatY, -0.3)
    rider.userData.baseY = rider.position.y
    k.car.add(rider)
    root.add(k.car)
    const swing = addCarExtra(k.car, outfit, 0.55, -1.2)
    const tf = addTransforms(k.car, 1.35, 0.7)
    return { root, car: k.car, wheels: k.wheels, wheelR: k.wheelR, rider, head, swing, mouth, ...tf }
  }
  const c = buildKenneyCar(carGltf)
  // Bạn thú ló người lên khỏi mui (như búp bê ngồi trên xe đồ chơi), hơi lùi về sau.
  rider.scale.setScalar(1.05)
  rider.position.set(0, c.roofY - 0.42, -0.15)
  rider.userData.baseY = rider.position.y
  c.car.add(rider)
  root.add(c.car)
  const swing = addCarExtra(c.car, outfit, c.roofY * 0.8, -CAR_LEN * 0.4)
  const tf = addTransforms(c.car, c.width, c.roofY)
  return { root, car: c.car, wheels: c.wheels, wheelR: c.wheelR, rider, head, swing, mouth, ...tf }
}
