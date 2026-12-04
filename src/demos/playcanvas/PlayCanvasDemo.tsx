// Màn demo PlayCanvas (không phải trò chơi trong danh sách): mở bằng /#demo-playcanvas.
// Thị trấn đồ chơi: giữ ngón tay để lái xe, đụng đổ thùng gỗ và cọc giao thông, bấm còi.
// Giao diện theo AGENTS.md: cảnh phủ cả màn hình, nút và thẻ kính mờ nổi phía trên.

import { useEffect, useRef, useState } from 'react'
import { sfxChime } from '../../audio/sfx'
import type { TownHandle } from './TownScene'
import './playcanvas-demo.css'

export function PlayCanvasDemo() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const town = useRef<TownHandle | null>(null)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const [hits, setHits] = useState({ hit: 0, total: 0 })

  useEffect(() => {
    let cancelled = false
    let handle: TownHandle | null = null
    import('./TownScene')
      .then(({ createTown }) =>
        createTown(canvasRef.current!, {
          onHits: (hit, total) => {
            setHits({ hit, total })
            if (hit === total && total > 0) sfxChime()
          },
        }),
      )
      .then((h) => {
        if (cancelled) return h.destroy()
        handle = h
        town.current = h
        setReady(true)
      })
      .catch((err) => {
        console.error(err)
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
      handle?.destroy()
      town.current = null
    }
  }, [])

  const allHit = hits.total > 0 && hits.hit === hits.total

  return (
    <div className="pcd-demo">
      <canvas ref={canvasRef} className="pcd-canvas" />

      <div className="pcd-ui">
        <div className="pcd-row">
          <button type="button" className="glass pcd-btn" onClick={() => (location.href = '/')} aria-label="Quay lại">
            ←
          </button>
          <div className="glass pcd-card pcd-title">Demo PlayCanvas</div>
        </div>
        <div className="glass pcd-card pcd-prompt">
          {failed
            ? 'Máy này chưa chạy được cảnh 3D.'
            : !ready
              ? 'Đang tải thị trấn…'
              : allHit
                ? 'Giỏi quá! Đụng hết rồi!'
                : 'Giữ ngón tay trên đường để lái xe!'}
        </div>
        {ready && (
          <div className="pcd-bottom">
            <button type="button" className="glass pcd-card pcd-horn" onClick={() => town.current?.honk()} aria-label="Bấm còi">
              📯
            </button>
            <div className="glass pcd-card pcd-count">
              📦 {hits.hit}/{hits.total}
            </div>
            <button type="button" className={`glass pcd-card pcd-reset${allHit ? ' pcd-pulse' : ''}`} onClick={() => town.current?.reset()}>
              Xếp lại
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
