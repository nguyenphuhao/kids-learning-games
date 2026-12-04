// Màn demo Babylon.js (không phải trò chơi trong danh sách): mở bằng /#demo-babylon.
// Khu vườn chân thực: chạm để ném bóng xô đổ tháp gỗ (vật lý Havok), kéo để xoay camera.
// Giao diện theo AGENTS.md: cảnh phủ cả màn hình, nút và thẻ kính mờ nổi phía trên.

import { useEffect, useRef, useState } from 'react'
import { sfxChime } from '../../audio/sfx'
import type { GardenHandle } from './GardenScene'
import './babylon-demo.css'

export function BabylonDemo() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const garden = useRef<GardenHandle | null>(null)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const [knocked, setKnocked] = useState({ down: 0, total: 0 })

  useEffect(() => {
    let cancelled = false
    let handle: GardenHandle | null = null
    let cheered = false
    import('./GardenScene')
      .then(({ createGarden }) =>
        createGarden(canvasRef.current!, {
          onKnocked: (down, total) => {
            setKnocked({ down, total })
            if (down === total && total > 0 && !cheered) {
              cheered = true
              sfxChime()
            }
            if (down === 0) cheered = false
          },
        }),
      )
      .then((h) => {
        if (cancelled) return h.destroy()
        handle = h
        garden.current = h
        setReady(true)
      })
      .catch((err) => {
        console.error(err)
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
      handle?.destroy()
      garden.current = null
    }
  }, [])

  const allDown = knocked.total > 0 && knocked.down === knocked.total

  return (
    <div className="bjs-demo">
      <canvas ref={canvasRef} className="bjs-canvas" />

      <div className="bjs-ui">
        <div className="bjs-row">
          <button type="button" className="glass bjs-btn" onClick={() => (location.href = '/')} aria-label="Quay lại">
            ←
          </button>
          <div className="glass bjs-card bjs-title">Demo Babylon.js</div>
        </div>
        <div className="glass bjs-card bjs-prompt">
          {failed
            ? 'Máy này chưa chạy được cảnh 3D.'
            : !ready
              ? 'Đang tải khu vườn…'
              : allDown
                ? 'Giỏi quá! Đổ hết rồi!'
                : 'Chạm để ném bóng vào tháp gỗ!'}
        </div>
        {ready && (
          <div className="bjs-bottom">
            <div className="glass bjs-card bjs-count">
              🧱 {knocked.down}/{knocked.total}
            </div>
            <button type="button" className={`glass bjs-card bjs-reset${allDown ? ' bjs-pulse' : ''}`} onClick={() => garden.current?.reset()}>
              Xếp lại
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
