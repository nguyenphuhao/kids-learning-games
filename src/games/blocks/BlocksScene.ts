// Cảnh 3D của trò "Xếp gạch rơi 3D", vẽ bằng three.js. File này (cùng three.js) chỉ được tải khi mở trò.
//
// - Bảng chơi dựng đứng như một cái tủ kính: tấm nền phía sau có lưới ô mờ, hai cột hai bên, bệ ở dưới.
//   Camera nhìn chếch từ trên xuống một chút để thấy khối gạch nổi 3D và bóng đổ lên tấm nền.
// - Gạch là khối vuông bo góc, nhựa bóng màu kẹo, mỗi ô có khuôn mặt cười nhỏ.
// - Viên đang rơi trượt mượt giữa các ô; bóng mờ cho biết chỗ viên gạch sẽ rơi tới.
// - Đầy hàng: các ô của hàng phồng lên rồi teo lại, bắn ra mảnh vụn nhiều màu.
// Luật chơi do React giữ (BlocksGame.tsx, blocks.ts); cảnh chỉ vẽ theo trạng thái được đưa vào.

import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { COLS, ROWS, type Board, type Piece } from './blocks'

export type Insets = { top: number; bottom: number }

export type BlocksHandle = {
  /** Vẽ bảng, viên đang rơi và chỗ nó sẽ rơi tới (null: không có viên nào). */
  setState: (board: Board, piece: Piece | null, ghost: Piece | null) => void
  /** Hiệu ứng đầy hàng (gọi trước khi bỏ các hàng khỏi bảng). */
  flashRows: (rows: number[]) => void
  /** Bé đang chạm giữ viên gạch đang rơi. */
  setHeld: (on: boolean) => void
  /** Viên gạch vừa chạm đáy: nảy nhẹ. */
  setInsets: (insets: Insets) => void
  /** Điểm trên màn hình (clientX, clientY) ứng với toạ độ ô nào trên bảng (số lẻ; tâm ô là số nguyên). */
  toBoard: (clientX: number, clientY: number) => { x: number; y: number } | null
  destroy: () => void
}

/** Ô gạch to đúng một ô lưới để các ô của một viên dính sát nhau. */
const BLOCK = 1
const FLASH_MS = 420
const SPARKS = 72

/** Khuôn mặt cười vẽ lên canvas: hai mắt, má hồng, miệng cười. Nền trong suốt. */
function faceTexture(): THREE.Texture {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  g.fillStyle = 'rgba(40, 20, 50, 0.85)'
  for (const x of [44, 84]) {
    g.beginPath()
    g.ellipse(x, 56, 8, 11, 0, 0, Math.PI * 2)
    g.fill()
  }
  g.fillStyle = 'rgba(255, 255, 255, 0.95)'
  for (const x of [46, 86]) {
    g.beginPath()
    g.arc(x, 52, 3.2, 0, Math.PI * 2)
    g.fill()
  }
  g.fillStyle = 'rgba(255, 110, 140, 0.45)'
  for (const x of [30, 98]) {
    g.beginPath()
    g.ellipse(x, 76, 9, 6, 0, 0, Math.PI * 2)
    g.fill()
  }
  g.strokeStyle = 'rgba(40, 20, 50, 0.85)'
  g.lineWidth = 6
  g.lineCap = 'round'
  g.beginPath()
  g.arc(64, 74, 14, 0.15 * Math.PI, 0.85 * Math.PI)
  g.stroke()
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

/** Lưới ô mờ trên tấm nền phía sau. */
function gridTexture(): THREE.Texture {
  const px = 64
  const c = document.createElement('canvas')
  c.width = COLS * px
  c.height = ROWS * px
  const g = c.getContext('2d')!
  const grad = g.createLinearGradient(0, 0, 0, c.height)
  grad.addColorStop(0, '#f3ecff')
  grad.addColorStop(1, '#e0f2ff')
  g.fillStyle = grad
  g.fillRect(0, 0, c.width, c.height)
  g.fillStyle = 'rgba(120, 110, 200, 0.10)'
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++) if ((x + y) % 2 === 0) g.fillRect(x * px, y * px, px, px)
  g.strokeStyle = 'rgba(120, 110, 200, 0.22)'
  g.lineWidth = 2
  for (let x = 0; x <= COLS; x++) {
    g.beginPath()
    g.moveTo(x * px, 0)
    g.lineTo(x * px, c.height)
    g.stroke()
  }
  for (let y = 0; y <= ROWS; y++) {
    g.beginPath()
    g.moveTo(0, y * px)
    g.lineTo(c.width, y * px)
    g.stroke()
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

/** Dựng cảnh và biên dịch shader trước (bước "dựng cảnh" của màn hình tải). */
export async function createBlocksScene(host: HTMLElement, canvas: HTMLCanvasElement): Promise<BlocksHandle> {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.toneMappingExposure = 1
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap

  const scene = new THREE.Scene()
  const pmrem = new THREE.PMREMGenerator(renderer)
  const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  scene.environment = envTexture
  scene.environmentIntensity = 0.5

  const camera = new THREE.PerspectiveCamera(32, 1, 0.5, 200)

  // Ánh sáng: nắng chếch từ trên bên trái để gạch đổ bóng lên tấm nền phía sau.
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb8c6ff, 0.45))
  const sun = new THREE.DirectionalLight(0xffffff, 1.8)
  sun.position.set(COLS / 2 - 6, ROWS + 6, 10)
  sun.target.position.set(COLS / 2, ROWS / 2, 0)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.camera.left = -12
  sun.shadow.camera.right = 12
  sun.shadow.camera.top = 14
  sun.shadow.camera.bottom = -14
  sun.shadow.camera.near = 1
  sun.shadow.camera.far = 50
  sun.shadow.bias = -0.0008
  sun.shadow.radius = 4
  scene.add(sun, sun.target)

  // Gốc toạ độ: tâm ô (0, 0) ở (0, 0, 0); ô (x, y) ở (x, y, 0).
  const geometries: THREE.BufferGeometry[] = []
  const materials: THREE.Material[] = []
  const textures: THREE.Texture[] = [envTexture]
  const keep = <T extends THREE.BufferGeometry>(g: T) => (geometries.push(g), g)
  const keepMat = <T extends THREE.Material>(m: T) => (materials.push(m), m)
  const keepTex = <T extends THREE.Texture>(t: T) => (textures.push(t), t)

  // ---------- Khung bảng ----------
  const frameMat = keepMat(new THREE.MeshStandardMaterial({ color: 0x7c6cf0, roughness: 0.35, metalness: 0.05 }))
  const back = new THREE.Mesh(
    keep(new THREE.PlaneGeometry(COLS, ROWS)),
    keepMat(new THREE.MeshStandardMaterial({ map: keepTex(gridTexture()), roughness: 0.85 })),
  )
  back.position.set(COLS / 2 - 0.5, ROWS / 2 - 0.5, -0.5)
  back.receiveShadow = true
  scene.add(back)

  const backBoard = new THREE.Mesh(keep(new RoundedBoxGeometry(COLS + 1.2, ROWS + 1.4, 0.4, 3, 0.18)), frameMat)
  backBoard.position.set(COLS / 2 - 0.5, ROWS / 2 - 0.4, -0.72)
  backBoard.receiveShadow = true
  scene.add(backBoard)

  const postGeo = keep(new RoundedBoxGeometry(0.5, ROWS + 0.6, 1.3, 3, 0.2))
  for (const x of [-0.85, COLS - 0.15]) {
    const post = new THREE.Mesh(postGeo, frameMat)
    post.position.set(x, ROWS / 2 - 0.3, -0.05)
    post.castShadow = post.receiveShadow = true
    scene.add(post)
  }
  const base = new THREE.Mesh(
    keep(new RoundedBoxGeometry(COLS + 1.8, 0.6, 1.8, 3, 0.25)),
    keepMat(new THREE.MeshStandardMaterial({ color: 0xff9ec4, roughness: 0.4 })),
  )
  base.position.set(COLS / 2 - 0.5, -0.85, 0)
  base.castShadow = base.receiveShadow = true
  scene.add(base)

  // ---------- Gạch ----------
  const blockGeo = keep(new RoundedBoxGeometry(BLOCK, BLOCK, BLOCK, 3, 0.07))
  const blockMat = keepMat(new THREE.MeshStandardMaterial({ roughness: 0.22, metalness: 0.0 }))
  const faceGeo = keep(new THREE.PlaneGeometry(0.62, 0.62))
  const faceMat = keepMat(
    new THREE.MeshBasicMaterial({ map: keepTex(faceTexture()), transparent: true, depthWrite: false }),
  )
  const FACE_Z = BLOCK / 2 + 0.005

  const settled = new THREE.InstancedMesh(blockGeo, blockMat, COLS * ROWS)
  settled.castShadow = settled.receiveShadow = true
  settled.count = 0
  settled.frustumCulled = false
  const settledFaces = new THREE.InstancedMesh(faceGeo, faceMat, COLS * ROWS)
  settledFaces.count = 0
  settledFaces.frustumCulled = false
  scene.add(settled, settledFaces)

  // Viên đang rơi: một nhóm có tối đa 4 ô, cả nhóm trượt mượt tới vị trí mới.
  const active = new THREE.Group()
  const activeMat = keepMat(new THREE.MeshStandardMaterial({ roughness: 0.22, emissive: 0xffffff, emissiveIntensity: 0.06 }))
  const activeBlocks = Array.from({ length: 4 }, () => {
    const m = new THREE.Mesh(blockGeo, activeMat)
    m.castShadow = m.receiveShadow = true
    const face = new THREE.Mesh(faceGeo, faceMat)
    face.position.z = FACE_Z
    m.add(face)
    active.add(m)
    return m
  })
  scene.add(active)

  // Bóng mờ: chỗ viên gạch sẽ rơi tới.
  const ghostMat = keepMat(new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.28, roughness: 0.6, depthWrite: false }))
  const ghost = new THREE.Group()
  const ghostBlocks = Array.from({ length: 4 }, () => {
    const m = new THREE.Mesh(blockGeo, ghostMat)
    ghost.add(m)
    return m
  })
  scene.add(ghost)

  // Mảnh vụn khi đầy hàng.
  const sparkGeo = keep(new THREE.BoxGeometry(0.22, 0.22, 0.22))
  const sparkMat = keepMat(new THREE.MeshStandardMaterial({ roughness: 0.3 }))
  const sparks = new THREE.InstancedMesh(sparkGeo, sparkMat, SPARKS)
  sparks.count = 0
  sparks.frustumCulled = false
  scene.add(sparks)
  type Spark = { p: THREE.Vector3; v: THREE.Vector3; r: THREE.Euler; w: THREE.Vector3; life: number; color: THREE.Color }
  let sparkList: Spark[] = []

  // ---------- Trạng thái vẽ ----------
  let board: Board = Array.from({ length: ROWS }, () => Array<string | null>(COLS).fill(null))
  let pieceId = -1
  const target = new THREE.Vector2()
  let flash: { rows: number[]; start: number } | null = null
  let held = false

  const dummy = new THREE.Object3D()
  const color = new THREE.Color()

  const writeBoard = (now: number) => {
    let n = 0
    const t = flash ? Math.min(1, (now - flash.start) / FLASH_MS) : 0
    for (let y = 0; y < ROWS; y++) {
      const flashing = flash?.rows.includes(y)
      // Phồng lên rồi teo lại.
      const s = flashing ? (t < 0.35 ? 1 + 0.25 * (t / 0.35) : 1.25 * (1 - (t - 0.35) / 0.65)) : 1
      if (s <= 0.01) continue
      for (let x = 0; x < COLS; x++) {
        const c = board[y][x]
        if (!c) continue
        dummy.position.set(x, y, 0)
        dummy.rotation.set(0, 0, 0)
        dummy.scale.setScalar(s)
        dummy.updateMatrix()
        settled.setMatrixAt(n, dummy.matrix)
        color.set(c)
        if (flashing) color.lerp(new THREE.Color(0xffffff), Math.min(1, t * 2) * 0.6)
        settled.setColorAt(n, color)
        dummy.position.z = FACE_Z * s
        dummy.updateMatrix()
        settledFaces.setMatrixAt(n, dummy.matrix)
        n++
      }
    }
    settled.count = n
    settledFaces.count = n
    settled.instanceMatrix.needsUpdate = true
    settledFaces.instanceMatrix.needsUpdate = true
    if (settled.instanceColor) settled.instanceColor.needsUpdate = true
  }

  const setPieceCells = (blocks: THREE.Mesh[], p: Piece | null) => {
    blocks.forEach((m, i) => {
      const c = p?.cells[i]
      m.visible = !!c
      if (c) m.position.set(c[0], c[1], 0)
    })
  }

  // ---------- Camera vừa khung, chừa chỗ cho các nút trên và dưới ----------
  let insets: Insets = { top: 0, bottom: 0 }
  let width = 1
  let height = 1
  const center = new THREE.Vector3(COLS / 2 - 0.5, ROWS / 2 - 0.6, 0)
  const tilt = THREE.MathUtils.degToRad(5)
  const fitCamera = () => {
    const usableH = Math.max(120, height - insets.top - insets.bottom)
    const aspect = width / height
    camera.aspect = aspect
    const halfV = THREE.MathUtils.degToRad(camera.fov / 2)
    // Kích thước khung cần thấy (cả cột hai bên, bệ dưới), lề rất nhỏ để khung gần đầy màn hình.
    const needH = (ROWS + 1.9) * (height / usableH)
    const needW = COLS + 1.9
    const distH = needH / 2 / Math.tan(halfV)
    const distW = needW / 2 / (Math.tan(halfV) * aspect)
    const dist = Math.max(distH, distW)
    camera.position.set(center.x, center.y + Math.sin(tilt) * dist, Math.cos(tilt) * dist)
    camera.lookAt(center)
    camera.setViewOffset(width, height, 0, -(insets.top - insets.bottom) / 2, width, height)
    camera.updateProjectionMatrix()
  }

  const resize = () => {
    width = Math.max(1, host.clientWidth)
    height = Math.max(1, host.clientHeight)
    renderer.setSize(width, height, false)
    fitCamera()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  resize()

  // Biên dịch shader trước để viên gạch đầu tiên không làm giật hình.
  // Lúc này các khối còn ẩn; bật tạm để shader của chúng cũng được biên dịch.
  settled.count = 1
  sparks.count = 1
  try {
    await renderer.compileAsync(scene, camera)
  } finally {
    settled.count = 0
    sparks.count = 0
    active.visible = false
    ghost.visible = false
  }

  // ---------- Vòng vẽ ----------
  let last = performance.now()
  let raf = 0
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop)
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now

    // Viên đang rơi trượt tới ô mới (nhanh để vẫn thấy bám ô).
    const k = 1 - Math.exp(-dt * 22)
    active.position.x += (target.x - active.position.x) * k
    active.position.y += (target.y - active.position.y) * k
    // Bé đang giữ viên gạch: phóng nhẹ, sáng lên một chút.
    const s = active.scale.x + ((held ? 1.06 : 1) - active.scale.x) * k
    active.scale.set(s, s, s)
    activeMat.emissiveIntensity = held ? 0.16 : 0.06

    if (flash) {
      writeBoard(now)
      if (now - flash.start > FLASH_MS) flash = null
    }

    if (sparkList.length) {
      sparkList = sparkList.filter((s) => (s.life -= dt) > 0)
      sparkList.forEach((s, i) => {
        s.v.y -= 14 * dt
        s.p.addScaledVector(s.v, dt)
        s.r.x += s.w.x * dt
        s.r.y += s.w.y * dt
        dummy.position.copy(s.p)
        dummy.rotation.copy(s.r)
        dummy.scale.setScalar(Math.min(1, s.life * 2.5))
        dummy.updateMatrix()
        sparks.setMatrixAt(i, dummy.matrix)
        sparks.setColorAt(i, s.color)
      })
      sparks.count = sparkList.length
      sparks.instanceMatrix.needsUpdate = true
      if (sparks.instanceColor) sparks.instanceColor.needsUpdate = true
    } else sparks.count = 0

    renderer.render(scene, camera)
  }
  raf = requestAnimationFrame(loop)

  // Chạm vào bảng: tia từ camera cắt mặt phẳng chứa tâm các ô (z = 0).
  const raycaster = new THREE.Raycaster()
  const ndc = new THREE.Vector2()
  const boardPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0)
  const hit = new THREE.Vector3()

  return {
    setState(nextBoard, piece, ghostPiece) {
      board = nextBoard
      writeBoard(performance.now())
      active.visible = !!piece
      if (piece) {
        activeMat.color.set(piece.color)
        setPieceCells(activeBlocks, piece)
        target.set(piece.x, piece.y)
        if (piece.id !== pieceId) {
          pieceId = piece.id
          active.position.set(piece.x, piece.y + 0.6, 0)
        }
      }
      // Bóng mờ chỉ hiện khi viên gạch còn ở cao hơn chỗ rơi tới.
      ghost.visible = !!ghostPiece && !!piece && ghostPiece.y < piece.y
      if (ghostPiece && ghost.visible) {
        ghostMat.color.set(ghostPiece.color)
        setPieceCells(ghostBlocks, ghostPiece)
        ghost.position.set(ghostPiece.x, ghostPiece.y, 0)
      }
    },
    flashRows(rows) {
      flash = { rows, start: performance.now() }
      for (const y of rows)
        for (let x = 0; x < COLS; x++) {
          const c = board[y][x]
          if (!c) continue
          for (let j = 0; j < 2 && sparkList.length < SPARKS; j++)
            sparkList.push({
              p: new THREE.Vector3(x, y, 0.3),
              v: new THREE.Vector3((Math.random() - 0.5) * 6, 3 + Math.random() * 5, 2 + Math.random() * 3),
              r: new THREE.Euler(Math.random() * 3, Math.random() * 3, 0),
              w: new THREE.Vector3((Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12, 0),
              life: 0.8 + Math.random() * 0.4,
              color: new THREE.Color(c),
            })
        }
    },
    setHeld(on) {
      held = on
    },
    setInsets(next) {
      insets = next
      fitCamera()
    },
    toBoard(clientX, clientY) {
      const box = canvas.getBoundingClientRect()
      ndc.set(((clientX - box.left) / box.width) * 2 - 1, -((clientY - box.top) / box.height) * 2 + 1)
      raycaster.setFromCamera(ndc, camera)
      return raycaster.ray.intersectPlane(boardPlane, hit) ? { x: hit.x, y: hit.y } : null
    },
    destroy() {
      cancelAnimationFrame(raf)
      observer.disconnect()
      geometries.forEach((g) => g.dispose())
      materials.forEach((m) => m.dispose())
      textures.forEach((t) => t.dispose())
      settled.dispose()
      settledFaces.dispose()
      sparks.dispose()
      pmrem.dispose()
      renderer.dispose()
    },
  }
}
