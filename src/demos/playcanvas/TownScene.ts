// Thị trấn đồ chơi dựng bằng PlayCanvas (chỉ phần engine, không dùng editor). Chỉ tải khi mở /#demo-playcanvas.
//   - Đường vòng quanh công viên, nhà và cây bên ngoài, thùng gỗ và cọc giao thông đặt trên đường.
//   - Giữ ngón tay trên màn hình: xe chạy về phía chỗ ngón tay (trên mặt đất). Thả tay: xe chậm dần.
//     Máy tính: phím mũi tên hoặc W A S D.
//   - Xe đụng thùng, cọc thì chúng văng lên, lộn vòng, nảy rồi nằm yên.
// Vật lý: tự viết, đơn giản (không dùng ammo.js của PlayCanvas, để demo nhẹ và không phải tải thêm file wasm).

import {
  Application,
  Color,
  Entity,
  FILLMODE_FILL_WINDOW,
  FOG_LINEAR,
  Quat,
  RESOLUTION_AUTO,
  SHADOW_PCF3_32F,
  StandardMaterial,
  TONEMAP_ACES,
  Vec3,
} from 'playcanvas'
import { Engine, sfxBoing, sfxHorn, sfxPop } from '../../audio/sfx'

export type TownHandle = {
  honk: () => void
  /** Đặt lại thùng, cọc và xe. */
  reset: () => void
  destroy: () => void
}

export type TownEvents = {
  /** Số đồ đã bị xe đụng / tổng số. */
  onHits: (hit: number, total: number) => void
}

const ROAD_OUT = 15
const ROAD_IN = 10
const ROAD_MID = (ROAD_OUT + ROAD_IN) / 2
const WORLD_R = 34
const CAR_R = 0.95
const GRAVITY = -20
const MAX_SPEED = 10

type Prop = {
  e: Entity
  kind: 'crate' | 'cone'
  r: number
  home: Vec3
  pos: Vec3
  vel: Vec3
  spin: Vec3
  rot: Quat
  hit: boolean
  resting: boolean
}

export function createTown(canvas: HTMLCanvasElement, events: TownEvents): TownHandle {
  const app = new Application(canvas, { graphicsDeviceOptions: { antialias: true, alpha: false } })
  app.graphicsDevice.maxPixelRatio = Math.min(window.devicePixelRatio || 1, 2)
  app.setCanvasFillMode(FILLMODE_FILL_WINDOW)
  app.setCanvasResolution(RESOLUTION_AUTO)

  const sky = new Color(0.62, 0.82, 0.97)
  app.scene.ambientLight = new Color(0.55, 0.6, 0.68)
  app.scene.fog.type = FOG_LINEAR
  app.scene.fog.color = sky
  app.scene.fog.start = 30
  app.scene.fog.end = 75

  // Vật liệu màu đơn giản, hơi bóng.
  const mats = new Map<string, StandardMaterial>()
  const mat = (hex: string, gloss = 0.35) => {
    const key = hex + gloss
    let m = mats.get(key)
    if (!m) {
      m = new StandardMaterial()
      m.diffuse = new Color().fromString(hex)
      m.useMetalness = true
      m.metalness = 0
      m.gloss = gloss
      m.update()
      mats.set(key, m)
    }
    return m
  }

  const shape = (
    type: 'box' | 'cylinder' | 'cone' | 'sphere' | 'plane' | 'capsule',
    color: string,
    pos: [number, number, number],
    scale: [number, number, number],
    parent: Entity = app.root,
    shadows = true,
  ) => {
    const e = new Entity()
    e.addComponent('render', { type, material: mat(color), castShadows: shadows, receiveShadows: true })
    e.setLocalPosition(...pos)
    e.setLocalScale(...scale)
    parent.addChild(e)
    return e
  }

  // Camera đuổi theo xe.
  const camera = new Entity('camera')
  camera.addComponent('camera', { clearColor: sky, fov: 50, nearClip: 0.2, farClip: 200, toneMapping: TONEMAP_ACES })
  app.root.addChild(camera)

  // Mặt trời có bóng đổ.
  const sun = new Entity('sun')
  sun.addComponent('light', {
    type: 'directional',
    color: new Color(1, 0.96, 0.88),
    intensity: 1.6,
    castShadows: true,
    shadowType: SHADOW_PCF3_32F,
    shadowDistance: 40,
    shadowResolution: 2048,
    normalOffsetBias: 0.05,
    shadowBias: 0.2,
  })
  sun.setEulerAngles(50, 35, 0)
  app.root.addChild(sun)

  // Mặt đất, đường vòng, vạch kẻ đứt.
  shape('cylinder', '#7cc56a', [0, -0.05, 0], [WORLD_R * 2.6, 0.1, WORLD_R * 2.6], app.root, false)
  shape('cylinder', '#5b6270', [0, 0.01, 0], [ROAD_OUT * 2, 0.02, ROAD_OUT * 2], app.root, false)
  shape('cylinder', '#8fd57a', [0, 0.02, 0], [ROAD_IN * 2, 0.03, ROAD_IN * 2], app.root, false)
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2
    const d = shape('box', '#ffe066', [Math.cos(a) * ROAD_MID, 0.025, Math.sin(a) * ROAD_MID], [0.18, 0.02, 0.9], app.root, false)
    d.setEulerAngles(0, (-a * 180) / Math.PI, 0)
  }

  // Vật cản đứng yên (nhà, cây, đài phun nước): hình tròn trên mặt đất.
  const solids: { x: number; z: number; r: number }[] = []

  const house = (x: number, z: number, wall: string, roof: string, size: number) => {
    const h = new Entity()
    h.setLocalPosition(x, 0, z)
    h.setEulerAngles(0, (-Math.atan2(z, x) * 180) / Math.PI + 90, 0)
    app.root.addChild(h)
    shape('box', wall, [0, size * 0.45, 0], [size, size * 0.9, size], h)
    // Mái hai mái: khối vuông xoay 45°, nửa dưới chìm vào tường.
    const r = shape('box', roof, [0, size * 0.9, 0], [size * 0.78, size * 0.78, size * 1.12], h)
    r.setLocalEulerAngles(0, 0, 45)
    shape('box', '#8d5a3b', [0, size * 0.22, size * 0.5], [size * 0.25, size * 0.44, 0.05], h)
    for (const s of [-1, 1]) shape('box', '#bfe8ff', [s * size * 0.28, size * 0.55, size * 0.5], [size * 0.2, size * 0.2, 0.05], h)
    solids.push({ x, z, r: size * 0.72 })
  }
  const tree = (x: number, z: number, s = 1) => {
    shape('cylinder', '#8d6e63', [x, 0.5 * s, z], [0.3 * s, 1 * s, 0.3 * s])
    shape('sphere', '#3fa34d', [x, 1.5 * s, z], [1.4 * s, 1.4 * s, 1.4 * s])
    shape('sphere', '#4cbb5a', [x + 0.25 * s, 1.95 * s, z - 0.1 * s], [0.9 * s, 0.9 * s, 0.9 * s])
    solids.push({ x, z, r: 0.45 * s })
  }

  const palette: [string, string][] = [
    ['#ffcc80', '#e53935'],
    ['#b3e5fc', '#1e88e5'],
    ['#fff59d', '#fb8c00'],
    ['#f8bbd0', '#8e24aa'],
    ['#c5e1a5', '#00897b'],
  ]
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.2
    const d = 20 + (i % 3) * 3.5
    const [wall, roof] = palette[i % palette.length]
    house(Math.cos(a) * d, Math.sin(a) * d, wall, roof, 3 + (i % 2) * 0.8)
  }
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + 0.05
    const d = i % 2 ? 17.2 : 29
    tree(Math.cos(a) * d, Math.sin(a) * d, 0.9 + (i % 3) * 0.2)
  }
  // Công viên giữa: đài phun nước và vài cây.
  shape('cylinder', '#cfd8dc', [0, 0.25, 0], [4, 0.5, 4])
  shape('cylinder', '#4fc3f7', [0, 0.45, 0], [3.4, 0.12, 3.4], app.root, false)
  shape('cylinder', '#cfd8dc', [0, 0.9, 0], [0.5, 1.2, 0.5])
  solids.push({ x: 0, z: 0, r: 2.1 })
  for (const [x, z] of [[5.5, 4], [-6, 3], [4, -6], [-4.5, -5.5]]) tree(x, z, 0.8)

  // Xe đồ chơi: thân, cabin, bốn bánh, đèn.
  const car = new Entity('car')
  app.root.addChild(car)
  const body = new Entity()
  car.addChild(body)
  shape('box', '#e53935', [0, 0.55, 0], [1.3, 0.5, 2.3], body)
  shape('box', '#e53935', [0, 0.95, -0.15], [1.1, 0.45, 1.1], body)
  shape('box', '#cfefff', [0, 0.98, 0.42], [1.0, 0.33, 0.04], body)
  shape('box', '#cfefff', [0, 0.98, -0.72], [1.0, 0.33, 0.04], body)
  for (const s of [-1, 1]) {
    shape('box', '#fff9c4', [s * 0.42, 0.6, 1.16], [0.25, 0.16, 0.04], body)
    shape('box', '#d32f2f', [s * 0.45, 0.6, -1.16], [0.25, 0.14, 0.04], body)
  }
  const wheels: { e: Entity; front: boolean }[] = []
  let wheelAngle = 0
  for (const [x, z] of [[-0.68, 0.75], [0.68, 0.75], [-0.68, -0.75], [0.68, -0.75]]) {
    const pivot = new Entity()
    pivot.setLocalPosition(x, 0.32, z)
    car.addChild(pivot)
    const w = shape('cylinder', '#263238', [0, 0, 0], [0.62, 0.3, 0.62], pivot)
    w.setLocalEulerAngles(0, 0, 90)
    shape('cylinder', '#eceff1', [0, 0.16, 0], [0.5, 0.02, 0.5], w)
    shape('cylinder', '#eceff1', [0, -0.16, 0], [0.5, 0.02, 0.5], w)
    wheels.push({ e: pivot, front: z > 0 })
  }

  const carState = { x: ROAD_MID, z: 0, heading: 0, speed: 0, steer: 0, roll: 0 }
  const resetCar = () => {
    Object.assign(carState, { x: ROAD_MID, z: 0, heading: 0, speed: 0, steer: 0 })
  }

  // Thùng gỗ và cọc giao thông thành từng cụm trên đường.
  const props: Prop[] = []
  const addProp = (kind: Prop['kind'], x: number, y: number, z: number) => {
    const e = new Entity()
    if (kind === 'crate') {
      shape('box', '#c68642', [0, 0, 0], [0.8, 0.8, 0.8], e)
      shape('box', '#8d5a2b', [0, 0, 0], [0.84, 0.12, 0.84], e)
      shape('box', '#8d5a2b', [0, 0, 0], [0.12, 0.84, 0.84], e)
    } else {
      shape('cone', '#ff6d00', [0, 0.05, 0], [0.55, 0.9, 0.55], e)
      shape('cylinder', '#ffffff', [0, 0.05, 0], [0.4, 0.14, 0.4], e)
      shape('box', '#ff6d00', [0, -0.42, 0], [0.7, 0.06, 0.7], e)
    }
    app.root.addChild(e)
    const home = new Vec3(x, y, z)
    props.push({ e, kind, r: kind === 'crate' ? 0.5 : 0.38, home, pos: home.clone(), vel: new Vec3(), spin: new Vec3(), rot: new Quat(), hit: false, resting: true })
  }
  const clusters = [0.9, 2.2, 3.4, 4.6, 5.7]
  clusters.forEach((a, ci) => {
    const cx = Math.cos(a) * ROAD_MID
    const cz = Math.sin(a) * ROAD_MID
    const tx = -Math.sin(a)
    const tz = Math.cos(a)
    const nx = Math.cos(a)
    const nz = Math.sin(a)
    if (ci % 2 === 0) {
      // Tháp thùng 3-2-1 đứng ngang đường.
      for (let row = 0; row < 3; row++)
        for (let i = 0; i < 3 - row; i++) {
          const off = (i - (2 - row) / 2) * 0.84
          addProp('crate', cx + nx * off, 0.4 + row * 0.8, cz + nz * off)
        }
    } else {
      // Hàng cọc chắn đường.
      for (let i = -2; i <= 2; i++) addProp('cone', cx + nx * i * 0.9 + tx * 0.2 * (i % 2), 0.45, cz + nz * i * 0.9 + tz * 0.2 * (i % 2))
    }
  })

  let hits = 0
  const resetProps = () => {
    for (const p of props) {
      p.pos.copy(p.home)
      p.vel.set(0, 0, 0)
      p.spin.set(0, 0, 0)
      p.rot.set(0, 0, 0, 1)
      p.hit = false
      p.resting = true
    }
    hits = 0
    events.onHits(0, props.length)
  }
  resetProps()

  // Điều khiển: giữ ngón tay → điểm đích trên mặt đất; hoặc phím.
  let touch: { x: number; y: number } | null = null
  const keys = new Set<string>()
  const onDown = (e: PointerEvent) => {
    canvas.setPointerCapture(e.pointerId)
    touch = { x: e.clientX, y: e.clientY }
  }
  const onMove = (e: PointerEvent) => {
    if (touch) touch = { x: e.clientX, y: e.clientY }
  }
  const onUp = () => {
    touch = null
  }
  const onKey = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase()
    if (!['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) return
    e.preventDefault()
    if (e.type === 'keydown') keys.add(k)
    else keys.delete(k)
  }
  canvas.addEventListener('pointerdown', onDown)
  canvas.addEventListener('pointermove', onMove)
  canvas.addEventListener('pointerup', onUp)
  canvas.addEventListener('pointercancel', onUp)
  window.addEventListener('keydown', onKey)
  window.addEventListener('keyup', onKey)

  const near = new Vec3()
  const far = new Vec3()
  const groundPoint = (sx: number, sy: number): Vec3 | null => {
    const rect = canvas.getBoundingClientRect()
    const cam = camera.camera!
    cam.screenToWorld(sx - rect.left, sy - rect.top, cam.nearClip, near)
    cam.screenToWorld(sx - rect.left, sy - rect.top, cam.farClip, far)
    const dy = far.y - near.y
    if (dy >= -1e-4) return null
    const t = -near.y / dy
    return new Vec3(near.x + (far.x - near.x) * t, 0, near.z + (far.z - near.z) * t)
  }

  const engine = new Engine()
  let lastBump = 0
  const camPos = new Vec3(ROAD_MID, 6, -10)
  const camLook = new Vec3()
  const tmpQ = new Quat()
  const tmpV = new Vec3()

  app.on('update', (dtRaw: number) => {
    const dt = Math.min(dtRaw, 1 / 30)
    const c = carState

    // Ga và lái.
    let throttle = 0
    let steerWant = 0
    if (touch) {
      const target = groundPoint(touch.x, touch.y)
      if (target) {
        const dx = target.x - c.x
        const dz = target.z - c.z
        const dist = Math.hypot(dx, dz)
        let diff = Math.atan2(dx, dz) - c.heading
        diff = Math.atan2(Math.sin(diff), Math.cos(diff))
        // Đích ở sau lưng thì lùi.
        const reverse = Math.abs(diff) > 2.3 && dist < 8
        if (reverse) {
          throttle = -0.6
          steerWant = -Math.sign(diff) * 1
        } else {
          throttle = dist > 1.2 ? Math.min(1, dist / 4) : 0
          steerWant = Math.max(-1, Math.min(1, diff * 1.6))
        }
      }
    } else if (keys.size) {
      if (keys.has('arrowup') || keys.has('w')) throttle = 1
      if (keys.has('arrowdown') || keys.has('s')) throttle = -0.6
      if (keys.has('arrowleft') || keys.has('a')) steerWant = 1
      if (keys.has('arrowright') || keys.has('d')) steerWant = -1
    }
    c.steer += (steerWant - c.steer) * Math.min(1, dt * 8)
    if (throttle !== 0) c.speed += throttle * 14 * dt
    else c.speed *= Math.pow(0.25, dt)
    c.speed = Math.max(-MAX_SPEED * 0.5, Math.min(MAX_SPEED, c.speed))
    c.heading += c.steer * 2.2 * dt * Math.max(-1, Math.min(1, c.speed / 3))
    c.x += Math.sin(c.heading) * c.speed * dt
    c.z += Math.cos(c.heading) * c.speed * dt

    // Va nhà, cây, mép thế giới: dội lại.
    const bump = (nx: number, nz: number, depth: number) => {
      c.x += nx * depth
      c.z += nz * depth
      const now = performance.now()
      if (Math.abs(c.speed) > 2.5 && now - lastBump > 400) {
        lastBump = now
        sfxBoing()
      }
      c.speed *= -0.3
    }
    for (const s of solids) {
      const dx = c.x - s.x
      const dz = c.z - s.z
      const d = Math.hypot(dx, dz)
      if (d < s.r + CAR_R && d > 1e-4) bump(dx / d, dz / d, s.r + CAR_R - d)
    }
    const fromCenter = Math.hypot(c.x, c.z)
    if (fromCenter > WORLD_R) bump(-c.x / fromCenter, -c.z / fromCenter, fromCenter - WORLD_R)

    car.setLocalPosition(c.x, 0, c.z)
    car.setLocalEulerAngles(0, (c.heading * 180) / Math.PI, 0)
    // Thân xe nghiêng nhẹ khi rẽ, bánh lăn và bánh trước bẻ lái.
    c.roll += (-c.steer * Math.min(1, Math.abs(c.speed) / MAX_SPEED) * 6 - c.roll) * Math.min(1, dt * 6)
    body.setLocalEulerAngles(0, 0, c.roll)
    wheelAngle = (wheelAngle + ((c.speed * dt) / 0.31) * (180 / Math.PI)) % 360
    for (const w of wheels) {
      w.e.setLocalEulerAngles(0, w.front ? c.steer * 28 : 0, 0)
      w.e.rotateLocal(wheelAngle, 0, 0)
    }
    engine.setSpeed(Math.min(1, Math.abs(c.speed) / MAX_SPEED))

    // Đồ vật: xe đụng thì văng, rơi, nảy, lộn vòng; nằm yên thì xoay về tư thế nằm phẳng.
    const fwdX = Math.sin(c.heading)
    const fwdZ = Math.cos(c.heading)
    for (const p of props) {
      const dx = p.pos.x - (c.x + fwdX * 0.6)
      const dz = p.pos.z - (c.z + fwdZ * 0.6)
      const d = Math.hypot(dx, dz)
      if (d < p.r + CAR_R && p.pos.y < 1.6 && Math.abs(c.speed) > 0.5) {
        const nx = dx / (d || 1)
        const nz = dz / (d || 1)
        const s = Math.abs(c.speed)
        p.vel.set(nx * (s * 0.8 + 1) + fwdX * c.speed * 0.6, 2.5 + s * 0.45, nz * (s * 0.8 + 1) + fwdZ * c.speed * 0.6)
        p.spin.set((Math.random() - 0.5) * s * 3, (Math.random() - 0.5) * s * 2, (Math.random() - 0.5) * s * 3)
        p.pos.x += nx * (p.r + CAR_R - d)
        p.pos.z += nz * (p.r + CAR_R - d)
        p.resting = false
        c.speed *= 0.9
        if (!p.hit) {
          p.hit = true
          hits++
          events.onHits(hits, props.length)
        }
        sfxPop()
      }
    }
    // Đồ va nhau: tách ra, chia vận tốc.
    for (let i = 0; i < props.length; i++)
      for (let j = i + 1; j < props.length; j++) {
        const a = props[i]
        const b = props[j]
        if (a.resting && b.resting) continue
        tmpV.sub2(b.pos, a.pos)
        const d = tmpV.length()
        const min = a.r + b.r
        if (d < min && d > 1e-4) {
          tmpV.mulScalar(1 / d)
          const push = (min - d) / 2
          a.pos.x -= tmpV.x * push
          a.pos.y -= tmpV.y * push
          a.pos.z -= tmpV.z * push
          b.pos.x += tmpV.x * push
          b.pos.y += tmpV.y * push
          b.pos.z += tmpV.z * push
          const rel = (b.vel.x - a.vel.x) * tmpV.x + (b.vel.y - a.vel.y) * tmpV.y + (b.vel.z - a.vel.z) * tmpV.z
          if (rel < 0) {
            const k = -rel * 0.8
            a.vel.x -= tmpV.x * k
            a.vel.y -= tmpV.y * k
            a.vel.z -= tmpV.z * k
            b.vel.x += tmpV.x * k
            b.vel.y += tmpV.y * k
            b.vel.z += tmpV.z * k
            a.resting = false
            b.resting = false
            if (!a.hit) {
              a.hit = true
              hits++
              events.onHits(hits, props.length)
            }
            if (!b.hit) {
              b.hit = true
              hits++
              events.onHits(hits, props.length)
            }
          }
        }
      }

    for (const p of props) {
      // Thùng ở trên mất chỗ đỡ thì rơi xuống.
      if (p.resting && p.pos.y > 0.6) {
        const supported = props.some(
          (q) => q !== p && Math.abs(q.pos.y - (p.pos.y - 0.8)) < 0.25 && Math.hypot(q.pos.x - p.pos.x, q.pos.z - p.pos.z) < 0.75,
        )
        if (!supported) p.resting = false
      }
      if (!p.resting) {
        p.vel.y += GRAVITY * dt
        p.pos.x += p.vel.x * dt
        p.pos.y += p.vel.y * dt
        p.pos.z += p.vel.z * dt
        tmpQ.setFromEulerAngles(p.spin.x * dt * 57.3, p.spin.y * dt * 57.3, p.spin.z * dt * 57.3)
        p.rot.mul2(tmpQ, p.rot)
        const floor = p.kind === 'crate' ? 0.4 : 0.3
        if (p.pos.y < floor) {
          p.pos.y = floor
          if (p.vel.y < -1.5) p.vel.y = -p.vel.y * 0.35
          else p.vel.y = 0
          p.vel.x *= 0.82
          p.vel.z *= 0.82
          p.spin.mulScalar(0.7)
        }
        p.spin.mulScalar(Math.pow(0.6, dt))
        // Gần như đứng yên trên mặt đất: xoay dần về tư thế nằm phẳng.
        const slow = Math.hypot(p.vel.x, p.vel.y, p.vel.z) < 0.6 && p.pos.y <= floor + 0.05
        if (slow) {
          settle(p)
          p.rot.slerp(p.rot, restRot(p), Math.min(1, dt * 8))
          if (p.spin.length() < 0.2) p.resting = true
        }
      }
      // Đồ ra khỏi thế giới: đặt về chỗ cũ.
      if (Math.hypot(p.pos.x, p.pos.z) > WORLD_R + 6) {
        p.pos.copy(p.home)
        p.vel.set(0, 0, 0)
        p.rot.set(0, 0, 0, 1)
        p.resting = true
      }
      p.e.setLocalPosition(p.pos)
      p.e.setLocalRotation(p.rot)
    }

    // Camera đuổi theo: lùi xa hơn khi màn hình dọc.
    const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight)
    const back = aspect < 1 ? 13 : 10
    const up = aspect < 1 ? 9 : 6.5
    tmpV.set(c.x - fwdX * back, up, c.z - fwdZ * back)
    camPos.lerp(camPos, tmpV, Math.min(1, dt * 3))
    camLook.lerp(camLook, new Vec3(c.x + fwdX * 2.5, 0.8, c.z + fwdZ * 2.5), Math.min(1, dt * 5))
    camera.setLocalPosition(camPos)
    camera.lookAt(camLook)
    camera.camera!.fov = aspect < 1 ? 62 : 50
  })

  // Tư thế nằm yên: thùng vuông về góc 90° gần nhất; cọc đứng thẳng hoặc nằm nghiêng.
  const restQ = new Quat()
  const up = new Vec3()
  function restRot(p: Prop): Quat {
    if (p.kind === 'crate') {
      const e = p.rot.getEulerAngles()
      const snap = (v: number) => Math.round(v / 90) * 90
      return restQ.setFromEulerAngles(snap(e.x), snap(e.y), snap(e.z))
    }
    p.rot.transformVector(Vec3.UP, up)
    const yaw = (Math.atan2(up.x, up.z) * 180) / Math.PI
    if (up.y > 0.55) return restQ.setFromEulerAngles(0, yaw, 0)
    return restQ.setFromEulerAngles(90, yaw, 0)
  }
  function settle(p: Prop) {
    if (p.kind !== 'cone') return
    p.rot.transformVector(Vec3.UP, up)
    p.pos.y = up.y > 0.55 ? 0.45 : 0.3
  }

  app.start()
  const onResize = () => app.resizeCanvas()
  window.addEventListener('resize', onResize)

  return {
    honk: () => sfxHorn(),
    reset: () => {
      resetProps()
      resetCar()
    },
    destroy: () => {
      engine.stop()
      window.removeEventListener('resize', onResize)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('keyup', onKey)
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('pointercancel', onUp)
      app.destroy()
    },
  }
}
