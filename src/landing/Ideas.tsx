// Trang /ideas: phụ huynh gửi ý tưởng trò chơi. Form gửi tới /api/ideas (api/ideas.js),
// function đó tạo một GitHub Issue. Dùng lại khung và lớp của landing page (landing.css).

import { useState, type FormEvent, type MouseEvent } from 'react'
import { Wordmark } from '../components/Logo'
import { LanguageToggle } from '../components/LanguageToggle'
import { useLanguage } from '../i18n/useLanguage'
import './landing.css'

const AGES = ['2', '3', '4', '5'] as const
const LIMITS = { title: 80, description: 2000, name: 40 }
const YEAR = new Date().getFullYear()

type Status = { kind: 'idle' } | { kind: 'sending' } | { kind: 'error'; message: string } | { kind: 'done'; url?: string }

export function Ideas({ onHome }: { onHome: () => void }) {
  const { lang, t } = useLanguage()
  const l = t.ideas
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [age, setAge] = useState('')
  const [name, setName] = useState('')
  const [website, setWebsite] = useState('') // ô bẫy bot, người thật không thấy
  const [status, setStatus] = useState<Status>({ kind: 'idle' })

  const home = (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
    e.preventDefault()
    onHome()
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (status.kind === 'sending') return
    if (title.trim().length < 3 || description.trim().length < 10) {
      setStatus({ kind: 'error', message: l.errorInvalid })
      return
    }
    setStatus({ kind: 'sending' })
    try {
      const res = await fetch('/api/ideas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, description, age, name, website, lang }),
      })
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; url?: string; error?: string }
      if (!res.ok || !data.ok) {
        setStatus({ kind: 'error', message: data.error === 'invalid' ? l.errorInvalid : l.errorSend })
        return
      }
      setStatus({ kind: 'done', url: data.url })
    } catch {
      setStatus({ kind: 'error', message: l.errorSend })
    }
  }

  const reset = () => {
    setTitle('')
    setDescription('')
    setAge('')
    setStatus({ kind: 'idle' })
  }

  return (
    <div className="ld">
      <header className="ld-nav">
        <a href="/" className="ld-brand" aria-label="Playnika" onClick={home}>
          <Wordmark />
        </a>
        <div className="ld-nav-actions">
          <LanguageToggle />
        </div>
      </header>

      <main className="id-main">
        <div className="id-head">
          <h1>{l.title}</h1>
          <p>{l.intro}</p>
        </div>

        {status.kind === 'done' ? (
          <div className="pn-card id-card id-thanks" role="status">
            <span className="id-thanks-dot" aria-hidden="true" />
            <h2>{l.thanksTitle}</h2>
            <p>{l.thanksText}</p>
            <div className="id-actions">
              {status.url && (
                <a href={status.url} target="_blank" rel="noopener noreferrer" className="pn-btn pn-btn-secondary">
                  {l.viewIssue}
                </a>
              )}
              <button type="button" className="pn-btn pn-btn-primary" onClick={reset}>
                {l.another}
              </button>
            </div>
          </div>
        ) : (
          <form className="pn-card id-card id-form" onSubmit={submit} noValidate>
            <label className="id-field">
              <span>{l.fieldTitle}</span>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={LIMITS.title}
                placeholder={l.fieldTitleHint}
                required
              />
            </label>

            <label className="id-field">
              <span>{l.fieldDesc}</span>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={LIMITS.description}
                placeholder={l.fieldDescHint}
                rows={6}
                required
              />
            </label>

            <fieldset className="id-field id-ages">
              <legend>{l.fieldAge}</legend>
              <div className="id-age-list">
                {[['', l.ageAny], ...AGES.map((n) => [n, l.ageN.replace('{n}', n)]), ['2-5', l.ageAll]].map(([value, label]) => (
                  <label key={value} className={`pn-chip id-age${age === value ? ' active' : ''}`}>
                    <input type="radio" name="age" value={value} checked={age === value} onChange={() => setAge(value)} />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>

            <label className="id-field">
              <span>{l.fieldName}</span>
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={LIMITS.name} placeholder={l.fieldNameHint} />
            </label>

            <label className="id-trap" aria-hidden="true">
              Website
              <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
            </label>

            <p className="id-note">{l.publicNote}</p>

            {status.kind === 'error' && (
              <p className="id-error" role="alert">
                {status.message}
              </p>
            )}

            <button type="submit" className="pn-btn pn-btn-primary pn-btn-lg id-submit" disabled={status.kind === 'sending'}>
              {status.kind === 'sending' ? l.sending : l.submit}
            </button>
          </form>
        )}

        <a href="/" className="id-back" onClick={home}>
          ← {l.back}
        </a>
      </main>

      <footer className="ld-footer">
        <Wordmark />
        <span>© {YEAR} Playnika · playnika.com</span>
      </footer>
    </div>
  )
}
