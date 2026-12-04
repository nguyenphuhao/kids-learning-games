// Trò "Thời tiết vui": sân chơi tự do, không có câu hỏi, sao hay cúp. Cảnh 3D (three.js, kiểu gạch lắp ghép)
// phủ kín màn hình; câu giải thích và các nút nổi trên cảnh dạng kính mờ (liquid glass). Cảnh có biển,
// đồng cỏ, núi; bé chạm mặt trời, biển, mây và bật/tắt nắng, nóng/lạnh, gió để xem nước bốc hơi,
// mây hình thành, mưa, tuyết, cầu vồng, sấm chớp. Mỗi hiện tượng có một câu giải thích ngắn.
// three.js chỉ được tải khi mở trò này (xem WeatherScene.ts).
//
// Âm thanh: weather-<sự kiện> (chưa có file giọng đọc; thiếu file thì chỉ hiện chữ).
// Tiếng sấm tổng hợp bằng Web Audio.

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { playLine } from '../../audio/audio'
import { sfxPop } from '../../audio/sfx'
import { useLanguage } from '../../i18n/useLanguage'
import type { GameProps } from '../shared/session'
import type { WeatherEvent, WeatherHandle, WeatherState } from './WeatherScene'
import './weather.css'

type Line = WeatherEvent | 'intro' | 'sunOff' | 'cold' | 'warm' | 'wind' | 'calm'

export function WeatherGame(_props: GameProps) {
  const { lang, t } = useLanguage()
  const [state, setState] = useState<WeatherState>({ sun: false, cold: false, wind: false })
  const [line, setLine] = useState<Line>('intro')
  const hostRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<WeatherHandle | null>(null)

  const say = (l: Line) => {
    setLine(l)
    playLine(lang, `weather-${l}`)
  }

  const toggleSun = () => {
    sfxPop()
    const sun = !state.sun
    setState({ ...state, sun })
    say(sun ? 'evaporate' : 'sunOff')
  }

  const toggleCold = () => {
    sfxPop()
    const cold = !state.cold
    setState({ ...state, cold })
    say(cold ? 'cold' : 'warm')
  }

  const toggleWind = () => {
    sfxPop()
    const wind = !state.wind
    setState({ ...state, wind })
    say(wind ? 'wind' : 'calm')
  }

  // Cảnh 3D gọi về qua ref để luôn dùng trạng thái và ngôn ngữ mới nhất.
  const sayRef = useRef(say)
  const toggleSunRef = useRef(toggleSun)
  useLayoutEffect(() => {
    sayRef.current = say
    toggleSunRef.current = toggleSun
  })

  // Tạo cảnh 3D một lần (tải three.js khi mở trò), huỷ khi rời trò.
  const firstState = useRef(state)
  useEffect(() => {
    let cancelled = false
    let handle: WeatherHandle | null = null
    import('./WeatherScene').then(({ createWeatherScene }) => {
      if (cancelled || !hostRef.current) return
      handle = createWeatherScene(hostRef.current, firstState.current, {
        onEvent: (e) => sayRef.current(e),
        onSunTap: () => toggleSunRef.current(),
      })
      sceneRef.current = handle
    })
    return () => {
      cancelled = true
      handle?.destroy()
      sceneRef.current = null
    }
  }, [])

  useEffect(() => {
    sceneRef.current?.set(state)
  }, [state])

  useEffect(() => {
    playLine(lang, 'weather-intro')
  }, [lang])

  const text = t.weather.lines[line]

  return (
    <div className="wt-game">
      <div ref={hostRef} className="wt-canvas" />

      <button type="button" className="glass wt-prompt" onClick={() => playLine(lang, `weather-${line}`)} aria-label={t.common.replay} aria-live="polite">
        <span className="wt-speaker" aria-hidden="true">🔊</span>
        <span>{text}</span>
      </button>

      <div className="glass wt-tools" role="group">
        <button type="button" className={state.sun ? 'on' : ''} aria-pressed={state.sun} onClick={toggleSun}>
          <span aria-hidden="true">{state.sun ? '☀️' : '🌥️'}</span>
          <small>{state.sun ? t.weather.sunOn : t.weather.sunOff}</small>
        </button>
        <button type="button" className={state.cold ? 'on cold' : ''} aria-pressed={state.cold} onClick={toggleCold}>
          <span aria-hidden="true">{state.cold ? '❄️' : '🌡️'}</span>
          <small>{state.cold ? t.weather.cold : t.weather.warm}</small>
        </button>
        <button type="button" className={state.wind ? 'on' : ''} aria-pressed={state.wind} onClick={toggleWind}>
          <span aria-hidden="true">💨</span>
          <small>{state.wind ? t.weather.windOn : t.weather.windOff}</small>
        </button>
      </div>
    </div>
  )
}
