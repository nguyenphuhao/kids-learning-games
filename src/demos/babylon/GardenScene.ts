// Cảnh khu vườn dựng bằng Babylon.js, vật lý Havok. Chỉ được tải khi mở /#demo-babylon.
//   - Bầu trời và ánh sáng lấy từ ảnh 360° chụp trời thật (Poly Haven, CC0): ảnh HDR làm nguồn sáng
//     và phản chiếu (IBL), ảnh JPG làm nền.
//   - Mặt cỏ, khối gỗ dùng chất liệu PBR (màu, pháp tuyến, độ nhám, che sáng) từ Poly Haven (CC0).
//   - Chạm màn hình: ném một quả bóng bay theo đường cong tới chỗ chạm; bóng nảy, lăn, xô đổ tháp gỗ.
//   - Kéo: xoay camera trong một góc giới hạn.

import HavokPhysics from '@babylonjs/havok'
import havokWasmUrl from '@babylonjs/havok/lib/esm/HavokPhysics.wasm?url'
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import { Engine } from '@babylonjs/core/Engines/engine'
import { PhotoDome } from '@babylonjs/core/Helpers/photoDome'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent'
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration'
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { HDRCubeTexture } from '@babylonjs/core/Materials/Textures/hdrCubeTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder'
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import { PhysicsShapeType } from '@babylonjs/core/Physics/v2/IPhysicsEnginePlugin'
import { PhysicsAggregate } from '@babylonjs/core/Physics/v2/physicsAggregate'
import '@babylonjs/core/Physics/joinedPhysicsEngineComponent'
// Các phần Babylon cần nạp trước (side effect) khi import từng file: tia chạm, vật liệu mặc định.
import '@babylonjs/core/Culling/ray'
import '@babylonjs/core/Materials/standardMaterial'
import { HavokPlugin } from '@babylonjs/core/Physics/v2/Plugins/havokPlugin'
import { DefaultRenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline'
import { Scene } from '@babylonjs/core/scene'
import { sfxBoing, sfxPop } from '../../audio/sfx'

const ASSETS = '/assets/demo-babylon'
const GRAVITY = new Vector3(0, -9.81, 0)
const BLOCK = 0.62
const MAX_BALLS = 12
const BALL_R = 0.24

export type GardenHandle = {
  /** Xếp lại tháp gỗ, dọn hết bóng. */
  reset: () => void
  destroy: () => void
}

export type GardenEvents = {
  /** Số khối đã đổ / tổng số khối. */
  onKnocked: (down: number, total: number) => void
}

type Block = { agg: PhysicsAggregate; home: Vector3 }

export async function createGarden(canvas: HTMLCanvasElement, events: GardenEvents): Promise<GardenHandle> {
  const engine = new Engine(canvas, true, { stencil: false, preserveDrawingBuffer: false }, false)
  // Nét trên màn hình sắc nét nhưng không quá nặng: tối đa 2 điểm ảnh thật cho mỗi điểm CSS.
  engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, 2))

  const scene = new Scene(engine)
  scene.clearColor = new Color4(0.75, 0.85, 0.95, 1)

  // Vật lý Havok (file wasm tải riêng).
  const havok = await HavokPhysics({ locateFile: () => havokWasmUrl })
  scene.enablePhysics(GRAVITY, new HavokPlugin(true, havok))

  // Ánh sáng ảnh trời thật (IBL) và màu kiểu phim (ACES).
  scene.environmentTexture = new HDRCubeTexture(`${ASSETS}/sky.hdr`, scene, 128, false, true, false, true)
  scene.environmentIntensity = 0.8
  const ip = scene.imageProcessingConfiguration
  ip.toneMappingEnabled = true
  ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES
  ip.exposure = 1.1
  ip.contrast = 1.15

  const dome = new PhotoDome('sky', `${ASSETS}/sky.jpg`, { resolution: 32, size: 400 }, scene)
  dome.mesh.applyFog = false
  dome.mesh.isPickable = false

  // Sương nhẹ ở xa để mép cỏ hoà vào chân trời.
  scene.fogMode = Scene.FOGMODE_EXP2
  scene.fogDensity = 0.006
  scene.fogColor = new Color3(0.8, 0.86, 0.93)

  // Camera nhìn xuống bãi cỏ, kéo để xoay trong góc giới hạn.
  const camera = new ArcRotateCamera('cam', -Math.PI / 2, 1.25, 10, new Vector3(0, 0.9, 0), scene)
  camera.lowerBetaLimit = 0.95
  camera.upperBetaLimit = 1.42
  camera.lowerAlphaLimit = -Math.PI / 2 - 0.7
  camera.upperAlphaLimit = -Math.PI / 2 + 0.7
  camera.lowerRadiusLimit = 7
  camera.upperRadiusLimit = 15
  camera.panningSensibility = 0
  camera.angularSensibilityX = 2500
  camera.angularSensibilityY = 2500
  camera.pinchPrecision = 60
  camera.wheelPrecision = 40
  camera.minZ = 0.1
  camera.attachControl(canvas, true)
  const fitFov = () => {
    // Màn hình dọc: mở rộng góc nhìn để thấy đủ tháp gỗ.
    const aspect = engine.getRenderWidth() / engine.getRenderHeight()
    camera.fov = aspect < 1 ? Math.min(1.25, 0.8 / Math.max(aspect, 0.45)) : 0.8
  }
  fitFov()

  // Mặt trời: bóng đổ mềm.
  const sun = new DirectionalLight('sun', new Vector3(-0.45, -1, 0.55).normalize(), scene)
  sun.position = new Vector3(9, 20, -11)
  sun.intensity = 4
  sun.diffuse = new Color3(1, 0.96, 0.88)
  const shadows = new ShadowGenerator(2048, sun)
  shadows.usePercentageCloserFiltering = true
  shadows.filteringQuality = ShadowGenerator.QUALITY_MEDIUM
  shadows.bias = 0.002
  shadows.normalBias = 0.02
  sun.shadowMinZ = 1
  sun.shadowMaxZ = 45

  // Hậu kỳ nhẹ: khử răng cưa, chút loá sáng.
  const pipeline = new DefaultRenderingPipeline('fx', true, scene, [camera])
  pipeline.fxaaEnabled = true
  pipeline.bloomEnabled = true
  pipeline.bloomThreshold = 0.85
  pipeline.bloomWeight = 0.25
  pipeline.samples = engine.getCaps().maxMSAASamples > 1 ? 4 : 1

  // Mặt cỏ.
  const pbrTex = (name: string, tile: number) => {
    const load = (part: string) => {
      const t = new Texture(`${ASSETS}/${name}-${part}.jpg`, scene)
      t.uScale = tile
      t.vScale = tile
      return t
    }
    return { color: load('color'), normal: load('normal'), arm: load('arm') }
  }
  const grass = new PBRMaterial('grass', scene)
  const g = pbrTex('grass', 70)
  grass.albedoTexture = g.color
  grass.bumpTexture = g.normal
  grass.metallicTexture = g.arm
  grass.useAmbientOcclusionFromMetallicTextureRed = true
  grass.useRoughnessFromMetallicTextureGreen = true
  grass.useMetallnessFromMetallicTextureBlue = true
  grass.metallic = 1
  grass.roughness = 1
  grass.albedoColor = new Color3(1, 1.05, 0.9)
  const ground = CreateGround('ground', { width: 400, height: 400, subdivisions: 2 }, scene)
  ground.material = grass
  ground.receiveShadows = true
  new PhysicsAggregate(ground, PhysicsShapeType.BOX, { mass: 0, friction: 0.9, restitution: 0.45 }, scene)

  // Gỗ sơn màu cho khối: cùng vân gỗ, nhuộm bốn màu.
  const w = pbrTex('wood', 1)
  const woodTints = [new Color3(1, 1, 1), new Color3(0.95, 0.3, 0.28), new Color3(0.3, 0.55, 0.95), new Color3(1, 0.78, 0.2)]
  const woodMats = woodTints.map((tint, i) => {
    const m = new PBRMaterial(`wood${i}`, scene)
    m.albedoTexture = w.color
    m.bumpTexture = w.normal
    m.metallicTexture = w.arm
    m.useAmbientOcclusionFromMetallicTextureRed = true
    m.useRoughnessFromMetallicTextureGreen = true
    m.useMetallnessFromMetallicTextureBlue = true
    m.metallic = 1
    m.roughness = 0.9
    m.albedoColor = tint
    // Lớp sơn bóng nhẹ.
    m.clearCoat.isEnabled = true
    m.clearCoat.intensity = 0.4
    m.clearCoat.roughness = 0.35
    return m
  })

  // Tháp gỗ: hai kim tự tháp khối 4-3-2-1.
  let blocks: Block[] = []
  const buildTower = () => {
    blocks.forEach((b) => {
      b.agg.dispose()
      b.agg.transformNode.dispose()
    })
    blocks = []
    let n = 0
    for (const cx of [-1.7, 1.7]) {
      for (let row = 0; row < 4; row++) {
        const count = 4 - row
        for (let i = 0; i < count; i++) {
          const x = cx + (i - (count - 1) / 2) * (BLOCK * 1.02)
          const y = BLOCK / 2 + row * BLOCK * 1.001
          const box = CreateBox(`b${n}`, { size: BLOCK }, scene)
          box.position.set(x, y, 0)
          box.material = woodMats[n % woodMats.length]
          shadows.addShadowCaster(box)
          box.receiveShadows = true
          const agg = new PhysicsAggregate(box, PhysicsShapeType.BOX, { mass: 0.35, friction: 0.7, restitution: 0.15 }, scene)
          agg.body.setCollisionCallbackEnabled(true)
          agg.body.getCollisionObservable().add((ev) => {
            if (ev.impulse > 0.6) knock()
          })
          blocks.push({ agg, home: box.position.clone() })
          n++
        }
      }
    }
  }

  // Tiếng gỗ va (giới hạn nhịp để không ồn).
  let lastKnock = 0
  const knock = () => {
    const now = performance.now()
    if (now - lastKnock < 90) return
    lastKnock = now
    sfxPop()
  }

  // Bóng bãi biển: sọc sáu màu, lớp nhựa bóng (clear coat).
  const ballTex = new DynamicTexture('ballTex', { width: 512, height: 256 }, scene, true)
  {
    const ctx = ballTex.getContext() as CanvasRenderingContext2D
    const cols = ['#e53935', '#ffffff', '#1e88e5', '#ffffff', '#fdd835', '#ffffff']
    cols.forEach((c, i) => {
      ctx.fillStyle = c
      ctx.fillRect((i * 512) / cols.length, 0, 512 / cols.length + 1, 256)
    })
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, 512, 22)
    ctx.fillRect(0, 234, 512, 22)
    ballTex.update()
  }
  const ballMat = new PBRMaterial('ball', scene)
  ballMat.albedoTexture = ballTex
  ballMat.metallic = 0
  ballMat.roughness = 0.45
  ballMat.clearCoat.isEnabled = true
  ballMat.clearCoat.intensity = 1
  ballMat.clearCoat.roughness = 0.08

  const balls: { mesh: Mesh; agg: PhysicsAggregate; lastSound: number }[] = []
  const throwBall = (target: Vector3) => {
    if (balls.length >= MAX_BALLS) {
      const old = balls.shift()!
      old.agg.dispose()
      old.mesh.dispose()
    }
    // Bóng xuất phát ngay dưới camera, hơi về phía trước.
    const forward = camera.getForwardRay(1).direction
    const start = camera.position.add(forward.scale(1.2)).add(new Vector3(0, -0.6, 0))
    const mesh = CreateSphere('ball', { diameter: BALL_R * 2, segments: 24 }, scene)
    mesh.position.copyFrom(start)
    mesh.material = ballMat
    mesh.isPickable = false
    shadows.addShadowCaster(mesh)
    const agg = new PhysicsAggregate(mesh, PhysicsShapeType.SPHERE, { mass: 0.45, friction: 0.6, restitution: 0.72 }, scene)
    // Vận tốc ném để rơi đúng chỗ chạm sau thời gian bay t (công thức ném xiên).
    const dist = Vector3.Distance(start, target)
    const t = Math.min(1.1, Math.max(0.45, dist / 11))
    const vel = target.subtract(start).scale(1 / t).subtract(GRAVITY.scale(0.5 * t))
    agg.body.setLinearVelocity(vel)
    agg.body.setAngularVelocity(new Vector3(Math.random() * 6 - 3, Math.random() * 6 - 3, Math.random() * 6 - 3))
    agg.body.setLinearDamping(0.05)
    agg.body.setAngularDamping(0.4)
    const ball = { mesh, agg, lastSound: 0 }
    agg.body.setCollisionCallbackEnabled(true)
    agg.body.getCollisionObservable().add((ev) => {
      const now = performance.now()
      if (ev.impulse > 1.2 && now - ball.lastSound > 160) {
        ball.lastSound = now
        sfxBoing()
      }
    })
    balls.push(ball)
  }

  // Chạm (không kéo) thì ném bóng tới điểm chạm trên cỏ / khối gỗ.
  let down: { x: number; y: number; t: number } | null = null
  const onDown = (e: PointerEvent) => {
    down = { x: e.clientX, y: e.clientY, t: performance.now() }
  }
  const onUp = (e: PointerEvent) => {
    if (!down) return
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y)
    const quick = performance.now() - down.t < 450
    down = null
    if (moved > 10 || !quick) return
    const rect = canvas.getBoundingClientRect()
    const pick = scene.pick(e.clientX - rect.left, e.clientY - rect.top, (m) => m === ground || m.name.startsWith('b'))
    let target: Vector3
    if (pick?.hit && pick.pickedPoint) {
      target = pick.pickedPoint.clone()
      if (pick.pickedMesh === ground) target.y += BALL_R
    } else {
      const ray = scene.createPickingRay(e.clientX - rect.left, e.clientY - rect.top, null, camera)
      target = ray.origin.add(ray.direction.scale(14))
    }
    throwBall(target)
  }
  canvas.addEventListener('pointerdown', onDown)
  canvas.addEventListener('pointerup', onUp)

  // Đếm khối đã đổ: rời chỗ cũ hơn nửa khối hoặc nghiêng nhiều.
  let lastDown = -1
  scene.onAfterRenderObservable.add(() => {
    let fallen = 0
    for (const b of blocks) {
      const m = b.agg.transformNode
      const q = m.rotationQuaternion
      const tilt = q ? Math.abs(q.x) + Math.abs(q.z) : 0
      if (Vector3.Distance(m.position, b.home) > BLOCK * 0.5 || tilt > 0.25) fallen++
    }
    if (fallen !== lastDown) {
      lastDown = fallen
      events.onKnocked(fallen, blocks.length)
    }
    // Dọn bóng lăn ra quá xa.
    for (let i = balls.length - 1; i >= 0; i--) {
      if (balls[i].mesh.position.length() > 38 || balls[i].mesh.position.y < -5) {
        balls[i].agg.dispose()
        balls[i].mesh.dispose()
        balls.splice(i, 1)
      }
    }
  })

  buildTower()
  await scene.whenReadyAsync()

  engine.runRenderLoop(() => scene.render())
  const onResize = () => {
    engine.resize()
    fitFov()
  }
  window.addEventListener('resize', onResize)

  return {
    reset: () => {
      balls.splice(0).forEach((b) => {
        b.agg.dispose()
        b.mesh.dispose()
      })
      buildTower()
      lastDown = -1
    },
    destroy: () => {
      window.removeEventListener('resize', onResize)
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointerup', onUp)
      engine.stopRenderLoop()
      scene.dispose()
      engine.dispose()
    },
  }
}
