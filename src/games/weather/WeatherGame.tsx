// Trò "Thời tiết vui": sân chơi tự do, không có câu hỏi, sao hay cúp. Cảnh 3D (Babylon.js) phong cảnh tự nhiên
// phủ kín màn hình: biển, đồi cỏ, hồ, sông, cây, hoa, núi, mặt trời, mây. Không có nút điều khiển: bé chạm
// thẳng vào mặt trời, biển, mây, cây, núi, hoa, hồ để thấy nước bốc hơi, mây hình thành, mưa, tuyết, cầu vồng,
// sấm chớp, gió (xem WeatherScene.ts). Mỗi hiện tượng có một câu giải thích ngắn trên thẻ kính mờ.
// Babylon.js chỉ được tải khi mở trò này.
//
// Âm thanh: weather-<sự kiện> (chưa có file giọng đọc; thiếu file thì chỉ hiện chữ).
// Tiếng sấm tổng hợp bằng Web Audio.

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { playLine } from '../../audio/audio'
import { useLanguage } from '../../i18n/useLanguage'
import type { GameProps } from '../shared/session'
import type { WeatherEvent, WeatherHandle } from './WeatherScene'
import './weather.css'

type Line = WeatherEvent | 'intro'

export function WeatherGame(_props: GameProps) {
  const { lang, t } = useLanguage()
  const [line, setLine] = useState<Line>('intro')
  const hostRef = useRef<HTMLDivElement>(null)

  const say = (l: Line) => {
    setLine(l)
    playLine(lang, `weather-${l}`)
  }
  // Cảnh 3D gọi về qua ref để luôn dùng ngôn ngữ mới nhất.
  const sayRef = useRef(say)
  useLayoutEffect(() => {
    sayRef.current = say
  })

  // Tạo cảnh 3D một lần (tải Babylon.js khi mở trò), huỷ khi rời trò.
  useEffect(() => {
    let cancelled = false
    let handle: WeatherHandle | null = null
    import('./WeatherScene').then(({ createWeatherScene }) => {
      if (cancelled || !hostRef.current) return
      handle = createWeatherScene(hostRef.current, (e) => sayRef.current(e))
    })
    return () => {
      cancelled = true
      handle?.destroy()
    }
  }, [])

  useEffect(() => {
    playLine(lang, 'weather-intro')
  }, [lang])

  return (
    <div className="wt-game">
      <div ref={hostRef} className="wt-canvas" />
      <button type="button" className="glass wt-prompt" onClick={() => playLine(lang, `weather-${line}`)} aria-label={t.common.replay} aria-live="polite">
        <span className="wt-speaker" aria-hidden="true">🔊</span>
        <span>{t.weather.lines[line]}</span>
      </button>
    </div>
  )
}
