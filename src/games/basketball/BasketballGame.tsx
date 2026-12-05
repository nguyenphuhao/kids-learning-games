// Trò "Ném bóng rổ": ném bóng vào rổ trong 90 giây, đếm số quả vào và ghi kỷ lục trên máy. Không có câu hỏi hay
// mức chơi. Cảnh 3D (Babylon.js, vật lý Havok) phủ kín màn hình: sân bóng rổ ngoài vườn (xem BasketballScene.ts).
// Không có thẻ chữ hướng dẫn trên cảnh (để không che khung hình): câu hướng dẫn chỉ đọc bằng giọng.
// Bé vuốt lên để ném (chạm thì ném thẳng). Đồng hồ bắt đầu chạy từ quả ném đầu tiên. Mỗi quả vào được 1 điểm,
// giọng đọc số điểm (tới 10 đọc bằng file giọng, trên 10 đọc bằng giọng trình duyệt). Hết giờ có còi, hiện màn hình
// kết quả với số quả vào và kỷ lục; vào được ít nhất một quả thì cộng một cúp như các trò khác.
// Babylon.js chỉ được tải khi mở trò này.
//
// Âm thanh: number-1 … number-10 (file giọng); câu hướng dẫn, kết quả đọc bằng giọng trình duyệt (speakText).
// Tiếng chạm vành, chuông khi vào rổ, còi hết giờ tổng hợp bằng Web Audio.

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { playLine, speakText } from '../../audio/audio'
import { sfxAlarm, sfxChime, sfxHorn } from '../../audio/sfx'
import { useLanguage } from '../../i18n/useLanguage'
import { loadValue, saveValue } from '../../lib/storage'
import { FinishScreen } from '../shared/Rewards'
import { useSession, type GameProps } from '../shared/session'
import { loadHavokWasm } from '../bowling/havokWasm'
import type { BasketballHandle } from './BasketballScene'
import '../shared/game.css'
import './basketball.css'

/** Thời gian một ván (giây). */
const ROUND_SECONDS = 90
/** Sau còi hết giờ, đợi chút cho bóng rơi rồi mới hiện kết quả. */
const END_DELAY_MS = 1800
const RECORD_KEY = 'record-basketball'

type Phase = 'ready' | 'playing' | 'ended'

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

export function BasketballGame({ id, onExit }: GameProps) {
  const session = useSession(id)
  const { lang, t } = useLanguage()
  const [loading, setLoading] = useState(true)
  const [phase, setPhase] = useState<Phase>('ready')
  const [score, setScore] = useState(0)
  const [left, setLeft] = useState(ROUND_SECONDS)
  const [record, setRecord] = useState(() => loadValue<number>(RECORD_KEY, 0))
  const [newRecord, setNewRecord] = useState(false)
  const [showResult, setShowResult] = useState(false)
  const [pop, setPop] = useState(0) // đổi để chạy lại hiệu ứng nảy số điểm
  // Dựng cảnh lỗi: tự thử lại một lần, lỗi nữa thì hiện nút "Thử lại".
  const [attempt, setAttempt] = useState(0)
  const [failed, setFailed] = useState(false)
  const autoRetried = useRef(false)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const handleRef = useRef<BasketballHandle | null>(null)
  const endAtRef = useRef(0)
  const scoreRef = useRef(0)
  const phaseRef = useRef<Phase>('ready')

  const setPhaseBoth = (p: Phase) => {
    phaseRef.current = p
    setPhase(p)
  }

  const onThrow = () => {
    if (phaseRef.current !== 'ready') return
    endAtRef.current = performance.now() + ROUND_SECONDS * 1000
    setPhaseBoth('playing')
  }

  const onScore = () => {
    if (phaseRef.current === 'ended') return
    const n = scoreRef.current + 1
    scoreRef.current = n
    setScore(n)
    setPop((x) => x + 1)
    sfxChime()
    if (n <= 10) playLine(lang, `number-${n}`)
    else speakText(lang, String(n))
  }

  const endRound = () => {
    setPhaseBoth('ended')
    setLeft(0)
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
      const line = (isRecord ? t.basketball.newRecord + ' ' : '') + t.basketball.result.replace('{n}', String(n))
      // Lời khen của màn hình hoàn thành đọc trước, rồi tới số quả vào.
      window.setTimeout(() => speakText(lang, n > 0 ? line : t.basketball.zero), n > 0 ? 1600 : 0)
    }, END_DELAY_MS)
  }

  // Cảnh 3D gọi về qua ref để luôn dùng trạng thái và ngôn ngữ mới nhất.
  const throwRef = useRef(onThrow)
  const scoreCbRef = useRef(onScore)
  const endRef = useRef(endRound)
  useLayoutEffect(() => {
    throwRef.current = onThrow
    scoreCbRef.current = onScore
    endRef.current = endRound
  })

  // Tạo cảnh 3D (tải Babylon.js khi mở trò), huỷ khi rời trò hoặc khi thử lại.
  useEffect(() => {
    let cancelled = false
    let handle: BasketballHandle | null = null
    const fail = (e: unknown) => {
      if (cancelled) return
      console.error('Basketball: không dựng được cảnh', e)
      handle?.destroy()
      handle = null
      handleRef.current = null
      if (!autoRetried.current) {
        autoRetried.current = true
        window.setTimeout(() => setAttempt((a) => a + 1), 800)
        return
      }
      setFailed(true)
    }
    // Bắt đầu tải file vật lý (wasm, nặng nhất) ngay, song song với code Babylon.js.
    loadHavokWasm().catch(() => {})
    import('./BasketballScene')
      .then(({ createBasketball }) => {
        if (cancelled || !canvasRef.current) return null
        return createBasketball(canvasRef.current, {
          onThrow: () => throwRef.current(),
          onScore: () => scoreCbRef.current(),
        })
      })
      .then((h) => {
        if (!h) return
        if (cancelled) {
          h.destroy()
          return
        }
        handle = h
        handleRef.current = h
        if (phaseRef.current === 'ended') h.setEnabled(false)
        setLoading(false)
      })
      .catch(fail)
    return () => {
      cancelled = true
      handle?.destroy()
      handleRef.current = null
    }
  }, [attempt])

  const retry = () => {
    setFailed(false)
    setLoading(true)
    setAttempt((a) => a + 1)
  }

  // Đồng hồ đếm ngược. 10 giây cuối có tiếng báo.
  useEffect(() => {
    if (phase !== 'playing') return
    let warned = false
    const timer = window.setInterval(() => {
      const s = Math.max(0, Math.ceil((endAtRef.current - performance.now()) / 1000))
      setLeft(s)
      if (s <= 10 && !warned) {
        warned = true
        sfxAlarm()
      }
      if (s <= 0) {
        window.clearInterval(timer)
        endRef.current()
      }
    }, 200)
    return () => window.clearInterval(timer)
  }, [phase])

  useEffect(() => {
    if (!loading) speakText(lang, t.basketball.intro)
  }, [lang, loading, t.basketball.intro])

  const replay = () => {
    session.restart()
    scoreRef.current = 0
    setScore(0)
    setLeft(ROUND_SECONDS)
    setNewRecord(false)
    setShowResult(false)
    setPhaseBoth('ready')
    handleRef.current?.reset()
    handleRef.current?.setEnabled(true)
    speakText(lang, t.basketball.intro)
  }

  const resultText = newRecord
    ? `${t.basketball.newRecord} ${t.basketball.result.replace('{n}', String(score))}`
    : score > 0
      ? t.basketball.result.replace('{n}', String(score))
      : t.basketball.zero

  return (
    <div className="bk-game">
      <canvas ref={canvasRef} className="bk-canvas" />
      <div className="bk-hud">
        <div className={`glass bk-chip bk-time${phase === 'playing' && left <= 10 ? ' hurry' : ''}`} aria-label={t.basketball.time}>
          <span aria-hidden="true">⏱</span>
          <b>{fmt(left)}</b>
        </div>
        <div className="glass bk-chip bk-score" aria-label={t.basketball.score} aria-live="polite">
          <span aria-hidden="true">🏀</span>
          <b key={pop} className={pop ? 'pop' : ''}>
            {score}
          </b>
        </div>
        <div className="glass bk-chip bk-record" aria-label={t.basketball.record}>
          <span aria-hidden="true">🏆</span>
          <b>{record}</b>
        </div>
      </div>
      {failed && (
        <button type="button" className="glass bk-retry" onClick={retry}>
          <span aria-hidden="true">↻</span> {t.basketball.retry}
          <small>{t.basketball.failed}</small>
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
