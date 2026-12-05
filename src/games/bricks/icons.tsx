// Biểu tượng nút của trò "Lắp gạch 3D": SVG nét tròn dày, màu theo chữ (trắng trên nút kính mờ),
// thay cho emoji để mọi máy hiện giống nhau và hợp kiểu nút của trò.

export type IconName =
  | 'place'
  | 'move'
  | 'paint'
  | 'erase'
  | 'models'
  | 'exit'
  | 'undo'
  | 'camera'
  | 'trash'
  | 'turnLeft'
  | 'turnRight'
  | 'zoomIn'
  | 'zoomOut'
  | 'spin'
  | 'size'
  | 'rotate'
  | 'check'

const PATHS: Record<IconName, React.ReactNode> = {
  // Viên gạch 2 núm.
  place: (
    <>
      <rect x="3" y="10" width="18" height="10" rx="2" fill="currentColor" fillOpacity="0.25" />
      <path d="M7 10V7.5h3V10M14 10V7.5h3V10" />
    </>
  ),
  // Bàn tay.
  move: (
    <path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11m0-6.5V4a1.5 1.5 0 0 1 3 0v7m0-5.5a1.5 1.5 0 0 1 3 0V12m0-4a1.5 1.5 0 0 1 3 0v6a7 7 0 0 1-7 7h-1a6 6 0 0 1-4.8-2.4L4.6 16a1.6 1.6 0 0 1 2.4-2.1L8 15" />
  ),
  // Cọ vẽ.
  paint: (
    <>
      <path d="M20 4 11 13" />
      <path d="M10.5 13.5c-2.5-.5-4.5 1-4.5 3.5 0 1.5-1 2.5-2.5 3 3 1 7 .5 8.2-2.2.6-1.4.2-3.3-1.2-4.3Z" fill="currentColor" fillOpacity="0.25" />
    </>
  ),
  // Cục tẩy.
  erase: (
    <>
      <path d="m14 4 6 6-9 9H7l-3-3 10-12Z" fill="currentColor" fillOpacity="0.25" />
      <path d="M9 9l6 6M11 19h9" />
    </>
  ),
  // Sách mẫu.
  models: (
    <>
      <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5v-13ZM20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5v-13Z" />
      <path d="M7 8h1.5M15.5 8H17M7 11.5h1.5M15.5 11.5H17" />
    </>
  ),
  exit: <path d="M6 6l12 12M18 6 6 18" />,
  undo: <path d="M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />,
  camera: (
    <>
      <path d="M4 8.5A1.5 1.5 0 0 1 5.5 7H8l1.5-2.5h5L16 7h2.5A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5v-9Z" />
      <circle cx="12" cy="13" r="3.5" />
    </>
  ),
  trash: <path d="M4 7h16M10 4h4M6.5 7l1 13h9l1-13M10 11v5M14 11v5" />,
  turnLeft: <path d="M4 4v5h5M4.6 9A8 8 0 1 1 6 17" />,
  turnRight: <path d="M20 4v5h-5M19.4 9A8 8 0 1 0 18 17" />,
  zoomIn: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m15.5 15.5 5 5M10.5 7.5v6M7.5 10.5h6" />
    </>
  ),
  zoomOut: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m15.5 15.5 5 5M7.5 10.5h6" />
    </>
  ),
  // Xoay một vòng quanh công trình.
  spin: (
    <>
      <path d="M8.5 18.2C5.2 17.6 3 16 3 14c0-2.8 4-5 9-5s9 2.2 9 5c0 2.2-2.6 4-6.3 4.7" />
      <path d="m10.5 15.8-2 2.4 2.6 1.8" />
      <rect x="9.5" y="4" width="5" height="6.5" rx="1" fill="currentColor" fillOpacity="0.35" />
    </>
  ),
  // Bàn nền có núm.
  size: (
    <>
      <rect x="3.5" y="3.5" width="17" height="17" rx="2.5" />
      <path d="M8.5 8.5h.01M12 8.5h.01M15.5 8.5h.01M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 15.5h.01M12 15.5h.01M15.5 15.5h.01" strokeWidth="3" />
    </>
  ),
  // Xoay viên gạch 90°.
  rotate: (
    <>
      <path d="M20 12a8 8 0 1 1-2.3-5.7L20 8.5" />
      <path d="M20 3.5v5h-5" />
      <rect x="9" y="9" width="6" height="6" rx="1" fill="currentColor" fillOpacity="0.35" />
    </>
  ),
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
}

export function Icon({ name, size = 26 }: { name: IconName; size?: number }) {
  return (
    <svg
      className="bk-icon"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  )
}
