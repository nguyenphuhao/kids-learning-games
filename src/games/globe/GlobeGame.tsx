// Trò "Quả địa cầu tìm cờ": quả địa cầu 3D (three.js) xoay được bằng một ngón tay.
//   Dễ, Vừa: cắm 2 / 3 lá cờ đúng vị trí các nước; game đọc (và hiện chữ) "Lấy cờ …", bé xoay quả cầu
//            tìm rồi chạm vào lá cờ đúng. Sai thì lá cờ lắc, game nhắc "Thử lại nhé!".
//   Khó:      không cắm cờ; game cho xem lá cờ và tên nước, bé chạm vào đúng nước trên quả cầu.
//            Sai 2 lần thì quả cầu tự xoay tới nước đó và có vòng sáng chỉ chỗ.
// Mỗi lượt 5 câu, đủ 5 sao được một cúp. Không hỏi lặp lại một nước trong lượt.
//
// Âm thanh: flags-find-<MÃ> chỉ có cho 100 nước của trò Lái xe tìm cờ (95 nước thêm chỉ hiện chữ);
// flags-great, flags-retry. Ở mức Khó chưa có câu đọc đề bài.
// three.js và hình các nước chỉ được tải khi mở trò (GlobeScene.ts).

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { playLine, preloadLines } from '../../audio/audio'
import { useLanguage } from '../../i18n/useLanguage'
import { flagSrc, type Country } from '../flag-drive/countries'
import { GameTop } from '../shared/GameTop'
import { FinishScreen, StarBar } from '../shared/Rewards'
import { useSession, type GameProps } from '../shared/session'
import { useLevel, type Level } from '../shared/useLevel'
import '../shared/game.css'
import { ALL_COUNTRIES, hasVoice, makeQuestion, modeOf, placeOf, type Question } from './countries'
import type { GlobeHandle, TapInfo } from './GlobeScene'
import './globe.css'

type Message = 'find' | 'retry' | 'great' | 'hint'

const CELEBRATE_MS = 1800
const HINT_AFTER = 2 // số lần chạm sai ở mức Khó trước khi chỉ chỗ

const fill = (template: string, name: string) => template.replace('{name}', name)

export function GlobeGame({ id, onExit }: GameProps) {
  const session = useSession(id)
  const { lang, t } = useLanguage()
  const [level, setLevel] = useLevel(id)
  const [question, setQuestion] = useState<Question>(() => makeQuestion(level))
  const [asked, setAsked] = useState<string[]>(() => [question.target.code])
  const [message, setMessage] = useState<Message>('find')
  const [busy, setBusy] = useState(false)
  const [ready, setReady] = useState(false)
  const misses = useRef(0)
  const hostRef = useRef<HTMLDivElement>(null)
  const globeRef = useRef<GlobeHandle | null>(null)
  const timer = useRef<number | null>(null)

  const mode = modeOf(level)
  const target = question.target

  // Tải trước câu "Lấy cờ …" của các nước có giọng đọc.
  useEffect(() => {
    preloadLines(lang, ALL_COUNTRIES.filter((c) => hasVoice(c.code)).map((c) => `flags-find-${c.code}`))
  }, [lang])

  const sayFind = () => {
    setMessage('find')
    if (mode === 'flags' && hasVoice(target.code)) playLine(lang, `flags-find-${target.code}`)
  }

  // Câu mới: đọc đề bài.
  useEffect(() => {
    if (mode === 'flags' && hasVoice(target.code)) playLine(lang, `flags-find-${target.code}`)
  }, [target, mode, lang])

  // Dựng quả cầu một lần (tải three.js khi mở trò), huỷ khi rời trò.
  const onTap = useRef<(tap: TapInfo) => void>(() => {})
  useEffect(() => {
    let cancelled = false
    let handle: GlobeHandle | null = null
    import('./GlobeScene').then(({ createGlobe }) => {
      if (cancelled || !hostRef.current) return
      handle = createGlobe(hostRef.current, (tap) => onTap.current(tap))
      globeRef.current = handle
      setReady(true)
    })
    return () => {
      cancelled = true
      handle?.destroy()
      globeRef.current = null
      if (timer.current) window.clearTimeout(timer.current)
    }
  }, [])

  // Cắm cờ theo câu hỏi (mức Khó: không cắm cờ nào).
  useEffect(() => {
    const globe = globeRef.current
    if (!ready || !globe) return
    globe.pulse(null)
    globe.setIdleSpin(mode === 'flags')
    globe.setFlags(
      mode === 'flags' ? question.options.map((c) => ({ code: c.code, place: placeOf(c.code), src: flagSrc(c.code) })) : [],
    )
  }, [ready, question, mode])

  const newQuestion = (lv: Level, seen: string[]) => {
    const q = makeQuestion(lv, seen)
    setQuestion(q)
    setAsked([...seen, q.target.code])
    setMessage('find')
    setBusy(false)
    misses.current = 0
  }

  const correct = (country: Country) => {
    const globe = globeRef.current
    setBusy(true)
    setMessage('great')
    playLine(lang, 'flags-great')
    if (globe) {
      const place = placeOf(country.code)
      globe.pulse(null)
      globe.setIdleSpin(false)
      if (mode === 'place') globe.setFlags([{ code: country.code, place, src: flagSrc(country.code) }])
      globe.focus(place, 700)
      globe.bounce(country.code)
    }
    const done = session.win()
    timer.current = window.setTimeout(() => (done ? session.finish() : newQuestion(level, asked)), CELEBRATE_MS)
  }

  const wrong = () => {
    setMessage('retry')
    playLine(lang, 'flags-retry')
  }

  const handleTap = (tap: TapInfo) => {
    const globe = globeRef.current
    if (busy || session.finished || !globe) return
    if (mode === 'flags') {
      if (!tap.flag) return
      if (tap.flag === target.code) correct(target)
      else {
        globe.shake(tap.flag)
        wrong()
      }
      return
    }
    if (!tap.place) return
    if (globe.hits(target.code, placeOf(target.code), tap)) {
      correct(target)
      return
    }
    misses.current += 1
    if (misses.current >= HINT_AFTER) {
      const place = placeOf(target.code)
      globe.focus(place)
      globe.pulse(place)
      setMessage('hint')
      playLine(lang, 'flags-retry')
    } else wrong()
  }
  useLayoutEffect(() => {
    onTap.current = handleTap
  })

  // Bản dev: script kiểm thử đọc câu hỏi hiện tại và vị trí các nước trên màn hình.
  useEffect(() => {
    if (!import.meta.env.DEV) return
    ;(window as unknown as { __globe?: unknown }).__globe = {
      target: target.code,
      options: question.options.map((c) => c.code),
      screenOf: (code: string) => globeRef.current?.screenOf(placeOf(code)) ?? null,
      focus: (code: string) => globeRef.current?.focus(placeOf(code), 1),
    }
  })

  const changeLevel = (lv: Level) => {
    if (lv === level || busy) return
    setLevel(lv)
    session.restart()
    newQuestion(lv, [])
  }

  const replay = () => {
    session.restart()
    newQuestion(level, [])
  }

  const name = target.name[lang]
  const ask = mode === 'flags' ? fill(t.flagDrive.find, name) : fill(t.globe.where, name)
  const prompt =
    message === 'great'
      ? t.flagDrive.great
      : message === 'retry'
        ? `${t.flagDrive.retry} ${ask}`
        : message === 'hint'
          ? fill(t.globe.hint, name)
          : ask

  return (
    <div className="globe-game">
      <GameTop text={prompt} onReplay={sayFind} level={level} onLevel={changeLevel} />
      <div className="gl-status">
        <StarBar stars={session.stars} />
      </div>
      <div className="gl-stage">
        <div ref={hostRef} className="gl-host" />
        {!ready && (
          <div className="gl-loading" aria-hidden="true">
            🌍
          </div>
        )}
        {mode === 'place' && (
          <figure className="gl-target" aria-label={t.globe.flag}>
            <img src={flagSrc(target.code)} alt={name} />
          </figure>
        )}
      </div>
      {session.finished && <FinishScreen onReplay={replay} onExit={onExit} />}
    </div>
  )
}
