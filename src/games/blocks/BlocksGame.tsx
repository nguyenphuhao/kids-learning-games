// Trò "Xếp gạch rơi 3D" cho bé khoảng 5 tuổi: gạch rơi từ trên xuống bảng 8 × 14 ô, bé đưa gạch sang trái / phải,
// xoay, thả xuống để xếp đầy hàng ngang; đầy hàng thì hàng biến mất (luật trong blocks.ts).
// Cảnh 3D (three.js, BlocksScene.ts) phủ kín màn hình; câu nhắc, mức chơi, thanh sao và nút điều khiển là thẻ kính mờ
// nổi trên cảnh (AGENTS.md).
//
// Điều khiển: kéo ngón tay sang ngang trên cảnh (gạch bám theo từng ô), chạm nhanh để xoay, vuốt xuống để thả.
// Bốn nút lớn ở dưới: ◀ ▶ (giữ để đi tiếp), xoay, thả. Bàn phím: ← → di chuyển, ↑ xoay, ↓ rơi một ô, Space thả.
// Mức chơi: Dễ (gạch 1–3 ô, rơi chậm), Vừa (2–4 ô), Khó (toàn gạch 4 ô, rơi nhanh hơn). Tốc độ không tăng dần.
// Mỗi lần xếp đầy hàng (một hay nhiều hàng cùng lúc) được một sao; đủ 5 sao thì hiện màn hình hoàn thành, cộng một cúp.
// Đầy bảng không thua: gạch được dọn đi, bé chơi tiếp, sao vẫn giữ.
//
// Lúc tải: thẻ kính giữa màn hình có thanh tiến độ và tên bước (tải trò, dựng bảng gạch). Bước nào quá STALL_MS,
// hoặc dựng cảnh lỗi, thì tự thử lại một lần; vẫn lỗi thì hiện câu báo lỗi (kèm chi tiết, chữ nhỏ) và nút "Thử lại".
//
// Âm thanh: blocks-intro (chưa có file giọng đọc; thiếu file thì chỉ hiện chữ), common-great khi đầy hàng.
// Tiếng "bụp" khi gạch chạm đáy, chuông khi đầy hàng, "boing" khi đầy bảng (tổng hợp, sfx.ts).

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { playLine } from '../../audio/audio'
import { sfxBoing, sfxChime, sfxPop } from '../../audio/sfx'
import { useLanguage } from '../../i18n/useLanguage'
import { FinishScreen, StarBar } from '../shared/Rewards'
import { useSession, type GameProps } from '../shared/session'
import { LEVELS, useLevel } from '../shared/useLevel'
import type { BlocksHandle } from './BlocksScene'
import { FALL_MS, ROWS, clearRows, dropped, emptyBoard, fullRows, lock, move, rotate, spawn, type Board, type Piece } from './blocks'
import '../shared/game.css'
import './blocks.css'

type Message = { kind: 'intro' } | { kind: 'great'; n: number } | { kind: 'full' }

/** Một bước tải đứng quá chừng này thì coi là kẹt. */
const STALL_MS = 20000
/** Thời gian hiệu ứng đầy hàng (khớp FLASH_MS trong BlocksScene.ts). */
const FLASH_MS = 420

type LoadStep = 'download' | 'scene'

export function BlocksGame({ id, onExit }: GameProps) {
  const session = useSession(id)
  const { lang, t } = useLanguage()
  const [level, setLevel] = useLevel('blocks')
  const [message, setMessage] = useState<Message>({ kind: 'intro' })
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [errorText, setErrorText] = useState('')
  const [load, setLoad] = useState<{ step: LoadStep; progress: number }>({ step: 'download', progress: 0 })
  const [attempt, setAttempt] = useState(0)
  const autoRetried = useRef(false)

  const hostRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const topRef = useRef<HTMLDivElement>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<BlocksHandle | null>(null)

  // Trạng thái chơi giữ trong ref: vòng rơi và cử chỉ đọc / ghi trực tiếp, không cần vẽ lại React.
  const game = useRef<{ board: Board; piece: Piece | null; busy: boolean; over: boolean }>({
    board: emptyBoard(),
    piece: null,
    busy: false,
    over: false,
  })
  const levelRef = useRef(level)
  const langRef = useRef(lang)
  const sessionRef = useRef(session)
  const textRef = useRef(t)
  useLayoutEffect(() => {
    levelRef.current = level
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
    const piece = spawn(g.board, levelRef.current, g.piece?.color)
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
    setMessage({ kind: 'full' })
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
    setMessage({ kind: 'great', n: rows.length })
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

  const canAct = () => {
    const g = game.current
    return !!sceneRef.current && !!g.piece && !g.busy && !g.over
  }

  const act = useCallback(
    (kind: 'left' | 'right' | 'rotate' | 'down' | 'drop') => {
      const g = game.current
      if (!canAct() || !g.piece) return
      if (kind === 'drop') {
        g.piece = dropped(g.board, g.piece)
        g.busy = true
        draw()
        // Để kịp thấy viên gạch trượt xuống rồi mới gắn vào bảng.
        window.setTimeout(() => {
          g.busy = false
          land()
        }, 110)
        return
      }
      const next =
        kind === 'rotate'
          ? rotate(g.board, g.piece)
          : move(g.board, g.piece, kind === 'left' ? -1 : kind === 'right' ? 1 : 0, kind === 'down' ? -1 : 0)
      if (next) {
        g.piece = next
        draw()
      } else if (kind === 'down') land()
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

  // ---------- Vòng rơi ----------
  useEffect(() => {
    if (loading || failed) return
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'hidden') return
      act('down')
    }, FALL_MS[level])
    return () => window.clearInterval(timer)
  }, [level, loading, failed, act])

  // ---------- Chừa chỗ cho các thẻ kính trên và dưới ----------
  useEffect(() => {
    if (loading) return
    const host = hostRef.current
    if (!host) return
    const update = () => {
      const box = host.getBoundingClientRect()
      const top = topRef.current ? topRef.current.getBoundingClientRect().bottom - box.top : 0
      // Màn thấp (điện thoại xoay ngang): nút và thanh sao nằm ở hai góc dưới, bảng gạch dùng hết chiều cao ở giữa.
      const short = window.matchMedia('(orientation: landscape) and (max-height: 560px)').matches
      const bottom = !short && bottomRef.current ? box.bottom - bottomRef.current.getBoundingClientRect().top : 0
      sceneRef.current?.setInsets({ top: top + 6, bottom: bottom + 6 })
    }
    update()
    const ro = new ResizeObserver(update)
    ro.observe(host)
    if (topRef.current) ro.observe(topRef.current)
    if (bottomRef.current) ro.observe(bottomRef.current)
    return () => ro.disconnect()
  }, [loading])

  // ---------- Bàn phím ----------
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const map: Record<string, 'left' | 'right' | 'rotate' | 'down' | 'drop'> = {
        ArrowLeft: 'left',
        ArrowRight: 'right',
        ArrowUp: 'rotate',
        ArrowDown: 'down',
        ' ': 'drop',
      }
      const k = map[e.key]
      if (!k) return
      e.preventDefault()
      act(k)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [act])

  useEffect(() => {
    playLine(lang, 'blocks-intro')
  }, [lang])

  // ---------- Cử chỉ trên cảnh: kéo ngang, chạm để xoay, vuốt xuống để thả ----------
  const drag = useRef<{ id: number; x: number; y: number; t: number; cols: number; moved: boolean; cell: number } | null>(null)
  const onPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (drag.current) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      t: performance.now(),
      cols: 0,
      moved: false,
      cell: sceneRef.current?.cellPx() ?? 30,
    }
  }
  const onPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const dx = e.clientX - d.x
    const dy = e.clientY - d.y
    if (Math.hypot(dx, dy) > 12) d.moved = true
    // Đang vuốt xuống thì không kéo ngang nữa.
    if (dy > Math.abs(dx) * 1.5 && dy > d.cell) return
    const cols = Math.round(dx / d.cell)
    while (d.cols < cols) {
      act('right')
      d.cols++
    }
    while (d.cols > cols) {
      act('left')
      d.cols--
    }
  }
  const onPointerUp = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    drag.current = null
    const dx = e.clientX - d.x
    const dy = e.clientY - d.y
    const dt = performance.now() - d.t
    if (dy > Math.max(50, d.cell * 1.6) && dy > Math.abs(dx) * 1.2) act('drop')
    else if (!d.moved && dt < 400) act('rotate')
  }

  // Nút ◀ ▶: giữ để đi tiếp.
  const repeat = useRef(0)
  const stopRepeat = () => {
    window.clearTimeout(repeat.current)
    window.clearInterval(repeat.current)
  }
  useEffect(() => stopRepeat, [])
  const holdButton = (kind: 'left' | 'right') => ({
    onPointerDown: (e: ReactPointerEvent<HTMLButtonElement>) => {
      e.preventDefault()
      act(kind)
      stopRepeat()
      repeat.current = window.setTimeout(() => {
        repeat.current = window.setInterval(() => act(kind), 120)
      }, 320)
    },
    onPointerUp: stopRepeat,
    onPointerLeave: stopRepeat,
    onPointerCancel: stopRepeat,
    // Bàn phím, trình đọc màn hình: Enter / Space trên nút.
    onClick: (e: ReactMouseEvent) => {
      if (e.detail === 0) act(kind)
    },
  })

  const speak = () => {
    if (failed) return
    if (message.kind === 'great') playLine(lang, 'common-great')
    else playLine(lang, 'blocks-intro')
  }

  const replay = () => {
    session.restart()
    const g = game.current
    g.board = emptyBoard()
    g.piece = null
    g.busy = false
    g.over = false
    setMessage({ kind: 'intro' })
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

  const text = failed
    ? t.blocks.failed
    : message.kind === 'great'
      ? message.n > 1
        ? t.blocks.greatMany.replace('{n}', String(message.n))
        : t.blocks.great
      : t.blocks[message.kind]

  const pct = Math.round(load.progress * 100)

  // Nút chọn mức: ở dưới câu nhắc; điện thoại xoay ngang thì ở góc phải, trên nút xoay và thả (CSS chọn hiện một chỗ).
  const levelPicker = (place: 'top' | 'side') => (
    <div className={`glass bl-levels ${place}`} role="group" aria-label={t.common.level}>
      {LEVELS.map((l) => (
        <button key={l} type="button" className={l === level ? 'active' : ''} aria-pressed={l === level} onClick={() => setLevel(l)}>
          {t.common[l]}
        </button>
      ))}
    </div>
  )

  return (
    <div ref={hostRef} className="bl-game">
      <canvas
        key={attempt}
        ref={canvasRef}
        className="bl-canvas"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (drag.current = null)}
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

      {(!loading || failed) && (
        <div ref={topRef} className="bl-top">
          <button
            type="button"
            className="glass bl-prompt"
            onClick={() => (failed ? retry() : speak())}
            aria-label={failed ? t.blocks.retry : t.common.replay}
            aria-live="polite"
          >
            <span aria-hidden="true">{failed ? '↻' : message.kind === 'great' ? '🎉' : '🔊'}</span>
            <span>{text}</span>
            {failed && <span className="bl-retry">{t.blocks.retry}</span>}
            {failed && errorText && <small className="bl-error">{errorText}</small>}
          </button>
          {!failed && levelPicker('top')}
        </div>
      )}

      {!loading && (
        <div ref={bottomRef} className="bl-bottom">
          {levelPicker('side')}
          <div className="glass bl-stars">
            <StarBar stars={session.stars} />
          </div>
          <div className="bl-pad">
            <div className="bl-pad-group">
              <button type="button" className="glass bl-btn" aria-label={t.blocks.left} {...holdButton('left')}>
                ◀
              </button>
              <button type="button" className="glass bl-btn" aria-label={t.blocks.right} {...holdButton('right')}>
                ▶
              </button>
            </div>
            <div className="bl-pad-group">
              <button type="button" className="glass bl-btn" aria-label={t.blocks.rotate} onClick={() => act('rotate')}>
                ⟳
              </button>
              <button type="button" className="glass bl-btn drop" aria-label={t.blocks.drop} onClick={() => act('drop')}>
                ⬇
              </button>
            </div>
          </div>
        </div>
      )}

      {session.finished && <FinishScreen onReplay={replay} onExit={onExit} />}
    </div>
  )
}
