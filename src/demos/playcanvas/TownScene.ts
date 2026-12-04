// Thị trấn đồ chơi dựng bằng PlayCanvas (chỉ phần engine, không dùng editor). Chỉ tải khi mở /#demo-playcanvas.
//   - Mô hình xe, đường, nhà, cây, cọc, thùng: Kenney (CC0), public/assets/demo-playcanvas/.
//   - Bầu trời, ánh sáng trời (IBL), mặt cỏ: Poly Haven (CC0), dùng chung ảnh với demo Babylon (public/assets/demo-babylon/).
//   - Giữ ngón tay trên màn hình: xe chạy về phía chỗ ngón tay. Thả tay: xe chậm dần. Máy tính: phím mũi tên / W A S D.
//   - Xe đụng thùng, cọc, rào chắn thì chúng văng lên, lộn vòng, nảy rồi nằm yên.
// Vật lý: tự viết, đơn giản (không dùng ammo.js), để demo nhẹ và không phải tải thêm file wasm.

import {
  Application,
  Asset,
  Color,
  Entity,
  EnvLighting,
  FILLMODE_FILL_WINDOW,
  FOG_LINEAR,
  GraphNode,
  Quat,
  RESOLUTION_AUTO,
  SHADOW_PCF3_32F,
  StandardMaterial,
  TONEMAP_ACES,
  Texture,
  Vec2,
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

const KENNEY = '/assets/demo-playcanvas'
const POLY = '/assets/demo-babylon'
/** Một ô đường của bộ City Kit (1 đơn vị) phóng lên thành 5 m. */
const TILE = 5
/** Đường vòng: ô (x, z) với |x| = HALF_W hoặc |z| = HALF_H. */
const HALF_W = 4
const HALF_H = 3
const WORLD_R = 46
const CAR_R = 1.05
const GRAVITY = -20
const MAX_SPEED = 11

type Kind = 'box' | 'cone' | 'barrier'
type Prop = {
  e: Entity
  kind: Kind
  r: number
  half: number
  home: Vec3
  homeYaw: number
  pos: Vec3
  vel: Vec3
  spin: Vec3
  rot: Quat
  hit: boolean
  resting: boolean
}

function load(app: Application, url: string, type: 'container' | 'texture'): Promise<Asset> {
  return new Promise((resolve, reject) => {
    app.assets.loadFromUrl(url, type, (err, asset) => (err || !asset ? reject(err ?? new Error(url)) : resolve(asset)))
  })
}

export async function createTown(canvas: HTMLCanvasElement, events: TownEvents): Promise<TownHandle> {
  const app = new Application(canvas, { graphicsDeviceOptions: { antialias: true, alpha: false } })
  app.graphicsDevice.maxPixelRatio = Math.min(window.devicePixelRatio || 1, 2)
  app.setCanvasFillMode(FILLMODE_FILL_WINDOW)
  app.setCanvasResolution(RESOLUTION_AUTO)

  // Tải mô hình và ảnh song song.
  const models = {
    car: 'car/sedan-sports',
    parkedA: 'car/van',
    parkedB: 'car/suv',
    parkedC: 'car/taxi',
    parkedD: 'car/police',
    cone: 'car/cone',
    box: 'car/box',
    straight: 'roads/road-straight',
    bend: 'roads/road-bend',
    lamp: 'roads/light-curved',
    stop: 'roads/road-sign-stop',
    barrier: 'roads/construction-barrier',
    a: 'suburban/building-type-a',
    b: 'suburban/building-type-b',
    c: 'suburban/building-type-c',
    d: 'suburban/building-type-d',
    e: 'suburban/building-type-e',
    f: 'suburban/building-type-f',
    g: 'suburban/building-type-g',
    h: 'suburban/building-type-h',
    treeL: 'suburban/tree-large',
    treeS: 'suburban/tree-small',
    oak: 'nature/tree_oak',
    treeD: 'nature/tree_default',
    bush: 'nature/plant_bushLarge',
    flowerR: 'nature/flower_redA',
    flowerY: 'nature/flower_yellowB',
    flowerP: 'nature/flower_purpleB',
  } as const
  type ModelKey = keyof typeof models
  const keys = Object.keys(models) as ModelKey[]
  const [hdr, grassColor, grassNormal, ...containers] = await Promise.all([
    load(app, `${POLY}/sky.hdr`, 'texture'),
    load(app, `${POLY}/grass-color.jpg`, 'texture'),
    load(app, `${POLY}/grass-normal.jpg`, 'texture'),
    ...keys.map((k) => load(app, `${KENNEY}/${models[k]}.glb`, 'container')),
  ])
  const assetOf = new Map<ModelKey, Asset>(keys.map((k, i) => [k, containers[i]]))

  // Ánh sáng và nền trời từ ảnh HDR trời thật.
  const hdrTex = hdr.resource as Texture
  app.scene.skybox = EnvLighting.generateSkyboxCubemap(hdrTex, 512)
  app.scene.envAtlas = EnvLighting.generateAtlas(EnvLighting.generateLightingSource(hdrTex, { size: 128 }))
  app.scene.skyboxIntensity = 1
  app.scene.exposure = 0.85
  app.scene.fog.type = FOG_LINEAR
  app.scene.fog.color = new Color(0.78, 0.85, 0.93)
  app.scene.fog.start = 45
  app.scene.fog.end = 110

  const place = (key: ModelKey, x: number, y: number, z: number, yawDeg = 0, scale = 1, parent: Entity = app.root) => {
    const e = (assetOf.get(key)!.resource as { instantiateRenderEntity: (o: object) => Entity }).instantiateRenderEntity({
      castShadows: true,
      receiveShadows: true,
    })
    e.setLocalPosition(x, y, z)
    e.setLocalEulerAngles(0, yawDeg, 0)
    e.setLocalScale(scale, scale, scale)
    parent.addChild(e)
    return e
  }

  // Camera đuổi theo xe.
  const camera = new Entity('camera')
  camera.addComponent('camera', { fov: 50, nearClip: 0.3, farClip: 400, toneMapping: TONEMAP_ACES })
  app.root.addChild(camera)

  // Mặt trời có bóng đổ.
  const sun = new Entity('sun')
  sun.addComponent('light', {
    type: 'directional',
    color: new Color(1, 0.95, 0.86),
    intensity: 2.8,
    castShadows: true,
    shadowType: SHADOW_PCF3_32F,
    shadowDistance: 45,
    shadowResolution: 2048,
    normalOffsetBias: 0.05,
    shadowBias: 0.2,
  })
  sun.setEulerAngles(48, 30, 0)
  app.root.addChild(sun)

  // Mặt cỏ (ảnh cỏ thật, lặp lại).
  const grass = new StandardMaterial()
  ;(grassColor.resource as Texture).anisotropy = 8
  grass.diffuseMap = grassColor.resource as Texture
  grass.normalMap = grassNormal.resource as Texture
  grass.diffuseMapTiling = new Vec2(60, 60)
  grass.normalMapTiling = new Vec2(60, 60)
  grass.diffuse = new Color(0.72, 0.95, 0.55)
  grass.useMetalness = true
  grass.metalness = 0
  grass.gloss = 0.15
  grass.update()
  const ground = new Entity('ground')
  ground.addComponent('render', { type: 'plane', material: grass, castShadows: false, receiveShadows: true })
  ground.setLocalScale(240, 1, 240)
  ground.setLocalPosition(0, -0.01, 0)
  app.root.addChild(ground)

  // Đường vòng bằng các ô đường của Kenney.
  for (let ix = -HALF_W; ix <= HALF_W; ix++)
    for (let iz = -HALF_H; iz <= HALF_H; iz++) {
      const edgeX = Math.abs(ix) === HALF_W
      const edgeZ = Math.abs(iz) === HALF_H
      if (!edgeX && !edgeZ) continue
      const x = ix * TILE
      const z = iz * TILE
      if (edgeX && edgeZ) {
        // Góc cua: xoay sao cho hai nhánh nối vào hai đoạn thẳng kề.
        const yaw = ix > 0 ? (iz > 0 ? 180 : 90) : iz > 0 ? 270 : 0
        place('bend', x, 0, z, yaw, TILE)
      } else {
        place('straight', x, 0, z, edgeZ ? 0 : 90, TILE)
      }
    }

  // Vật cản đứng yên: hình tròn trên mặt đất.
  const solids: { x: number; z: number; r: number }[] = []

  // Nhà hai bên đường, quay mặt ra đường.
  const houseKeys: ModelKey[] = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
  let hk = 0
  const house = (x: number, z: number, faceYaw: number) => {
    place(houseKeys[hk++ % houseKeys.length], x, 0, z, faceYaw, TILE)
    solids.push({ x, z, r: 3.1 })
  }
  const OUT = 1.35 * TILE
  for (let ix = -HALF_W + 1; ix <= HALF_W - 1; ix += 2) {
    house(ix * TILE, HALF_H * TILE + OUT, 180)
    house(ix * TILE, -(HALF_H * TILE + OUT), 0)
  }
  for (let iz = -HALF_H + 1; iz <= HALF_H - 1; iz += 2) {
    house(HALF_W * TILE + OUT, iz * TILE, 270)
    house(-(HALF_W * TILE + OUT), iz * TILE, 90)
  }
  // Vài nhà bên trong vòng, quay ra đường.
  for (const ix of [-2, 2]) {
    house(ix * TILE, (HALF_H - 1.3) * TILE, 0)
    house(ix * TILE, -(HALF_H - 1.3) * TILE, 180)
  }

  // Cây, bụi, hoa trong công viên giữa và quanh thị trấn.
  const tree = (key: ModelKey, x: number, z: number, s: number) => {
    place(key, x, 0, z, (x * 37 + z * 11) % 360, s)
    solids.push({ x, z, r: 0.6 })
  }
  for (const [x, z] of [[-4, 0], [4, 0], [0, 3.5], [0, -3.5], [-8, 2], [8, -2]]) tree(x % 8 ? 'oak' : 'treeD', x, z, 5)
  for (const [x, z] of [[-6, -1.5], [6, 1.5], [-2, 1.5], [2, -1.5], [-10, -3], [10, 3]]) place('bush', x, 0, z, x * 20, 4)
  for (let i = 0; i < 26; i++) {
    const x = ((i * 7.3) % 22) - 11
    const z = ((i * 4.1) % 8) - 4
    place((['flowerR', 'flowerY', 'flowerP'] as const)[i % 3], x, 0, z, i * 47, 4)
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2
    tree(i % 2 ? 'treeL' : 'treeS', Math.cos(a) * 34, Math.sin(a) * 28, TILE * 1.8)
  }

  // Đèn đường dọc mép ngoài, xe đỗ ven đường, biển dừng ở góc.
  for (let ix = -HALF_W + 1; ix <= HALF_W - 1; ix += 2) {
    place('lamp', ix * TILE + 2.5, 0, HALF_H * TILE + 2.6, 180, TILE)
    place('lamp', ix * TILE + 2.5, 0, -HALF_H * TILE - 2.6, 0, TILE)
  }
  place('stop', HALF_W * TILE + 3, 0, HALF_H * TILE + 3, 225, TILE)
  place('stop', -HALF_W * TILE - 3, 0, -HALF_H * TILE - 3, 45, TILE)
  const parked: [ModelKey, number, number][] = [
    ['parkedA', -10, HALF_H * TILE + 4.2],
    ['parkedB', 10, -HALF_H * TILE - 4.2],
    ['parkedC', HALF_W * TILE + 4.2, -5],
    ['parkedD', -HALF_W * TILE - 4.2, 5],
  ]
  for (const [k, x, z] of parked) {
    place(k, x, 0, z, Math.abs(x) > Math.abs(z) ? 0 : 90)
    solids.push({ x, z, r: 1.3 })
  }

  // Xe của bé.
  const car = place('car', 0, 0, 0)
  const wheels = ['wheel-front-left', 'wheel-front-right', 'wheel-back-left', 'wheel-back-right']
    .map((n) => car.findByName(n) as GraphNode | null)
    .filter((n): n is GraphNode => !!n)
    .map((n) => ({ n, front: n.name.includes('front'), base: n.getLocalRotation().clone() }))
  const START = { x: 0, z: -HALF_H * TILE + 1.1, heading: Math.PI / 2 }
  const carState = { ...START, speed: 0, steer: 0, roll: 0, wheel: 0 }
  const resetCar = () => Object.assign(carState, { ...START, speed: 0, steer: 0 })

  // Thùng các-tông, cọc giao thông, rào chắn: đặt thành cụm trên đường.
  const props: Prop[] = []
  const conf = {
    box: { key: 'box' as const, scale: 1.25, half: 0.45, r: 0.5 },
    cone: { key: 'cone' as const, scale: 1.4, half: 0.42, r: 0.36 },
    barrier: { key: 'barrier' as const, scale: TILE * 0.9, half: 0.29, r: 0.5 },
  }
  const addProp = (kind: Kind, x: number, y: number, z: number, yaw = 0) => {
    const c = conf[kind]
    const pivot = new Entity()
    // Mô hình có gốc ở đáy; đặt lệch xuống để tâm khối là gốc của pivot (tâm xoay khi lộn vòng).
    place(c.key, 0, -c.half, 0, 0, c.scale, pivot)
    app.root.addChild(pivot)
    const home = new Vec3(x, y + c.half, z)
    const rot = new Quat().setFromEulerAngles(0, yaw, 0)
    props.push({ e: pivot, kind, r: c.r, half: c.half, home, homeYaw: yaw, pos: home.clone(), vel: new Vec3(), spin: new Vec3(), rot, hit: false, resting: true })
  }
  // Tháp thùng 3-2-1 chắn ngang đường ở hai cạnh dài, hàng cọc ở hai cạnh ngắn, rào chắn.
  const stack = (x: number, z: number) => {
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < 3 - row; i++) addProp('box', x, row * 0.9, z + (i - (2 - row) / 2) * 0.92)
  }
  stack(10, -HALF_H * TILE)
  stack(-10, HALF_H * TILE)
  for (let i = -2; i <= 2; i++) {
    addProp('cone', HALF_W * TILE + i * 0.9, 0, 3)
    addProp('cone', -HALF_W * TILE + i * 0.9, 0, -3)
  }
  for (let i = -1; i <= 1; i++) {
    addProp('barrier', -2 + i * 0.2, 0, -HALF_H * TILE + i * 1.4, 90)
    addProp('barrier', 2 + i * 0.2, 0, HALF_H * TILE + i * 1.4, 90)
  }

  let hits = 0
  const markHit = (p: Prop) => {
    if (p.hit) return
    p.hit = true
    hits++
    events.onHits(hits, props.length)
  }
  const resetProps = () => {
    for (const p of props) {
      p.pos.copy(p.home)
      p.vel.set(0, 0, 0)
      p.spin.set(0, 0, 0)
      p.rot.setFromEulerAngles(0, p.homeYaw, 0)
      p.hit = false
      p.resting = true
    }
    hits = 0
    events.onHits(0, props.length)
  }
  resetProps()

  // Điều khiển: giữ ngón tay → điểm đích trên mặt đất; hoặc phím.
  let touch: { x: number; y: number } | null = null
  const keyDown = new Set<string>()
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
    if (e.type === 'keydown') keyDown.add(k)
    else keyDown.delete(k)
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
  const camPos = new Vec3(START.x - 12, 8, START.z)
  const camLook = new Vec3(START.x, 0.8, START.z)
  const camWant = new Vec3()
  const lookWant = new Vec3()
  const tmpQ = new Quat()
  const tmpQ2 = new Quat()
  const tmpV = new Vec3()
  const tmpV2 = new Vec3()
  const restQ = new Quat()
  const upV = new Vec3()

  // Tư thế nằm yên: thùng, rào về góc 90° gần nhất; cọc đứng thẳng hoặc nằm nghiêng.
  const restRot = (p: Prop): Quat => {
    if (p.kind !== 'cone') {
      const e = p.rot.getEulerAngles()
      const snap = (v: number) => Math.round(v / 90) * 90
      return restQ.setFromEulerAngles(snap(e.x), snap(e.y), snap(e.z))
    }
    p.rot.transformVector(Vec3.UP, upV)
    const yaw = (Math.atan2(upV.x, upV.z) * 180) / Math.PI
    return upV.y > 0.55 ? restQ.setFromEulerAngles(0, yaw, 0) : restQ.setFromEulerAngles(90, yaw, 0)
  }
  const floorOf = (p: Prop) => {
    if (p.kind !== 'cone') return p.half
    p.rot.transformVector(Vec3.UP, upV)
    return upV.y > 0.55 ? p.half : 0.3
  }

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
        if (Math.abs(diff) > 2.3 && dist < 8) {
          // Đích ở sau lưng, gần: lùi lại.
          throttle = -0.6
          steerWant = -Math.sign(diff)
        } else {
          throttle = dist > 1.5 ? Math.min(1, dist / 5) : 0
          steerWant = Math.max(-1, Math.min(1, diff * 1.6))
        }
      }
    } else if (keyDown.size) {
      if (keyDown.has('arrowup') || keyDown.has('w')) throttle = 1
      if (keyDown.has('arrowdown') || keyDown.has('s')) throttle = -0.6
      if (keyDown.has('arrowleft') || keyDown.has('a')) steerWant = 1
      if (keyDown.has('arrowright') || keyDown.has('d')) steerWant = -1
    }
    c.steer += (steerWant - c.steer) * Math.min(1, dt * 8)
    if (throttle !== 0) c.speed += throttle * 14 * dt
    else c.speed *= Math.pow(0.25, dt)
    c.speed = Math.max(-MAX_SPEED * 0.5, Math.min(MAX_SPEED, c.speed))
    c.heading += c.steer * 2.0 * dt * Math.max(-1, Math.min(1, c.speed / 3))
    c.x += Math.sin(c.heading) * c.speed * dt
    c.z += Math.cos(c.heading) * c.speed * dt

    // Va nhà, cây, xe đỗ, mép thế giới: dội lại.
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

    // Thân xe nghiêng nhẹ khi rẽ; bánh lăn, bánh trước bẻ lái.
    c.roll += (-c.steer * Math.min(1, Math.abs(c.speed) / MAX_SPEED) * 5 - c.roll) * Math.min(1, dt * 6)
    car.setLocalPosition(c.x, 0, c.z)
    car.setLocalEulerAngles(0, (c.heading * 180) / Math.PI, c.roll)
    c.wheel = (c.wheel + ((c.speed * dt) / 0.3) * (180 / Math.PI)) % 360
    for (const w of wheels) {
      tmpQ.setFromEulerAngles(0, w.front ? c.steer * 28 : 0, 0)
      tmpQ2.setFromEulerAngles(c.wheel, 0, 0)
      tmpQ.mul(tmpQ2).mul(w.base)
      w.n.setLocalRotation(tmpQ)
    }
    engine.setSpeed(Math.min(1, Math.abs(c.speed) / MAX_SPEED))

    // Xe đụng đồ: đồ văng lên, lộn vòng.
    const fwdX = Math.sin(c.heading)
    const fwdZ = Math.cos(c.heading)
    for (const p of props) {
      const dx = p.pos.x - (c.x + fwdX * 0.7)
      const dz = p.pos.z - (c.z + fwdZ * 0.7)
      const d = Math.hypot(dx, dz)
      if (d < p.r + CAR_R && p.pos.y < 1.8 && Math.abs(c.speed) > 0.5) {
        const nx = dx / (d || 1)
        const nz = dz / (d || 1)
        const s = Math.abs(c.speed)
        p.vel.set(nx * (s * 0.8 + 1) + fwdX * c.speed * 0.6, 2.5 + s * 0.45, nz * (s * 0.8 + 1) + fwdZ * c.speed * 0.6)
        p.spin.set((Math.random() - 0.5) * s * 3, (Math.random() - 0.5) * s * 2, (Math.random() - 0.5) * s * 3)
        p.pos.x += nx * (p.r + CAR_R - d)
        p.pos.z += nz * (p.r + CAR_R - d)
        p.resting = false
        c.speed *= 0.9
        markHit(p)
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
        if (d >= min || d < 1e-4) continue
        tmpV.mulScalar(1 / d)
        tmpV2.copy(tmpV).mulScalar((min - d) / 2)
        a.pos.sub(tmpV2)
        b.pos.add(tmpV2)
        const rel = (b.vel.x - a.vel.x) * tmpV.x + (b.vel.y - a.vel.y) * tmpV.y + (b.vel.z - a.vel.z) * tmpV.z
        if (rel < 0) {
          tmpV2.copy(tmpV).mulScalar(-rel * 0.8)
          a.vel.sub(tmpV2)
          b.vel.add(tmpV2)
          a.resting = false
          b.resting = false
          markHit(a)
          markHit(b)
        }
      }

    for (const p of props) {
      // Thùng ở trên mất chỗ đỡ thì rơi xuống.
      if (p.resting && p.pos.y > p.half + 0.3) {
        const supported = props.some(
          (q) => q !== p && Math.abs(q.pos.y - (p.pos.y - 0.9)) < 0.3 && Math.hypot(q.pos.x - p.pos.x, q.pos.z - p.pos.z) < 0.8,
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
        const floor = floorOf(p)
        if (p.pos.y < floor) {
          p.pos.y = floor
          p.vel.y = p.vel.y < -1.5 ? -p.vel.y * 0.35 : 0
          p.vel.x *= 0.82
          p.vel.z *= 0.82
          p.spin.mulScalar(0.7)
        }
        p.spin.mulScalar(Math.pow(0.6, dt))
        // Gần như đứng yên trên mặt đất: xoay dần về tư thế nằm phẳng.
        if (Math.hypot(p.vel.x, p.vel.y, p.vel.z) < 0.6 && p.pos.y <= floor + 0.05) {
          p.rot.slerp(p.rot, restRot(p), Math.min(1, dt * 8))
          p.pos.y = floorOf(p)
          if (p.spin.length() < 0.2) p.resting = true
        }
      }
      if (Math.hypot(p.pos.x, p.pos.z) > WORLD_R + 8) {
        p.pos.copy(p.home)
        p.vel.set(0, 0, 0)
        p.rot.setFromEulerAngles(0, p.homeYaw, 0)
        p.resting = true
      }
      p.e.setLocalPosition(p.pos)
      p.e.setLocalRotation(p.rot)
    }

    // Camera đuổi theo: lùi xa hơn khi màn hình dọc.
    const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight)
    const back = aspect < 1 ? 12 : 10
    const up = aspect < 1 ? 8.5 : 6
    camWant.set(c.x - fwdX * back, up, c.z - fwdZ * back)
    lookWant.set(c.x + fwdX * 3, 0.8, c.z + fwdZ * 3)
    camPos.lerp(camPos, camWant, Math.min(1, dt * 3))
    camLook.lerp(camLook, lookWant, Math.min(1, dt * 5))
    camera.setLocalPosition(camPos)
    camera.lookAt(camLook)
    camera.camera!.fov = aspect < 1 ? 62 : 50
  })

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
