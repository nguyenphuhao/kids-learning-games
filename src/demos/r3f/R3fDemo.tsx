// Màn demo React Three Fiber (không phải trò chơi trong danh sách): mở bằng /#demo-r3f.
// Một hành tinh nhỏ xoay được, trên đó có bạn Bông (nhân vật ghép từ hình khối).
//   - Kéo để xoay hành tinh.
//   - Chạm bạn Bông: bạn nhún, nhảy xoay một vòng, bắn pháo giấy, kêu "boing".
//   - Chạm chỗ khác trên hành tinh: mọc một bông hoa ở đó, kêu "bụp".
// Giao diện theo AGENTS.md: vùng chơi phủ cả màn hình, nút và thẻ kính mờ nổi phía trên.

import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { sfxBoing, sfxPop } from '../../audio/sfx'
import './r3f-demo.css'

const PLANET_R = 2
const FLOWER_COLORS = ['#ff6b9d', '#ffd23f', '#a46bff', '#ff8a3d', '#4fc3f7']

type Flower = { id: number; pos: THREE.Vector3; normal: THREE.Vector3; color: string; born: number }

export function R3fDemo() {
  const [flowers, setFlowers] = useState<Flower[]>([])
  const [hugs, setHugs] = useState(0)
  const nextId = useRef(0)

  const plant = (point: THREE.Vector3, normal: THREE.Vector3) => {
    sfxPop()
    const color = FLOWER_COLORS[nextId.current % FLOWER_COLORS.length]
    setFlowers((list) => [...list.slice(-40), { id: nextId.current++, pos: point, normal, color, born: performance.now() }])
  }

  return (
    <div className="r3f-demo">
      <Canvas shadows="percentage" dpr={[1, 2]} camera={{ position: [0, 1.2, 7], fov: 45 }}>
        <FitCamera />
        <Sky />
        <ambientLight intensity={0.9} />
        <hemisphereLight args={['#ffffff', '#7bc67b', 0.8]} />
        <directionalLight
          position={[4, 6, 5]}
          intensity={2}
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-camera-left={-4}
          shadow-camera-right={4}
          shadow-camera-top={4}
          shadow-camera-bottom={-4}
        />
        <Planet flowers={flowers} onPlant={plant} onHug={() => setHugs((n) => n + 1)} />
        <Clouds />
      </Canvas>

      <div className="r3f-ui">
        <div className="r3f-row">
          <button type="button" className="glass r3f-btn" onClick={() => (location.href = '/')} aria-label="Quay lại">
            ←
          </button>
          <div className="glass r3f-card r3f-title">Demo React Three Fiber</div>
        </div>
        <div className="glass r3f-card r3f-prompt">Chạm vào bạn Bông, hoặc chạm hành tinh để trồng hoa!</div>
        <div className="r3f-stats">
          <div className="glass r3f-card">🌸 {flowers.length}</div>
          <div className="glass r3f-card">💛 {hugs}</div>
        </div>
      </div>
    </div>
  )
}

/** Lùi camera đủ xa để cả hành tinh (kể cả cây và bạn Bông) nằm gọn trong màn hình, dọc hay ngang đều vừa. */
function FitCamera() {
  const { camera, size } = useThree()
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera
    const fitR = PLANET_R + 0.5
    const halfV = THREE.MathUtils.degToRad(cam.fov / 2)
    const halfH = Math.atan(Math.tan(halfV) * (size.width / size.height))
    const dist = fitR / Math.sin(Math.min(halfV, halfH))
    cam.position.set(0, dist * 0.38, dist * 0.92)
    cam.lookAt(0, 0.6, 0)
  }, [camera, size])
  return null
}

/** Nền trời: quả cầu lớn tô màu chuyển từ xanh trời xuống hồng nhạt. */
function Sky() {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: { top: { value: new THREE.Color('#5ec5f2') }, bottom: { value: new THREE.Color('#ffd6e8') } },
        vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying float h; void main(){ gl_FragColor = vec4(mix(bottom, top, smoothstep(-0.3, 0.6, h)), 1.0); }',
      }),
    [],
  )
  return (
    <mesh material={material}>
      <sphereGeometry args={[50, 32, 16]} />
    </mesh>
  )
}

/** Mây trôi chậm quanh hành tinh. */
function Clouds() {
  const ref = useRef<THREE.Group>(null)
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * 0.05
  })
  const puffs = [
    [-3.4, 2.2, -1],
    [3.2, 1.6, -2],
    [0.5, 3.2, -3],
  ] as const
  return (
    <group ref={ref}>
      {puffs.map(([x, y, z], i) => (
        <group key={i} position={[x, y, z]}>
          {[[-0.35, 0, 0.3], [0, 0.15, 0.4], [0.35, 0, 0.3]].map(([a, b, r], j) => (
            <mesh key={j} position={[a, b, 0]}>
              <sphereGeometry args={[r, 16, 12]} />
              <meshStandardMaterial color="#ffffff" roughness={1} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}

type PlanetProps = { flowers: Flower[]; onPlant: (p: THREE.Vector3, n: THREE.Vector3) => void; onHug: () => void }

/** Hành tinh: kéo để xoay (có quán tính), tự xoay chậm khi để yên. */
function Planet({ flowers, onPlant, onHug }: PlanetProps) {
  const group = useRef<THREE.Group>(null)
  const drag = useRef<{ x: number; y: number } | null>(null)
  const spin = useRef({ x: 0, y: 0.08 })
  // Số giây từ lần thả tay gần nhất; để yên 2 giây thì tự xoay chậm trở lại.
  const idle = useRef(10)

  useFrame((_, dt) => {
    const g = group.current
    if (!g) return
    if (!drag.current) {
      // Quán tính sau khi thả tay, rồi trở về tự xoay chậm.
      idle.current += dt
      spin.current.x *= 0.94
      spin.current.y = idle.current > 2 ? THREE.MathUtils.lerp(spin.current.y, 0.08, 0.02) : spin.current.y * 0.94
      g.rotation.x = THREE.MathUtils.clamp(g.rotation.x + spin.current.x * dt, -0.9, 0.9)
      g.rotation.y += spin.current.y * dt
    }
  })

  const onDown = (e: ThreeEvent<PointerEvent>) => {
    ;(e.target as Element | null)?.setPointerCapture?.(e.pointerId)
    drag.current = { x: e.clientX, y: e.clientY }
  }
  const onMove = (e: ThreeEvent<PointerEvent>) => {
    const d = drag.current
    const g = group.current
    if (!d || !g) return
    const dx = (e.clientX - d.x) * 0.008
    const dy = (e.clientY - d.y) * 0.008
    g.rotation.y += dx
    g.rotation.x = THREE.MathUtils.clamp(g.rotation.x + dy, -0.9, 0.9)
    spin.current = { x: dy * 60, y: dx * 60 }
    drag.current = { x: e.clientX, y: e.clientY }
  }
  const onUp = () => {
    drag.current = null
    idle.current = 0
  }

  // Chạm (không kéo) lên mặt đất thì trồng hoa. Toạ độ đổi về hệ của hành tinh để hoa xoay theo.
  const onGroundClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 8 || !group.current || !e.face) return
    e.stopPropagation()
    const local = group.current.worldToLocal(e.point.clone())
    onPlant(local.clone().setLength(PLANET_R), local.clone().normalize())
  }

  return (
    <group ref={group} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
      <mesh receiveShadow onClick={onGroundClick}>
        <icosahedronGeometry args={[PLANET_R, 4]} />
        <meshStandardMaterial color="#7ed36f" flatShading roughness={0.9} />
      </mesh>
      {/* Hồ nước nhỏ */}
      <Surface normal={[0.6, -0.4, 0.7]}>
        <mesh position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.55, 24]} />
          <meshStandardMaterial color="#4fc3f7" roughness={0.2} />
        </mesh>
      </Surface>
      <Surface normal={[-0.7, 0.3, 0.5]}><Tree /></Surface>
      <Surface normal={[0.8, 0.5, -0.3]}><Tree scale={0.8} /></Surface>
      <Surface normal={[-0.3, -0.6, -0.7]}><Tree scale={1.1} /></Surface>
      <Surface normal={[0.1, 0.2, -1]}><Tree scale={0.9} /></Surface>
      <Surface normal={[-0.9, -0.3, -0.2]}><Tree scale={0.7} /></Surface>
      <Surface normal={[0, 1, 0.45]}>
        <group scale={1.3}>
          <Bong onHug={onHug} />
        </group>
      </Surface>
      {flowers.map((f) => (
        <Surface key={f.id} normal={f.normal.toArray()}>
          <FlowerMesh color={f.color} born={f.born} />
        </Surface>
      ))}
    </group>
  )
}

/** Đặt con lên mặt hành tinh: gốc ở mặt đất, trục y hướng ra ngoài theo `normal`. */
function Surface({ normal, children }: { normal: [number, number, number] | number[]; children: React.ReactNode }) {
  const { position, quaternion } = useMemo(() => {
    const n = new THREE.Vector3(...(normal as [number, number, number])).normalize()
    return { position: n.clone().multiplyScalar(PLANET_R * 0.985), quaternion: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n) }
  }, [normal])
  return (
    <group position={position} quaternion={quaternion}>
      {children}
    </group>
  )
}

function Tree({ scale = 1 }: { scale?: number }) {
  return (
    <group scale={scale}>
      <mesh position={[0, 0.2, 0]} castShadow>
        <cylinderGeometry args={[0.06, 0.08, 0.4, 8]} />
        <meshStandardMaterial color="#8d6e63" />
      </mesh>
      <mesh position={[0, 0.55, 0]} castShadow>
        <coneGeometry args={[0.3, 0.5, 8]} />
        <meshStandardMaterial color="#2e9e5b" flatShading />
      </mesh>
      <mesh position={[0, 0.8, 0]} castShadow>
        <coneGeometry args={[0.22, 0.4, 8]} />
        <meshStandardMaterial color="#38b26a" flatShading />
      </mesh>
    </group>
  )
}

/** Bông hoa mọc lên: phóng to từ 0 có nảy nhẹ, rồi đung đưa. */
function FlowerMesh({ color, born }: { color: string; born: number }) {
  const ref = useRef<THREE.Group>(null)
  useFrame(() => {
    const g = ref.current
    if (!g) return
    const t = (performance.now() - born) / 1000
    const grow = t < 0.6 ? 1 - Math.pow(1 - t / 0.6, 3) * Math.cos(t * 14) : 1
    g.scale.setScalar(Math.max(0.001, grow))
    g.rotation.z = Math.sin(t * 2 + born) * 0.08
  })
  return (
    <group ref={ref}>
      <mesh position={[0, 0.12, 0]}>
        <cylinderGeometry args={[0.015, 0.015, 0.24, 6]} />
        <meshStandardMaterial color="#3d9a4a" />
      </mesh>
      {[0, 1, 2, 3, 4].map((i) => {
        const a = (i / 5) * Math.PI * 2
        return (
          <mesh key={i} position={[Math.cos(a) * 0.07, 0.26, Math.sin(a) * 0.07]} castShadow>
            <sphereGeometry args={[0.055, 10, 8]} />
            <meshStandardMaterial color={color} roughness={0.6} />
          </mesh>
        )
      })}
      <mesh position={[0, 0.27, 0]}>
        <sphereGeometry args={[0.045, 10, 8]} />
        <meshStandardMaterial color="#fff59d" />
      </mesh>
    </group>
  )
}

/**
 * Bạn Bông: thân tròn màu cam, hai mắt to biết chớp, má hồng, hai chân, ăng-ten có quả bóng.
 * Để yên thì thở (phồng xẹp nhẹ) và nhìn quanh; chạm thì nhún, nhảy xoay một vòng, bắn pháo giấy.
 */
function Bong({ onHug }: { onHug: () => void }) {
  const root = useRef<THREE.Group>(null)
  const body = useRef<THREE.Group>(null)
  const eyes = useRef<THREE.Group>(null)
  const antenna = useRef<THREE.Group>(null)
  const jumpAt = useRef(-10)
  const [burst, setBurst] = useState(0)

  useFrame((state) => {
    const t = state.clock.elapsedTime
    const j = t - jumpAt.current
    let y = 0
    let sx = 1 + Math.sin(t * 2.4) * 0.025
    let sy = 1 - Math.sin(t * 2.4) * 0.025
    let turn = Math.sin(t * 0.7) * 0.35
    if (j < 0.15) {
      // Nhún xuống lấy đà.
      const k = j / 0.15
      sy = 1 - 0.3 * k
      sx = 1 + 0.2 * k
    } else if (j < 0.85) {
      // Bay lên, xoay một vòng.
      const k = (j - 0.15) / 0.7
      y = Math.sin(k * Math.PI) * 0.9
      sy = 1 + 0.15 * Math.sin(k * Math.PI)
      sx = 1 - 0.08 * Math.sin(k * Math.PI)
      turn = k * Math.PI * 2
    } else if (j < 1.15) {
      // Chạm đất, nảy nhẹ.
      const k = (j - 0.85) / 0.3
      sy = 1 - 0.2 * Math.sin(k * Math.PI) * (1 - k)
      sx = 1 + 0.15 * Math.sin(k * Math.PI) * (1 - k)
    }
    if (root.current) {
      root.current.position.y = y
      root.current.rotation.y = turn
    }
    if (body.current) body.current.scale.set(sx, sy, sx)
    // Chớp mắt khoảng 3 giây một lần.
    if (eyes.current) eyes.current.scale.y = t % 3.2 < 0.12 ? 0.1 : 1
    if (antenna.current) antenna.current.rotation.z = Math.sin(t * 3) * 0.15 + (j < 1.2 ? Math.sin(j * 20) * 0.4 * (1.2 - j) : 0)
  })

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 8) return
    e.stopPropagation()
    // Mốc nhảy tính theo clock của R3F, lấy ở khung hình kế tiếp (xem useFrame bên dưới).
    jumpAt.current = NaN
    sfxBoing()
    onHug()
    setBurst((n) => n + 1)
  }

  // Lấy mốc thời gian nhảy theo clock của R3F.
  useFrame((state) => {
    if (Number.isNaN(jumpAt.current)) jumpAt.current = state.clock.elapsedTime
  })

  const orange = <meshStandardMaterial color="#ffa53d" roughness={0.55} />
  return (
    <group>
      <group ref={root}>
        <group ref={body} onClick={onClick}>
          {/* Thân */}
          <mesh position={[0, 0.42, 0]} castShadow>
            <sphereGeometry args={[0.38, 32, 24]} />
            {orange}
          </mesh>
          {/* Bụng sáng màu */}
          <mesh position={[0, 0.36, 0.2]} scale={[1, 1, 0.5]}>
            <sphereGeometry args={[0.22, 24, 16]} />
            <meshStandardMaterial color="#ffe0b2" roughness={0.7} />
          </mesh>
          {/* Mắt */}
          <group ref={eyes} position={[0, 0.52, 0.3]}>
            {[-0.13, 0.13].map((x) => (
              <group key={x} position={[x, 0, 0]}>
                <mesh scale={[1, 1.2, 0.6]}>
                  <sphereGeometry args={[0.1, 20, 16]} />
                  <meshStandardMaterial color="#ffffff" roughness={0.3} />
                </mesh>
                <mesh position={[0, -0.01, 0.05]} scale={[1, 1.2, 0.6]}>
                  <sphereGeometry args={[0.06, 16, 12]} />
                  <meshStandardMaterial color="#2b2135" roughness={0.2} />
                </mesh>
                <mesh position={[0.02, 0.025, 0.085]}>
                  <sphereGeometry args={[0.018, 8, 6]} />
                  <meshBasicMaterial color="#ffffff" />
                </mesh>
              </group>
            ))}
          </group>
          {/* Má hồng */}
          {[-0.24, 0.24].map((x) => (
            <mesh key={x} position={[x, 0.4, 0.28]} scale={[1, 0.6, 0.3]}>
              <sphereGeometry args={[0.06, 12, 8]} />
              <meshStandardMaterial color="#ff7aa2" roughness={0.8} />
            </mesh>
          ))}
          {/* Miệng cười */}
          <mesh position={[0, 0.38, 0.355]} rotation={[0.25, 0, Math.PI]}>
            <torusGeometry args={[0.06, 0.016, 8, 16, Math.PI]} />
            <meshStandardMaterial color="#6d2b3d" />
          </mesh>
          {/* Tay */}
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.38, 0.38, 0.05]} rotation={[0, 0, s * -0.6]} castShadow>
              <capsuleGeometry args={[0.055, 0.12, 4, 8]} />
              {orange}
            </mesh>
          ))}
          {/* Chân */}
          {[-0.14, 0.14].map((x) => (
            <mesh key={x} position={[x, 0.06, 0.06]} scale={[1, 0.6, 1.3]} castShadow>
              <sphereGeometry args={[0.09, 16, 12]} />
              <meshStandardMaterial color="#e07b1a" roughness={0.6} />
            </mesh>
          ))}
          {/* Ăng-ten */}
          <group ref={antenna} position={[0, 0.78, 0]}>
            <mesh position={[0, 0.1, 0]}>
              <cylinderGeometry args={[0.012, 0.012, 0.2, 6]} />
              <meshStandardMaterial color="#5d4037" />
            </mesh>
            <mesh position={[0, 0.23, 0]} castShadow>
              <sphereGeometry args={[0.06, 16, 12]} />
              <meshStandardMaterial color="#ff5c8a" emissive="#ff5c8a" emissiveIntensity={0.3} />
            </mesh>
          </group>
        </group>
      </group>
      {burst > 0 && <Confetti key={burst} />}
    </group>
  )
}

/** Hướng bay ngẫu nhiên của từng mảnh pháo giấy. */
function makeParts(count: number) {
  return Array.from({ length: count }, () => {
    const a = Math.random() * Math.PI * 2
    const up = 2.2 + Math.random() * 1.6
    const out = 0.6 + Math.random() * 1.0
    return {
      v: new THREE.Vector3(Math.cos(a) * out, up, Math.sin(a) * out),
      spin: new THREE.Vector3(Math.random() * 10, Math.random() * 10, Math.random() * 10),
    }
  })
}

/** Pháo giấy: 60 mảnh màu bắn lên rồi rơi, dùng một InstancedMesh cho nhẹ máy. */
function Confetti() {
  const COUNT = 60
  const mesh = useRef<THREE.InstancedMesh>(null)
  const start = useRef<number | null>(null)
  const parts = useMemo(() => makeParts(COUNT), [])
  const colors = useMemo(() => {
    const palette = ['#ff5c8a', '#ffd23f', '#4fc3f7', '#7ed36f', '#a46bff', '#ff8a3d'].map((c) => new THREE.Color(c))
    return parts.map((_, i) => palette[i % palette.length])
  }, [parts])
  const tmp = useMemo(() => new THREE.Object3D(), [])

  useFrame((state) => {
    const m = mesh.current
    if (!m) return
    if (start.current === null) {
      start.current = state.clock.elapsedTime
      colors.forEach((c, i) => m.setColorAt(i, c))
      if (m.instanceColor) m.instanceColor.needsUpdate = true
    }
    const t = state.clock.elapsedTime - start.current
    const fade = Math.max(0, 1 - Math.max(0, t - 1.2) / 0.6)
    parts.forEach((p, i) => {
      tmp.position.set(p.v.x * t, 0.8 + p.v.y * t - 2.6 * t * t, p.v.z * t)
      tmp.rotation.set(p.spin.x * t, p.spin.y * t, p.spin.z * t)
      tmp.scale.setScalar(fade)
      tmp.updateMatrix()
      m.setMatrixAt(i, tmp.matrix)
    })
    m.instanceMatrix.needsUpdate = true
    m.visible = fade > 0
  })

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, COUNT]} frustumCulled={false}>
      <planeGeometry args={[0.07, 0.11]} />
      <meshStandardMaterial side={THREE.DoubleSide} roughness={0.5} />
    </instancedMesh>
  )
}
