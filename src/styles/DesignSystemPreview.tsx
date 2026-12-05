// /#design-system: xem trước design system Playnika (biến trong tokens.css, logo, nút, thẻ).
// Không có link từ app; mở thẳng link để kiểm tra khi sửa giao diện.

import type { CSSProperties, ReactNode } from 'react'
import { LogoMark, Wordmark } from '../components/Logo'

const COLORS = [
  ['--pn-sky', 'Trời', 'Màu chính: nút chính, logo, mục đang chọn. Chữ trắng.'],
  ['--pn-sky-dark', 'Trời đậm', 'Nút chính khi rê chuột / nhấn, bóng dưới nút chính.'],
  ['--pn-sky-soft', 'Trời nhạt', 'Nền phụ, nút phụ nhẹ.'],
  ['--pn-sun', 'Nắng', 'Sao, phần thưởng, nút phụ nổi bật. Chỉ chữ Đêm.'],
  ['--pn-leaf', 'Lá', 'Đúng, hoàn thành. Chỉ chữ Đêm.'],
  ['--pn-night', 'Đêm', 'Chữ chính.'],
  ['--pn-slate', 'Xám xanh', 'Chữ phụ, chú thích.'],
  ['--pn-cloud', 'Mây', 'Nền trang.'],
  ['--pn-white', 'Trắng', 'Thẻ, ô.'],
  ['--pn-line', 'Viền', 'Viền mảnh, đường kẻ.'],
] as const

const TYPE = [
  ['--pn-text-display', 'Display', 'display', 'Học mà chơi'],
  ['--pn-text-h1', 'H1', 'display', 'Bé chơi gì?'],
  ['--pn-text-h2', 'H2', 'display', 'Đếm táo cùng bé'],
  ['--pn-text-h3', 'H3', 'display', 'Tập viết chữ'],
  ['--pn-text-body', 'Body', 'body', 'Trò chơi học tập miễn phí cho bé 2–5 tuổi, có giọng đọc tiếng Việt và tiếng Anh.'],
  ['--pn-text-small', 'Small', 'body', 'Chú thích · Ầ ẫ ặ ể ỗ ữ ỵ đ Đ · 0123456789'],
] as const

const SPACES = ['--pn-space-1', '--pn-space-2', '--pn-space-3', '--pn-space-4', '--pn-space-5', '--pn-space-6', '--pn-space-7', '--pn-space-8']
const RADII = ['--pn-radius-sm', '--pn-radius-md', '--pn-radius-lg', '--pn-radius-pill']

const page: CSSProperties = {
  minHeight: '100dvh',
  background: 'var(--pn-cloud)',
  color: 'var(--pn-night)',
  fontFamily: 'var(--pn-font-body)',
  userSelect: 'auto',
}
const wrap: CSSProperties = { maxWidth: 1100, margin: '0 auto', padding: 'var(--pn-space-7) var(--pn-space-5)', display: 'flex', flexDirection: 'column', gap: 'var(--pn-space-7)' }
const h2: CSSProperties = { margin: '0 0 var(--pn-space-4)', fontFamily: 'var(--pn-font-display)', fontWeight: 800, fontSize: 'var(--pn-text-h2)' }
const code: CSSProperties = { fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 13, color: 'var(--pn-slate)' }

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 style={h2}>{title}</h2>
      {children}
    </section>
  )
}

export function DesignSystemPreview() {
  return (
    <div style={page}>
      <div style={wrap}>
        <header style={{ display: 'flex', flexDirection: 'column', gap: 'var(--pn-space-3)' }}>
          <span style={{ fontSize: 'var(--pn-text-h1)' }}>
            <Wordmark />
          </span>
          <p style={{ margin: 0, color: 'var(--pn-slate)' }}>
            Design system · biến ở <code style={code}>src/styles/tokens.css</code>, logo ở <code style={code}>src/components/Logo.tsx</code>.
          </p>
        </header>

        <Section title="Logo">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 'var(--pn-space-4)' }}>
            <div className="pn-card" style={{ display: 'grid', placeItems: 'center', height: 180, fontSize: 48 }}>
              <Wordmark />
            </div>
            <div style={{ display: 'grid', placeItems: 'center', height: 180, fontSize: 48, borderRadius: 'var(--pn-radius-lg)', background: 'var(--pn-sky)' }}>
              <Wordmark inverse />
            </div>
            <div className="pn-card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 'var(--pn-space-5)', height: 180 }}>
              {[96, 48, 24].map((s) => (
                <span key={s} style={{ width: s, height: s, display: 'block' }}>
                  <LogoMark />
                </span>
              ))}
            </div>
          </div>
        </Section>

        <Section title="Màu">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: 'var(--pn-space-4)' }}>
            {COLORS.map(([v, name, use]) => (
              <div key={v} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--pn-space-2)' }}>
                <div style={{ height: 88, borderRadius: 'var(--pn-radius-md)', background: `var(${v})`, border: '1px solid var(--pn-line)' }} />
                <strong>{name}</strong>
                <code style={code}>{v}</code>
                <span style={{ fontSize: 'var(--pn-text-small)', color: 'var(--pn-slate)' }}>{use}</span>
              </div>
            ))}
          </div>
        </Section>

        <Section title="Chữ">
          <p style={{ margin: '0 0 var(--pn-space-4)', color: 'var(--pn-slate)' }}>
            Tiêu đề: Grandstander 800 (<code style={code}>--pn-font-display</code>). Thân chữ: Be Vietnam Pro 400 / 600 / 700 (<code style={code}>--pn-font-body</code>).
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--pn-space-4)' }}>
            {TYPE.map(([v, label, font, sample]) => (
              <div key={v} style={{ display: 'grid', gridTemplateColumns: '150px 1fr', alignItems: 'baseline', gap: 'var(--pn-space-4)' }}>
                <code style={code}>
                  {label}
                  <br />
                  {v}
                </code>
                <span
                  style={{
                    fontSize: `var(${v})`,
                    fontFamily: font === 'display' ? 'var(--pn-font-display)' : 'var(--pn-font-body)',
                    fontWeight: font === 'display' ? 800 : 400,
                    lineHeight: 1.2,
                  }}
                >
                  {sample}
                </span>
              </div>
            ))}
          </div>
        </Section>

        <Section title="Nút">
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--pn-space-4)' }}>
            <button type="button" className="pn-btn pn-btn-primary">
              Chơi ngay
            </button>
            <button type="button" className="pn-btn pn-btn-secondary">
              Tìm hiểu thêm
            </button>
            <button type="button" className="pn-btn pn-btn-sun">
              Nhận sao
            </button>
            <button type="button" className="pn-btn pn-btn-primary pn-btn-lg">
              Nút lớn
            </button>
            <span className="pn-chip">Miễn phí · 2–5 tuổi</span>
          </div>
          <p style={{ ...code, marginTop: 'var(--pn-space-3)' }}>.pn-btn + .pn-btn-primary | .pn-btn-secondary | .pn-btn-sun, thêm .pn-btn-lg · .pn-chip · .pn-card · .pn-wordmark</p>
        </Section>

        <Section title="Khoảng cách và bo góc">
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: 'var(--pn-space-5)' }}>
            {SPACES.map((v) => (
              <div key={v} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--pn-space-2)' }}>
                <div style={{ width: `var(${v})`, height: `var(${v})`, background: 'var(--pn-sky)', borderRadius: 4 }} />
                <code style={code}>{v.replace('--pn-', '')}</code>
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--pn-space-5)', marginTop: 'var(--pn-space-5)' }}>
            {RADII.map((v) => (
              <div key={v} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--pn-space-2)' }}>
                <div style={{ width: 96, height: 64, background: 'var(--pn-white)', border: '2px solid var(--pn-sky)', borderRadius: `var(${v})` }} />
                <code style={code}>{v.replace('--pn-', '')}</code>
              </div>
            ))}
          </div>
        </Section>
      </div>
    </div>
  )
}
