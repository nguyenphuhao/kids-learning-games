// Trò "Xếp gạch rơi 3D" cho bé khoảng 5 tuổi: bảy viên gạch 4 ô (I, O, T, S, Z, J, L) rơi từ trên xuống bảng 8 × 14 ô;
// bé xếp cho đầy hàng ngang, đầy hàng thì hàng biến mất (luật trong blocks.ts).
// Cảnh 3D (three.js, BlocksScene.ts) phủ kín màn hình, khung bảng gần đầy màn hình. Không có nút điều khiển, không có
// thẻ chữ hướng dẫn, không chia mức: chỉ có thanh sao là thẻ kính mờ nổi trên cảnh (AGENTS.md).
//
// Điều khiển: bé chạm vào viên gạch đang rơi rồi kéo, viên gạch đi theo ngón tay sang trái / phải và xuống dưới
// (không kéo lên được). Đang giữ thì gạch tạm ngừng rơi. Chạm nhanh vào viên gạch để xoay; vuốt nhanh xuống thì
// gạch rơi thẳng xuống đáy. Chạm chỗ khác trên bảng không làm gì. Bàn phím: ← → di chuyển, ↑ xoay, ↓ rơi một ô,
// Space thả.
// Mỗi lần xếp đầy hàng (một hay nhiều hàng cùng lúc) được một sao; đủ 5 sao thì hiện màn hình hoàn thành, cộng một cúp.
// Đầy bảng không thua: gạch được dọn đi, bé chơi tiếp, sao vẫn giữ.
//
// Lúc tải: thẻ kính giữa màn hình có thanh tiến độ và tên bước (tải trò, dựng bảng gạch). Bước nào quá STALL_MS,
// hoặc dựng cảnh lỗi, thì tự thử lại một lần; vẫn lỗi thì hiện thẻ báo lỗi (kèm chi tiết, chữ nhỏ) và nút "Thử lại".
//
// Âm thanh: common-great khi đầy hàng. Tiếng "bụp" khi gạch chạm đáy, chuông khi đầy hàng, "boing" khi đầy bảng
// (tổng hợp, sfx.ts).

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { playLine } from '../../audio/audio'
import { sfxBoing, sfxChime, sfxPop } from '../../audio/sfx'
import { useLanguage } from '../../i18n/useLanguage'
import { FinishScreen, StarBar } from '../shared/Rewards'
import { useSession, type GameProps } from '../shared/session'
import type { BlocksHandle } from './BlocksScene'
import { FALL_MS, ROWS, absCells, clearRows, dropped, emptyBoard, fullRows, lock, move, rotate, spawn, type Board, type Piece } from './blocks'
import '../shared/game.css'
import './blocks.css'

/** Một bước tải đứng quá chừng này thì coi là kẹt. */
const STALL_MS = 20000
/** Thời gian hiệu ứng đầy hàng (khớp FLASH_MS trong BlocksScene.ts). */
const FLASH_MS = 420
/** Chạm cách tâm một ô của viên gạch không quá chừng này (tính bằng ô) thì coi là chạm trúng viên gạch. */
const GRAB_CELLS = 1.1
/** Thả tay khi đang kéo xuống nhanh hơn chừng này (ô mỗi giây) thì gạch rơi thẳng xuống đáy. */
const FLICK_SPEED = 12

type LoadStep = 'download' | 'scene'
type Action = 'left' | 'right' | 'rotate' | 'down' | 'drop'

export function BlocksGame({ id, onExit }: GameProps) {
  const session = useSession(id)
  const { lang, t } = useLanguage()
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [errorText, setErrorText] = useState('')
  const [load, setLoad] = useState<{ step: LoadStep; progress: number }>({ step: 'download', progress: 0 })
  const [attempt, setAttempt] = useState(0)
  const autoRetried = useRef(false)

  const hostRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const topRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<BlocksHandle | null>(null)

  // Trạng thái chơi giữ trong ref: vòng rơi và cử chỉ đọc / ghi trực tiếp, không cần vẽ lại React.
  // held: bé đang giữ viên gạch (gạch tạm ngừng rơi).
  const game = useRef<{ board: Board; piece: Piece | null; busy: boolean; over: boolean; held: boolean }>({
    board: emptyBoard(),
    piece: null,
    busy: false,
    over: false,
    held: false,
  })
  const langRef = useRef(lang)
  const sessionRef = useRef(session)
  const textRef = useRef(t)
  useLayoutEffect(() => {
    langRef.current = lang
    sessionRef.current = session
    textRef.current = t
  })

  const draw = useCallback(() => {
    const g = game.current
    sceneRef.current?.setState(g.board, g.piece, g.piece ? dropped(g.board, g.piece) : null)
  }, [])

  // newPiece gọi lại chính nó (sau khi dọn bảng đầy) qua ref này.
  const spawnRef = useRef<() => void>(() => {})
  const newPiece = useCallback(() => {
    const g = game.current
    const piece = spawn(g.board, g.piece?.color)
    if (piece) {
      g.piece = piece
      draw()
      return
    }
    // Đầy bảng: dọn hết gạch rồi chơi tiếp, không tính là thua.
    g.piece = null
    g.busy = true
    const rows = g.board.flatMap((row, y) => (row.some(Boolean) ? [y] : []))
    draw()
    sceneRef.current?.flashRows(rows)
    sfxBoing()
    window.setTimeout(() => {
      g.board = emptyBoard()
      g.busy = false
      spawnRef.current()
    }, FLASH_MS + 300)
  }, [draw])
  useLayoutEffect(() => {
    spawnRef.current = newPiece
  }, [newPiece])

  /** Viên gạch chạm đáy: gắn vào bảng, xoá hàng đầy, ra viên mới. */
  const land = useCallback(() => {
    const g = game.current
    if (!g.piece) return
    g.board = lock(g.board, g.piece)
    g.piece = null
    g.held = false
    sceneRef.current?.setHeld(false)
    sfxPop()
    const rows = fullRows(g.board)
    if (!rows.length) {
      newPiece()
      return
    }
    g.busy = true
    draw()
    sceneRef.current?.flashRows(rows)
    sfxChime()
    playLine(langRef.current, 'common-great')
    window.setTimeout(() => {
      g.board = clearRows(g.board, rows)
      g.busy = false
      if (sessionRef.current.win()) {
        g.over = true
        draw()
        sessionRef.current.finish()
        return
      }
      newPiece()
    }, FLASH_MS)
  }, [draw, newPiece])

  /** Một thao tác với viên gạch đang rơi. Trả về true nếu viên gạch đổi chỗ / xoay được. */
  const act = useCallback(
    (kind: Action): boolean => {
      const g = game.current
      if (!sceneRef.current || !g.piece || g.busy || g.over) return false
      if (kind === 'drop') {
        g.piece = dropped(g.board, g.piece)
        g.busy = true
        draw()
        // Để kịp thấy viên gạch trượt xuống rồi mới gắn vào bảng.
        window.setTimeout(() => {
          g.busy = false
          land()
        }, 110)
        return true
      }
      const next =
        kind === 'rotate'
          ? rotate(g.board, g.piece)
          : move(g.board, g.piece, kind === 'left' ? -1 : kind === 'right' ? 1 : 0, kind === 'down' ? -1 : 0)
      if (!next) return false
      g.piece = next
      draw()
      return true
    },
    [draw, land],
  )

  // ---------- Dựng cảnh 3D (tải three.js khi mở trò) ----------
  useEffect(() => {
    let cancelled = false
    let handle: BlocksHandle | null = null
    let step: LoadStep = 'download'
    let stepStart = performance.now()
    const fail = (e: unknown) => {
      if (cancelled) return
      cancelled = true
      window.clearInterval(watch)
      console.error('Blocks: không dựng được cảnh', e)
      handle?.destroy()
      handle = null
      sceneRef.current = null
      if (!autoRetried.current) {
        autoRetried.current = true
        window.setTimeout(() => setAttempt((a) => a + 1), 800)
        return
      }
      setErrorText(e instanceof Error ? e.message : String(e))
      setFailed(true)
    }
    // Tiến độ: tải code 0–70%, dựng bảng và biên dịch shader 70–98%. Không đếm được byte nên nhích dần theo thời gian.
    const watch = window.setInterval(() => {
      const el = performance.now() - stepStart
      const progress = step === 'download' ? 0.7 * (1 - Math.exp(-el / 2500)) : 0.7 + 0.28 * (1 - Math.exp(-el / 1500))
      setLoad({ step, progress })
      if (el > STALL_MS) {
        const tb = textRef.current.blocks
        fail(new Error(`${tb.stuck}: ${tb.steps[step]} (${Math.round(progress * 100)}%)`))
      }
    }, 200)
    import('./BlocksScene')
      .then(({ createBlocksScene }) => {
        if (cancelled || !hostRef.current || !canvasRef.current) return null
        step = 'scene'
        stepStart = performance.now()
        return createBlocksScene(hostRef.current, canvasRef.current)
      })
      .then((h) => {
        if (!h) return
        if (cancelled) {
          h.destroy()
          return
        }
        window.clearInterval(watch)
        handle = h
        sceneRef.current = h
        setLoading(false)
        const g = game.current
        g.busy = false
        g.held = false
        if (!g.piece && !g.over) newPiece()
        else draw()
      })
      .catch(fail)
    return () => {
      cancelled = true
      window.clearInterval(watch)
      handle?.destroy()
      sceneRef.current = null
    }
  }, [attempt, draw, newPiece])

  // ---------- Vòng rơi (tạm ngừng khi bé đang giữ viên gạch) ----------
  useEffect(() => {
    if (loading || failed) return
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'hidden' || game.current.held) return
      if (!act('down') && game.current.piece && !game.current.busy) land()
    }, FALL_MS)
    return () => window.clearInterval(timer)
  }, [loading, failed, act, land])

  // ---------- Chừa chỗ cho thanh sao ở trên ----------
  useEffect(() => {
    if (loading) return
    const host = hostRef.current
    if (!host) return
    const update = () => {
      const box = host.getBoundingClientRect()
      const top = topRef.current ? topRef.current.getBoundingClientRect().bottom - box.top : 0
      sceneRef.current?.setInsets({ top: top + 4, bottom: 4 })
    }
    update()
    const ro = new ResizeObserver(update)
    ro.observe(host)
    if (topRef.current) ro.observe(topRef.current)
    return () => ro.disconnect()
  }, [loading])

  // ---------- Bàn phím ----------
  useEffect(() => {
    const map: Record<string, Action> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'rotate', ArrowDown: 'down', ' ': 'drop' }
    const onKey = (e: KeyboardEvent) => {
      const k = map[e.key]
      if (!k) return
      e.preventDefault()
      if (!act(k) && k === 'down' && game.current.piece && !game.current.busy) land()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [act, land])

  // ---------- Chạm giữ và kéo viên gạch ----------
  // offX, offY: chỗ ngón tay so với tâm xoay của viên gạch (tính bằng ô), để viên gạch không nhảy khi bắt đầu kéo.
  // samples: vài vị trí gần nhất để tính tốc độ vuốt xuống lúc thả tay.
  const drag = useRef<{
    id: number
    pieceId: number
    offX: number
    offY: number
    startX: number
    startY: number
    t: number
    moved: boolean
    samples: { t: number; y: number }[]
  } | null>(null)

  const endDrag = () => {
    drag.current = null
    game.current.held = false
    sceneRef.current?.setHeld(false)
  }

  const onPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const g = game.current
    const scene = sceneRef.current
    if (drag.current || !scene || !g.piece || g.busy || g.over) return
    const p = scene.toBoard(e.clientX, e.clientY)
    if (!p) return
    const grabbed = absCells(g.piece).some(([x, y]) => Math.abs(p.x - x) <= GRAB_CELLS && Math.abs(p.y - y) <= GRAB_CELLS)
    if (!grabbed) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const now = performance.now()
    drag.current = {
      id: e.pointerId,
      pieceId: g.piece.id,
      offX: p.x - g.piece.x,
      offY: p.y - g.piece.y,
      startX: p.x,
      startY: p.y,
      t: now,
      moved: false,
      samples: [{ t: now, y: p.y }],
    }
    g.held = true
    scene.setHeld(true)
  }

  const onPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const d = drag.current
    const g = game.current
    if (!d || d.id !== e.pointerId) return
    if (!g.piece || g.piece.id !== d.pieceId) return endDrag()
    const p = sceneRef.current?.toBoard(e.clientX, e.clientY)
    if (!p) return
    const now = performance.now()
    d.samples.push({ t: now, y: p.y })
    while (d.samples.length > 2 && now - d.samples[0].t > 120) d.samples.shift()
    if (Math.hypot(p.x - d.startX, p.y - d.startY) > 0.4) d.moved = true
    // Sang ngang: đi từng ô tới cột dưới ngón tay, gặp tường hay gạch thì dừng.
    const tx = Math.round(p.x - d.offX)
    while (g.piece && g.piece.x < tx && act('right'));
    while (g.piece && g.piece.x > tx && act('left'));
    // Xuống dưới: đi từng ô, chạm đáy thì dừng (thả tay hoặc tới lượt rơi thì gắn vào bảng).
    const ty = Math.round(p.y - d.offY)
    while (g.piece && g.piece.y > ty && act('down'));
  }

  const onPointerUp = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    endDrag()
    const g = game.current
    if (!g.piece || g.piece.id !== d.pieceId) return
    const first = d.samples[0]
    const last = d.samples[d.samples.length - 1]
    // Tốc độ vuốt xuống ở đoạn cuối (ô mỗi giây); cả cú vuốt ngắn mà nhanh cũng tính là thả.
    const now = performance.now()
    const speed = ((first.y - last.y) / Math.max(16, last.t - first.t)) * 1000
    const quickSwipe = d.startY - last.y > 1.5 && now - d.t < 250
    if (speed > FLICK_SPEED || quickSwipe) act('drop')
    else if (!d.moved && now - d.t < 350) act('rotate')
  }

  const replay = () => {
    session.restart()
    const g = game.current
    g.board = emptyBoard()
    g.piece = null
    g.busy = false
    g.over = false
    g.held = false
    newPiece()
  }

  const retry = () => {
    game.current.busy = true
    setLoading(true)
    setFailed(false)
    setErrorText('')
    setLoad({ step: 'download', progress: 0 })
    setAttempt((a) => a + 1)
  }

  const pct = Math.round(load.progress * 100)

  return (
    <div ref={hostRef} className="bl-game">
      <canvas
        key={attempt}
        ref={canvasRef}
        className="bl-canvas"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={endDrag}
        aria-label={t.blocks.board.replace('{rows}', String(ROWS))}
      />

      {loading && !failed && (
        <div className="glass bl-loading" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={t.blocks.loading}>
          <span className="bl-loading-icon" aria-hidden="true">
            <i style={{ background: '#ff6b8b' }} />
            <i style={{ background: '#ffe066' }} />
            <i style={{ background: '#4cc9f0' }} />
          </span>
          <span className="bl-loading-title">{t.blocks.loading}</span>
          <span className="bl-bar">
            <span style={{ width: `${pct}%` }} />
          </span>
          <span className="bl-loading-step">
            {t.blocks.steps[load.step]} · {pct}%
          </span>
        </div>
      )}

      {failed && (
        <div className="glass bl-loading" role="alert">
          <span className="bl-loading-title">{t.blocks.failed}</span>
          {errorText && <small className="bl-error">{errorText}</small>}
          <button type="button" className="bl-retry" onClick={retry}>
            ↻ {t.blocks.retry}
          </button>
        </div>
      )}

      {!loading && (
        <div ref={topRef} className="bl-top">
          <div className="glass bl-stars">
            <StarBar stars={session.stars} />
          </div>
        </div>
      )}

      {session.finished && <FinishScreen onReplay={replay} onExit={onExit} />}
    </div>
  )
}
