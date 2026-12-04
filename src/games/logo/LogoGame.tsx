// Trò "Ghép logo 3D": cảnh 3D (three.js) phủ kín màn hình, các nút nổi trên cảnh dạng kính mờ (AGENTS.md).
// Hai chế độ (lựa chọn lưu trên máy):
//   Ghép theo mẫu: game cho một logo mẫu tự vẽ (cây kem, ngôi nhà, tên lửa…), các mảnh 3D nằm trong khay.
//                  Bé kéo từng mảnh vào đúng chỗ trên tấm nền. Ghép xong logo xoay một vòng, được một sao;
//                  đủ 5 sao được một cúp. Mức chơi xem templates.ts.
//   Tự sáng tạo:   sân chơi tự do, không đúng sai. Bé thêm hình, chữ cái, đổi màu, xoay, phóng to, xếp lớp,
//                  đổi tấm nền và chất liệu (nhựa bóng, kim loại, đất sét), xoay xem 3D và lưu logo thành ảnh PNG
//                  (nền trong suốt). Logo đang làm được lưu trên máy (localStorage), mở lại vẫn còn.
//
// Âm thanh: common-great, common-retry, common-finish; tiếng "bụp", chuông tổng hợp (sfx.ts).
// Câu đọc đề bài logo-<build|rotate> chưa có file (thiếu file thì chỉ hiện chữ).
// three.js chỉ được tải khi mở trò (LogoScene.ts).

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { playLine } from '../../audio/audio'
import { sfxChime, sfxPop } from '../../audio/sfx'
import { useLanguage } from '../../i18n/useLanguage'
import { loadValue, saveValue } from '../../lib/storage'
import { GameTop } from '../shared/GameTop'
import { FinishScreen, StarBar } from '../shared/Rewards'
import { useSession, type GameProps } from '../shared/session'
import { useLevel, type Level } from '../shared/useLevel'
import '../shared/game.css'
import type { Creation, Finish, Insets, LogoHandle, Selection } from './LogoScene'
import { BASE_SHAPES, BOARD, FREE_SHAPES, LETTERS, PALETTE, svgPath, type PieceDef } from './shapes'
import { makeRound, type Round, type TemplateId } from './templates'
import './logo.css'

type Mode = 'puzzle' | 'free'
type Message = 'build' | 'retry' | 'rotate' | 'great'

const CELEBRATE_MS = 2000
const FINISHES: Finish[] = ['gloss', 'metal', 'matte']
const MIN_SIZE = 0.3
const MAX_SIZE = 4.2

const EMPTY: Creation = { base: { shape: 'circle', color: '#1e88e5' }, finish: 'gloss', pieces: [] }

const fill = (template: string, name: string) => template.replace('{name}', name)

/** Hình mẫu 2D của logo (SVG), cùng đường viền với khối 3D. */
function LogoPicture({ pieces }: { pieces: PieceDef[] }) {
  const half = BOARD / 2
  return (
    <svg viewBox={`${-half} ${-half} ${BOARD} ${BOARD}`} aria-hidden="true">
      <path d={svgPath('rect', BOARD, BOARD)} fill="#fff8ec" />
      {pieces.map((p, i) => (
        <path
          key={i}
          d={svgPath(p.shape, p.w, p.h)}
          fill={p.color}
          stroke="rgb(0 0 0 / 18%)"
          strokeWidth={0.03}
          transform={`translate(${p.x} ${-p.y}) rotate(${-p.rot})`}
        />
      ))}
    </svg>
  )
}

function ShapeIcon({ shape, w, h, color }: { shape: PieceDef['shape']; w: number; h: number; color: string }) {
  const s = Math.max(w, h) * 0.6
  return (
    <svg viewBox={`${-s} ${-s} ${s * 2} ${s * 2}`} aria-hidden="true">
      <path d={svgPath(shape, w, h)} fill={color} stroke="rgb(0 0 0 / 30%)" strokeWidth={0.04} />
    </svg>
  )
}

export function LogoGame({ id, onExit }: GameProps) {
  const { lang, t } = useLanguage()
  const session = useSession(id)
  const [mode, setModeState] = useState<Mode>(() => loadValue<Mode>('logo-mode', 'puzzle'))
  const [ready, setReady] = useState(false)
  const hostRef = useRef<HTMLDivElement>(null)
  const topRef = useRef<HTMLDivElement>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<LogoHandle | null>(null)
  const timer = useRef<number | null>(null)

  // ---------- Ghép theo mẫu ----------
  const [level, setLevel] = useLevel(id)
  const [round, setRound] = useState<Round>(() => makeRound(level))
  const [seen, setSeen] = useState<TemplateId[]>(() => [round.template.id])
  const [message, setMessage] = useState<Message>('build')
  const [busy, setBusy] = useState(false)

  // ---------- Tự sáng tạo ----------
  const [creation, setCreation] = useState<Creation>(() => loadValue<Creation>('logo-creation', EMPTY))
  const [selected, setSelected] = useState<Selection>(null)
  const [color, setColor] = useState(PALETTE[0])
  const [letters, setLetters] = useState(false)
  const [clearArmed, setClearArmed] = useState(false)
  const [savedNote, setSavedNote] = useState(false)

  useEffect(() => saveValue('logo-creation', creation), [creation])

  const setMode = (m: Mode) => {
    if (m === mode || busy) return
    setModeState(m)
    saveValue('logo-mode', m)
    setSelected(null)
    setLetters(false)
  }

  // Cảnh 3D gọi về qua ref để luôn dùng trạng thái mới nhất.
  const onPlaced = useRef<(done: boolean) => void>(() => {})
  const onWrong = useRef<(why: 'place' | 'rotate') => void>(() => {})

  // Dựng cảnh một lần (tải three.js khi mở trò), huỷ khi rời trò.
  useEffect(() => {
    let cancelled = false
    let handle: LogoHandle | null = null
    import('./LogoScene').then(({ createLogoScene }) => {
      if (cancelled || !hostRef.current) return
      handle = createLogoScene(hostRef.current, {
        onPlaced: (done) => onPlaced.current(done),
        onWrong: (why) => onWrong.current(why),
        onSelect: (sel) => setSelected(sel),
        onMove: (i, x, y) =>
          setCreation((c) => ({ ...c, pieces: c.pieces.map((p, j) => (j === i ? { ...p, x: round2(x), y: round2(y) } : p)) })),
      })
      sceneRef.current = handle
      setReady(true)
    })
    return () => {
      cancelled = true
      handle?.destroy()
      sceneRef.current = null
      if (timer.current) window.clearTimeout(timer.current)
    }
  }, [])

  // Vùng màn hình bị các nút che, để cảnh đặt logo vào phần còn trống.
  const lastInsets = useRef('')
  const measure = () => {
    const host = hostRef.current
    const scene = sceneRef.current
    if (!host || !scene) return
    const box = host.getBoundingClientRect()
    const top = topRef.current ? topRef.current.getBoundingClientRect().bottom - box.top + 8 : 0
    const bottom = bottomRef.current ? box.bottom - bottomRef.current.getBoundingClientRect().top + 8 : 16
    const insets: Insets = { top, bottom, left: 8, right: 8 }
    const key = JSON.stringify(insets)
    if (key === lastInsets.current) return
    lastInsets.current = key
    scene.setInsets(insets)
  }
  useLayoutEffect(measure)
  useEffect(() => {
    const ro = new ResizeObserver(() => measure())
    for (const el of [hostRef.current, topRef.current, bottomRef.current]) if (el) ro.observe(el)
    return () => ro.disconnect()
  })

  // Vẽ cảnh theo chế độ.
  useEffect(() => {
    if (!ready || mode !== 'puzzle') return
    lastInsets.current = ''
    measure()
    sceneRef.current?.showPuzzle(round)
  }, [ready, mode, round])

  useEffect(() => {
    if (!ready || mode !== 'free') return
    sceneRef.current?.showFree(creation, selected)
  }, [ready, mode, creation, selected])

  // Bản dev: script kiểm thử đọc vị trí các mảnh và chỗ trống trên màn hình.
  useEffect(() => {
    if (!import.meta.env.DEV) return
    ;(window as unknown as { __logo?: unknown }).__logo = { debug: () => sceneRef.current?.debug(), round }
  })

  // ---------- Ghép theo mẫu: luật chơi ----------
  const newRound = (lv: Level, before: TemplateId[]) => {
    const r = makeRound(lv, before)
    setRound(r)
    setSeen([...before, r.template.id])
    setMessage('build')
    setBusy(false)
  }

  useLayoutEffect(() => {
    onPlaced.current = (done) => {
      if (!done) {
        sfxPop()
        return
      }
      setBusy(true)
      setMessage('great')
      sfxChime()
      playLine(lang, 'common-great')
      sceneRef.current?.celebrate()
      const last = session.win()
      timer.current = window.setTimeout(() => (last ? session.finish() : newRound(level, seen)), CELEBRATE_MS)
    }
    onWrong.current = (why) => {
      setMessage(why === 'rotate' ? 'rotate' : 'retry')
      playLine(lang, 'common-retry')
    }
  })

  const changeLevel = (lv: Level) => {
    if (lv === level || busy) return
    setLevel(lv)
    session.restart()
    newRound(lv, [])
  }

  const replay = () => {
    session.restart()
    newRound(level, [])
  }

  // ---------- Tự sáng tạo: thao tác ----------
  const sel = typeof selected === 'number' ? creation.pieces[selected] : undefined

  const addPiece = (def: Omit<PieceDef, 'x' | 'y' | 'rot'>) => {
    const n = creation.pieces.length
    const piece: PieceDef = { ...def, x: round2(((n % 5) - 2) * 0.25), y: round2((((n + 2) % 5) - 2) * 0.2), rot: 0 }
    setCreation({ ...creation, pieces: [...creation.pieces, piece] })
    setSelected(n)
    sfxPop()
  }

  const updateSel = (patch: (p: PieceDef) => Partial<PieceDef>) => {
    if (typeof selected !== 'number' || !sel) return
    setCreation({ ...creation, pieces: creation.pieces.map((p, i) => (i === selected ? { ...p, ...patch(p) } : p)) })
  }

  const resize = (k: number) =>
    updateSel((p) => {
      const f = Math.min(MAX_SIZE / Math.max(p.w, p.h), Math.max(MIN_SIZE / Math.min(p.w, p.h), k))
      return { w: round2(p.w * f), h: round2(p.h * f) }
    })

  const toFront = () => {
    if (typeof selected !== 'number' || !sel) return
    const rest = creation.pieces.filter((_, i) => i !== selected)
    setCreation({ ...creation, pieces: [...rest, sel] })
    setSelected(rest.length)
  }

  const duplicate = () => {
    if (!sel) return
    const copy = { ...sel, x: round2(Math.min(2, sel.x + 0.35)), y: round2(Math.max(-2, sel.y - 0.35)) }
    setCreation({ ...creation, pieces: [...creation.pieces, copy] })
    setSelected(creation.pieces.length)
    sfxPop()
  }

  const remove = () => {
    if (typeof selected !== 'number') return
    setCreation({ ...creation, pieces: creation.pieces.filter((_, i) => i !== selected) })
    setSelected(null)
  }

  const pickColor = (c: string) => {
    setColor(c)
    if (typeof selected === 'number') updateSel(() => ({ color: c }))
    else if (selected === 'base') setCreation({ ...creation, base: { ...creation.base, color: c } })
  }

  const nextBase = () => {
    const i = BASE_SHAPES.indexOf(creation.base.shape)
    setCreation({ ...creation, base: { ...creation.base, shape: BASE_SHAPES[(i + 1) % BASE_SHAPES.length] } })
    setSelected('base')
  }

  const nextFinish = () => setCreation({ ...creation, finish: FINISHES[(FINISHES.indexOf(creation.finish) + 1) % FINISHES.length] })

  const clearAll = () => {
    if (!clearArmed) {
      setClearArmed(true)
      window.setTimeout(() => setClearArmed(false), 3000)
      return
    }
    setClearArmed(false)
    setCreation({ ...creation, pieces: [] })
    setSelected(null)
  }

  const saveImage = async () => {
    const scene = sceneRef.current
    if (!scene) return
    setSelected(null)
    const url = scene.snapshot()
    const name = 'logo.png'
    try {
      const blob = await (await fetch(url)).blob()
      const file = new File([blob], name, { type: 'image/png' })
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] })
        return
      }
    } catch {
      // Không chia sẻ được (hoặc bé huỷ): tải ảnh xuống như bình thường.
    }
    const a = document.createElement('a')
    a.href = url
    a.download = name
    a.click()
    setSavedNote(true)
    window.setTimeout(() => setSavedNote(false), 2000)
  }

  // ---------- Giao diện ----------
  const name = t.logo.names[round.template.id]
  const ask = round.rotate ? fill(t.logo.buildRotate, name) : fill(t.logo.build, name)
  const prompt =
    message === 'great' ? fill(t.logo.great, name) : message === 'retry' ? t.logo.retry : message === 'rotate' ? t.logo.rotate : ask
  const freePrompt = savedNote
    ? t.logo.saved
    : typeof selected === 'number'
      ? t.logo.freePiece
      : selected === 'base'
        ? t.logo.freeBase
        : t.logo.freeIntro

  return (
    <div className="logo-game">
      <div ref={hostRef} className="lg-host" />
      {!ready && (
        <div className="lg-loading" aria-hidden="true">
          🧩
        </div>
      )}

      <div ref={topRef} className="lg-top">
        <div className="lg-row">
          <div className="lg-modes glass" role="group" aria-label={t.logo.mode}>
            <button type="button" className={mode === 'puzzle' ? 'active' : ''} aria-pressed={mode === 'puzzle'} onClick={() => setMode('puzzle')}>
              🧩 {t.logo.modePuzzle}
            </button>
            <button type="button" className={mode === 'free' ? 'active' : ''} aria-pressed={mode === 'free'} onClick={() => setMode('free')}>
              🎨 {t.logo.modeFree}
            </button>
          </div>
          {mode === 'puzzle' && <StarBar stars={session.stars} />}
        </div>

        {mode === 'puzzle' ? (
          <div className="lg-row lg-ask">
            <GameTop text={prompt} onReplay={() => playLine(lang, round.rotate ? 'logo-rotate' : 'logo-build')} level={level} onLevel={changeLevel} />
            {round.showModel && (
              <figure className="lg-model glass" aria-label={t.logo.model}>
                <LogoPicture pieces={round.template.pieces} />
              </figure>
            )}
          </div>
        ) : (
          <div className="lg-row lg-ask lg-free">
            <p className="lg-prompt glass" aria-live="polite">
              {freePrompt}
            </p>
            <div className="lg-tools">
              <button type="button" className="glass" onClick={() => sceneRef.current?.spin()}>
                <span aria-hidden="true">🔄</span> {t.logo.spin}
              </button>
              <button type="button" className="glass" onClick={nextFinish}>
                <span aria-hidden="true">✨</span> {t.logo.finishes[creation.finish]}
              </button>
              <button type="button" className="glass" onClick={saveImage}>
                <span aria-hidden="true">📷</span> {t.logo.save}
              </button>
              <button type="button" className={`glass${clearArmed ? ' armed' : ''}`} onClick={clearAll}>
                <span aria-hidden="true">🗑️</span> {clearArmed ? t.logo.clearConfirm : t.logo.clear}
              </button>
            </div>
          </div>
        )}
      </div>

      {mode === 'free' && (
        <div ref={bottomRef} className="lg-bottom">
          <div className="lg-edit" role="group" aria-label={t.logo.edit}>
            {selected === 'base' ? (
              <button type="button" className="glass" onClick={nextBase}>
                <span aria-hidden="true">🔷</span> {t.logo.baseShape}
              </button>
            ) : (
              <>
                <button type="button" className="glass" disabled={!sel} onClick={() => updateSel((p) => ({ rot: (p.rot + 45) % 360 }))} aria-label={t.logo.rotateBtn}>
                  <span aria-hidden="true">⟳</span> <span className="lg-label">{t.logo.rotateBtn}</span>
                </button>
                <button type="button" className="glass" disabled={!sel} onClick={() => resize(1.2)} aria-label={t.logo.bigger}>
                  ＋
                </button>
                <button type="button" className="glass" disabled={!sel} onClick={() => resize(1 / 1.2)} aria-label={t.logo.smaller}>
                  －
                </button>
                <button type="button" className="glass" disabled={!sel} onClick={toFront} aria-label={t.logo.front}>
                  <span aria-hidden="true">⬆</span> <span className="lg-label">{t.logo.front}</span>
                </button>
                <button type="button" className="glass" disabled={!sel} onClick={duplicate} aria-label={t.logo.copy}>
                  <span aria-hidden="true">⧉</span> <span className="lg-label">{t.logo.copy}</span>
                </button>
                <button type="button" className="glass" disabled={!sel} onClick={remove} aria-label={t.logo.remove}>
                  🗑️
                </button>
              </>
            )}
          </div>

          <div className="lg-colors glass" role="group" aria-label={t.logo.colors}>
            {PALETTE.map((c) => {
              const current = sel ? sel.color === c : selected === 'base' ? creation.base.color === c : color === c
              return (
                <button
                  key={c}
                  type="button"
                  className={current ? 'active' : ''}
                  style={{ background: c }}
                  aria-pressed={current}
                  aria-label={c}
                  onClick={() => pickColor(c)}
                />
              )
            })}
          </div>

          <div className="lg-shapes glass" role="group" aria-label={letters ? t.logo.letters : t.logo.shapes}>
            <button type="button" className={`lg-abc${letters ? ' active' : ''}`} aria-pressed={letters} onClick={() => setLetters(!letters)}>
              {letters ? '◆' : 'Aa'}
            </button>
            {letters
              ? LETTERS.map((l) => (
                  <button key={l} type="button" className="lg-letter" onClick={() => addPiece({ shape: 'tile', w: 1, h: 1, color, letter: l })}>
                    {l}
                  </button>
                ))
              : FREE_SHAPES.map((s) => (
                  <button key={s.shape} type="button" aria-label={s.shape} onClick={() => addPiece({ ...s, color })}>
                    <ShapeIcon shape={s.shape} w={s.w} h={s.h} color={color} />
                  </button>
                ))}
          </div>
        </div>
      )}

      {session.finished && mode === 'puzzle' && <FinishScreen onReplay={replay} onExit={onExit} />}
    </div>
  )
}

function round2(n: number) {
  return Math.round(n * 100) / 100
}
