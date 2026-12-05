// Trò "Bắn trứng": bắn trứng màu lên lưới, từ 3 quả cùng màu nối nhau trở lên thì vỡ, gà con nhảy ra.
// Không có hướng dẫn (chữ hay giọng đọc) và không chia mức chơi. Tính điểm: mỗi quả vỡ 1 điểm, mỗi quả rơi 2 điểm.
// Bắn hết trứng thì sang lưới mới khó hơn một chút (thêm màu, thêm hàng, thêm hàng mới sớm hơn), điểm giữ nguyên.
// Trứng chạm vạch đỏ là hết ván: hiện điểm và kỷ lục (lưu trên máy); có điểm thì cộng một cúp như các trò khác.
// Cảnh 3D (Babylon.js) phủ kín màn hình (EggScene.ts, luật chơi trong EggBoard.ts); điểm và kỷ lục là thẻ kính mờ nổi
// trên cảnh (.glass, theo AGENTS.md). Babylon.js chỉ được tải khi mở trò này.
//
// Lúc tải: thẻ kính giữa màn hình có thanh tiến độ và tên bước (tải trò, dựng cảnh), theo AGENTS.md.
// Tiến độ đứng yên quá STALL_MS hoặc dựng cảnh lỗi thì tự thử lại một lần, rồi báo lỗi (kèm chi tiết) và nút "Thử lại".
// Không tải được file code (web vừa cập nhật, tên file đổi) thì tự tải lại trang một lần; nút "Thử lại" cũng tải lại trang.
// Lớp CSS dùng tiền tố eg-.

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { speakText } from '../../audio/audio'
import { sfxChime, sfxHorn } from '../../audio/sfx'
import { useLanguage } from '../../i18n/useLanguage'
import { loadValue, saveValue } from '../../lib/storage'
import { FinishScreen } from '../shared/Rewards'
import { useSession, type GameProps } from '../shared/session'
import type { EggHandle, EggLevel, Insets } from './EggScene'
import '../shared/game.css'
import './eggs.css'

const RECORD_KEY = 'record-eggs'
/** Sau khi thua, đợi chút cho trứng rung rồi mới hiện kết quả. */
const END_DELAY_MS = 900
/** Tiến độ tải không nhích chút nào trong chừng này thì huỷ, thử lại một lần, rồi báo kẹt (kèm tên bước). */
const STALL_MS = 20000

type LoadStep = 'download' | 'scene'

/** Đánh dấu đã tải lại trang một lần vì lỗi tải file code (tránh tải lại mãi). */
const RELOAD_FLAG = 'eggs-chunk-reload'

/**
 * Lỗi tải file code của trò (thường gặp ngay sau khi web cập nhật: trang đang mở còn giữ tên file cũ, máy chủ đã
 * thay file mới). Trình duyệt nhớ lượt tải hỏng nên thử import lại cũng hỏng; phải tải lại trang.
 */
function isChunkError(e: unknown) {
  const m = e instanceof Error ? e.message : String(e)
  return /dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(m)
}

/** Lưới thứ n (từ 0): mỗi lưới khó hơn một chút. */
function levelFor(n: number): EggLevel {
  return {
    colors: Math.min(5, 3 + Math.floor(n / 2)),
    rows: Math.min(7, 4 + n),
    missesPerRow: Math.max(4, 7 - n),
    guide: 1,
  }
}

export function EggGame({ id, onExit }: GameProps) {
  const session = useSession(id)
  const { lang, t } = useLanguage()
  const [loading, setLoading] = useState(true)
  const [score, setScore] = useState(0)
  const [record, setRecord] = useState(() => loadValue<number>(RECORD_KEY, 0))
  const [newRecord, setNewRecord] = useState(false)
  const [showResult, setShowResult] = useState(false)
  const [pop, setPop] = useState(0) // đổi để chạy lại hiệu ứng nảy số điểm
  const [attempt, setAttempt] = useState(0)
  const [failed, setFailed] = useState(false)
  const [errorText, setErrorText] = useState('')
  const [load, setLoad] = useState<{ step: LoadStep; progress: number }>({ step: 'download', progress: 0 })
  const autoRetried = useRef(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const handleRef = useRef<EggHandle | null>(null)
  const scoreRef = useRef(0)
  const boardNo = useRef(0)
  const endedRef = useRef(false)

  const onScore = (points: number) => {
    if (endedRef.current) return
    scoreRef.current += points
    setScore(scoreRef.current)
    setPop((x) => x + 1)
  }

  const onClear = () => {
    if (endedRef.current) return
    sfxChime()
    boardNo.current++
    window.setTimeout(() => handleRef.current?.newBoard(levelFor(boardNo.current)), 600)
  }

  const onLose = () => {
    if (endedRef.current) return
    endedRef.current = true
    handleRef.current?.setEnabled(false)
    sfxHorn()
    window.setTimeout(() => {
      const n = scoreRef.current
      const best = loadValue<number>(RECORD_KEY, 0)
      const isRecord = n > 0 && n > best
      if (isRecord) {
        saveValue(RECORD_KEY, n)
        setRecord(n)
      }
      setNewRecord(isRecord)
      setShowResult(true)
      if (n > 0) session.finish()
      const line = (isRecord ? t.eggs.newRecord + ' ' : '') + t.eggs.result.replace('{n}', String(n))
      // Lời khen của màn hình hoàn thành đọc trước, rồi tới số điểm.
      window.setTimeout(() => speakText(lang, n > 0 ? line : t.eggs.zero), n > 0 ? 1600 : 0)
    }, END_DELAY_MS)
  }

  // Cảnh gọi về qua ref để luôn dùng trạng thái và ngôn ngữ mới nhất.
  const scoreCb = useRef(onScore)
  const clearCb = useRef(onClear)
  const loseCb = useRef(onLose)
  const textRef = useRef(t)
  useLayoutEffect(() => {
    scoreCb.current = onScore
    clearCb.current = onClear
    loseCb.current = onLose
    textRef.current = t
  })

  // Chỗ thanh trên và thẻ điểm che, để lưới trứng nằm vào phần còn trống.
  const getInsets = (): Insets => {
    const canvas = canvasRef.current
    const root = rootRef.current
    if (!canvas || !root) return { top: 0, left: 0 }
    const c = canvas.getBoundingClientRect()
    const els = [root.closest('.game-screen')?.querySelector('.game-header'), root.querySelector('.eg-hud')]
    const bottom = Math.max(0, ...els.map((el) => (el ? el.getBoundingClientRect().bottom - c.top : 0)))
    return { top: bottom + 4, left: 0 }
  }

  // Tạo cảnh 3D (tải Babylon.js khi mở trò), huỷ khi rời trò hoặc khi thử lại.
  useEffect(() => {
    let cancelled = false
    let handle: EggHandle | null = null
    let step: LoadStep = 'download'
    let stepStart = performance.now()
    let watch = 0
    const fail = (e: unknown) => {
      if (cancelled) return
      window.clearInterval(watch)
      console.error('Eggs: không dựng được cảnh', e)
      handle?.destroy()
      handle = null
      handleRef.current = null
      if (isChunkError(e) && !sessionStorage.getItem(RELOAD_FLAG)) {
        sessionStorage.setItem(RELOAD_FLAG, '1')
        window.location.reload()
        return
      }
      if (!autoRetried.current) {
        autoRetried.current = true
        window.setTimeout(() => setAttempt((a) => a + 1), 800)
        return
      }
      setErrorText(e instanceof Error ? e.message : String(e))
      setFailed(true)
    }
    // Thanh tiến độ: tải code 0–48% (không đếm được byte của import nên nhích dần theo thời gian), dựng cảnh (ảnh,
    // mô hình, shader) 50–98%. Một bước kéo dài quá STALL_MS thì coi là kẹt ở bước đó.
    watch = window.setInterval(() => {
      const now = performance.now()
      const k = 1 - Math.exp(-(now - stepStart) / 2500)
      const progress = step === 'download' ? 0.48 * k : 0.5 + 0.48 * k
      setLoad({ step, progress })
      if (now - stepStart > STALL_MS) {
        const te = textRef.current.eggs
        fail(new Error(`${te.stuck}: ${te.steps[step]} (${Math.round(progress * 100)}%)`))
      }
    }, 250)
    import('./EggScene')
      .then(({ createEggScene }) => {
        if (cancelled || !canvasRef.current) return null
        step = 'scene'
        stepStart = performance.now()
        return createEggScene(
          canvasRef.current,
          {
            onScore: (n) => scoreCb.current(n),
            onClear: () => clearCb.current(),
            onLose: () => loseCb.current(),
          },
          getInsets,
        )
      })
      .then((h) => {
        if (!h) return
        if (cancelled) {
          h.destroy()
          return
        }
        window.clearInterval(watch)
        sessionStorage.removeItem(RELOAD_FLAG)
        handle = h
        handleRef.current = h
        h.newBoard(levelFor(boardNo.current))
        if (endedRef.current) h.setEnabled(false)
        setLoading(false)
      })
      .catch(fail)
    return () => {
      cancelled = true
      window.clearInterval(watch)
      handle?.destroy()
      handleRef.current = null
    }
    // getInsets chỉ đọc DOM qua ref nên không cần chạy lại.
  }, [attempt])

  // Thẻ điểm hiện sau khi tải xong: tính lại chỗ trống để lưới trứng không nằm dưới thẻ.
  useLayoutEffect(() => {
    if (!loading) handleRef.current?.relayout()
  }, [loading])

  const retry = () => {
    // Không tải được file code: tải lại trang để lấy bản web mới nhất.
    if (isChunkError(errorText)) {
      window.location.reload()
      return
    }
    setFailed(false)
    setErrorText('')
    setLoading(true)
    setAttempt((a) => a + 1)
  }

  const replay = () => {
    session.restart()
    scoreRef.current = 0
    boardNo.current = 0
    endedRef.current = false
    setScore(0)
    setNewRecord(false)
    setShowResult(false)
    handleRef.current?.newBoard(levelFor(0))
    handleRef.current?.setEnabled(true)
  }

  const resultText = newRecord
    ? `${t.eggs.newRecord} ${t.eggs.result.replace('{n}', String(score))}`
    : score > 0
      ? t.eggs.result.replace('{n}', String(score))
      : t.eggs.zero

  return (
    <div className="eg-game" ref={rootRef}>
      <canvas key={attempt} ref={canvasRef} className="eg-canvas" />
      {loading && !failed && (
        <div
          className="glass eg-loading"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(load.progress * 100)}
          aria-label={t.eggs.loading}
        >
          <span className="eg-loading-icon" aria-hidden="true">🥚</span>
          <span className="eg-loading-title">{t.eggs.loading}</span>
          <span className="eg-bar">
            <span style={{ width: `${Math.round(load.progress * 100)}%` }} />
          </span>
          <span className="eg-loading-step">
            {t.eggs.steps[load.step]} · {Math.round(load.progress * 100)}%
          </span>
        </div>
      )}
      {!loading && (
        <div className="eg-hud">
          <div className="glass eg-chip eg-score" aria-label={t.eggs.score} aria-live="polite">
            <span aria-hidden="true">🐣</span>
            <b key={pop} className={pop ? 'pop' : ''}>
              {score}
            </b>
          </div>
          <div className="glass eg-chip" aria-label={t.eggs.record}>
            <span aria-hidden="true">🏆</span>
            <b>{record}</b>
          </div>
        </div>
      )}
      {failed && (
        <button type="button" className="glass eg-retry" onClick={retry}>
          <span className="eg-retry-text">{t.eggs.failed}</span>
          <span className="eg-retry-button">
            <span aria-hidden="true">↻</span> {t.eggs.retry}
          </span>
          {errorText && <small className="eg-error">{errorText}</small>}
        </button>
      )}
      {showResult &&
        (score > 0 ? (
          <FinishScreen onReplay={replay} onExit={onExit} text={resultText} />
        ) : (
          <div className="g-finish" role="dialog" aria-label={resultText}>
            <p className="g-finish-text">{resultText}</p>
            <div className="g-finish-buttons">
              <button type="button" onClick={replay}>
                <span aria-hidden="true">↻</span> {t.common.playAgain}
              </button>
              <button type="button" onClick={onExit}>
                <span aria-hidden="true">⌂</span> {t.common.home}
              </button>
            </div>
          </div>
        ))}
    </div>
  )
}
