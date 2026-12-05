// Trò "Lắp gạch 3D": lắp gạch có núm như ngoài đời. Không có sao, cúp hay mức chơi.
// Cảnh 3D (three.js) phủ kín màn hình; mọi nút nổi trên cảnh dạng kính mờ (AGENTS.md). Nút chỉ có hình
// (icons.tsx, tên nút để ở aria-label / title), không có dòng chữ hướng dẫn.
//   - Khay: bảng màu (13 màu) và khay gạch là thanh trượt một hàng, ô nằm trong khung chọn ở giữa thanh là ô được
//     chọn (useSnapStrip.ts); nút xoay gạch và ba nhóm gạch Gạch / Mái và vòm / Mảnh đặc biệt (bricks.ts) có hình
//     chụp từ cảnh 3D. Màn hình dọc: khay ở dưới. Màn hình ngang: khay ở cột bên phải, nút xem ở góc dưới bên trái.
//   - Công cụ (trên): Lắp, Di chuyển, Tô màu, Gỡ; Mẫu; Hoàn tác; Lưu ảnh (PNG nền trong suốt); Làm lại (chạm hai lần).
//   - Nút xem: xoay trái/phải 45°, phóng to/thu nhỏ, xoay một vòng; bàn tự xây có thêm nút đổi cỡ
//     bàn nền 16 → 24 → 32 núm (gạch dời theo để vẫn ở giữa; thu nhỏ khi mọi gạch còn nằm gọn trong bàn).
//   - Mẫu: bé chọn một mô hình (models.ts; nhóm Dễ và Khó) và cách lắp: Từng bước, Mẫu mờ, Nhìn ảnh. Lắp mẫu dùng một bàn
//     riêng, nên công trình tự xây vẫn còn nguyên; nút ✕ để về bàn tự xây. Lắp xong thì mô hình xoay
//     một vòng ăn mừng; bé lắp thêm tự do tiếp được.
// Cả hai bàn và mẫu đang lắp lưu trên máy (localStorage), mở lại vẫn còn.
//
// Âm thanh: tiếng "bụp" khi lắp / tô màu, tiếng "boing" khi gỡ (tổng hợp, sfx.ts).
// Câu đọc bricks-<place|move|paint|erase> khi đổi công cụ chưa có file giọng đọc (thiếu file thì im lặng); lắp xong
// mẫu dùng common-great, lắp sai chỗ ở chế độ Từng bước dùng common-retry.
// three.js chỉ được tải khi mở trò (BrickScene.ts).

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { playLine } from '../../audio/audio'
import { sfxBoing, sfxChime, sfxPop } from '../../audio/sfx'
import { useLanguage } from '../../i18n/useLanguage'
import { loadValue, saveValue } from '../../lib/storage'
import type { GameProps } from '../shared/session'
import type { BrickHandle, Tool } from './BrickScene'
import { BRICK_TYPES, COLORS, DEFAULT_GRID, GRID_SIZES, brickType, resizeBoard, sameBrick, type Brick, type BrickGroup } from './bricks'
import { Icon, type IconName } from './icons'
import { useSnapStrip } from './useSnapStrip'
import { MODELS, builtAnywhere, matchedTargets, modelBricks, modelById, type GuideMode, type ModelId } from './models'
import './bricks.css'

type Board = { bricks: Brick[]; nextId: number; grid: number }
type Guide = { model: ModelId; mode: GuideMode }
/** Phản hồi ngắn trên nút (không có chữ): dấu ✓ trên nút lưu ảnh, nút đổi cỡ bàn lắc khi chưa thu nhỏ được. */
type Note = 'saved' | 'cantShrink' | null

const EMPTY: Board = { bricks: [], nextId: 1, grid: DEFAULT_GRID }
const GUIDE_MODES: GuideMode[] = ['steps', 'ghost', 'picture']

const HISTORY = 50

// ---------- Hình gạch trong khay: chụp từ cảnh 3D, nhớ lại theo loại, hướng xoay, màu ----------
const iconCache = new Map<string, string>()
function trayIcons(scene: BrickHandle, list: { type: string; rot: number; color: string }[]): string[] {
  const key = (b: { type: string; rot: number; color: string }) => `${b.type}:${b.rot}:${b.color}`
  const missing = list.filter((b) => !iconCache.has(key(b)))
  if (missing.length) scene.icons(missing, 112).forEach((url, i) => iconCache.set(key(missing[i]), url))
  return list.map((b) => iconCache.get(key(b))!)
}

const TOOLS: Tool[] = ['place', 'move', 'paint', 'erase']
const TOOL_ICON: Record<Tool, IconName> = { place: 'place', move: 'move', paint: 'paint', erase: 'erase' }

const GROUPS: BrickGroup[] = ['basic', 'roof', 'special']
/** Hình nút nhóm gạch: một viên tiêu biểu của nhóm, chụp từ cảnh 3D như hình trong khay. */
const GROUP_BRICK: Record<BrickGroup, string> = { basic: '2x2', roof: 'arch1x4', special: 'wheel' }

/** Màn hình ngang: khay gạch và bảng màu nằm ở cột bên phải (khớp với bricks.css). */
const SIDEBAR_QUERY = '(orientation: landscape)'

export function BrickGame(_props: GameProps) {
  const { lang, t } = useLanguage()
  const hostRef = useRef<HTMLDivElement>(null)
  const topRef = useRef<HTMLDivElement>(null)
  const dockRef = useRef<HTMLDivElement>(null)
  const viewRef = useRef<HTMLDivElement>(null)
  const colorsRef = useRef<HTMLDivElement>(null)
  const trayRef = useRef<HTMLDivElement>(null)
  const [sidebar, setSidebar] = useState(() => window.matchMedia(SIDEBAR_QUERY).matches)
  useEffect(() => {
    const mq = window.matchMedia(SIDEBAR_QUERY)
    const on = () => setSidebar(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  const sceneRef = useRef<BrickHandle | null>(null)
  const [scene, setScene] = useState<BrickHandle | null>(null)
  const ready = !!scene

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
  const [tab, setTab] = useState<BrickGroup>('basic')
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
    move: (_id: number, _next: Omit<Brick, 'id' | 'color'>) => {},
  })
  useLayoutEffect(() => {
    handlers.current = {
      place: (b) => {
        if (step && !sameBrick(step, b)) {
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
      move: (id, next) => {
        const list = boardRef.current.bricks
        const old = list.find((b) => b.id === id)
        if (!old || (old.x === next.x && old.z === next.z && old.y === next.y && old.rot === next.rot)) return
        commit(list.map((b) => (b.id === id ? { ...b, ...next } : b)))
        sfxPop()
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
        onMove: (id, next) => handlers.current.move(id, next),
      })
      sceneRef.current = handle
      drawModelPic(handle, loadValue<Guide | null>('bricks-guide', null)?.model)
      setScene(handle)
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
    const dock = dockRef.current?.getBoundingClientRect()
    // Khay ở cột bên phải (màn hình ngang) thì chừa bên phải, khay ở dưới thì chừa phía dưới.
    const side = !!dock && dock.left > box.left + box.width / 2
    // Nút xem: cột dọc bên phải (màn hình dọc) thì chừa bên phải, hàng ngang ở góc dưới thì chừa phía dưới.
    const view = viewRef.current?.getBoundingClientRect()
    const viewCol = !!view && view.height > view.width
    const right = Math.max(dock && side ? box.right - dock.left : 0, view && viewCol ? box.right - view.left : 0)
    const bottom = Math.max(dock && !side ? box.bottom - dock.top : 0, view && !viewCol ? box.bottom - view.top : 0)
    const key = `${Math.round(top)}:${Math.round(bottom)}:${Math.round(right)}`
    if (key === lastInsets.current) return
    lastInsets.current = key
    scene.setInsets({ top, bottom, left: 0, right })
  }
  useLayoutEffect(measure)
  useEffect(() => {
    const ro = new ResizeObserver(() => measure())
    for (const el of [hostRef.current, topRef.current, dockRef.current, viewRef.current]) if (el) ro.observe(el)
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

  /** Nút xoay / phím R: đang cầm viên gạch (Di chuyển) thì xoay viên đó, không thì xoay viên sắp lắp. */
  const rotate = () => {
    if (sceneRef.current?.rotateCarried()) return
    setRot((r) => (r + 1) % 4)
  }
  const touchRotated = useRef(false)
  const rotateRef = useRef(rotate)
  useLayoutEffect(() => {
    rotateRef.current = rotate
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === 'r' || e.key === 'R') && !e.metaKey && !e.ctrlKey && !(e.target instanceof HTMLInputElement)) rotateRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  /**
   * Kéo viên gạch từ khay lên bàn: kéo lên trên (ra khỏi khay) thì gạch bóng ma theo ngón tay, thả tay là lắp.
   * Kéo ngang vẫn là cuộn khay. Ngón thứ hai bấm nút xoay để xoay viên đang kéo.
   */
  const trayDrag = (id: string, e: React.PointerEvent) => {
    if (locked || (e.pointerType === 'mouse' && e.button !== 0)) return
    const pointer = e.pointerId
    const x0 = e.clientX
    const y0 = e.clientY
    // Khay dưới: kéo lên trên để lấy gạch. Khay ở cột bên phải: kéo sang trái.
    const sidebar = window.matchMedia(SIDEBAR_QUERY).matches
    let dragging = false
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== pointer) return
      const scene = sceneRef.current
      if (!scene) return
      if (!dragging) {
        const out = sidebar ? x0 - ev.clientX : y0 - ev.clientY
        const across = sidebar ? Math.abs(ev.clientY - y0) : Math.abs(ev.clientX - x0)
        if (out < 24 || out < across) return
        dragging = true
        pickBrick(id)
        scene.setTool('place', id, rot, color)
      }
      ev.preventDefault()
      scene.dragFromTray(ev.clientX, ev.clientY)
    }
    const up = (ev: PointerEvent) => {
      if (ev.pointerId !== pointer) return
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      if (!dragging) return
      if (ev.type === 'pointerup') sceneRef.current?.dropFromTray(ev.clientX, ev.clientY)
      else sceneRef.current?.cancelTrayDrag()
    }
    window.addEventListener('pointermove', move, { passive: false })
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }

  /** Đổi nhóm gạch: chọn luôn viên đầu tiên của nhóm (viên nằm trong khung chọn). */
  const chooseTab = (g: BrickGroup) => {
    setTab(g)
    const first = BRICK_TYPES.find((b) => b.group === g)
    if (first && brickType(typeId).group !== g) pickBrick(first.id)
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
        flash('saved')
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

  const locked = !!step

  // Khay: chỉ hiện gạch của nhóm đang chọn (chế độ Từng bước: nhóm của viên gạch cần lắp).
  const shownTab = locked ? brickType(eff.typeId).group : tab
  const trayTypes = BRICK_TYPES.filter((b) => b.group === shownTab)
  const icons = useMemo(
    () =>
      scene ? trayIcons(scene, trayTypes.map((b) => ({ type: b.id, rot: eff.typeId === b.id ? eff.rot : 0, color: eff.color }))) : [],
    // trayTypes đổi theo shownTab.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scene, shownTab, eff.typeId, eff.rot, eff.color],
  )
  // Bảng màu và khay gạch: thanh trượt, ô nằm trong khung chọn là ô được chọn.
  const axis = sidebar ? 'y' : 'x'
  useSnapStrip(colorsRef, axis, COLORS.indexOf(eff.color), (i) => pickColor(COLORS[i]), 'colors', locked)
  useSnapStrip(trayRef, axis, trayTypes.findIndex((b) => b.id === eff.typeId), (i) => pickBrick(trayTypes[i].id), shownTab, locked)

  const groupIcons = useMemo(
    () => (scene ? trayIcons(scene, GROUPS.map((g) => ({ type: GROUP_BRICK[g], rot: 0, color: eff.color }))) : []),
    [scene, eff.color],
  )

  return (
    <div className="bricks-game">
      <div ref={hostRef} className="bk-host" />
      {!ready && (
        <div className="bk-loading" aria-hidden="true">
          🧱
        </div>
      )}

      <div ref={topRef} className="bk-top">
        <div className="bk-tools glass" role="group" aria-label={t.bricks.tool}>
          {TOOLS.map((k) => (
            <button
              key={k}
              type="button"
              className={eff.tool === k ? 'active' : ''}
              aria-pressed={eff.tool === k}
              aria-label={t.bricks.tools[k]}
              title={t.bricks.tools[k]}
              disabled={locked && k !== 'place'}
              onClick={() => chooseTool(k)}
            >
              <Icon name={TOOL_ICON[k]} />
            </button>
          ))}
        </div>
        <div className="bk-actions">
          {guide ? (
            <button type="button" className="glass" onClick={exitModel} aria-label={t.bricks.exitModel} title={t.bricks.exitModel}>
              <Icon name="exit" />
            </button>
          ) : (
            <button type="button" className="glass" onClick={openPicker} aria-label={t.bricks.modelsBtn} title={t.bricks.modelsBtn}>
              <Icon name="models" />
            </button>
          )}
          <button type="button" className="glass" disabled={!canUndo} onClick={undo} aria-label={t.bricks.undo} title={t.bricks.undo}>
            <Icon name="undo" />
          </button>
          <button
            type="button"
            className={`glass${note === 'saved' ? ' ok' : ''}`}
            onClick={saveImage}
            aria-label={t.bricks.save}
            title={t.bricks.save}
          >
            <Icon name={note === 'saved' ? 'check' : 'camera'} />
          </button>
          <button
            type="button"
            className={`glass${clearArmed ? ' armed' : ''}`}
            onClick={clearAll}
            aria-label={t.bricks.clear}
            title={t.bricks.clear}
          >
            <Icon name="trash" />
          </button>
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

      <div ref={viewRef} className="bk-view" role="group" aria-label={t.bricks.view}>
        <button type="button" className="glass" onClick={() => sceneRef.current?.turn(-1)} aria-label={t.bricks.turnLeft}>
          <Icon name="turnLeft" />
        </button>
        <button type="button" className="glass" onClick={() => sceneRef.current?.turn(1)} aria-label={t.bricks.turnRight}>
          <Icon name="turnRight" />
        </button>
        <button type="button" className="glass" onClick={() => sceneRef.current?.zoom(1)} aria-label={t.bricks.zoomIn}>
          <Icon name="zoomIn" />
        </button>
        <button type="button" className="glass" onClick={() => sceneRef.current?.zoom(-1)} aria-label={t.bricks.zoomOut}>
          <Icon name="zoomOut" />
        </button>
        <button type="button" className="glass" onClick={() => sceneRef.current?.spin()} aria-label={t.bricks.spin}>
          <Icon name="spin" />
        </button>
        {!guide && (
          <button
            type="button"
            className={`glass bk-size${note === 'cantShrink' ? ' shake' : ''}`}
            onClick={nextSize}
            aria-label={t.bricks.size}
          >
            <Icon name="size" size={20} />
            {free.grid}
          </button>
        )}
      </div>

      <div ref={dockRef} className={`bk-dock${locked ? ' locked' : ''}`}>
        <div className="bk-groups">
          <button
            type="button"
            className="glass bk-rotate"
            onClick={() => {
              // Chạm bằng ngón tay đã xoay lúc chạm xuống (xem onPointerDown), chỉ chuột / bàn phím xoay ở đây.
              if (touchRotated.current) touchRotated.current = false
              else rotate()
            }}
            onPointerDown={(e) => {
              // Ngón tay: xoay ngay khi chạm, để ngón thứ hai xoay được viên đang kéo bằng ngón kia.
              if (e.pointerType === 'mouse') return
              touchRotated.current = true
              rotate()
            }}
            aria-label={t.bricks.rotate}
            title={t.bricks.rotate}
            disabled={locked}
          >
            <Icon name="rotate" size={28} />
          </button>
          <div className="bk-tools bk-tabs glass" role="tablist" aria-label={t.bricks.groupsLabel}>
            {GROUPS.map((g, i) => (
              <button
                key={g}
                type="button"
                role="tab"
                className={shownTab === g ? 'active' : ''}
                aria-selected={shownTab === g}
                aria-label={t.bricks.groups[g]}
                title={t.bricks.groups[g]}
                disabled={locked}
                onClick={() => chooseTab(g)}
              >
                {groupIcons[i] ? <img src={groupIcons[i]} alt="" draggable={false} /> : <Icon name="place" />}
              </button>
            ))}
          </div>
        </div>
        <div className="bk-strip bk-colors-strip glass">
          <div ref={colorsRef} className="bk-colors" role="group" aria-label={t.bricks.colors}>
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
          <span className="bk-slot" aria-hidden="true" />
        </div>
        <div className="bk-strip bk-tray-strip glass">
          <div ref={trayRef} className="bk-tray" role="group" aria-label={t.bricks.bricks}>
            {trayTypes.map((b, i) => (
              <button
                key={b.id}
                type="button"
                className={eff.typeId === b.id ? 'active' : ''}
                aria-pressed={eff.tool === 'place' && eff.typeId === b.id}
                aria-label={b.id}
                disabled={locked}
                onClick={() => pickBrick(b.id)}
                onPointerDown={(e) => trayDrag(b.id, e)}
              >
                {icons[i] ? <img src={icons[i]} alt="" draggable={false} /> : <span className="bk-thumb-wait">🧱</span>}
              </button>
            ))}
          </div>
          <span className="bk-slot" aria-hidden="true" />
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
