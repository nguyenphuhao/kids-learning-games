// Logo Playnika: biểu tượng (nút play trong ô bo tròn, chấm nắng ở góc) và chữ logo.
// Cùng hình với public/logo.svg, favicon.svg; màu theo src/styles/tokens.css.

export function LogoMark({ inverse = false }: { inverse?: boolean }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <rect x="2" y="2" width="60" height="60" rx="20" fill={inverse ? 'var(--pn-white)' : 'var(--pn-sky)'} />
      <path
        d="M25 19.5c0-2.3 2.5-3.7 4.5-2.5l15.5 10c1.8 1.2 1.8 3.8 0 5L29.5 42c-2 1.3-4.5-.2-4.5-2.5z"
        fill={inverse ? 'var(--pn-sky)' : 'var(--pn-white)'}
      />
      <circle cx="47" cy="47" r="6" fill="var(--pn-sun)" />
    </svg>
  )
}

export function Wordmark({ inverse = false }: { inverse?: boolean }) {
  return (
    <span className="pn-wordmark" style={inverse ? { color: 'var(--pn-white)' } : undefined}>
      <LogoMark inverse={inverse} />
      Playnika
    </span>
  )
}
