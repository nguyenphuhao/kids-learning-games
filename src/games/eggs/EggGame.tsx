// Trò "Bắn trứng": bắn trứng màu lên lưới, từ 3 quả cùng màu nối nhau trở lên thì vỡ, gà con nhảy ra.
// Cảnh vẽ bằng canvas 2D phủ kín màn hình (EggScene.ts); mức chơi, thanh sao là thẻ kính nổi trên cảnh
// (lớp .g-game dùng chung, theo AGENTS.md). Không có thẻ chữ hướng dẫn, câu hướng dẫn chỉ đọc bằng giọng. Trò nhẹ, không phải tải gì nên không có màn hình tải.
// Mỗi ván bắn hết trứng được một sao; đủ 5 sao hiện màn hình hoàn thành và cộng một cúp.
// Trứng chạm vạch đỏ thì nhắc "Thử lại nhé!" và dựng lại ván đó (không mất sao).
// Mức chơi: Dễ 3 màu, 4 hàng, trượt 7 lần mới thêm hàng, đường ngắm dài tới chỗ trứng dính;
// Vừa 4 màu, 5 hàng, 6 lần; Khó 5 màu, 6 hàng, 5 lần, đường ngắm ngắn hơn.
// Câu hướng dẫn đọc bằng giọng trình duyệt (speakText); "Giỏi quá", "Thử lại nhé" dùng file giọng chung.

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { playLine, speakText } from '../../audio/audio'
import { sfxChime } from '../../audio/sfx'
import { useLanguage } from '../../i18n/useLanguage'
import { FinishScreen, StarBar } from '../shared/Rewards'
import { useSession, type GameProps } from '../shared/session'
import { LEVELS as LEVEL_IDS, useLevel, type Level } from '../shared/useLevel'
import { createEggScene, type EggHandle, type EggLevel, type Insets } from './EggScene'
import '../shared/game.css'
import './eggs.css'

const LEVELS: Record<Level, EggLevel> = {
  easy: { colors: 3, rows: 4, missesPerRow: 7, guide: 1 },
  medium: { colors: 4, rows: 5, missesPerRow: 6, guide: 1 },
  hard: { colors: 5, rows: 6, missesPerRow: 5, guide: 0.45 },
}

/** Điện thoại xoay ngang (màn thấp): thẻ kính nằm ở cột trái (xem glass.css). */
const LANDSCAPE_SHORT = '(orientation: landscape) and (max-height: 560px)'

export function EggGame({ id, onExit }: GameProps) {
  const session = useSession(id)
  const { lang, t } = useLanguage()
  const [level, setLevel] = useLevel('eggs')
  const [toast, setToast] = useState<'great' | 'retry' | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const handleRef = useRef<EggHandle | null>(null)
  const levelRef = useRef(level)
  const toastTimer = useRef(0)

  const showToast = (k: 'great' | 'retry') => {
    setToast(k)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 1800)
  }

  const onClear = () => {
    sfxChime()
    const last = session.win()
    if (last) {
      handleRef.current?.setEnabled(false)
      session.finish()
      return
    }
    playLine(lang, 'common-great')
    showToast('great')
    window.setTimeout(() => handleRef.current?.newBoard(LEVELS[levelRef.current]), 1200)
  }

  const onLose = () => {
    playLine(lang, 'common-retry')
    showToast('retry')
    window.setTimeout(() => handleRef.current?.newBoard(LEVELS[levelRef.current]), 1200)
  }

  // Cảnh gọi về qua ref để luôn dùng trạng thái mới nhất (sao, ngôn ngữ).
  const clearRef = useRef(onClear)
  const loseRef = useRef(onLose)
  useLayoutEffect(() => {
    clearRef.current = onClear
    loseRef.current = onLose
    levelRef.current = level
  })

  // Chỗ các thẻ kính che, để lưới trứng nằm vào phần còn trống.
  const getInsets = (): Insets => {
    const canvas = canvasRef.current
    const root = rootRef.current
    if (!canvas || !root) return { top: 0, left: 0 }
    const c = canvas.getBoundingClientRect()
    const header = root.closest('.game-screen')?.querySelector('.game-header')
    const cards = [...root.querySelectorAll('.g-top, .g-stars')].map((el) => el.getBoundingClientRect())
    const headerBottom = header ? header.getBoundingClientRect().bottom - c.top : 0
    if (window.matchMedia(LANDSCAPE_SHORT).matches) {
      const right = Math.max(0, ...cards.map((r) => r.right - c.left))
      return { top: headerBottom + 4, left: right + 8 }
    }
    const bottom = Math.max(headerBottom, ...cards.map((r) => r.bottom - c.top))
    return { top: bottom + 14, left: 0 }
  }

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const h = createEggScene(
      canvas,
      {
        onPop: () => {},
        onClear: () => clearRef.current(),
        onLose: () => loseRef.current(),
      },
      getInsets,
    )
    h.newBoard(LEVELS[levelRef.current])
    handleRef.current = h
    return () => {
      h.destroy()
      handleRef.current = null
      window.clearTimeout(toastTimer.current)
    }
    // getInsets chỉ đọc DOM qua ref nên không cần chạy lại.
  }, [])

  useEffect(() => {
    speakText(lang, t.eggs.intro)
  }, [lang, t.eggs.intro])

  const changeLevel = (lv: Level) => {
    if (lv === level || session.finished) return
    setLevel(lv)
    levelRef.current = lv
    session.restart()
    handleRef.current?.newBoard(LEVELS[lv])
  }

  const replay = () => {
    session.restart()
    handleRef.current?.newBoard(LEVELS[level])
    handleRef.current?.setEnabled(true)
    speakText(lang, t.eggs.intro)
  }

  return (
    <div className="g-game eg-game" ref={rootRef}>
      <canvas ref={canvasRef} className="eg-canvas" aria-label={t.eggs.intro} />
      {/* Không có thẻ chữ hướng dẫn (để lưới trứng có nhiều chỗ): câu hướng dẫn chỉ đọc bằng giọng. */}
      <div className="g-top eg-top">
        <div className="g-levels" role="group" aria-label={t.common.level}>
          {LEVEL_IDS.map((l) => (
            <button key={l} type="button" className={l === level ? 'active' : ''} aria-pressed={l === level} onClick={() => changeLevel(l)}>
              {t.common[l]}
            </button>
          ))}
        </div>
      </div>
      <StarBar stars={session.stars} />
      {toast && (
        <div className={`glass eg-toast ${toast}`} role="status">
          {toast === 'great' ? t.common.great : t.common.retry}
        </div>
      )}
      {session.finished && <FinishScreen onReplay={replay} onExit={onExit} />}
    </div>
  )
}
