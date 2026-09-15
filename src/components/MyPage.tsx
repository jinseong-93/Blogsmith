// 마이페이지 — 닉네임 수정 + 내 원고 목록(키워드·제목·날짜) + 원고 보기(미리보기·원문·서식째 복사).
import { useEffect, useState } from 'react'
import {
  getArticle,
  listArticles,
  NICKNAME_MAX,
  updateNickname,
  type Article,
  type ArticleSummary,
} from '../db.ts'
import { intentLabel } from '../intents.ts'
import { ArticleView } from './ArticleView.tsx'

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' })

export function MyPage({
  userId,
  nickname,
  onNicknameChange,
}: {
  userId: string
  nickname: string
  onNicknameChange: (n: string) => void
}) {
  const [draft, setDraft] = useState(nickname)
  const [saving, setSaving] = useState(false)
  const [nickMsg, setNickMsg] = useState('')

  const [list, setList] = useState<ArticleSummary[] | null>(null)
  const [listErr, setListErr] = useState('')
  const [open, setOpen] = useState<Article | null>(null)
  const [openErr, setOpenErr] = useState('')

  useEffect(() => {
    listArticles()
      .then(setList)
      .catch((e: Error) => setListErr(e.message))
  }, [])

  const trimmed = draft.trim()
  const canSave = !saving && trimmed.length > 0 && trimmed !== nickname

  async function saveNickname() {
    setNickMsg('')
    setSaving(true)
    try {
      await updateNickname(userId, trimmed)
      onNicknameChange(trimmed)
      setNickMsg('저장됐어요 ✓')
    } catch (e) {
      setNickMsg(`⚠ ${e instanceof Error ? e.message : String(e)}`)
    } finally {
      setSaving(false)
    }
  }

  async function openArticle(id: string) {
    setOpenErr('')
    try {
      setOpen(await getArticle(id))
    } catch (e) {
      setOpenErr(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <main className="wrap">
      <h1>마이페이지</h1>

      <section className="form">
        <label>
          닉네임
          <div className="row">
            <input
              value={draft}
              maxLength={NICKNAME_MAX}
              onChange={(e) => setDraft(e.target.value)}
            />
            <button onClick={saveNickname} disabled={!canSave}>
              {saving ? '저장 중…' : '저장'}
            </button>
          </div>
        </label>
        {nickMsg && <p className={nickMsg.startsWith('⚠') ? 'error' : 'ok'}>{nickMsg}</p>}
      </section>

      <section className="result">
        <h2>내 원고</h2>
        {listErr && <p className="error">⚠ {listErr}</p>}
        {list && list.length === 0 && <p className="empty">아직 저장된 원고가 없어요.</p>}
        {list && list.length > 0 && (
          <ul className="cards">
            {list.map((a) => (
              <li key={a.id}>
                <div className="kw">
                  {a.keyword}
                  <span className="itag">{intentLabel(a.intent_type)}</span>
                </div>
                <div className="why">{a.title}</div>
                <div className="date">{fmtDate(a.created_at)}</div>
                <button className="ghost" onClick={() => openArticle(a.id)}>
                  원고 보기 →
                </button>
              </li>
            ))}
          </ul>
        )}
        {openErr && <p className="error">⚠ {openErr}</p>}
      </section>

      {open && (
        <section className="result">
          <h2>{open.title}</h2>
          <div className="meta">
            <span>{open.keyword}</span>
            <span>{intentLabel(open.intent_type)}</span>
            <span>{open.model}</span>
            <span>
              in {open.input_tokens.toLocaleString()} / out{' '}
              {open.output_tokens.toLocaleString()} 토큰
            </span>
            <span>≈ ${Number(open.cost_usd).toFixed(4)}</span>
            <span>{fmtDate(open.created_at)}</span>
          </div>
          {open.source_urls.length > 0 && (
            <ul className="sources">
              {open.source_urls.map((u) => (
                <li key={u}>
                  <a href={u} target="_blank" rel="noreferrer">
                    {u}
                  </a>
                </li>
              ))}
            </ul>
          )}
          <ArticleView article={open.body} cards={open.cards} />
        </section>
      )}
    </main>
  )
}
