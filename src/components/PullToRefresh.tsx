import { useEffect, useRef, useState } from 'react'

/** Kéo xuống quá mức này (px, sau khi đã giảm lực kéo) thì thả tay là tải lại. */
const THRESHOLD = 70
/** Vòng tròn không xuống thấp hơn mức này. */
const MAX_PULL = 110

/** Đang chạy như app đã thêm vào màn hình chính (không phải trong trình duyệt). */
function isStandalone(): boolean {
  return (
    matchMedia('(display-mode: standalone)').matches ||
    matchMedia('(display-mode: fullscreen)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

/**
 * Kéo xuống từ đầu trang để tải lại, chỉ bật khi lưu dạng app: app trên màn hình chính không có
 * thanh địa chỉ hay nút tải lại của trình duyệt. Trong trình duyệt thì để trình duyệt tự lo.
 * Chỉ dùng ở màn hình chính; màn chơi có thao tác kéo nên không gắn vào đó.
 */
export function PullToRefresh() {
  const [pull, setPull] = useState(0)
  const [refreshing, setRefreshing] = useState(false)
  const pullRef = useRef(0)

  useEffect(() => {
    if (!isStandalone()) return
    document.documentElement.classList.add('ptr-enabled')

    let startY: number | null = null
    let active = false

    const set = (value: number) => {
      pullRef.current = value
      setPull(value)
    }

    const onStart = (e: TouchEvent) => {
      // Chỉ bắt đầu khi đang ở đầu trang và chạm một ngón.
      startY = window.scrollY <= 0 && e.touches.length === 1 ? e.touches[0].clientY : null
      active = false
    }

    const onMove = (e: TouchEvent) => {
      if (startY === null) return
      const dy = e.touches[0].clientY - startY
      if (dy <= 0 || window.scrollY > 0) {
        if (active) set(0)
        active = false
        return
      }
      active = true
      // Chặn trang nảy để vòng tròn đi theo ngón tay.
      if (e.cancelable) e.preventDefault()
      set(Math.min(MAX_PULL, dy * 0.5))
    }

    const onEnd = () => {
      if (active && pullRef.current >= THRESHOLD) {
        setRefreshing(true)
        set(THRESHOLD)
        location.reload()
      } else {
        set(0)
      }
      startY = null
      active = false
    }

    addEventListener('touchstart', onStart, { passive: true })
    addEventListener('touchmove', onMove, { passive: false })
    addEventListener('touchend', onEnd)
    addEventListener('touchcancel', onEnd)
    return () => {
      document.documentElement.classList.remove('ptr-enabled')
      removeEventListener('touchstart', onStart)
      removeEventListener('touchmove', onMove)
      removeEventListener('touchend', onEnd)
      removeEventListener('touchcancel', onEnd)
    }
  }, [])

  if (pull === 0 && !refreshing) return null
  const ready = pull >= THRESHOLD
  return (
    <div
      className={`ptr-indicator${refreshing ? ' refreshing' : ''}${pull === 0 ? '' : ' pulling'}`}
      style={{ transform: `translate(-50%, ${pull}px)` }}
      aria-hidden="true"
    >
      <span className="ptr-icon" style={{ transform: refreshing ? undefined : `rotate(${ready ? 180 : pull * 2}deg)` }}>
        {refreshing ? '⟳' : '↓'}
      </span>
    </div>
  )
}
