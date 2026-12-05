// Trò "Thời tiết vui": sân chơi tự do, không có câu hỏi, sao hay cúp. Cảnh 3D (Babylon.js) phong cảnh tự nhiên
// phủ kín màn hình: biển, đồi cỏ, hồ, sông, cây, hoa, núi, mặt trời, mây. Không có nút điều khiển: bé chạm
// thẳng vào mặt trời, biển, mây, cây, núi, hoa, hồ để thấy nước bốc hơi, mây hình thành, mưa, tuyết, cầu vồng,
// sấm chớp, gió (xem WeatherScene.ts). Mỗi hiện tượng có một câu giải thích ngắn trên thẻ kính mờ.
// Babylon.js chỉ được tải khi mở trò này. Lúc tải: thẻ kính giữa màn hình có thanh tiến độ và tên bước (tải trò kèm
// số MB, khởi động, dựng cảnh), theo mục "Màn hình tải" trong AGENTS.md. Bước nào đứng yên quá STALL_MS, hoặc dựng
// cảnh lỗi, thì tự thử lại một lần; vẫn không được thì hiện câu báo lỗi (kèm chi tiết, chữ nhỏ) và nút "Thử lại".
//
// Âm thanh: weather-<sự kiện> (chưa có file giọng đọc; thiếu file thì chỉ hiện chữ).
// Tiếng sấm tổng hợp bằng Web Audio.

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { playLine } from '../../audio/audio'
import { useLanguage } from '../../i18n/useLanguage'
import type { GameProps } from '../shared/session'
import type { WeatherEvent, WeatherHandle } from './WeatherScene'
import { abortWeatherAssets, loadWeatherAssets, WEATHER_ASSETS_MB, weatherAssetsProgress } from './weatherAssets'
import './weather.css'

type Line = WeatherEvent | 'intro'

/** Tiến độ không nhích chút nào trong chừng này thì coi là kẹt (kèm tên bước). */
const STALL_MS = 20000

/** Bước tải: code Babylon.js và ảnh, khởi động engine, dựng cảnh (ảnh, shader). */
type LoadStep = 'download' | 'start' | 'scene'

export function WeatherGame(_props: GameProps) {
  const { lang, t } = useLanguage()
  const [line, setLine] = useState<Line>('intro')
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  // Chi tiết lỗi (chữ nhỏ) để người lớn báo lại khi trò không tải được.
  const [errorText, setErrorText] = useState('')
  const [load, setLoad] = useState<{ step: LoadStep; progress: number; mb: string }>({ step: 'download', progress: 0, mb: '' })
  // Đổi số này để dựng lại cảnh 3D (bấm "Thử lại").
  const [attempt, setAttempt] = useState(0)
  // Lần kẹt hay lỗi đầu tiên thì tự thử lại một lần trước khi hiện nút "Thử lại".
  const autoRetried = useRef(false)
  const hostRef = useRef<HTMLDivElement>(null)

  const say = (l: Line) => {
    setLine(l)
    playLine(lang, `weather-${l}`)
  }
  // Cảnh 3D gọi về qua ref để luôn dùng ngôn ngữ mới nhất.
  const sayRef = useRef(say)
  const textRef = useRef(t)
  useLayoutEffect(() => {
    sayRef.current = say
    textRef.current = t
  })

  // Tạo cảnh 3D (tải Babylon.js khi mở trò), huỷ khi rời trò hoặc khi thử lại.
  useEffect(() => {
    let cancelled = false
    let handle: WeatherHandle | null = null
    let codeDone = false
    let step: LoadStep = 'download'
    let stepStart = performance.now()
    let lastBytes = -1
    let lastStep: LoadStep = step
    let lastChange = performance.now()
    let lastTick = performance.now()
    let watch = 0
    const fail = (e: unknown) => {
      if (cancelled) return
      cancelled = true
      window.clearInterval(watch)
      abortWeatherAssets()
      console.error('Thời tiết vui: không dựng được cảnh', e)
      handle?.destroy()
      handle = null
      if (!autoRetried.current) {
        autoRetried.current = true
        window.setTimeout(() => setAttempt((a) => a + 1), 800)
        return
      }
      setErrorText(e instanceof Error ? e.message : String(e))
      setFailed(true)
    }
    // Thanh tiến độ: tải code 15% (nhích dần, không đếm được byte), tải ảnh 55% (theo byte), khởi động 5%,
    // dựng cảnh 25% (nhích dần theo thời gian).
    watch = window.setInterval(() => {
      const now = performance.now()
      const w = weatherAssetsProgress()
      let progress = 0.15 * (codeDone ? 1 : 1 - Math.exp(-(now - stepStart) / 3000)) + 0.55 * w
      if (step === 'start') progress = 0.72
      else if (step === 'scene') progress = 0.75 + 0.23 * (1 - Math.exp(-(now - stepStart) / 2500))
      setLoad({ step, progress, mb: `${(w * WEATHER_ASSETS_MB).toFixed(1)}/${WEATHER_ASSETS_MB.toFixed(1)} MB` })
      // Kẹt: không có byte mới, không sang bước mới. Nhịp đếm bị trễ (máy đang bận dựng cảnh, dịch shader) thì
      // không tính là kẹt, vì máy vẫn đang làm việc.
      const bytes = Math.round(w * 1000) + (codeDone ? 1 : 0)
      if (bytes !== lastBytes || step !== lastStep || now - lastTick > 1000) lastChange = now
      lastBytes = bytes
      lastStep = step
      lastTick = now
      if (now - lastChange > STALL_MS) {
        const tw = textRef.current.weather
        fail(new Error(`${tw.stuck}: ${tw.steps[step]} (${Math.round(progress * 100)}%)`))
      }
    }, 250)
    const code = import('./WeatherScene').then((m) => {
      codeDone = true
      return m
    })
    Promise.all([code, loadWeatherAssets()])
      .then(([{ createWeatherScene }]) => {
        if (cancelled || !hostRef.current) return
        step = 'start'
        stepStart = performance.now()
        handle = createWeatherScene(hostRef.current, (e) => sayRef.current(e))
        step = 'scene'
        stepStart = performance.now()
        return handle.ready
      })
      .then(() => {
        if (cancelled || !handle) return
        window.clearInterval(watch)
        setLoading(false)
      })
      .catch(fail)
    return () => {
      cancelled = true
      window.clearInterval(watch)
      abortWeatherAssets()
      handle?.destroy()
    }
  }, [attempt])

  useEffect(() => {
    playLine(lang, 'weather-intro')
  }, [lang])

  const retry = () => {
    setLoading(true)
    setFailed(false)
    setErrorText('')
    setAttempt((a) => a + 1)
  }

  const pct = Math.round(load.progress * 100)
  return (
    <div className="wt-game">
      <div key={attempt} ref={hostRef} className={`wt-canvas${loading ? ' wt-pending' : ''}`} />
      {loading && !failed && (
        <div className="glass wt-loading" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={t.weather.loading}>
          <span className="wt-loading-icon" aria-hidden="true">⛅</span>
          <span className="wt-loading-title">{t.weather.loading}</span>
          <span className="wt-bar">
            <span style={{ width: `${pct}%` }} />
          </span>
          <span className="wt-loading-step">
            {t.weather.steps[load.step]}
            {load.step === 'download' && load.mb ? ` · ${lang === 'vi' ? load.mb.replace(/\./g, ',') : load.mb}` : ''} · {pct}%
          </span>
        </div>
      )}
      {(!loading || failed) && (
        <button
          type="button"
          className="glass wt-prompt"
          onClick={() => (failed ? retry() : playLine(lang, `weather-${line}`))}
          aria-label={failed ? t.weather.retry : t.common.replay}
          aria-live="polite"
        >
          <span className="wt-speaker" aria-hidden="true">
            {failed ? '↻' : '🔊'}
          </span>
          <span>{failed ? t.weather.failed : t.weather.lines[line]}</span>
          {failed && <span className="wt-retry">{t.weather.retry}</span>}
          {failed && errorText && <small className="wt-error">{errorText}</small>}
        </button>
      )}
    </div>
  )
}
