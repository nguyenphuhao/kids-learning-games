// Trò "Ghép tranh": một bức tranh (đồi cỏ, cây, bạn thú… dựng từ hình có sẵn) được cắt thành các mảnh
// có tai và hõm như tranh xếp hình thật, trộn lẫn trong khay. Bé kéo từng mảnh vào đúng chỗ trong khung;
// thả gần đúng chỗ thì mảnh tự hít vào. Ghép xong một tranh được một sao.
// Dễ: 4 mảnh (2x2), có tranh mờ làm mẫu. Vừa: 6 mảnh (3x2), có tranh mờ. Khó: 12 mảnh (4x3), chỉ có đường viền mảnh.
//
// Âm thanh: câu hướng dẫn đọc bằng giọng của trình duyệt (speakText, chưa có file mp3); common-great,
// common-retry, common-finish.

import { useEffect, useId, useRef, useState, type PointerEvent } from 'react'
import { playLine, speakText } from '../../audio/audio'
import { sfxChime, sfxPop } from '../../audio/sfx'
import { useLanguage } from '../../i18n/useLanguage'
import { GameTop } from '../shared/GameTop'
import { FinishScreen, StarBar } from '../shared/Rewards'
import { useSession, type GameProps } from '../shared/session'
import { useLevel, type Level } from '../shared/useLevel'
import { CELEBRATE_MS, shuffle, svgPoint } from '../shared/util'
import { GRID, PH, PW, cutPieces, type Piece } from './pieces'
import { SCENES, ScenePicture, type Scene } from './scenes'
import './jigsaw.css'

type Point = { x: number; y: number }

// Khung cảnh 300 x 400: khung tranh ở trên, khay mảnh ghép ở dưới.
const BX = 18
const BY = 12
const TRAY = { x: 6, y: 224, w: 288, h: 172 }

type Board = {
  scene: Scene
  cols: number
  rows: number
  pieces: Piece[]
  /** Ô trong khay của từng mảnh (đã trộn). */
  slots: number[]
}

function makeBoard(level: Level, previous?: string): Board {
  const { cols, rows } = GRID[level]
  const scene = shuffle(SCENES.filter((s) => s.id !== previous))[0]
  const pieces = cutPieces(cols, rows)
  return { scene, cols, rows, pieces, slots: shuffle(pieces.map((_, i) => i)) }
}

/** Tâm ô thứ `slot` trong khay và cỡ thu nhỏ của mảnh khi nằm trong khay. */
function trayPlace(b: Board, slot: number): Point & { k: number } {
  const cw = TRAY.w / b.cols
  const ch = TRAY.h / b.rows
  const pw = PW / b.cols
  const ph = PH / b.rows
  const tab = Math.min(pw, ph) * 0.17 * 1.9
  const k = Math.min((cw - 6) / (pw + 2 * tab), (ch - 6) / (ph + 2 * tab), 0.8)
  return { x: TRAY.x + cw * ((slot % b.cols) + 0.5), y: TRAY.y + ch * (Math.floor(slot / b.cols) + 0.5), k }
}

const homes = (b: Board): Point[] => b.pieces.map((_, i) => trayPlace(b, b.slots[i]))

export function JigsawGame({ id, onExit }: GameProps) {
  const { lang, t } = useLanguage()
  const session = useSession(id)
  const [level, setLevel] = useLevel('jigsaw')
  const [board, setBoard] = useState<Board>(() => makeBoard(level))
  const [pos, setPos] = useState<Point[]>(() => homes(board))
  const [placed, setPlaced] = useState<boolean[]>(() => board.pieces.map(() => false))
  const [dragging, setDragging] = useState<number | null>(null)
  const [message, setMessage] = useState<'intro' | 'retry' | 'great'>('intro')
  const [round, setRound] = useState(0) // đổi tranh thì đổi id của hình trong <defs>
  const svgRef = useRef<SVGSVGElement>(null)
  const timer = useRef<number | undefined>(undefined)
  const uid = useId().replace(/:/g, '')
  const picId = `jig-pic-${uid}-${round}`
  const clipId = (i: number) => `jig-clip-${uid}-${round}-${i}`

  useEffect(() => {
    speakText(lang, t.jigsaw.intro)
  }, [board, lang, t])

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const done = placed.every(Boolean)
  const cw = PW / board.cols
  const ch = PH / board.rows

  const newBoard = (lv: Level) => {
    window.clearTimeout(timer.current)
    const next = makeBoard(lv, board.scene.id)
    setBoard(next)
    setPos(homes(next))
    setPlaced(next.pieces.map(() => false))
    setDragging(null)
    setMessage('intro')
    setRound((r) => r + 1)
  }

  const down = (i: number, e: PointerEvent<SVGGElement>) => {
    const svg = svgRef.current
    if (placed[i] || done || dragging !== null || !svg) return
    svg.setPointerCapture(e.pointerId)
    sfxPop()
    // Mảnh phóng về cỡ thật, tâm mảnh nằm dưới ngón tay.
    const p = svgPoint(svg, e.clientX, e.clientY)
    setPos((list) => list.map((q, k) => (k === i ? p : q)))
    setDragging(i)
  }

  const move = (e: PointerEvent<SVGSVGElement>) => {
    if (dragging === null || !svgRef.current) return
    const p = svgPoint(svgRef.current, e.clientX, e.clientY)
    setPos((list) => list.map((q, k) => (k === dragging ? p : q)))
  }

  const up = () => {
    if (dragging === null) return
    const i = dragging
    setDragging(null)
    const piece = board.pieces[i]
    const at = pos[i]
    const target = { x: BX + piece.cx, y: BY + piece.cy }
    // Thả gần đúng chỗ thì mảnh hít vào.
    if (Math.hypot(at.x - target.x, at.y - target.y) < Math.min(cw, ch) * 0.45) {
      const next = placed.map((v, k) => (k === i ? true : v))
      setPlaced(next)
      setPos((list) => list.map((q, k) => (k === i ? target : q)))
      if (!next.every(Boolean)) {
        sfxChime()
        return
      }
      setMessage('great')
      timer.current = window.setTimeout(() => {
        playLine(lang, 'common-great')
        const finished = session.win()
        timer.current = window.setTimeout(() => (finished ? session.finish() : newBoard(level)), CELEBRATE_MS)
      }, 400)
      return
    }
    // Thả trong khung mà sai chỗ: nhắc thử lại. Thả ngoài khung: chỉ đưa mảnh về khay.
    const inBoard = at.x >= BX && at.x <= BX + PW && at.y >= BY && at.y <= BY + PH
    if (inBoard) {
      setMessage('retry')
      playLine(lang, 'common-retry')
    }
    setPos((list) => list.map((q, k) => (k === i ? trayPlace(board, board.slots[i]) : q)))
  }

  const changeLevel = (lv: Level) => {
    if (lv === level || done) return
    setLevel(lv)
    session.restart()
    newBoard(lv)
  }

  const text = message === 'great' ? t.common.great : message === 'retry' ? `${t.common.retry} ${t.jigsaw.intro}` : t.jigsaw.intro
  const ghost = level !== 'hard'

  // Mảnh đã ghép vẽ trước, mảnh trong khay sau, mảnh đang kéo vẽ sau cùng (nằm trên cùng).
  const order = board.pieces
    .map((_, i) => i)
    .sort((a, b) => rank(a) - rank(b))
  function rank(i: number) {
    return i === dragging ? 2 : placed[i] ? 0 : 1
  }

  return (
    <div className="g-game jigsaw-game">
      <GameTop
        text={text}
        onReplay={() => {
          setMessage('intro')
          speakText(lang, t.jigsaw.intro)
        }}
        level={level}
        onLevel={changeLevel}
      />
      <StarBar stars={session.stars} />
      <svg
        ref={svgRef}
        className="g-scene jigsaw-scene"
        viewBox="0 0 300 400"
        preserveAspectRatio="xMidYMid meet"
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      >
        <defs>
          <g id={picId}>
            <ScenePicture scene={board.scene} clipId={`${picId}-frame`} />
          </g>
          {board.pieces.map((p, i) => (
            <clipPath key={i} id={clipId(i)}>
              <path d={p.path} />
            </clipPath>
          ))}
        </defs>
        <rect x="-2000" y="-2000" width="4300" height="4400" fill="#e3f2fd" />

        {/* Khung tranh: tranh mờ làm mẫu (Dễ, Vừa) và đường viền các mảnh. */}
        <g>
          <rect x={BX - 6} y={BY - 6} width={PW + 12} height={PH + 12} rx="10" fill="#fff" />
          <g transform={`translate(${BX} ${BY})`}>
            {ghost && <use href={`#${picId}`} opacity="0.3" />}
            {!done &&
              board.pieces.map((p, i) =>
                placed[i] ? null : (
                  <path key={i} d={p.path} fill="none" stroke="#90a4ae" strokeWidth="1.2" strokeDasharray="4 4" />
                ),
              )}
          </g>
        </g>

        {/* Khay */}
        <rect x={TRAY.x} y={TRAY.y} width={TRAY.w} height={TRAY.h} rx="18" fill="#bbdefb" />

        {/* Ghép xong: hiện cả bức tranh, nảy lên. */}
        {done && (
          <g className="g-bounce">
            <g transform={`translate(${BX} ${BY})`}>
              <use href={`#${picId}`} />
            </g>
          </g>
        )}

        {!done && order.map((i) => {
          const p = board.pieces[i]
          const k = placed[i] || dragging === i ? 1 : trayPlace(board, board.slots[i]).k
          return (
            <g
              key={`${round}-${i}`}
              className={placed[i] ? undefined : 'g-tap'}
              style={{
                transform: `translate(${pos[i].x}px, ${pos[i].y}px) scale(${k})`,
                transition: dragging === i ? 'none' : 'transform 0.25s ease',
              }}
              onPointerDown={(e) => down(i, e)}
              role={placed[i] ? undefined : 'button'}
              aria-label={placed[i] ? undefined : `${t.jigsaw.piece} ${i + 1}`}
            >
              <g transform={`translate(${-p.cx} ${-p.cy})`}>
                {!placed[i] && <path d={p.path} transform="translate(1.5 3)" fill="rgb(0 0 0 / 22%)" />}
                <use href={`#${picId}`} clipPath={`url(#${clipId(i)})`} />
                <path
                  d={p.path}
                  fill="transparent"
                  stroke={placed[i] ? 'rgb(255 255 255 / 55%)' : '#fff'}
                  strokeWidth={placed[i] ? 0.8 : 2 / k}
                />
              </g>
            </g>
          )
        })}
      </svg>
      {session.finished && (
        <FinishScreen
          onReplay={() => {
            session.restart()
            newBoard(level)
          }}
          onExit={onExit}
        />
      )}
    </div>
  )
}
