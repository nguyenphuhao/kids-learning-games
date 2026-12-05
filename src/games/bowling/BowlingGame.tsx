// Trò "Lăn bóng bowling": chơi một ván 10 frame theo luật thật (strike, spare, frame 10 được lăn thêm; xem
// scoring.ts). Cảnh 3D (Babylon.js, vật lý Havok) phủ kín màn hình: đường lăn gỗ ngoài vườn, 10 ki, thanh chắn hai
// bên để bóng không rơi xuống rãnh (xem BowlingScene.ts). Bé vuốt lên để lăn bóng (chạm thì bóng lăn thẳng).
// Mỗi frame: lần lăn đầu với đủ 10 ki; chưa đổ hết thì lần lăn thứ hai với các ki còn đứng (ăn spare).
// Bảng điểm 10 frame nổi ở dưới màn hình. Cứ xong 2 frame được một sao; hết frame 10 thì hiện màn hình hoàn thành
// kèm tổng điểm và cộng một cúp.
// Babylon.js chỉ được tải khi mở trò này; file vật lý (wasm) bắt đầu tải ngay khi mở, song song với code.
// Dựng cảnh lỗi thì hiện câu báo lỗi (kèm chi tiết lỗi, chữ nhỏ) và nút "Thử lại" thay vì đứng ở màn hình chờ.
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
import { loadHavokWasm } from './havokWasm'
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

export function BowlingGame({ id, onExit }: GameProps) {
  const session = useSession(id)
  const { lang, t } = useLanguage()
  const [message, setMessage] = useState<Message>({ kind: 'intro' })
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  // Chi tiết lỗi (chữ nhỏ) để người lớn báo lại khi trò không tải được.
  const [errorText, setErrorText] = useState('')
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
  useLayoutEffect(() => {
    resultRef.current = onResult
  })

  // Tạo cảnh 3D (tải Babylon.js khi mở trò), huỷ khi rời trò hoặc khi thử lại.
  useEffect(() => {
    let cancelled = false
    let handle: BowlingHandle | null = null
    const fail = (e: unknown) => {
      if (cancelled) return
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
    // Bắt đầu tải wasm ngay, không đợi code Babylon.js (lỗi được xử lý trong createBowling).
    loadHavokWasm().catch(() => {})
    import('./BowlingScene')
      .then(({ createBowling }) => {
        if (cancelled || !canvasRef.current) return null
        return createBowling(canvasRef.current, {
          onRoll: () => setMessage({ kind: 'rolling' }),
          onResult: (n) => resultRef.current(n),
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
        setLoading(false)
      })
      .catch(fail)
    return () => {
      cancelled = true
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

  const text = failed
    ? t.bowling.failed
    : loading
      ? t.bowling.loading
      : message.kind === 'down'
        ? t.bowling.down.replace('{n}', String(message.n))
        : message.kind === 'turn'
          ? turnText
          : t.bowling[message.kind]

  return (
    <div className="bw-game">
      <canvas key={attempt} ref={canvasRef} className="bw-canvas" />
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
      <StarBar stars={session.stars} />
      {session.finished && (
        <FinishScreen onReplay={replay} onExit={onExit} text={t.bowling.finish.replace('{n}', String(total))} />
      )}
    </div>
  )
}
