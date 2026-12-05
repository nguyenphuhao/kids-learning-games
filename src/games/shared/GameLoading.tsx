// Thẻ tải dùng chung (AGENTS.md, mục "Màn hình tải"): thẻ kính mờ giữa màn hình với biểu tượng chuyển động,
// tiêu đề, thanh tiến độ, bước đang làm kèm phần trăm. Lỗi thì đổi thành câu báo lỗi, chi tiết bằng chữ nhỏ
// và nút "Thử lại". Trò tự lo các bước tải, đếm giờ kẹt và tự thử lại (xem GlobeGame, ForestGame).

import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import './loading.css'

type Props = {
  icon: ReactNode
  title: string
  /** 0–1 */
  progress: number
  step: string
  /** Có thì hiện thẻ báo lỗi thay cho thanh tiến độ. */
  failed?: { title: string; detail: string; retry: string; onRetry: () => void }
}

// Gắn thẳng vào body: khung chơi của một số trò làm `position: fixed` tính theo khung đó (thẻ lệch góc),
// gắn ra ngoài thì thẻ luôn nằm giữa màn hình.
export function GameLoading(props: Props) {
  return createPortal(<Card {...props} />, document.body)
}

function Card({ icon, title, progress, step, failed }: Props) {
  const pct = Math.round(progress * 100)
  if (failed)
    return (
      <div className="glass g-loading" role="alert">
        <span className="g-loading-icon still" aria-hidden="true">
          {icon}
        </span>
        <span className="g-loading-title">{failed.title}</span>
        {failed.detail && <small className="g-loading-error">{failed.detail}</small>}
        <button type="button" className="g-loading-retry" onClick={failed.onRetry}>
          ↻ {failed.retry}
        </button>
      </div>
    )
  return (
    <div className="glass g-loading" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={title}>
      <span className="g-loading-icon" aria-hidden="true">
        {icon}
      </span>
      <span className="g-loading-title">{title}</span>
      <span className="g-loading-bar">
        <span style={{ width: `${pct}%` }} />
      </span>
      <span className="g-loading-step">
        {step} · {pct}%
      </span>
    </div>
  )
}
