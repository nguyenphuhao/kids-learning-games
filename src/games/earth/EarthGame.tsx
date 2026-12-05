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
// Lúc tải (theo AGENTS.md): thẻ kính giữa màn hình có thanh tiến độ và bước đang làm (tải trò, dựng cảnh); cảnh mặt
// đất còn đang tải mô hình cũng hiện thẻ này (kèm số MB). Đứng yên quá STALL_MS thì tự thử lại một lần, vẫn kẹt
// thì báo lỗi kèm nút "Thử lại" và tên bước bị kẹt.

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
/** Tiến độ tải không nhích trong chừng này thì tự thử lại một lần, rồi báo kẹt (kèm tên bước). */
const STALL_MS = 20000

type LoadStep = 'download' | 'scene' | 'models'
type LoadInfo = { step: LoadStep; progress: number; mb: string }

/** "1.3/2.1 MB" (tổng = 0 thì chỉ ghi số đã tải). */
const mbText = (loaded: number, total: number) =>
  total ? `${(loaded / 1e6).toFixed(1)}/${(total / 1e6).toFixed(1)} MB` : `${(loaded / 1e6).toFixed(1)} MB`

export function EarthGame(_props: GameProps) {
  const { lang, t } = useLanguage()
  const [index, setIndex] = useState(0)
  const [ready, setReady] = useState(false)
  // Màn hình tải lúc mở trò: bước đang làm, tiến độ; kẹt hoặc lỗi thì báo kèm nút "Thử lại".
  const [load, setLoad] = useState<LoadInfo>({ step: 'download', progress: 0, mb: '' })
  const [failed, setFailed] = useState(false)
  const [errorText, setErrorText] = useState('')
  // Đổi số này để dựng lại cảnh 3D từ đầu (bấm "Thử lại").
  const [attempt, setAttempt] = useState(0)
  const autoRetried = useRef(false)
  // Cảnh mặt đất: mô hình (cây, con vật) của thời kỳ còn đang tải.
  const [groundLoad, setGroundLoad] = useState<LoadInfo | null>(null)
  const [groundFailed, setGroundFailed] = useState('')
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

  const textRef = useRef(t)
  useLayoutEffect(() => {
    textRef.current = t
  })

  // Dựng cảnh 3D (tải three.js khi mở trò), huỷ khi rời trò hoặc khi thử lại.
  // Bước tải code không đếm được byte nên thanh tiến độ nhích dần theo thời gian; một bước đứng quá STALL_MS
  // thì coi là kẹt. Lỗi hoặc kẹt lần đầu thì tự dựng lại một lần, lần sau mới hiện nút "Thử lại".
  useEffect(() => {
    let cancelled = false
    let handle: EarthHandle | null = null
    let step: LoadStep = 'download'
    let stepStart = performance.now()
    let watch = 0
    const fail = (e: unknown) => {
      if (cancelled) return
      cancelled = true
      window.clearInterval(watch)
      console.error('Trái Đất: không dựng được cảnh', e)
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
    const tick = () => {
      const now = performance.now()
      const k = 1 - Math.exp(-(now - stepStart) / (step === 'download' ? 3000 : 1500))
      const progress = step === 'download' ? 0.85 * k : 0.85 + 0.13 * k
      setLoad({ step, progress, mb: '' })
      if (now - stepStart > STALL_MS) {
        const te = textRef.current.earth
        fail(new Error(`${te.stuck}: ${te.steps[step]} (${Math.round(progress * 100)}%)`))
      }
    }
    tick()
    watch = window.setInterval(tick, 250)
    import('./EarthScene')
      .then(async ({ createEarthScene }) => {
        if (cancelled) return
        step = 'scene'
        stepStart = performance.now()
        tick()
        // Đợi hai khung hình cho màn hình tải kịp hiện bước "dựng cảnh" (dựng cảnh chạy liền một mạch).
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
        if (cancelled || !hostRef.current) return
        handle = createEarthScene(hostRef.current)
        sceneRef.current = handle
        firstStep.current = true
        window.clearInterval(watch)
        setReady(true)
      })
      .catch(fail)
    return () => {
      cancelled = true
      window.clearInterval(watch)
      handle?.destroy()
      sceneRef.current = null
    }
  }, [attempt])

  const retryLoad = () => {
    setFailed(false)
    setErrorText('')
    setReady(false)
    setLoad({ step: 'download', progress: 0, mb: '' })
    setAttempt((a) => a + 1)
  }

  // Cảnh mặt đất: theo dõi mô hình của thời kỳ đang tải (đếm byte khi biết cỡ file). Lỗi hoặc đứng yên quá
  // STALL_MS thì tự tải lại một lần, vẫn kẹt thì báo kèm nút "Thử lại". Cảnh vẫn xem được trong lúc chờ.
  const groundRetried = useRef(false)
  useEffect(() => {
    if (!ready) return
    groundRetried.current = false
    let lastSig = ''
    let lastChange = performance.now()
    let since = 0
    const id = window.setInterval(() => {
      const scene = sceneRef.current
      const st = scene?.groundLoad()
      const now = performance.now()
      if (!scene || !st || !st.pending) {
        setGroundLoad(null)
        setGroundFailed('')
        groundRetried.current = false
        since = 0
        lastSig = ''
        return
      }
      if (!since) {
        since = now
        lastChange = now
      }
      const progress = st.total ? Math.min(0.99, st.loaded / st.total) : 0.9 * (1 - Math.exp(-(now - since) / 4000))
      setGroundLoad({ step: 'models', progress, mb: st.loaded ? mbText(st.loaded, st.total) : '' })
      const sig = String(st.loaded)
      if (sig !== lastSig) {
        lastSig = sig
        lastChange = now
      }
      if (st.failed || now - lastChange > STALL_MS) {
        if (!groundRetried.current) {
          groundRetried.current = true
          lastChange = now
          lastSig = ''
          scene.retryGround()
        } else {
          const te = textRef.current.earth
          setGroundFailed(`${te.stuck}: ${te.steps.models} (${Math.round(progress * 100)}%)`)
        }
      }
    }, 300)
    return () => window.clearInterval(id)
  }, [ready, attempt])

  const retryGround = () => {
    setGroundFailed('')
    groundRetried.current = false
    sceneRef.current?.retryGround()
  }

  // Chuyển bước: cảnh 3D chuyển theo, đọc câu kể.
  useEffect(() => {
    const scene = sceneRef.current
    if (!ready || !scene) return
    scene.setStep(step, firstStep.current)
    firstStep.current = false
  }, [ready, step])

  // Đọc câu kể của bước; đọc xong thì nghỉ một chút rồi tự sang bước tiếp (bước cuối thì dừng).
  // Chạm thẻ chữ (replay) đọc lại từ đầu và tính giờ lại.
  // Bước mặt đất mà mô hình (cây, con vật) còn đang tải thì chờ tải xong mới đọc và tính giờ, để lời kể khớp
  // với cảnh; tải lỗi thì chờ tới khi bấm "Thử lại" tải được (hoặc bé tự bấm sang bước khác).
  const [playKey, setPlayKey] = useState(0)
  useEffect(() => {
    if (!started) return
    let timer = 0
    let poll = 0
    let alive = true
    const chapterId = CHAPTERS[step.chapter].id
    const modelsReady = () => step.view !== 'ground' || (sceneRef.current?.groundReady(chapterId) ?? true)
    const begin = () => {
      const t0 = performance.now()
      playLine(lang, `earth-${step.id}`, () => {
        if (!alive || last) return
        const wait = Math.max(AUTO_PAUSE_MS, t0 + AUTO_MIN_MS - performance.now())
        timer = window.setTimeout(() => setIndex((i) => Math.min(STEPS.length - 1, i + 1)), wait)
      })
    }
    if (modelsReady()) begin()
    else
      poll = window.setInterval(() => {
        if (!modelsReady()) return
        window.clearInterval(poll)
        begin()
      }, 300)
    return () => {
      alive = false
      window.clearTimeout(timer)
      window.clearInterval(poll)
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
      <div key={attempt} ref={hostRef} className="ea-canvas" />

      {!ready && !failed && (
        <LoadCard title={t.earth.loading} label={t.earth.steps[load.step]} info={load} lang={lang} />
      )}
      {failed && <FailCard text={t.earth.failed} retry={t.earth.retry} detail={errorText} onRetry={retryLoad} />}
      {ready && groundFailed && (
        <FailCard text={t.earth.failedGround} retry={t.earth.retry} detail={groundFailed} onRetry={retryGround} />
      )}
      {ready && !groundFailed && groundLoad && started && (
        <LoadCard title={t.earth.loadingGround} label={t.earth.steps.models} info={groundLoad} lang={lang} />
      )}

      {ready && (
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
      )}

      {ready && (
        <div ref={barRef} className="ea-bar">
          <button
            type="button"
            className="glass ea-nav"
            onClick={prev}
            disabled={index === 0}
            aria-label={t.earth.prev}
          >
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
      )}

      {ready && !started && (
        <div className="ea-start">
          <button type="button" className="glass ea-play" onClick={start} aria-label={t.earth.start}>
            <span aria-hidden="true">▶</span>
          </button>
        </div>
      )}
    </div>
  )
}

/** Thẻ kính giữa màn hình lúc tải: biểu tượng xoay nhẹ, tiêu đề, thanh tiến độ, bước đang làm (kèm MB, phần trăm). */
function LoadCard({ title, label, info, lang }: { title: string; label: string; info: LoadInfo; lang: string }) {
  const pct = Math.round(info.progress * 100)
  const mb = info.mb ? ` · ${lang === 'vi' ? info.mb.replace(/\./g, ',') : info.mb}` : ''
  return (
    <div
      className="glass ea-loading"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      aria-label={title}
    >
      <span className="ea-loading-icon" aria-hidden="true">
        🌍
      </span>
      <span className="ea-loading-title">{title}</span>
      <span className="ea-loading-bar">
        <span style={{ width: `${pct}%` }} />
      </span>
      <span className="ea-loading-step">
        {label}
        {mb} · {pct}%
      </span>
    </div>
  )
}

/** Báo tải không được: câu báo, nút "Thử lại", chi tiết lỗi chữ nhỏ để người lớn báo lại. */
function FailCard({
  text,
  retry,
  detail,
  onRetry,
}: {
  text: string
  retry: string
  detail: string
  onRetry: () => void
}) {
  return (
    <div className="glass ea-loading ea-failed" role="alert">
      <span className="ea-loading-title">{text}</span>
      <button type="button" className="glass ea-retry" onClick={onRetry}>
        ↻ {retry}
      </button>
      {detail && <small className="ea-error">{detail}</small>}
    </div>
  )
}
