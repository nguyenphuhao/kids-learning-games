// Trò "Lăn bóng bowling": chơi một ván 10 frame theo luật thật (strike, spare, frame 10 được lăn thêm; xem
// scoring.ts). Cảnh 3D (Babylon.js, vật lý Havok) phủ kín màn hình: đường lăn gỗ ngoài vườn, 10 ki, thanh chắn hai
// bên để bóng không rơi xuống rãnh (xem BowlingScene.ts). Ném hai bước, tự chạy: mũi tên tự lắc, bé chạm để chốt
// hướng; rồi thanh lực (bên phải màn hình) tự chạy lên xuống, bé chạm để chốt lực và bóng lăn.
// Mỗi frame: lần lăn đầu với đủ 10 ki; chưa đổ hết thì lần lăn thứ hai với các ki còn đứng (ăn spare).
// Bảng điểm 10 frame nổi ở dưới màn hình. Cứ xong 2 frame được một sao; hết frame 10 thì hiện màn hình hoàn thành
// kèm tổng điểm và cộng một cúp.
// Babylon.js chỉ được tải khi mở trò này; file vật lý (wasm) bắt đầu tải ngay khi mở, song song với code.
// Lúc tải: thẻ kính giữa màn hình có thanh tiến độ và tên bước (tải trò, khởi động vật lý, dựng đường lăn).
// Bước nào đứng yên quá STALL_MS, hoặc dựng cảnh lỗi, thì hiện câu báo lỗi (kèm chi tiết, chữ nhỏ) và nút "Thử lại".
//
// Âm thanh: bowling-intro (chưa có file giọng đọc; thiếu file thì chỉ hiện chữ), number-1 … number-10,
// common-great, common-retry. Tiếng ki va nhau, chuông khi đổ hết 10 ki tổng hợp bằng Web Audio.

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { playLine } from '../../audio/audio'
import { sfxChime } from '../../audio/sfx'
import { useLanguage } from '../../i18n/useLanguage'
import { FinishScreen, StarBar } from '../shared/Rewards'
import { useSession, type GameProps } from '../shared/session'
import type { BowlingHandle } from './BowlingScene'
import { abortHavokWasm, havokProgress, loadHavokWasm } from './havokWasm'
import { buildFrames, currentTotal, FRAMES, nextRoll } from './scoring'
import '../shared/game.css'
import './bowling.css'

type Message =
  | { kind: 'intro' }
  | { kind: 'turn' }
  | { kind: 'rolling' }
  | { kind: 'down'; n: number }
  | { kind: 'strike' }
  | { kind: 'spare' }
  | { kind: 'miss' }

/** Thời gian xem kết quả trước khi xếp ki cho lần lăn tới. */
const RESULT_MS = 2600

/** Tiến độ tải không nhích chút nào trong chừng này thì báo lỗi kẹt (kèm tên bước). */
const STALL_MS = 20000

/** Bước tải: code Babylon.js và wasm, khởi động vật lý, dựng cảnh (ảnh, shader). */
type LoadStep = 'download' | 'physics' | 'scene'

export function BowlingGame({ id, onExit }: GameProps) {
  const session = useSession(id)
  const { lang, t } = useLanguage()
  const [message, setMessage] = useState<Message>({ kind: 'intro' })
  // Bước ném đang chờ bé chạm: chọn hướng (mũi tên lắc) hay chọn lực (thanh lực chạy).
  const [aimStep, setAimStep] = useState<'aim' | 'power'>('aim')
  const powerRef = useRef<HTMLSpanElement>(null)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  // Chi tiết lỗi (chữ nhỏ) để người lớn báo lại khi trò không tải được.
  const [errorText, setErrorText] = useState('')
  const [load, setLoad] = useState<{ step: LoadStep; progress: number; mb: string }>({ step: 'download', progress: 0, mb: '' })
  // Đổi số này để dựng lại canvas và cảnh 3D (bấm "Thử lại").
  const [attempt, setAttempt] = useState(0)
  const [rolls, setRolls] = useState<number[]>([])
  const canvasRef = useRef<HTMLCanvasElement>(null)
  // Lỗi lần đầu (thường do máy tạm mất WebGL) thì tự dựng lại một lần trước khi hiện nút "Thử lại".
  const autoRetried = useRef(false)
  const handleRef = useRef<BowlingHandle | null>(null)

  const frames = buildFrames(rolls)
  const total = currentTotal(frames)
  const next = nextRoll(rolls)

  const speak = (m: Message) => {
    if (m.kind === 'intro' || m.kind === 'turn') playLine(lang, 'bowling-intro')
    else if (m.kind === 'down') playLine(lang, `number-${m.n}`)
    else if (m.kind === 'strike' || m.kind === 'spare') playLine(lang, 'common-great')
    else if (m.kind === 'miss') playLine(lang, 'common-retry')
  }

  const onResult = (n: number) => {
    const before = nextRoll(rolls)
    const all = [...rolls, n]
    const after = nextRoll(all)
    // Đổ hết ki đang đứng: lần đầu (đủ 10 ki) là strike, lần sau là spare.
    const cleared = before.rerack ? n === 10 : n === 10 - rolls[rolls.length - 1]
    const m: Message = cleared ? (before.rerack ? { kind: 'strike' } : { kind: 'spare' }) : n === 0 ? { kind: 'miss' } : { kind: 'down', n }
    setRolls(all)
    setMessage(m)
    speak(m)
    if (cleared) sfxChime()
    // Xong một frame (lần lăn tới thuộc frame khác, hoặc hết ván): cứ 2 frame được một sao.
    const frameDone = after.over || after.frame !== before.frame
    const done = frameDone && (before.frame + 1) % 2 === 0 ? session.win() : false
    window.setTimeout(() => {
      if (after.over || done) {
        handleRef.current?.setEnabled(false)
        session.finish()
        return
      }
      if (after.rerack) handleRef.current?.reset()
      else handleRef.current?.nextBall()
      setMessage({ kind: 'turn' })
    }, RESULT_MS)
  }

  // Cảnh 3D gọi về qua ref để luôn dùng trạng thái và ngôn ngữ mới nhất.
  const resultRef = useRef(onResult)
  const textRef = useRef(t)
  useLayoutEffect(() => {
    resultRef.current = onResult
    textRef.current = t
  })

  // Tạo cảnh 3D (tải Babylon.js khi mở trò), huỷ khi rời trò hoặc khi thử lại.
  useEffect(() => {
    let cancelled = false
    let handle: BowlingHandle | null = null
    let codeDone = false
    let step: LoadStep = 'download'
    let stepStart = performance.now()
    let watch = 0
    const fail = (e: unknown) => {
      if (cancelled) return
      window.clearInterval(watch)
      abortHavokWasm()
      console.error('Bowling: không dựng được cảnh', e)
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
    // Thanh tiến độ: tải code 20%, tải wasm 50%, khởi động vật lý 10%, dựng cảnh 20% (nhích dần theo thời gian).
    // Tiến độ đứng yên quá STALL_MS thì báo kẹt ở bước đang làm.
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
        const tb = textRef.current.bowling
        fail(new Error(`${tb.stuck}: ${tb.steps[shown]} (${Math.round(progress * 100)}%)`))
      }
    }, 250)
    // Bắt đầu tải wasm ngay, không đợi code Babylon.js (lỗi được xử lý trong createBowling).
    loadHavokWasm().catch(() => {})
    import('./BowlingScene')
      .then(({ createBowling }) => {
        codeDone = true
        if (cancelled || !canvasRef.current) return null
        return createBowling(canvasRef.current, {
          onRoll: () => setMessage({ kind: 'rolling' }),
          onAimStep: setAimStep,
          onResult: (n) => resultRef.current(n),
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

  useEffect(() => {
    playLine(lang, 'bowling-intro')
  }, [lang])

  const replay = () => {
    session.restart()
    setRolls([])
    handleRef.current?.reset()
    handleRef.current?.setEnabled(true)
    setMessage({ kind: 'intro' })
  }

  const retry = () => {
    // Ván đang chơi giữ nguyên điểm; dựng lại cảnh từ đầu frame hiện tại.
    if (!next.rerack) setRolls((r) => r.slice(0, r.length - 1))
    setMessage({ kind: 'turn' })
    setLoading(true)
    setFailed(false)
    setAttempt((a) => a + 1)
  }

  const turnText = t.bowling.turn
    .replace('{frame}', String(next.frame + 1))
    .replace('{ball}', String(next.ball + 1))
  const stepText = aimStep === 'aim' ? t.bowling.aim : t.bowling.power
  // Đang chờ bé ném (chưa lăn, chưa có kết quả).
  const waiting = !loading && !failed && !session.finished && (message.kind === 'intro' || message.kind === 'turn')
  const showPower = waiting && aimStep === 'power'

  // Thanh lực: đọc lực đang chạy từ cảnh 3D mỗi khung hình.
  useEffect(() => {
    if (!showPower) return
    let raf = 0
    const tick = () => {
      const p = handleRef.current?.power() ?? 0
      if (powerRef.current) powerRef.current.style.height = `${Math.round(p * 100)}%`
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [showPower])

  const text = failed
    ? t.bowling.failed
    : message.kind === 'down'
        ? t.bowling.down.replace('{n}', String(message.n))
        : message.kind === 'turn'
          ? `${turnText} · ${stepText}`
          : message.kind === 'intro'
            ? stepText
            : t.bowling[message.kind]

  return (
    <div className="bw-game">
      <canvas key={attempt} ref={canvasRef} className="bw-canvas" />
      {loading && !failed && (
        <div className="glass bw-loading" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(load.progress * 100)} aria-label={t.bowling.loading}>
          <span className="bw-loading-icon" aria-hidden="true">🎳</span>
          <span className="bw-loading-title">{t.bowling.loading}</span>
          <span className="bw-bar">
            <span style={{ width: `${Math.round(load.progress * 100)}%` }} />
          </span>
          <span className="bw-loading-step">
            {t.bowling.steps[load.step]}
            {load.step === 'download' && load.mb ? ` · ${lang === 'vi' ? load.mb.replace(/\./g, ',') : load.mb}` : ''} · {Math.round(load.progress * 100)}%
          </span>
        </div>
      )}
      {(!loading || failed) && (
      <button
        type="button"
        className="glass bw-prompt"
        onClick={() => (failed ? retry() : speak(message))}
        aria-label={failed ? t.bowling.retry : t.common.replay}
        aria-live="polite"
      >
        <span className="bw-speaker" aria-hidden="true">
          {failed ? '↻' : '🔊'}
        </span>
        <span>{text}</span>
        {failed && <span className="bw-retry">{t.bowling.retry}</span>}
        {failed && errorText && <small className="bw-error">{errorText}</small>}
      </button>
      )}
      {!loading && (
      <div className="glass bw-score" aria-label={`${t.bowling.total}: ${total}`}>
        {frames.map((f, i) => (
          <div key={i} className={`bw-frame${i === FRAMES - 1 ? ' last' : ''}${!next.over && i === next.frame ? ' now' : ''}`}>
            <span className="bw-frame-no">{i + 1}</span>
            <span className="bw-marks">
              {Array.from({ length: i === FRAMES - 1 ? 3 : 2 }, (_, k) => (
                <span key={k} className={`bw-mark${f.marks[k] === 'X' || f.marks[k] === '/' ? ' hit' : ''}`}>
                  {f.marks[k] ?? ''}
                </span>
              ))}
            </span>
            <span className="bw-total">{f.total ?? ''}</span>
          </div>
        ))}
      </div>
      )}
      {!loading && <StarBar stars={session.stars} />}
      {showPower && (
        <div className="glass bw-power" aria-hidden="true">
          <span className="bw-power-label">{t.bowling.powerLabel}</span>
          <span className="bw-power-track">
            <span ref={powerRef} className="bw-power-fill" />
          </span>
        </div>
      )}
      {session.finished && (
        <FinishScreen onReplay={replay} onExit={onExit} text={t.bowling.finish.replace('{n}', String(total))} />
      )}
    </div>
  )
}
