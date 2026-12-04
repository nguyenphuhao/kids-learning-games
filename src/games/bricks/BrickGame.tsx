// Trò "Lắp gạch 3D": sân chơi tự do như lắp gạch có núm ngoài đời. Không có câu hỏi, sao, cúp hay mức chơi.
// Cảnh 3D (three.js) phủ kín màn hình; mọi nút nổi trên cảnh dạng kính mờ (AGENTS.md).
//   - Khay gạch (dưới): 10 loại gạch (1×1 … 2×4, tấm mỏng, gạch dốc, gạch tròn), nút xoay gạch; hàng 13 màu.
//   - Công cụ (trên): Lắp, Tô màu, Gỡ; Hoàn tác; Lưu ảnh (PNG nền trong suốt); Làm lại (chạm hai lần).
//   - Nút xem (bên phải): xoay trái/phải 45°, phóng to/thu nhỏ, xoay một vòng.
// Công trình lưu trên máy (localStorage), mở lại vẫn còn.
//
// Âm thanh: tiếng "bụp" khi lắp / tô màu, tiếng "boing" khi gỡ (tổng hợp, sfx.ts).
// Câu gợi ý bricks-<place|paint|erase> chưa có file giọng đọc (thiếu file thì chỉ hiện chữ).
// three.js chỉ được tải khi mở trò (BrickScene.ts).

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { playLine } from '../../audio/audio'
import { sfxBoing, sfxPop } from '../../audio/sfx'
import { useLanguage } from '../../i18n/useLanguage'
import { loadValue, saveValue } from '../../lib/storage'
import type { GameProps } from '../shared/session'
import type { BrickHandle, Tool } from './BrickScene'
import { BRICK_TYPES, COLORS, PLATE_H, shade, type Brick, type BrickType } from './bricks'
import './bricks.css'

type Saved = { bricks: Brick[]; nextId: number }

const HISTORY = 50

// ---------- Hình gạch nhỏ trong khay (vẽ SVG góc nhìn chéo) ----------
const C = Math.cos(Math.PI / 6)
const S = Math.sin(Math.PI / 6)
const iso = (x: number, y: number, z: number): [number, number] => [(x - z) * C, (x + z) * S - y]
const pts = (list: [number, number, number][]) => list.map((p) => iso(...p).map((v) => v.toFixed(3)).join(',')).join(' ')

function BrickIcon({ type, color, rot }: { type: BrickType; color: string; rot: number }) {
  const odd = rot % 2 === 1
  const w = odd ? type.d : type.w
  const d = odd ? type.w : type.d
  const h = type.h * PLATE_H
  const topC = shade(color, 1.12)
  const leftC = shade(color, 0.82)
  const rightC = shade(color, 0.65)
  const stroke = 'rgb(0 0 0 / 35%)'
  const studs: [number, number, number][] = []
  const shapes = []
  if (type.kind === 'round') {
    const [cx, cy] = iso(0.5, 0, 0.5)
    const [tx, ty] = iso(0.5, h, 0.5)
    shapes.push(
      <path key="side" d={`M${cx - 0.47 * 1.22} ${cy} L${tx - 0.47 * 1.22} ${ty} L${tx + 0.47 * 1.22} ${ty} L${cx + 0.47 * 1.22} ${cy} Z`} fill={leftC} />,
      <ellipse key="bottom" cx={cx} cy={cy} rx={0.47 * 1.22} ry={0.47 * 0.71} fill={leftC} stroke={stroke} strokeWidth={0.03} />,
      <ellipse key="top" cx={tx} cy={ty} rx={0.47 * 1.22} ry={0.47 * 0.71} fill={topC} stroke={stroke} strokeWidth={0.03} />,
    )
    studs.push([0.5, h, 0.5])
  } else if (type.kind === 'slope') {
    // Gạch dốc: hàng sau cao, mặt dốc xuống về phía trước (theo hướng xoay).
    // Vẽ đơn giản theo hướng chưa xoay, dốc quay về phía trước bên trái (+z).
    const low = PLATE_H
    shapes.push(
      <polygon key="back" points={pts([[0, h, 0], [w, h, 0], [w, h, 1], [0, h, 1]])} fill={topC} stroke={stroke} strokeWidth={0.03} />,
      <polygon key="slope" points={pts([[0, h, 1], [w, h, 1], [w, low, d], [0, low, d]])} fill={shade(color, 0.95)} stroke={stroke} strokeWidth={0.03} />,
      <polygon key="front" points={pts([[0, 0, d], [w, 0, d], [w, low, d], [0, low, d]])} fill={leftC} stroke={stroke} strokeWidth={0.03} />,
      <polygon key="side" points={pts([[w, 0, 0], [w, 0, d], [w, low, d], [w, h, 1], [w, h, 0]])} fill={rightC} stroke={stroke} strokeWidth={0.03} />,
    )
    for (let i = 0; i < w; i++) studs.push([i + 0.5, h, 0.5])
  } else {
    shapes.push(
      <polygon key="top" points={pts([[0, h, 0], [w, h, 0], [w, h, d], [0, h, d]])} fill={topC} stroke={stroke} strokeWidth={0.03} />,
      <polygon key="left" points={pts([[0, 0, d], [w, 0, d], [w, h, d], [0, h, d]])} fill={leftC} stroke={stroke} strokeWidth={0.03} />,
      <polygon key="right" points={pts([[w, 0, 0], [w, 0, d], [w, h, d], [w, h, 0]])} fill={rightC} stroke={stroke} strokeWidth={0.03} />,
    )
    for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) studs.push([i + 0.5, h, j + 0.5])
  }
  // Núm: vẽ từ sau ra trước.
  studs.sort((a, b) => a[0] + a[2] - (b[0] + b[2]))
  const corners = [iso(0, 0, d), iso(w, 0, 0), iso(0, h + 0.2, 0), iso(w, 0, d), iso(0, 0, 0)]
  const xs = corners.map((p) => p[0])
  const ys = corners.map((p) => p[1])
  const pad = 0.35
  const minX = Math.min(...xs) - pad
  const minY = Math.min(...ys) - pad
  const size = Math.max(Math.max(...xs) - minX + pad, Math.max(...ys) - minY + pad)
  return (
    <svg viewBox={`${minX} ${minY} ${size} ${size}`} aria-hidden="true">
      {shapes}
      {studs.map(([x, y, z], i) => {
        const [bx, by] = iso(x, y, z)
        return (
          <g key={i}>
            <path d={`M${bx - 0.37} ${by} L${bx - 0.37} ${by - 0.16} L${bx + 0.37} ${by - 0.16} L${bx + 0.37} ${by} Z`} fill={leftC} />
            <ellipse cx={bx} cy={by} rx={0.37} ry={0.21} fill={leftC} />
            <ellipse cx={bx} cy={by - 0.16} rx={0.37} ry={0.21} fill={topC} stroke={stroke} strokeWidth={0.025} />
          </g>
        )
      })}
    </svg>
  )
}

export function BrickGame(_props: GameProps) {
  const { lang, t } = useLanguage()
  const hostRef = useRef<HTMLDivElement>(null)
  const topRef = useRef<HTMLDivElement>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<BrickHandle | null>(null)
  const [ready, setReady] = useState(false)

  const [saved, setSaved] = useState<Saved>(() => loadValue<Saved>('bricks-build', { bricks: [], nextId: 1 }))
  const history = useRef<Brick[][]>([])
  const [canUndo, setCanUndo] = useState(false)
  const [tool, setTool] = useState<Tool>('place')
  const [typeId, setTypeId] = useState('2x2')
  const [rot, setRot] = useState(0)
  const [color, setColor] = useState(COLORS[0])
  const [clearArmed, setClearArmed] = useState(false)
  const [note, setNote] = useState<'saved' | null>(null)

  useEffect(() => saveValue('bricks-build', saved), [saved])

  /** Đổi danh sách gạch, ghi lại bản trước để hoàn tác. */
  const savedRef = useRef(saved)
  useLayoutEffect(() => {
    savedRef.current = saved
  }, [saved])
  const commit = (next: Brick[], nextId = savedRef.current.nextId) => {
    history.current = [...history.current.slice(-(HISTORY - 1)), savedRef.current.bricks]
    setCanUndo(true)
    const value = { bricks: next, nextId }
    savedRef.current = value
    setSaved(value)
  }

  // Cảnh 3D gọi về qua ref để luôn dùng trạng thái mới nhất.
  const handlers = useRef({
    place: (_b: Omit<Brick, 'id'>) => {},
    paint: (_id: number) => {},
    erase: (_id: number) => {},
  })
  useLayoutEffect(() => {
    handlers.current = {
      place: (b) => {
        const id = savedRef.current.nextId
        commit([...savedRef.current.bricks, { ...b, id }], id + 1)
        sfxPop()
      },
      paint: (id) => {
        const list = savedRef.current.bricks
        if (list.find((b) => b.id === id)?.color === color) return
        commit(list.map((b) => (b.id === id ? { ...b, color } : b)))
        sfxPop()
      },
      erase: (id) => {
        commit(savedRef.current.bricks.filter((b) => b.id !== id))
        sfxBoing()
      },
    }
  })

  // Dựng cảnh một lần (tải three.js khi mở trò), huỷ khi rời trò.
  useEffect(() => {
    let cancelled = false
    let handle: BrickHandle | null = null
    import('./BrickScene').then(({ createBrickScene }) => {
      if (cancelled || !hostRef.current) return
      handle = createBrickScene(hostRef.current, {
        onPlace: (b) => handlers.current.place(b),
        onPaint: (id) => handlers.current.paint(id),
        onErase: (id) => handlers.current.erase(id),
      })
      sceneRef.current = handle
      setReady(true)
    })
    return () => {
      cancelled = true
      handle?.destroy()
      sceneRef.current = null
    }
  }, [])

  useEffect(() => {
    if (ready) sceneRef.current?.setBricks(saved.bricks)
  }, [ready, saved.bricks])

  useEffect(() => {
    if (ready) sceneRef.current?.setTool(tool, typeId, rot, color)
  }, [ready, tool, typeId, rot, color])

  // Vùng màn hình bị các nút che, để cảnh đặt bàn nền vào phần còn trống.
  const lastInsets = useRef('')
  const measure = () => {
    const host = hostRef.current
    const scene = sceneRef.current
    if (!host || !scene) return
    const box = host.getBoundingClientRect()
    const top = topRef.current ? topRef.current.getBoundingClientRect().bottom - box.top : 0
    const bottom = bottomRef.current ? box.bottom - bottomRef.current.getBoundingClientRect().top : 0
    const key = `${Math.round(top)}:${Math.round(bottom)}`
    if (key === lastInsets.current) return
    lastInsets.current = key
    scene.setInsets({ top, bottom })
  }
  useLayoutEffect(measure)
  useEffect(() => {
    const ro = new ResizeObserver(() => measure())
    for (const el of [hostRef.current, topRef.current, bottomRef.current]) if (el) ro.observe(el)
    return () => ro.disconnect()
  })

  // Bản dev: script kiểm thử đọc công trình và vị trí các ô trên màn hình.
  useEffect(() => {
    if (!import.meta.env.DEV) return
    ;(window as unknown as { __bricks?: unknown }).__bricks = {
      bricks: saved.bricks,
      screenOf: (x: number, z: number, y: number) => sceneRef.current?.screenOf(x, z, y),
    }
  })

  const chooseTool = (next: Tool) => {
    setTool(next)
    playLine(lang, `bricks-${next}`)
  }

  const undo = () => {
    const prev = history.current.pop()
    if (!prev) return
    setCanUndo(history.current.length > 0)
    const value = { bricks: prev, nextId: savedRef.current.nextId }
    savedRef.current = value
    setSaved(value)
  }

  const clearAll = () => {
    if (!clearArmed) {
      setClearArmed(true)
      window.setTimeout(() => setClearArmed(false), 3000)
      return
    }
    setClearArmed(false)
    if (saved.bricks.length) commit([])
  }

  const pickBrick = (id: string) => {
    setTypeId(id)
    setTool('place')
  }

  const pickColor = (c: string) => {
    setColor(c)
    if (tool === 'erase') setTool('place')
  }

  const saveImage = async () => {
    const scene = sceneRef.current
    if (!scene) return
    const url = scene.snapshot()
    const name = 'cong-trinh.png'
    try {
      const blob = await (await fetch(url)).blob()
      const file = new File([blob], name, { type: 'image/png' })
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] })
        return
      }
    } catch {
      // Không chia sẻ được (hoặc bé huỷ): tải ảnh xuống như bình thường.
    }
    const a = document.createElement('a')
    a.href = url
    a.download = name
    a.click()
    setNote('saved')
    window.setTimeout(() => setNote(null), 2000)
  }

  const hint = note === 'saved' ? t.bricks.saved : t.bricks.hints[tool]

  return (
    <div className="bricks-game">
      <div ref={hostRef} className="bk-host" />
      {!ready && (
        <div className="bk-loading" aria-hidden="true">
          🧱
        </div>
      )}

      <div ref={topRef} className="bk-top">
        <button type="button" className="bk-hint glass" onClick={() => playLine(lang, `bricks-${tool}`)} aria-label={t.common.replay} aria-live="polite">
          <span aria-hidden="true">🔊</span>
          <span>{hint}</span>
        </button>
        <div className="bk-toolbar">
          <div className="bk-tools glass" role="group" aria-label={t.bricks.tool}>
            {(['place', 'paint', 'erase'] as Tool[]).map((k) => (
              <button key={k} type="button" className={tool === k ? 'active' : ''} aria-pressed={tool === k} aria-label={t.bricks.tools[k]} onClick={() => chooseTool(k)}>
                <span aria-hidden="true">{k === 'place' ? '🧱' : k === 'paint' ? '🖌️' : '🧽'}</span> <span className="bk-label">{t.bricks.tools[k]}</span>
              </button>
            ))}
          </div>
          <div className="bk-actions">
            <button type="button" className="glass" disabled={!canUndo} onClick={undo} aria-label={t.bricks.undo}>
              ↶
            </button>
            <button type="button" className="glass" onClick={saveImage} aria-label={t.bricks.save}>
              📷
            </button>
            <button type="button" className={`glass${clearArmed ? ' armed' : ''}`} onClick={clearAll} aria-label={t.bricks.clear}>
              {clearArmed ? t.bricks.clearConfirm : '🗑️'}
            </button>
          </div>
        </div>
      </div>

      <div className="bk-view" role="group" aria-label={t.bricks.view}>
        <button type="button" className="glass" onClick={() => sceneRef.current?.turn(-1)} aria-label={t.bricks.turnLeft}>
          ⟲
        </button>
        <button type="button" className="glass" onClick={() => sceneRef.current?.turn(1)} aria-label={t.bricks.turnRight}>
          ⟳
        </button>
        <button type="button" className="glass" onClick={() => sceneRef.current?.zoom(1)} aria-label={t.bricks.zoomIn}>
          ＋
        </button>
        <button type="button" className="glass" onClick={() => sceneRef.current?.zoom(-1)} aria-label={t.bricks.zoomOut}>
          －
        </button>
        <button type="button" className="glass" onClick={() => sceneRef.current?.spin()} aria-label={t.bricks.spin}>
          🔄
        </button>
      </div>

      <div ref={bottomRef} className="bk-bottom">
        <div className="bk-colors glass" role="group" aria-label={t.bricks.colors}>
          {COLORS.map((c) => (
            <button key={c} type="button" className={color === c ? 'active' : ''} style={{ background: c }} aria-pressed={color === c} aria-label={c} onClick={() => pickColor(c)} />
          ))}
        </div>
        <div className="bk-tray glass" role="group" aria-label={t.bricks.bricks}>
          <button type="button" className="bk-rotate" onClick={() => setRot((rot + 1) % 4)} aria-label={t.bricks.rotate}>
            ⤾
          </button>
          {BRICK_TYPES.map((b) => (
            <button
              key={b.id}
              type="button"
              className={tool === 'place' && typeId === b.id ? 'active' : ''}
              aria-pressed={tool === 'place' && typeId === b.id}
              aria-label={b.id}
              onClick={() => pickBrick(b.id)}
            >
              <BrickIcon type={b} color={color} rot={typeId === b.id ? rot : 0} />
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
