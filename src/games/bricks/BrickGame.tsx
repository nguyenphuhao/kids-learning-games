// Trò "Lắp gạch 3D": lắp gạch có núm như ngoài đời. Không có sao, cúp hay mức chơi.
// Cảnh 3D (three.js) phủ kín màn hình; mọi nút nổi trên cảnh dạng kính mờ (AGENTS.md).
//   - Khay gạch (dưới): 10 loại gạch (1×1 … 2×4, tấm mỏng, gạch dốc, gạch tròn), nút xoay gạch; hàng 13 màu.
//   - Công cụ (trên): Lắp, Tô màu, Gỡ; Mẫu; Hoàn tác; Lưu ảnh (PNG nền trong suốt); Làm lại (chạm hai lần).
//   - Nút xem (bên phải): xoay trái/phải 45°, phóng to/thu nhỏ, xoay một vòng; bàn tự xây có thêm nút đổi cỡ
//     bàn nền 16 → 24 → 32 núm (gạch dời theo để vẫn ở giữa; thu nhỏ khi mọi gạch còn nằm gọn trong bàn).
//   - Mẫu: bé chọn một mô hình (models.ts; nhóm Dễ và Khó) và cách lắp: Từng bước, Mẫu mờ, Nhìn ảnh. Lắp mẫu dùng một bàn
//     riêng, nên công trình tự xây vẫn còn nguyên; "Thoát mẫu" để về bàn tự xây. Lắp xong thì mô hình xoay
//     một vòng ăn mừng; bé lắp thêm tự do tiếp được.
// Cả hai bàn và mẫu đang lắp lưu trên máy (localStorage), mở lại vẫn còn.
//
// Âm thanh: tiếng "bụp" khi lắp / tô màu, tiếng "boing" khi gỡ (tổng hợp, sfx.ts).
// Câu gợi ý bricks-<place|paint|erase> chưa có file giọng đọc (thiếu file thì chỉ hiện chữ); lắp xong mẫu dùng
// common-great, lắp sai chỗ ở chế độ Từng bước dùng common-retry.
// three.js chỉ được tải khi mở trò (BrickScene.ts).

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { playLine } from '../../audio/audio'
import { sfxBoing, sfxChime, sfxPop } from '../../audio/sfx'
import { useLanguage } from '../../i18n/useLanguage'
import { loadValue, saveValue } from '../../lib/storage'
import type { GameProps } from '../shared/session'
import type { BrickHandle, Tool } from './BrickScene'
import { BRICK_TYPES, COLORS, DEFAULT_GRID, GRID_SIZES, PLATE_H, resizeBoard, sameBrick, shade, type Brick, type BrickType } from './bricks'
import { MODELS, builtAnywhere, matchedTargets, modelBricks, modelById, type GuideMode, type ModelId } from './models'
import './bricks.css'

type Board = { bricks: Brick[]; nextId: number; grid: number }
type Guide = { model: ModelId; mode: GuideMode }
type Note = 'saved' | 'cantShrink' | 'wrongSpot' | null

const EMPTY: Board = { bricks: [], nextId: 1, grid: DEFAULT_GRID }
const GUIDE_MODES: GuideMode[] = ['steps', 'ghost', 'picture']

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

  // Hai bàn: tự xây và lắp mẫu. Bàn đang dùng tuỳ có đang lắp mẫu hay không.
  const [free, setFree] = useState<Board>(() => ({ ...EMPTY, ...loadValue<Partial<Board>>('bricks-build', {}) }))
  const [modelBoard, setModelBoard] = useState<Board>(() => ({ ...EMPTY, ...loadValue<Partial<Board>>('bricks-model-build', {}) }))
  const [guide, setGuide] = useState<Guide | null>(() => loadValue<Guide | null>('bricks-guide', null))
  useEffect(() => saveValue('bricks-build', free), [free])
  useEffect(() => saveValue('bricks-model-build', modelBoard), [modelBoard])
  useEffect(() => saveValue('bricks-guide', guide), [guide])
  const board = guide ? modelBoard : free
  const setBoard = guide ? setModelBoard : setFree

  const history = useRef<Brick[][]>([])
  const [canUndo, setCanUndo] = useState(false)
  const [tool, setTool] = useState<Tool>('place')
  const [typeId, setTypeId] = useState('2x2')
  const [rot, setRot] = useState(0)
  const [color, setColor] = useState(COLORS[0])
  const [clearArmed, setClearArmed] = useState(false)
  const [note, setNote] = useState<Note>(null)
  const noteTimer = useRef<number | null>(null)
  const [picker, setPicker] = useState(false)
  const [pickMode, setPickMode] = useState<GuideMode>(guide?.mode ?? 'steps')
  const [modelPic, setModelPic] = useState<string | null>(null)
  const [thumbs, setThumbs] = useState<Partial<Record<ModelId, string>>>({})

  /** Ảnh mẫu ở góc màn hình, vẽ khi chọn mẫu (hoặc khi mở lại trò đang lắp dở mẫu). */
  const drawModelPic = (scene: BrickHandle | null, id: ModelId | undefined) =>
    setModelPic(scene && id ? scene.picture(modelBricks(modelById(id), DEFAULT_GRID), DEFAULT_GRID, 320) : null)

  const flash = (n: Note) => {
    setNote(n)
    if (noteTimer.current) window.clearTimeout(noteTimer.current)
    noteTimer.current = window.setTimeout(() => setNote(null), 2200)
  }

  // ---------- Mẫu đang lắp ----------
  const model = guide ? modelById(guide.model) : null
  const targets = useMemo(() => (model ? modelBricks(model, board.grid) : []), [model, board.grid])
  const matched = useMemo(() => matchedTargets(targets, board.bricks), [targets, board.bricks])
  const doneCount = matched.filter(Boolean).length
  const nextStep = matched.indexOf(false)
  const step = guide?.mode === 'steps' && nextStep >= 0 ? targets[nextStep] : null
  const done = !!guide && (guide.mode === 'picture' ? builtAnywhere(targets, board.bricks) : nextStep < 0)

  // Chế độ Từng bước: khay tự chọn đúng viên gạch của bước này, chỉ dùng công cụ Lắp.
  const eff = step ? { tool: 'place' as Tool, typeId: step.type, rot: step.rot, color: step.color } : { tool, typeId, rot, color }

  /** Đổi danh sách gạch của bàn đang dùng, ghi lại bản trước để hoàn tác. */
  const boardRef = useRef(board)
  const setBoardRef = useRef(setBoard)
  useLayoutEffect(() => {
    boardRef.current = board
    setBoardRef.current = setBoard
  })
  const commit = (next: Brick[], nextId = boardRef.current.nextId) => {
    history.current = [...history.current.slice(-(HISTORY - 1)), boardRef.current.bricks]
    setCanUndo(true)
    const value = { ...boardRef.current, bricks: next, nextId }
    boardRef.current = value
    setBoardRef.current(value)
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
        if (step && !sameBrick(step, b)) {
          flash('wrongSpot')
          playLine(lang, 'common-retry')
          return
        }
        const id = boardRef.current.nextId
        commit([...boardRef.current.bricks, { ...b, id }], id + 1)
        sfxPop()
      },
      paint: (id) => {
        const list = boardRef.current.bricks
        if (list.find((b) => b.id === id)?.color === color) return
        commit(list.map((b) => (b.id === id ? { ...b, color } : b)))
        sfxPop()
      },
      erase: (id) => {
        commit(boardRef.current.bricks.filter((b) => b.id !== id))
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
      drawModelPic(handle, loadValue<Guide | null>('bricks-guide', null)?.model)
      setReady(true)
    })
    return () => {
      cancelled = true
      handle?.destroy()
      sceneRef.current = null
    }
  }, [])

  useEffect(() => {
    if (!ready) return
    sceneRef.current?.setGrid(board.grid)
    sceneRef.current?.setBricks(board.bricks)
  }, [ready, board.grid, board.bricks])

  useEffect(() => {
    if (ready) sceneRef.current?.setTool(eff.tool, eff.typeId, eff.rot, eff.color)
  }, [ready, eff.tool, eff.typeId, eff.rot, eff.color])

  // Gạch mẫu trên bàn: Từng bước — viên tiếp theo nhấp nháy; Mẫu mờ — các viên chưa lắp.
  useEffect(() => {
    if (!ready) return
    const scene = sceneRef.current
    if (!scene) return
    if (guide?.mode === 'steps') scene.setGuides(step ? [step] : [], true)
    else if (guide?.mode === 'ghost') scene.setGuides(targets.filter((_, i) => !matched[i]), false)
    else scene.setGuides([], false)
  }, [ready, guide, step, targets, matched])

  // Lắp xong mẫu: ăn mừng một lần.
  const wasDone = useRef(done)
  useEffect(() => {
    if (done && !wasDone.current) {
      sfxChime()
      playLine(lang, 'common-great')
      sceneRef.current?.spin()
    }
    wasDone.current = done
  }, [done, lang])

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

  // Bản dev: script kiểm thử đọc công trình, mẫu và vị trí các ô trên màn hình.
  useEffect(() => {
    if (!import.meta.env.DEV) return
    ;(window as unknown as { __bricks?: unknown }).__bricks = {
      bricks: board.bricks,
      grid: board.grid,
      targets,
      matched,
      done,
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
    const value = { ...boardRef.current, bricks: prev }
    boardRef.current = value
    setBoard(value)
  }

  const resetHistory = () => {
    history.current = []
    setCanUndo(false)
  }

  const clearAll = () => {
    if (!clearArmed) {
      setClearArmed(true)
      window.setTimeout(() => setClearArmed(false), 3000)
      return
    }
    setClearArmed(false)
    if (board.bricks.length) commit([])
  }

  const nextSize = () => {
    const i = GRID_SIZES.indexOf(free.grid)
    for (let k = 1; k < GRID_SIZES.length; k++) {
      const size = GRID_SIZES[(i + k) % GRID_SIZES.length]
      const moved = resizeBoard(free.bricks, free.grid, size)
      if (moved) {
        resetHistory()
        setFree({ ...free, bricks: moved, grid: size })
        return
      }
      if (size < free.grid) {
        flash('cantShrink')
        return
      }
    }
  }

  const openPicker = () => {
    setPicker(true)
    const scene = sceneRef.current
    if (!scene || Object.keys(thumbs).length) return
    const pics: Partial<Record<ModelId, string>> = {}
    for (const m of MODELS) pics[m.id] = scene.picture(modelBricks(m, DEFAULT_GRID), DEFAULT_GRID, 200)
    setThumbs(pics)
  }

  const startModel = (id: ModelId) => {
    resetHistory()
    setModelBoard(EMPTY)
    setGuide({ model: id, mode: pickMode })
    drawModelPic(sceneRef.current, id)
    setPicker(false)
    setTool('place')
  }

  const exitModel = () => {
    resetHistory()
    setGuide(null)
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
    flash('saved')
  }

  const fill = (text: string) =>
    text
      .replace('{name}', model ? t.bricks.models[model.id] : '')
      .replace('{n}', String(Math.min(targets.length, doneCount + 1)))
      .replace('{done}', String(doneCount))
      .replace('{total}', String(targets.length))
  const hint = note
    ? t.bricks[note]
    : guide
      ? fill(done ? t.bricks.guide.done : t.bricks.guide[guide.mode])
      : t.bricks.hints[tool]
  const locked = !!step

  return (
    <div className="bricks-game">
      <div ref={hostRef} className="bk-host" />
      {!ready && (
        <div className="bk-loading" aria-hidden="true">
          🧱
        </div>
      )}

      <div ref={topRef} className="bk-top">
        <button
          type="button"
          className={`bk-hint glass${done && !note ? ' done' : ''}`}
          onClick={() => playLine(lang, guide ? 'common-great' : `bricks-${tool}`)}
          aria-label={t.common.replay}
          aria-live="polite"
        >
          <span aria-hidden="true">{done ? '🎉' : '🔊'}</span>
          <span>{hint}</span>
        </button>
        <div className="bk-toolbar">
          <div className="bk-tools glass" role="group" aria-label={t.bricks.tool}>
            {(['place', 'paint', 'erase'] as Tool[]).map((k) => (
              <button
                key={k}
                type="button"
                className={eff.tool === k ? 'active' : ''}
                aria-pressed={eff.tool === k}
                aria-label={t.bricks.tools[k]}
                disabled={locked && k !== 'place'}
                onClick={() => chooseTool(k)}
              >
                <span aria-hidden="true">{k === 'place' ? '🧱' : k === 'paint' ? '🖌️' : '🧽'}</span> <span className="bk-label">{t.bricks.tools[k]}</span>
              </button>
            ))}
          </div>
          <div className="bk-actions">
            {guide ? (
              <button type="button" className="glass bk-exit" onClick={exitModel}>
                ✕ <span className="bk-label">{t.bricks.exitModel}</span>
              </button>
            ) : (
              <button type="button" className="glass bk-models-btn" onClick={openPicker}>
                📘 <span className="bk-label">{t.bricks.modelsBtn}</span>
              </button>
            )}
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

      {guide && modelPic && (
        <figure className="bk-model glass" aria-label={t.bricks.modelPic}>
          <img src={modelPic} alt={t.bricks.models[guide.model]} />
          {guide.mode !== 'picture' && (
            <figcaption>
              {doneCount}/{targets.length}
            </figcaption>
          )}
        </figure>
      )}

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
        {!guide && (
          <button type="button" className="glass bk-size" onClick={nextSize} aria-label={t.bricks.size}>
            <span aria-hidden="true">⬛</span>
            {free.grid}
          </button>
        )}
      </div>

      <div ref={bottomRef} className={`bk-bottom${locked ? ' locked' : ''}`}>
        <div className="bk-colors glass" role="group" aria-label={t.bricks.colors}>
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              className={eff.color === c ? 'active' : ''}
              style={{ background: c }}
              aria-pressed={eff.color === c}
              aria-label={c}
              disabled={locked}
              onClick={() => pickColor(c)}
            />
          ))}
        </div>
        <div className="bk-tray glass" role="group" aria-label={t.bricks.bricks}>
          <button type="button" className="bk-rotate" onClick={() => setRot((rot + 1) % 4)} aria-label={t.bricks.rotate} disabled={locked}>
            ⤾
          </button>
          {BRICK_TYPES.map((b) => (
            <button
              key={b.id}
              type="button"
              className={eff.tool === 'place' && eff.typeId === b.id ? 'active' : ''}
              aria-pressed={eff.tool === 'place' && eff.typeId === b.id}
              aria-label={b.id}
              disabled={locked}
              onClick={() => pickBrick(b.id)}
            >
              <BrickIcon type={b} color={eff.color} rot={eff.typeId === b.id ? eff.rot : 0} />
            </button>
          ))}
        </div>
      </div>

      {picker && (
        <div className="bk-picker" onClick={() => setPicker(false)}>
          <div className="bk-picker-card glass" role="dialog" aria-label={t.bricks.modelsBtn} onClick={(e) => e.stopPropagation()}>
            <div className="bk-picker-head">
              <div className="bk-tools glass" role="group" aria-label={t.bricks.guideMode}>
                {GUIDE_MODES.map((m) => (
                  <button key={m} type="button" className={pickMode === m ? 'active' : ''} aria-pressed={pickMode === m} onClick={() => setPickMode(m)}>
                    {t.bricks.modes[m]}
                  </button>
                ))}
              </div>
              <button type="button" className="glass bk-close" onClick={() => setPicker(false)} aria-label={t.back}>
                ✕
              </button>
            </div>
            <p className="bk-picker-tip">{t.bricks.modeTips[pickMode]}</p>
            {(['easy', 'hard'] as const).map((level) => (
              <section key={level}>
                <h3 className="bk-picker-level">{t.bricks.levels[level]}</h3>
                <div className="bk-picker-grid">
                  {MODELS.filter((m) => m.level === level).map((m) => (
                    <button key={m.id} type="button" onClick={() => startModel(m.id)}>
                      {thumbs[m.id] ? <img src={thumbs[m.id]} alt="" /> : <span className="bk-thumb-wait">🧱</span>}
                      <span>{t.bricks.models[m.id]}</span>
                      <small>{modelBricks(m, DEFAULT_GRID).length} 🧱</small>
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
