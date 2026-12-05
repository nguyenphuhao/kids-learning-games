// Nhận ý tưởng trò chơi từ trang /ideas và tạo một GitHub Issue (nhãn "y-tuong").
//
// Biến môi trường cần đặt trên Vercel (Project → Settings → Environment Variables):
// - GITHUB_TOKEN: fine-grained token, chỉ cấp quyền "Issues: Read and write" cho repo bên dưới.
// - GITHUB_REPO (tuỳ chọn): "owner/repo", mặc định nguyenphuhao/kids-learning-games.
//
// Repo công khai nên ý tưởng hiện công khai; trang /ideas có nhắc phụ huynh điều này.

const REPO = process.env.GITHUB_REPO || 'nguyenphuhao/kids-learning-games'
const LABEL = 'y-tuong'
const AGES = ['2', '3', '4', '5', '2-5']
const LIMITS = { title: 80, description: 2000, name: 40 }

const json = (status, body) => Response.json(body, { status })

/** Bỏ ký tự điều khiển, thu gọn khoảng trắng đầu cuối. */
const clean = (v, max) =>
  typeof v === 'string'
    ? v
        // oxlint-disable-next-line no-control-regex
        .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
        .trim()
        .slice(0, max)
    : ''

/** Không cho chữ người gửi tạo @nhắc tên, tham chiếu #số hay HTML trong issue. */
const neutral = (s) => s.replace(/@/g, '@\u200b').replace(/#(\d)/g, '#\u200b$1').replace(/</g, '&lt;')

export async function POST(request) {
  const token = process.env.GITHUB_TOKEN
  if (!token) return json(500, { error: 'not-configured' })

  let data
  try {
    data = await request.json()
  } catch {
    return json(400, { error: 'invalid' })
  }
  if (!data || typeof data !== 'object') return json(400, { error: 'invalid' })

  // Ô ẩn bẫy bot: người thật không thấy nên để trống. Bot điền vào thì giả vờ thành công.
  if (clean(data.website, 200)) return json(200, { ok: true })

  const title = clean(data.title, LIMITS.title)
  const description = clean(data.description, LIMITS.description)
  const name = clean(data.name, LIMITS.name)
  const age = AGES.includes(data.age) ? data.age : ''
  const lang = data.lang === 'en' ? 'en' : 'vi'

  if (title.length < 3 || description.length < 10) return json(400, { error: 'invalid' })

  const body = [
    neutral(description),
    '',
    '---',
    `- Độ tuổi của bé: ${age || 'không ghi'}`,
    `- Người gửi: ${name ? neutral(name) : 'ẩn danh'}`,
    `- Ngôn ngữ trang: ${lang}`,
    '',
    '_Gửi từ trang playnika.com/ideas._',
  ].join('\n')

  const res = await fetch(`https://api.github.com/repos/${REPO}/issues`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'Content-Type': 'application/json',
      'User-Agent': 'playnika-ideas',
    },
    body: JSON.stringify({ title: `[Ý tưởng] ${neutral(title)}`, body, labels: [LABEL] }),
  })

  if (!res.ok) {
    console.error('GitHub issue create failed', res.status, await res.text().catch(() => ''))
    return json(502, { error: 'upstream' })
  }
  const issue = await res.json()
  return json(201, { ok: true, url: issue.html_url })
}
