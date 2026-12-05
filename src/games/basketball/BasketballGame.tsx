// Trò "Ném bóng rổ": ném bóng vào rổ trong 90 giây, đếm số quả vào và ghi kỷ lục trên máy. Không có câu hỏi hay
// mức chơi. Cảnh 3D (Babylon.js, vật lý Havok) phủ kín màn hình: sân bóng rổ ngoài vườn (xem BasketballScene.ts).
// Không có thẻ chữ hướng dẫn trên cảnh (để không che khung hình): câu hướng dẫn chỉ đọc bằng giọng.
// Bé kéo ngược như ná thun rồi thả tay để ném (chạm thì ném thẳng); đang kéo có thanh lực (vùng xanh là vừa đẹp),
// mũi tên chỉ hướng và chấm vẽ đường bay trên cảnh. Đồng hồ bắt đầu chạy từ quả ném đầu tiên. Mỗi quả vào được 1 điểm,
// giọng đọc số điểm (tới 10 đọc bằng file giọng, trên 10 đọc bằng giọng trình duyệt). Hết giờ có còi, hiện màn hình
// kết quả với số quả vào và kỷ lục; vào được ít nhất một quả thì cộng một cúp như các trò khác.
// Babylon.js chỉ được tải khi mở trò này.
//
// Lúc tải: thẻ kính giữa màn hình có thanh tiến độ và tên bước (tải trò, khởi động vật lý, dựng sân), theo AGENTS.md.
// Tiến độ đứng yên quá STALL_MS hoặc dựng cảnh lỗi thì tự thử lại một lần, rồi báo lỗi (kèm chi tiết) và nút "Thử lại".
// Lớp CSS dùng tiền tố bb- (trò Lắp gạch 3D đã dùng bk-).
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
import { abortHavokWasm, havokProgress, loadHavokWasm } from '../bowling/havokWasm'
import type { AimState, BasketballHandle } from './BasketballScene'
import '../shared/game.css'
import './basketball.css'

/** Thời gian một ván (giây). */
const ROUND_SECONDS = 90
/** Sau còi hết giờ, đợi chút cho bóng rơi rồi mới hiện kết quả. */
const END_DELAY_MS = 1800
const RECORD_KEY = 'record-basketball'

type Phase = 'ready' | 'playing' | 'ended'

/** Tiến độ tải không nhích chút nào trong chừng này thì huỷ, thử lại một lần, rồi báo kẹt (kèm tên bước). */
const STALL_MS = 20000

/** Bước tải: code Babylon.js và wasm, khởi động vật lý, dựng cảnh (ảnh, shader). */
type LoadStep = 'download' | 'physics' | 'scene'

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
  const [aim, setAim] = useState<AimState | null>(null)
  const [pop, setPop] = useState(0) // đổi để chạy lại hiệu ứng nảy số điểm
  // Dựng cảnh lỗi: tự thử lại một lần, lỗi nữa thì hiện nút "Thử lại".
  const [attempt, setAttempt] = useState(0)
  const [failed, setFailed] = useState(false)
  // Chi tiết lỗi (chữ nhỏ) để người lớn báo lại khi trò không tải được.
  const [errorText, setErrorText] = useState('')
  const [load, setLoad] = useState<{ step: LoadStep; progress: number; mb: string }>({ step: 'download', progress: 0, mb: '' })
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
  const textRef = useRef(t)
  useLayoutEffect(() => {
    throwRef.current = onThrow
    scoreCbRef.current = onScore
    endRef.current = endRound
    textRef.current = t
  })

  // Tạo cảnh 3D (tải Babylon.js khi mở trò), huỷ khi rời trò hoặc khi thử lại.
  useEffect(() => {
    let cancelled = false
    let handle: BasketballHandle | null = null
    let codeDone = false
    let step: LoadStep = 'download'
    let stepStart = performance.now()
    let watch = 0
    const fail = (e: unknown) => {
      if (cancelled) return
      window.clearInterval(watch)
      abortHavokWasm()
      console.error('Basketball: không dựng được cảnh', e)
      handle?.destroy()
      handle = null
      handleRef.current = null
      if (!autoRetried.current) {
        autoRetried.current = true
        window.setTimeout(() => setAttempt((a) => a + 1), 800)
        return
      }
      setErrorText(e instanceof Error ? e.message : String(e))
      setFailed(true)
    }
    // Thanh tiến độ (như trò bowling): tải code 20%, tải wasm 50%, khởi động vật lý 10%, dựng cảnh 20% (nhích dần
    // theo thời gian). Tiến độ đứng yên quá STALL_MS thì coi là kẹt ở bước đang làm.
    let lastSig = ''
    let lastChange = performance.now()
    watch = window.setInterval(() => {
      const w = havokProgress()
      const now = performance.now()
      let progress = (codeDone ? 0.2 : 0) + 0.5 * w
      if (step === 'scene') progress = 0.8 + 0.18 * (1 - Math.exp(-(now - stepStart) / 2500))
      else if (step === 'physics' && w >= 1) progress = 0.75
      const mb = `${(w * 2.1).toFixed(1)}/2.1 MB`
      // Đang đợi wasm tải về thì vẫn hiện "Đang tải trò" kèm số MB.
      const shown: LoadStep = step === 'scene' ? 'scene' : !codeDone || w < 1 ? 'download' : step
      setLoad({ step: shown, progress, mb })
      const sig = `${codeDone}|${Math.round(w * 200)}|${step}|${step === 'scene' ? Math.floor((now - stepStart) / 1000) : ''}`
      if (sig !== lastSig) {
        lastSig = sig
        lastChange = now
      } else if (now - lastChange > STALL_MS) {
        const tb = textRef.current.basketball
        fail(new Error(`${tb.stuck}: ${tb.steps[shown]} (${Math.round(progress * 100)}%)`))
      }
    }, 250)
    // Bắt đầu tải file vật lý (wasm, nặng nhất) ngay, song song với code Babylon.js.
    loadHavokWasm().catch(() => {})
    import('./BasketballScene')
      .then(({ createBasketball }) => {
        codeDone = true
        if (cancelled || !canvasRef.current) return null
        return createBasketball(canvasRef.current, {
          onThrow: () => throwRef.current(),
          onScore: () => scoreCbRef.current(),
          onAim: setAim,
          onStage: (s) => {
            step = s
            stepStart = performance.now()
          },
        })
      })
      .then((h) => {
        if (!h) return
        if (cancelled) {
          h.destroy()
          return
        }
        window.clearInterval(watch)
        handle = h
        handleRef.current = h
        if (phaseRef.current === 'ended') h.setEnabled(false)
        setLoading(false)
      })
      .catch(fail)
    return () => {
      cancelled = true
      window.clearInterval(watch)
      handle?.destroy()
      handleRef.current = null
    }
  }, [attempt])

  const retry = () => {
    setFailed(false)
    setErrorText('')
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
    <div className="bb-game">
      <canvas key={attempt} ref={canvasRef} className="bb-canvas" />
      {loading && !failed && (
        <div
          className="glass bb-loading"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(load.progress * 100)}
          aria-label={t.basketball.loading}
        >
          <span className="bb-loading-icon" aria-hidden="true">🏀</span>
          <span className="bb-loading-title">{t.basketball.loading}</span>
          <span className="bb-bar">
            <span style={{ width: `${Math.round(load.progress * 100)}%` }} />
          </span>
          <span className="bb-loading-step">
            {t.basketball.steps[load.step]}
            {load.step === 'download' && load.mb ? ` · ${lang === 'vi' ? load.mb.replace(/\./g, ',') : load.mb}` : ''} ·{' '}
            {Math.round(load.progress * 100)}%
          </span>
        </div>
      )}
      {!loading && (
      <div className="bb-hud">
        <div className={`glass bb-chip bb-time${phase === 'playing' && left <= 10 ? ' hurry' : ''}`} aria-label={t.basketball.time}>
          <span aria-hidden="true">⏱</span>
          <b>{fmt(left)}</b>
        </div>
        <div className="glass bb-chip bb-score" aria-label={t.basketball.score} aria-live="polite">
          <span aria-hidden="true">🏀</span>
          <b key={pop} className={pop ? 'pop' : ''}>
            {score}
          </b>
        </div>
        <div className="glass bb-chip bb-record" aria-label={t.basketball.record}>
          <span aria-hidden="true">🏆</span>
          <b>{record}</b>
        </div>
      </div>
      )}
      {!loading && aim && (
        <div className={`glass bb-gauge${aim.good ? ' good' : ''}`} aria-hidden="true">
          <span className="bb-gauge-label">{t.basketball.power}</span>
          <span className="bb-gauge-bar">
            <span className="bb-gauge-zone" style={{ bottom: `${aim.zone[0] * 100}%`, height: `${(aim.zone[1] - aim.zone[0]) * 100}%` }} />
            <span className="bb-gauge-fill" style={{ height: `${aim.power * 100}%` }} />
          </span>
          <span className="bb-gauge-arrow" style={{ transform: `rotate(${((aim.angle * 180) / Math.PI) * 2.5}deg)` }}>
            ↑
          </span>
        </div>
      )}
      {failed && (
        <button type="button" className="glass bb-retry" onClick={retry}>
          <span className="bb-retry-text">{t.basketball.failed}</span>
          <span className="bb-retry-button">
            <span aria-hidden="true">↻</span> {t.basketball.retry}
          </span>
          {errorText && <small className="bb-error">{errorText}</small>}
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
