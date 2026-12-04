// Trò "Lăn bóng bowling": chỉ để chơi, không có câu hỏi hay mức chơi. Cảnh 3D (Babylon.js, vật lý Havok) phủ kín
// màn hình: đường lăn gỗ ngoài vườn, 10 ki, thanh chắn hai bên để bóng không rơi xuống rãnh (xem BowlingScene.ts).
// Bé vuốt lên để lăn bóng (chạm thì bóng lăn thẳng). Ki nằm yên thì giọng đọc số ki đổ; đổ được ít nhất một ki
// thì được một sao, đủ sao thì hiện màn hình hoàn thành và cộng một cúp. Mỗi lần lăn xếp lại đủ 10 ki.
// Babylon.js chỉ được tải khi mở trò này.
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
import '../shared/game.css'
import './bowling.css'

type Message = { kind: 'intro' } | { kind: 'rolling' } | { kind: 'down'; n: number } | { kind: 'strike' } | { kind: 'miss' }

/** Thời gian xem kết quả trước khi xếp lại ki. */
const RESULT_MS = 2600

export function BowlingGame({ id, onExit }: GameProps) {
  const session = useSession(id)
  const { lang, t } = useLanguage()
  const [message, setMessage] = useState<Message>({ kind: 'intro' })
  const [loading, setLoading] = useState(true)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const handleRef = useRef<BowlingHandle | null>(null)

  const speak = (m: Message) => {
    if (m.kind === 'intro') playLine(lang, 'bowling-intro')
    else if (m.kind === 'down') playLine(lang, `number-${m.n}`)
    else if (m.kind === 'strike') playLine(lang, 'common-great')
    else if (m.kind === 'miss') playLine(lang, 'common-retry')
  }

  const onResult = (n: number) => {
    const m: Message = n === 10 ? { kind: 'strike' } : n === 0 ? { kind: 'miss' } : { kind: 'down', n }
    setMessage(m)
    speak(m)
    if (n === 10) sfxChime()
    const done = n > 0 ? session.win() : false
    window.setTimeout(() => {
      if (done) {
        handleRef.current?.setEnabled(false)
        session.finish()
      }
      handleRef.current?.reset()
      setMessage({ kind: 'intro' })
    }, RESULT_MS)
  }

  // Cảnh 3D gọi về qua ref để luôn dùng trạng thái và ngôn ngữ mới nhất.
  const resultRef = useRef(onResult)
  useLayoutEffect(() => {
    resultRef.current = onResult
  })

  // Tạo cảnh 3D một lần (tải Babylon.js khi mở trò), huỷ khi rời trò.
  useEffect(() => {
    let cancelled = false
    let handle: BowlingHandle | null = null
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
    return () => {
      cancelled = true
      handle?.destroy()
      handleRef.current = null
    }
  }, [])

  useEffect(() => {
    playLine(lang, 'bowling-intro')
  }, [lang])

  const replay = () => {
    session.restart()
    handleRef.current?.reset()
    handleRef.current?.setEnabled(true)
    setMessage({ kind: 'intro' })
  }

  const text =
    loading
      ? t.bowling.loading
      : message.kind === 'down'
        ? t.bowling.down.replace('{n}', String(message.n))
        : t.bowling[message.kind]

  return (
    <div className="bw-game">
      <canvas ref={canvasRef} className="bw-canvas" />
      <button type="button" className="glass bw-prompt" onClick={() => speak(message)} aria-label={t.common.replay} aria-live="polite">
        <span className="bw-speaker" aria-hidden="true">🔊</span>
        <span>{text}</span>
      </button>
      <StarBar stars={session.stars} />
      {session.finished && <FinishScreen onReplay={replay} onExit={onExit} />}
    </div>
  )
}
