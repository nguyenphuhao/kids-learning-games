// Trò "Trái Đất ra đời": hoạt hình 3D tương tác kể chuyện Trái Đất hình thành và thay đổi qua 12 thời kỳ,
// từ đám mây bụi vũ trụ, quả cầu lửa, Mặt Trăng ra đời, Trái Đất chia lớp, biển, sự sống đầu tiên,
// Trái Đất băng giá, sinh vật biển và lên cạn, siêu lục địa Pangaea, khủng long, kỷ băng hà, tới ngày nay.
// Mỗi thời kỳ có vài bước: vừa xem bên trong (cắt một góc Trái Đất), sát bề mặt (sinh vật), vừa lùi ra
// vũ trụ thấy cả quả cầu. Không có câu hỏi, sao hay cúp.
//
// Thẻ chữ ở trên: tên thời kỳ, mốc thời gian, câu kể (chạm vào thẻ để xem lại hoạt cảnh và nghe lại).
// Thanh dưới: nút lùi / tiếp và dải các thời kỳ (chạm để nhảy tới). Phím ← → trên máy tính.
// Sau khi bấm Play, đọc xong mỗi bước thì tự sang bước tiếp.
// Kéo một ngón để xoay Trái Đất, chụm / mở hai ngón (hoặc lăn chuột) để phóng to, thu nhỏ.
//
// Âm thanh: earth-<bước> (tiếng Việt và tiếng Anh; thiếu file thì chỉ hiện chữ), bắt đầu khi bé bấm nút Play lớn giữa
// màn hình. Nhạc nền: 5 bài theo nhóm thời kỳ (earthMusic.ts), bật / tắt bằng nút nhạc.
// three.js chỉ được tải khi mở trò này (EarthScene.ts).

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { playLine, preloadLines, setMusicProvider } from '../../audio/audio'
import { useLanguage } from '../../i18n/useLanguage'
import { loadValue, saveValue } from '../../lib/storage'
import type { GameProps } from '../shared/session'
import type { EarthHandle } from './EarthScene'
import { createEarthMusic } from './earthMusic'
import { CHAPTERS, firstStepOf, STEPS } from './story'
import './earth.css'

/** Nghỉ sau khi đọc xong câu kể rồi mới tự sang bước tiếp. */
const AUTO_PAUSE_MS = 2500
/** Mỗi bước hiện ít nhất chừng này (cho hoạt cảnh chạy xong, và khi không có file giọng đọc). */
const AUTO_MIN_MS = 7000
/** Màn ngang thấp (điện thoại nằm ngang): thẻ chữ thành cột bên trái. Khớp với earth.css. */
const SIDE_MQ = '(orientation: landscape) and (max-height: 500px)'

export function EarthGame(_props: GameProps) {
  const { lang, t } = useLanguage()
  const [index, setIndex] = useState(0)
  const [ready, setReady] = useState(false)
  // Lời kể chỉ bắt đầu khi bé bấm nút Play lớn giữa màn hình.
  const [started, setStarted] = useState(false)
  // Thu thẻ chữ lại chỉ còn tên thời kỳ, để bé xem cảnh rộng hơn (giọng kể vẫn đọc). Nhớ lựa chọn trên máy.
  const [collapsed, setCollapsed] = useState(() => loadValue('earthTextHidden', false))
  const toggleText = () =>
    setCollapsed((c) => {
      saveValue('earthTextHidden', !c)
      return !c
    })
  const hostRef = useRef<HTMLDivElement>(null)
  const gameRef = useRef<HTMLDivElement>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const timelineRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<EarthHandle | null>(null)
  const firstStep = useRef(true)

  const step = STEPS[index]
  const chapter = CHAPTERS[step.chapter]
  const chapterText = t.earth.chapters[chapter.id as keyof typeof t.earth.chapters]
  const line = t.earth.lines[step.id as keyof typeof t.earth.lines]
  const stepsInChapter = STEPS.filter((s) => s.chapter === step.chapter)
  const posInChapter = stepsInChapter.indexOf(step)
  const last = index === STEPS.length - 1

  // Nhạc riêng của trò, đổi theo thời kỳ (thay nhạc nền chung khi đang mở trò).
  const [music] = useState(createEarthMusic)
  useEffect(() => {
    setMusicProvider(music)
    return () => setMusicProvider(null)
  }, [music])
  useEffect(() => {
    music.setMood(chapter.id)
  }, [music, chapter.id])

  // Dựng cảnh 3D một lần (tải three.js khi mở trò), huỷ khi rời trò.
  useEffect(() => {
    let cancelled = false
    let handle: EarthHandle | null = null
    import('./EarthScene').then(({ createEarthScene }) => {
      if (cancelled || !hostRef.current) return
      handle = createEarthScene(hostRef.current)
      sceneRef.current = handle
      setReady(true)
    })
    return () => {
      cancelled = true
      handle?.destroy()
      sceneRef.current = null
    }
  }, [])

  // Chuyển bước: cảnh 3D chuyển theo, đọc câu kể.
  useEffect(() => {
    const scene = sceneRef.current
    if (!ready || !scene) return
    scene.setStep(step, firstStep.current)
    firstStep.current = false
  }, [ready, step])

  // Đọc câu kể của bước; đọc xong thì nghỉ một chút rồi tự sang bước tiếp (bước cuối thì dừng).
  // Chạm thẻ chữ (replay) đọc lại từ đầu và tính giờ lại.
  const [playKey, setPlayKey] = useState(0)
  useEffect(() => {
    if (!started) return
    const t0 = performance.now()
    let timer = 0
    let alive = true
    playLine(lang, `earth-${step.id}`, () => {
      if (!alive || last) return
      const wait = Math.max(AUTO_PAUSE_MS, t0 + AUTO_MIN_MS - performance.now())
      timer = window.setTimeout(() => setIndex((i) => Math.min(STEPS.length - 1, i + 1)), wait)
    })
    return () => {
      alive = false
      window.clearTimeout(timer)
    }
  }, [lang, step, started, last, playKey])

  // Tải trước mọi câu kể của ngôn ngữ đang chọn khi mở trò.
  useEffect(() => {
    preloadLines(lang, STEPS.map((s) => `earth-${s.id}`))
  }, [lang])

  // Tên các lớp bên trong theo ngôn ngữ.
  useEffect(() => {
    if (ready) sceneRef.current?.setLabels(t.earth.labels)
  }, [ready, t])

  // Báo cho cảnh 3D chỗ bị thẻ chữ và thanh dưới che, để đặt Trái Đất vào giữa phần còn lại.
  // Màn ngang thấp: thẻ chữ là cột bên trái, nên che bên trái thay vì phía trên.
  useLayoutEffect(() => {
    const game = gameRef.current
    const card = cardRef.current
    const bar = barRef.current
    if (!ready || !game || !card || !bar) return
    const mq = window.matchMedia(SIDE_MQ)
    const update = () => {
      const g = game.getBoundingClientRect()
      const c = card.getBoundingClientRect()
      const b = bar.getBoundingClientRect()
      const bottom = Math.max(0, g.bottom - b.top)
      if (mq.matches && !collapsed) {
        sceneRef.current?.setInsets(Math.max(0, c.top - g.top), bottom, Math.max(0, c.right - g.left))
      } else {
        sceneRef.current?.setInsets(Math.max(0, c.bottom - g.top), bottom, 0)
      }
    }
    update()
    const ro = new ResizeObserver(update)
    ro.observe(game)
    ro.observe(card)
    ro.observe(bar)
    mq.addEventListener('change', update)
    return () => {
      ro.disconnect()
      mq.removeEventListener('change', update)
    }
  }, [ready, collapsed])

  // Giữ ô thời kỳ đang xem trong tầm nhìn của dải thời kỳ.
  useEffect(() => {
    const el = timelineRef.current?.querySelector<HTMLElement>('[aria-current="step"]')
    el?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
  }, [step.chapter])

  const go = (i: number) => setIndex(Math.max(0, Math.min(STEPS.length - 1, i)))
  const next = () => (last ? go(0) : go(index + 1))
  const prev = () => go(index - 1)

  // Phím mũi tên trên máy tính.
  const keyRef = useRef({ next, prev })
  useLayoutEffect(() => {
    keyRef.current = { next, prev }
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') keyRef.current.next()
      if (e.key === 'ArrowLeft') keyRef.current.prev()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Bấm Play: chạy lại hoạt cảnh của bước đầu cho khớp với lời kể.
  const start = () => {
    sceneRef.current?.replay()
    setStarted(true)
  }

  const replay = () => {
    sceneRef.current?.replay()
    if (started) setPlayKey((k) => k + 1)
    else setStarted(true)
  }

  return (
    <div ref={gameRef} className="ea-game">
      <div ref={hostRef} className="ea-canvas" />

      <div ref={cardRef} className={`ea-cardwrap${collapsed ? ' collapsed' : ''}`}>
        <button type="button" className="glass ea-card" onClick={replay} aria-label={t.common.replay}>
          <span className="ea-head">
            <span className="ea-icon" aria-hidden="true">
              {chapter.icon}
            </span>
            <span className="ea-title">{chapterText.title}</span>
            <span className="ea-when">{chapterText.when}</span>
          </span>
          <span className="ea-line" aria-live="polite">
            <span className="ea-speaker" aria-hidden="true">
              🔊
            </span>
            {line}
          </span>
          {stepsInChapter.length > 1 && (
            <span className="ea-dots" aria-hidden="true">
              {stepsInChapter.map((s, i) => (
                <span key={s.id} className={i === posInChapter ? 'on' : undefined} />
              ))}
            </span>
          )}
        </button>
        <button
          type="button"
          className="glass ea-fold"
          onClick={toggleText}
          aria-expanded={!collapsed}
          aria-label={collapsed ? t.earth.showText : t.earth.hideText}
          title={collapsed ? t.earth.showText : t.earth.hideText}
        >
          <span aria-hidden="true">{collapsed ? '▾' : '▴'}</span>
        </button>
      </div>

      <div ref={barRef} className="ea-bar">
        <button type="button" className="glass ea-nav" onClick={prev} disabled={index === 0} aria-label={t.earth.prev}>
          ◀
        </button>
        <div ref={timelineRef} className="glass ea-timeline" role="list">
          {CHAPTERS.map((ch, c) => {
            const text = t.earth.chapters[ch.id as keyof typeof t.earth.chapters]
            const current = c === step.chapter
            return (
              <button
                key={ch.id}
                type="button"
                role="listitem"
                className={`ea-chip${current ? ' on' : ''}${c < step.chapter ? ' done' : ''}`}
                aria-current={current ? 'step' : undefined}
                aria-label={text.title}
                title={text.title}
                onClick={() => go(firstStepOf(c))}
              >
                <span aria-hidden="true">{ch.icon}</span>
              </button>
            )
          })}
        </div>
        <button
          type="button"
          className={`glass ea-nav ea-next${ready ? ' ready' : ''}`}
          onClick={next}
          aria-label={last ? t.earth.restart : t.earth.next}
        >
          {last ? '↺' : '▶'}
        </button>
      </div>

      {!started && (
        <div className="ea-start">
          <button type="button" className="glass ea-play" onClick={start} disabled={!ready} aria-label={t.earth.start}>
            <span aria-hidden="true">▶</span>
          </button>
        </div>
      )}
    </div>
  )
}
