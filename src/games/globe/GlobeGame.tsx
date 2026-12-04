// Trò "Quả địa cầu tìm cờ": quả địa cầu 3D (three.js), kéo để xoay tự do, chụm hai ngón để phóng to.
// Không chia mức Dễ / Vừa / Khó: bé được chạm vào mọi nước trong 195 nước.
//   1. Bé chạm vào một nước → hiện câu hỏi "Đây là … Lá cờ nào là cờ …?" với 3 lá cờ.
//   2. Chọn sai: lá cờ lắc, game nhắc "Thử lại nhé!", bé chọn lại.
//   3. Chọn đúng: lá cờ in lên vùng đất của nước đó trên quả cầu, hiện thẻ có lá cờ, tên nước và
//      biểu tượng của nước (symbols.ts; nước chưa có biểu tượng thì chỉ có cờ và tên).
//   Đang xem thẻ thì chạm bất kỳ đâu (quả cầu hay chính thẻ) là đóng thẻ, chơi tiếp.
//   Chạm lại nước đã in cờ thì mở thẳng thẻ đó, không hỏi lại.
//   Chỗ chạm có vòng sáng lan ra; nước đang được chọn sáng viền nhấp nháy cho tới khi đóng thẻ.
// Không giới hạn lượt chơi (không có sao, không có màn hình hoàn thành): bé chơi thoả thích.
//
// Âm thanh: câu hỏi ghép từ globe-this + country-<MÃ> + globe-which + country-<MÃ> (195 nước),
// flags-great, flags-retry.
// three.js và hình các nước chỉ được tải khi mở trò (GlobeScene.ts).

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { playLine, playLines, preloadLines } from '../../audio/audio'
import { useLanguage } from '../../i18n/useLanguage'
import { flagSrc, type Country } from '../flag-drive/countries'
import { GameTop } from '../shared/GameTop'
import type { GameProps } from '../shared/session'
import '../shared/game.css'
import { countryOf, makeChoices, placeOf } from './countries'
import type { GlobeHandle, TapInfo } from './GlobeScene'
import { symbolsOf } from './symbols'
import './globe.css'

type Phase =
  | { kind: 'explore' }
  | { kind: 'ask'; country: Country; options: Country[]; wrong: string | null; tries: number }
  | { kind: 'reveal'; country: Country }

const fill = (template: string, name: string) => template.split('{name}').join(name)

export function GlobeGame(_props: GameProps) {
  const { lang, t } = useLanguage()
  const [phase, setPhase] = useState<Phase>({ kind: 'explore' })
  const [painted, setPainted] = useState<string[]>([])
  const [retry, setRetry] = useState(false)
  const [ready, setReady] = useState(false)
  const hostRef = useRef<HTMLDivElement>(null)
  const globeRef = useRef<GlobeHandle | null>(null)

  // Dựng quả cầu một lần (tải three.js khi mở trò), huỷ khi rời trò.
  const onTap = useRef<(tap: TapInfo) => void>(() => {})
  useEffect(() => {
    let cancelled = false
    let handle: GlobeHandle | null = null
    import('./GlobeScene').then(({ createGlobe }) => {
      if (cancelled || !hostRef.current) return
      handle = createGlobe(hostRef.current, (tap) => onTap.current(tap))
      handle.setIdleSpin(true)
      globeRef.current = handle
      setReady(true)
    })
    return () => {
      cancelled = true
      handle?.destroy()
      globeRef.current = null
    }
  }, [])

  // Tải sẵn hai đoạn câu hỏi dùng chung; tên nước được tải khi bé chạm vào nước đó.
  useEffect(() => {
    void preloadLines(lang, ['globe-this', 'globe-which'])
  }, [lang])

  // Đang hỏi hoặc đang xem thẻ thì quả cầu không tự xoay.
  useEffect(() => {
    globeRef.current?.setIdleSpin(phase.kind === 'explore')
  }, [phase.kind, ready])

  // Nước bé vừa chọn sáng viền nhấp nháy (lúc hỏi phủ thêm lớp sáng; lúc xem thẻ chỉ còn viền để thấy cờ).
  const selected = phase.kind === 'explore' ? null : phase.country.code
  useEffect(() => {
    globeRef.current?.highlight(selected, phase.kind === 'ask')
  }, [selected, phase.kind, ready])

  const handleTap = (tap: TapInfo) => {
    const globe = globeRef.current
    // Đang xem thẻ: chạm bất kỳ đâu trên quả cầu là đóng thẻ, chơi tiếp.
    if (phase.kind === 'reveal') {
      close()
      return
    }
    if (!globe || phase.kind !== 'explore') return
    const code = globe.pick(tap)
    const country = code ? countryOf(code) : undefined
    if (!country) return
    globe.focus(placeOf(country.code), 700)
    setRetry(false)
    if (painted.includes(country.code)) setPhase({ kind: 'reveal', country })
    else {
      setPhase({ kind: 'ask', country, options: makeChoices(country.code), wrong: null, tries: 0 })
      const name = `country-${country.code}`
      playLines(lang, ['globe-this', name, 'globe-which', name])
    }
  }
  useLayoutEffect(() => {
    onTap.current = handleTap
  })

  const choose = (pick: Country) => {
    if (phase.kind !== 'ask') return
    if (pick.code !== phase.country.code) {
      setRetry(true)
      setPhase({ ...phase, wrong: pick.code, tries: phase.tries + 1 })
      playLine(lang, 'flags-retry')
      return
    }
    const country = phase.country
    globeRef.current?.paint(country.code, flagSrc(country.code))
    setPainted((list) => [...list, country.code])
    setRetry(false)
    setPhase({ kind: 'reveal', country })
    playLine(lang, 'flags-great')
  }

  const close = () => {
    setRetry(false)
    setPhase({ kind: 'explore' })
  }

  // Bản dev: script kiểm thử đọc trạng thái và vị trí các nước trên màn hình.
  useEffect(() => {
    if (!import.meta.env.DEV) return
    ;(window as unknown as { __globe?: unknown }).__globe = {
      phase: phase.kind,
      answer: phase.kind === 'ask' ? phase.country.code : null,
      screenOf: (code: string) => globeRef.current?.screenOf(placeOf(code)) ?? null,
      focus: (code: string) => globeRef.current?.focus(placeOf(code), 1),
    }
  })

  const prompt =
    phase.kind === 'ask'
      ? `${retry ? `${t.flagDrive.retry} ` : ''}${fill(t.globe.ask, phase.country.name[lang])}`
      : phase.kind === 'reveal'
        ? fill(t.globe.great, phase.country.name[lang])
        : t.globe.tap

  const symbols = phase.kind === 'reveal' ? symbolsOf(phase.country.code) : []

  return (
    <div className="globe-game">
      <GameTop text={prompt} onReplay={() => {}} levels={[]} />
      <div className="gl-stage">
        <div ref={hostRef} className="gl-host" />
        {!ready && (
          <div className="gl-loading" aria-hidden="true">
            🌍
          </div>
        )}
      </div>

      {phase.kind === 'ask' && (
        <div className="gl-card gl-ask" role="dialog" aria-label={prompt}>
          <button type="button" className="gl-close" onClick={close} aria-label={t.globe.close}>
            ×
          </button>
          <div className="gl-choices">
            {phase.options.map((c) => (
              <button
                key={`${c.code}-${phase.wrong === c.code ? phase.tries : 0}`}
                type="button"
                className={`gl-choice${phase.wrong === c.code ? ' shake' : ''}`}
                onClick={() => choose(c)}
                aria-label={c.name[lang]}
              >
                <img src={flagSrc(c.code)} alt="" />
              </button>
            ))}
          </div>
        </div>
      )}

      {phase.kind === 'reveal' && (
        <div className="gl-card gl-reveal" role="dialog" aria-label={phase.country.name[lang]} onClick={close}>
          <img className="gl-reveal-flag" src={flagSrc(phase.country.code)} alt="" />
          <p className="gl-reveal-name">{phase.country.name[lang]}</p>
          {symbols.length > 0 && (
            <section className="gl-symbols" aria-label={fill(t.globe.symbols, phase.country.name[lang])}>
              {symbols.map((sym) => (
                <figure key={sym.image} className="gl-symbol">
                  <img src={sym.image} alt="" />
                  <figcaption>{sym.name[lang]}</figcaption>
                </figure>
              ))}
            </section>
          )}
          <button type="button" className="gl-next" onClick={close}>
            {t.globe.next}
          </button>
        </div>
      )}

    </div>
  )
}
