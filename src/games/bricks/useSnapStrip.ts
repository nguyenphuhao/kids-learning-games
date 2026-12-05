// Thanh trượt một hàng có khung chọn ở giữa (bảng màu, khay gạch): ô nào trượt vào khung là ô được chọn;
// chạm một ô thì ô đó trượt vào khung. Thanh ngang (màn hình dọc) hoặc dọc (cột bên phải, màn hình ngang).
import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'

type Axis = 'x' | 'y'

/** Ô gần khung chọn (giữa thanh) nhất. */
function nearest(el: HTMLElement, axis: Axis): number {
  const box = el.getBoundingClientRect()
  const mid = axis === 'x' ? box.left + box.width / 2 : box.top + box.height / 2
  let best = -1
  let bestD = Infinity
  Array.from(el.children).forEach((c, i) => {
    const r = c.getBoundingClientRect()
    const d = Math.abs((axis === 'x' ? r.left + r.width / 2 : r.top + r.height / 2) - mid)
    if (d < bestD) {
      bestD = d
      best = i
    }
  })
  return best
}

/** Cuộn thanh để ô `i` nằm giữa khung chọn. */
export function centreItem(el: HTMLElement | null, axis: Axis, i: number, smooth: boolean) {
  const item = el?.children[i] as HTMLElement | undefined
  if (!el || !item) return
  const pos =
    axis === 'x' ? item.offsetLeft - (el.clientWidth - item.offsetWidth) / 2 : item.offsetTop - (el.clientHeight - item.offsetHeight) / 2
  el.scrollTo({ [axis === 'x' ? 'left' : 'top']: pos, behavior: smooth ? 'smooth' : 'auto' })
}

/**
 * `selected`: ô đang chọn (-1: không có). `onPick`: bé trượt thanh dừng ở ô khác. `key`: đổi danh sách ô (ví dụ
 * đổi nhóm gạch) thì đặt lại vị trí. `locked`: không cho trượt (chế độ Từng bước tự chọn).
 */
export function useSnapStrip(
  ref: RefObject<HTMLElement | null>,
  axis: Axis,
  selected: number,
  onPick: (i: number) => void,
  key: string,
  locked = false,
) {
  const pickRef = useRef(onPick)
  const selRef = useRef(selected)
  useLayoutEffect(() => {
    pickRef.current = onPick
    selRef.current = selected
  })
  // Bỏ qua sự kiện cuộn do chính code cuộn (đặt lại vị trí), chỉ nghe bé trượt.
  const quietUntil = useRef(0)

  // Khoảng đệm hai đầu bằng nửa thanh, để ô đầu và ô cuối cũng vào được khung chọn.
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const pad = () => {
      const first = el.children[0] as HTMLElement | undefined
      const size = axis === 'x' ? el.clientWidth : el.clientHeight
      const item = first ? (axis === 'x' ? first.offsetWidth : first.offsetHeight) : 0
      el.style.setProperty('--strip-pad', `${Math.max(0, (size - item) / 2)}px`)
      quietUntil.current = performance.now() + 250
      centreItem(el, axis, Math.max(0, selRef.current), false)
    }
    pad()
    const ro = new ResizeObserver(pad)
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref, axis, key])

  // Ô đang chọn đổi từ chỗ khác (chạm, chế độ Từng bước, đổi nhóm): đưa ô đó vào khung.
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || selected < 0) return
    if (nearest(el, axis) === selected) return
    quietUntil.current = performance.now() + 400
    centreItem(el, axis, selected, !locked)
  }, [ref, axis, selected, key, locked])

  // Bé trượt thanh: dừng lại thì chọn ô nằm trong khung.
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let timer = 0
    const settle = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        if (locked || performance.now() < quietUntil.current) return
        const i = nearest(el, axis)
        if (i >= 0 && i !== selRef.current) pickRef.current(i)
      }, 140)
    }
    el.addEventListener('scroll', settle, { passive: true })
    return () => {
      el.removeEventListener('scroll', settle)
      window.clearTimeout(timer)
    }
  }, [ref, axis, locked])
}
