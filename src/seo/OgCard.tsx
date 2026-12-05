// Ảnh chia sẻ (Open Graph, 1200×630) cho từng trò và truyện. Chỉ có ở bản dev: mở /#og=games/race
// hoặc /#og=stories/<id>. Script scripts/og-images.mjs chụp trang này thành public/og/<đường dẫn>.png;
// lúc build, vite.config.ts dùng ảnh đó cho thẻ og:image của trang (thiếu ảnh thì dùng /og-image.png).

import { Wordmark } from '../components/Logo'
import { GAMES } from '../games/registry'
import { strings } from '../i18n/strings'
import { ArtDefs } from '../stories/art/kit'
import { BOOKS } from '../stories/books'
import { STORY_DATA } from '../stories/data'
import { HenryCarCover } from '../stories/henry-car/Cover'
import { StoryCover } from '../stories/StoryCover'
import { gameDescription } from './pages'
import './og-card.css'

const CHIPS = ['Miễn phí', '2–5 tuổi', 'Tiếng Việt · English']
/** Truyện kể thẳng chỉ có tiếng Việt. */
const BOOK_CHIPS = ['Miễn phí', '2–5 tuổi', 'Tiếng Việt']

export function OgCard({ path }: { path: string }) {
  const [kind, id] = path.split('/')
  let title = ''
  let text = ''
  let color = 'var(--pn-sky-soft)'
  let art = null
  let wide = false
  let chips = CHIPS

  const game = kind === 'games' ? GAMES.find((g) => g.id === id) : undefined
  const story = kind === 'stories' ? STORY_DATA.find((s) => s.id === id) : undefined
  const book = kind === 'stories' ? BOOKS.find((b) => b.id === id) : undefined
  if (game) {
    title = strings.vi.games[game.id]
    text = gameDescription(game.id, 'vi')
    color = game.color
    art = game.icon
  } else if (story) {
    title = story.title.vi
    text = 'Truyện tương tác: bé chọn hướng đi cho câu chuyện, có giọng đọc tiếng Việt và tiếng Anh.'
    color = story.color
    art = <StoryCover story={story} />
    wide = true
  } else if (book) {
    title = book.title
    text = book.description
    color = book.color
    art = <HenryCarCover />
    wide = true
    chips = BOOK_CHIPS
  }

  return (
    <div className="og" data-ready={title ? 'true' : 'false'}>
      <ArtDefs />
      <div className="og-copy">
        <span className="og-brand">
          <Wordmark />
        </span>
        <h1 className={title.length > 22 ? 'og-title og-title-long' : 'og-title'}>{title || 'Không có trang này'}</h1>
        <p className="og-text">{text}</p>
        <div className="og-chips">
          {chips.map((c) => (
            <span key={c} className="pn-chip">
              {c}
            </span>
          ))}
        </div>
      </div>
      <div className={wide ? 'og-art og-art-wide' : 'og-art'} style={{ background: color }}>
        {art}
      </div>
    </div>
  )
}
