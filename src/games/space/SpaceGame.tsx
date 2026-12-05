// Trò "Phi thuyền bắn thiên thạch": bé lái phi thuyền ngoài vũ trụ, chơi qua 5 màn. Không có chữ, không có
// sao, không có mức dễ/khó. Mỗi màn: bắn vỡ đủ thiên thạch (thanh tiến độ đầy) thì trùm cuối xuất hiện; bắn hết
// máu trùm (thanh máu đỏ) thì qua màn. Vật phẩm phát sáng đổi đạn trong một lúc (ba tia, cầu lửa, tia sét, đạn chùm).
// Nút góc dưới bên trái đổi góc nhìn: trên cao (mặc định, thấy cả thân phi thuyền), sau đuôi, buồng lái.
// Qua màn 5 thì được cúp. Màn đang chơi lưu trên máy, mở lại trò thì chơi tiếp màn đó.
// Cảnh 3D (Babylon.js) phủ kín màn hình, chỉ tải khi mở trò (SpaceScene.ts).
//
// Âm thanh: common-finish khi qua hết 5 màn; còn lại là tiếng hiệu ứng tổng hợp (sfx.ts): laser, nổ, còi báo trùm,
// nhặt vật phẩm, tia sét, cầu lửa.

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLanguage } from '../../i18n/useLanguage'
import { loadValue, saveValue } from '../../lib/storage'
import { useSession, type GameProps } from '../shared/session'
import { shuffle } from '../shared/util'
import type { SpaceEvent, SpaceHandle, View, Weapon } from './SpaceScene'
import './space.css'

// Trùng với SpaceScene (không import giá trị để Babylon chỉ tải khi mở trò).
const STAGE_COUNT = 5
const WEAPON_COLORS: Record<Weapon, string> = { laser: '#4dd0e1', triple: '#66bb6a', plasma: '#ff9800', zap: '#ba68c8', spread: '#fbc02d' }
const STAGE_COLORS = ['#f6c17a', '#4fc3f7', '#f48fb1', '#aed581', '#b39ddb']

type Bar = { kind: 'wave'; value: number } | { kind: 'warning' } | { kind: 'boss'; value: number }

function WeaponIcon({ weapon }: { weapon: Weapon }) {
  const s = { stroke: '#fff', strokeWidth: 3.5, strokeLinecap: 'round' as const, fill: 'none' }
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true">
      {weapon === 'laser' && <path d="M20 32 V8" {...s} strokeWidth={5} />}
      {weapon === 'triple' && <path d="M20 32 V8 M20 32 L10 10 M20 32 L30 10" {...s} />}
      {weapon === 'plasma' && (
        <g>
          <circle cx="20" cy="20" r="8" fill="#fff" />
          <path d="M20 5 V8 M20 32 V35 M5 20 H8 M32 20 H35 M9 9 L11 11 M29 29 L31 31 M31 9 L29 11 M9 31 L11 29" {...s} strokeWidth={3} />
        </g>
      )}
      {weapon === 'zap' && <path d="M23 4 L11 22 H19 L16 36 L29 17 H21 Z" fill="#fff" />}
      {weapon === 'spread' && (
        <g fill="#fff">
          {[-3, -2, -1, 0, 1, 2, 3].map((i) => (
            <circle key={i} cx={20 + Math.sin(i * 0.3) * 16} cy={30 - Math.cos(i * 0.3) * 22} r="2.8" />
          ))}
          <circle cx="20" cy="31" r="4" />
        </g>
      )}
    </svg>
  )
}

/** Hình phi thuyền trùm nhỏ cạnh thanh máu. */
function BossIcon() {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true">
      <path d="M20 34 L6 16 L12 8 L20 12 L28 8 L34 16 Z" fill="#ef5350" stroke="#fff" strokeWidth="2.5" strokeLinejoin="round" />
      <circle cx="15" cy="17" r="2.5" fill="#fff" />
      <circle cx="25" cy="17" r="2.5" fill="#fff" />
    </svg>
  )
}

function RockIcon() {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true">
      <path d="M8 16 Q10 6 22 6 Q34 7 35 18 Q36 31 23 34 Q9 35 6 26 Z" fill="#9a8f86" stroke="#fff" strokeWidth="2.5" />
      <circle cx="16" cy="17" r="3.5" fill="rgb(0 0 0 / 22%)" />
      <circle cx="25" cy="25" r="2.5" fill="rgb(0 0 0 / 22%)" />
    </svg>
  )
}

const VIEWS: View[] = ['top', 'back', 'cockpit']

/** Hình của góc nhìn đang chọn trên nút đổi góc nhìn. */
function ViewIcon({ view }: { view: View }) {
  const line = { fill: 'none', stroke: '#fff', strokeWidth: 3, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true">
      {view === 'back' && (
        // Đuôi phi thuyền nhìn từ phía sau: thân, hai cánh, hai lửa.
        <g>
          <path d="M6 24 L20 14 L34 24 L20 21 Z" fill="#fff" />
          <circle cx="16" cy="27" r="2.6" fill="#4fc3f7" />
          <circle cx="24" cy="27" r="2.6" fill="#4fc3f7" />
        </g>
      )}
      {view === 'top' && (
        // Phi thuyền nhìn từ trên xuống: thấy cả thân.
        <path d="M20 5 L24 18 L35 27 L35 31 L23 28 L21 35 H19 L17 28 L5 31 L5 27 L16 18 Z" fill="#fff" />
      )}
      {view === 'cockpit' && (
        // Khung kính buồng lái nhìn ra sao.
        <g>
          <path d="M5 30 Q7 12 20 9 Q33 12 35 30 Z" {...line} />
          <path d="M20 9 V30" {...line} strokeWidth={2} />
          <circle cx="13" cy="20" r="1.8" fill="#fff" />
          <circle cx="27" cy="17" r="1.4" fill="#fff" />
        </g>
      )}
    </svg>
  )
}

const CONFETTI_COLORS = ['#e53935', '#fdd835', '#43a047', '#1e88e5', '#8e24aa', '#fb8c00']

const stageKey = (id: string) => `space-stage-${id}`
const viewKey = (id: string) => `space-view-${id}`

export function SpaceGame({ id, onExit }: GameProps) {
  const session = useSession(id)
  const { t } = useLanguage()
  const [stage, setStage] = useState(() => Math.min(loadValue<number>(stageKey(id), 0), STAGE_COUNT - 1))
  const [bar, setBar] = useState<Bar>({ kind: 'wave', value: 0 })
  const [weapon, setWeapon] = useState<{ weapon: Weapon; seconds: number; key: number }>({ weapon: 'laser', seconds: 0, key: 0 })
  const [cleared, setCleared] = useState(false)
  const [view, setView] = useState<View>(() => {
    const v = loadValue<View>(viewKey(id), 'top')
    return VIEWS.includes(v) ? v : 'top'
  })
  const hostRef = useRef<HTMLDivElement>(null)
  const gameRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<SpaceHandle | null>(null)
  const timer = useRef(0)
  const [pieces] = useState(() =>
    shuffle(Array.from({ length: 36 }, (_, i) => i)).map((i) => ({
      left: (i * 97) % 100,
      delay: (i % 9) * 0.15,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    })),
  )

  const goStage = (s: number) => {
    setStage(s)
    setCleared(false)
    setBar({ kind: 'wave', value: 0 })
    sceneRef.current?.startStage(s)
  }

  // Sự kiện từ cảnh 3D (giữ trong ref để cảnh luôn gọi bản mới nhất).
  const onEvent = useRef<(e: SpaceEvent) => void>(() => {})
  const handleEvent = (e: SpaceEvent) => {
    switch (e.type) {
      case 'progress':
        setBar({ kind: 'wave', value: e.kills / e.need })
        break
      case 'bossIncoming':
        setBar({ kind: 'warning' })
        break
      case 'boss':
        setBar({ kind: 'boss', value: e.hp / e.max })
        break
      case 'weapon':
        setWeapon((w) => ({ weapon: e.weapon, seconds: e.seconds, key: w.key + 1 }))
        break
      case 'stageClear': {
        setCleared(true)
        const next = e.stage + 1
        window.clearTimeout(timer.current)
        if (next >= STAGE_COUNT) {
          saveValue(stageKey(id), 0)
          timer.current = window.setTimeout(() => session.finish(), 2600)
        } else {
          saveValue(stageKey(id), next)
          timer.current = window.setTimeout(() => goStage(next), 3000)
        }
        break
      }
    }
  }
  useLayoutEffect(() => {
    onEvent.current = handleEvent
  })

  // Tạo cảnh 3D một lần (tải Babylon.js khi mở trò), huỷ khi rời trò.
  const firstStage = useRef(stage)
  const viewRef = useRef(view)
  useEffect(() => {
    let cancelled = false
    let handle: SpaceHandle | null = null
    import('./SpaceScene').then(async ({ createSpaceScene }) => {
      if (cancelled || !hostRef.current) return
      const h = await createSpaceScene(hostRef.current, (e) => onEvent.current(e))
      if (cancelled) {
        h.destroy()
        return
      }
      handle = h
      sceneRef.current = h
      h.setView(viewRef.current)
      h.startStage(firstStage.current)
      if (import.meta.env.DEV) (window as unknown as { __space?: SpaceHandle }).__space = h
    })
    return () => {
      cancelled = true
      handle?.destroy()
      sceneRef.current = null
      window.clearTimeout(timer.current)
    }
  }, [])

  // Báo cho cảnh biết phần màn hình bị thẻ che, để thiên thạch bay ở chỗ trống.
  const measure = useCallback(() => {
    const host = hostRef.current
    const hud = gameRef.current?.querySelector('.sp-hud')
    if (!host || !hud) return
    sceneRef.current?.setInsets(0, hud.getBoundingClientRect().bottom - host.getBoundingClientRect().top)
  }, [])
  useEffect(() => {
    const ro = new ResizeObserver(measure)
    if (hostRef.current) ro.observe(hostRef.current)
    const iv = window.setInterval(measure, 1000)
    return () => {
      ro.disconnect()
      window.clearInterval(iv)
    }
  }, [measure])

  const nextView = () => {
    const v = VIEWS[(VIEWS.indexOf(view) + 1) % VIEWS.length]
    setView(v)
    viewRef.current = v
    saveValue(viewKey(id), v)
    sceneRef.current?.setView(v)
  }

  const replay = () => {
    session.restart()
    goStage(0)
  }

  const fill = bar.kind === 'warning' ? 1 : bar.value

  return (
    <div className="g-game sp-game" ref={gameRef}>
      <div className="sp-scene">
        <div ref={hostRef} className="sp-canvas" />
      </div>

      {/* Thẻ kính trên cùng: 5 màn (hành tinh nhỏ), thanh tiến độ hoặc máu trùm, loại đạn đang dùng. */}
      <div className="sp-hud">
        <div className="sp-card">
          <div className="sp-stages" aria-label={`${stage + 1}/${STAGE_COUNT}`}>
            {Array.from({ length: STAGE_COUNT }, (_, i) => (
              <span
                key={i}
                className={i < stage || (i === stage && cleared) ? 'done' : i === stage ? 'now' : ''}
                style={{ background: i <= stage ? STAGE_COLORS[i] : undefined }}
              />
            ))}
          </div>
          <div className={`sp-bar ${bar.kind}`}>
            <span className="sp-bar-icon">{bar.kind === 'wave' ? <RockIcon /> : <BossIcon />}</span>
            <span className="sp-bar-track">
              <span className="sp-bar-fill" style={{ transform: `scaleX(${Math.max(0, Math.min(1, fill))})` }} />
            </span>
          </div>
        </div>
        <div
          key={weapon.key}
          className={`sp-weapon${weapon.seconds > 0 ? ' timed' : ''}`}
          style={{ background: WEAPON_COLORS[weapon.weapon], ['--sp-time' as string]: `${weapon.seconds}s` }}
        >
          <WeaponIcon weapon={weapon.weapon} />
          {weapon.seconds > 0 && (
            <svg className="sp-weapon-ring" viewBox="0 0 40 40" aria-hidden="true">
              <circle cx="20" cy="20" r="18" pathLength="100" />
            </svg>
          )}
        </div>
      </div>

      {/* Đổi góc nhìn (góc dưới bên trái). */}
      {!session.finished && (
        <button type="button" className="sp-view" onClick={nextView} aria-label={`${VIEWS.indexOf(view) + 1}/${VIEWS.length}`}>
          <ViewIcon view={view} />
        </button>
      )}

      {/* Qua màn: hành tinh của màn vừa xong nảy lên ở giữa màn hình. */}
      {cleared && !session.finished && (
        <div className="sp-clear" aria-hidden="true">
          <span className="sp-clear-planet" style={{ background: STAGE_COLORS[stage] }}>
            <svg viewBox="0 0 40 40">
              <path d="M10 21 L17 28 L31 13" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
        </div>
      )}

      {session.finished && (
        <div className="g-finish sp-finish" role="dialog" aria-label={t.common.finish}>
          {pieces.map((p, i) => (
            <span key={i} className="g-confetti" style={{ left: `${p.left}%`, animationDelay: `${p.delay}s`, background: p.color }} />
          ))}
          <svg className="g-trophy" viewBox="0 0 100 100" aria-hidden="true">
            <path d="M30 18 H70 V40 C70 56 60 64 50 64 C40 64 30 56 30 40 Z" fill="#ffc107" />
            <path d="M30 24 H18 C18 40 26 46 32 46 M70 24 H82 C82 40 74 46 68 46" stroke="#ffc107" strokeWidth="6" fill="none" />
            <rect x="45" y="62" width="10" height="14" fill="#ffb300" />
            <rect x="34" y="76" width="32" height="10" rx="3" fill="#8d6e63" />
            <path d="M50 28 l4 8 9 1 -7 6 2 9 -8 -5 -8 5 2 -9 -7 -6 9 -1 Z" fill="#fff8e1" />
          </svg>
          <div className="sp-stages big" aria-hidden="true">
            {STAGE_COLORS.map((c, i) => (
              <span key={i} className="done" style={{ background: c }} />
            ))}
          </div>
          <div className="g-finish-buttons">
            <button type="button" onClick={replay} aria-label={t.common.playAgain}>
              <span aria-hidden="true">↻</span>
            </button>
            <button type="button" onClick={onExit} aria-label={t.common.home}>
              <span aria-hidden="true">⌂</span>
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
