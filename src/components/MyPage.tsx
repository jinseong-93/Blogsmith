// 마이페이지 — 요약 4칸 + 계정(닉네임·연결·의도 유형별) + 내 원고(필터·검색·표) + 원고 보기(2a).
import { useEffect, useMemo, useState } from 'react'
import {
  getArticle,
  listArticles,
  NICKNAME_MAX,
  updateNickname,
  type Article,
  type ArticleSummary,
  type Cards,
} from '../db.ts'
import { INTENTS, intentLabel } from '../intents.ts'
import { ArticleView } from './ArticleView.tsx'

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' })

const cardCount = (cards: Cards | null) => (cards ? 1 + (cards.data ? 1 : 0) : 0)

const isThisMonth = (iso: string) => {
  const d = new Date(iso)
  const now = new Date()
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()
}

type Filter = 'all' | 'cards' | 'month'

export function MyPage({
  userId,
  nickname,
  onNicknameChange,
  onNewArticle,
}: {
  userId: string
  nickname: string
  onNicknameChange: (n: string) => void
  onNewArticle: () => void
}) {
  const [draft, setDraft] = useState(nickname)
  const [saving, setSaving] = useState(false)
  const [nickMsg, setNickMsg] = useState('')

  const [list, setList] = useState<ArticleSummary[] | null>(null)
  const [listErr, setListErr] = useState('')
  const [open, setOpen] = useState<Article | null>(null)
  const [openErr, setOpenErr] = useState('')

  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')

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

  // 요약 4칸 — 전부 목록에서 클라이언트 계산(디자인 문서 State Management).
  const summary = useMemo(() => {
    const rows = list ?? []
    return {
      total: rows.length,
      month: rows.filter((a) => isThisMonth(a.created_at)).length,
      cost: rows.reduce((s, a) => s + Number(a.cost_usd), 0),
      last: rows[0]?.created_at,
    }
  }, [list])

  const byIntent = useMemo(() => {
    const rows = list ?? []
    return INTENTS.map((i) => ({
      slug: i.slug,
      label: intentLabel(i.slug),
      count: rows.filter((a) => a.intent_type === i.slug).length,
    })).filter((i) => i.count > 0)
  }, [list])

  const filtered = useMemo(() => {
    const rows = list ?? []
    const byFilter = rows.filter((a) => {
      if (filter === 'cards') return cardCount(a.cards) > 0
      if (filter === 'month') return isThisMonth(a.created_at)
      return true
    })
    const q = query.trim().toLowerCase()
    if (!q) return byFilter
    return byFilter.filter(
      (a) => a.keyword.toLowerCase().includes(q) || a.title.toLowerCase().includes(q),
    )
  }, [list, filter, query])

  return (
    <main className="mypage">
      {list && (
        <div className="mypage-summary">
          <div>
            <span className="kicker">저장된 원고</span>
            <span className="stat-value">{summary.total}편</span>
          </div>
          <div>
            <span className="kicker">이번 달</span>
            <span className="stat-value">{summary.month}편</span>
          </div>
          <div>
            <span className="kicker">누적 생성 비용</span>
            <span className="stat-value">${summary.cost.toFixed(4)}</span>
          </div>
          <div>
            <span className="kicker">마지막 저장</span>
            <span className="stat-value stat-value-sm">
              {summary.last ? fmtDate(summary.last) : '—'}
            </span>
          </div>
        </div>
      )}

      <div className="mypage-grid">
        <aside className="mypage-account">
          <h2 className="mypage-h2">계정</h2>
          <label className="brief-field">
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
          <p className="brief-hint">카카오에서 받은 닉네임이 기본값이에요. 바꿀 수 있는 건 닉네임뿐이에요.</p>

          <div className="mypage-section">
            <div className="kakao-dot-row">
              <span className="kakao-dot" />
              카카오 계정 연결됨
            </div>
            <p className="brief-hint">이메일은 앱에서 쓰지 않아요. 원고는 내 계정에서만 열려요.</p>
          </div>

          {byIntent.length > 0 && (
            <div className="mypage-section">
              <p className="kicker kicker-ink">의도 유형별</p>
              {byIntent.map((i) => (
                <div className="intent-row" key={i.slug}>
                  <span>{i.label}</span>
                  <span className="log-time">{i.count}</span>
                </div>
              ))}
            </div>
          )}

          <button className="btn-outline-gold btn-block" onClick={onNewArticle}>
            새 원고 작성 →
          </button>
        </aside>

        <section className="mypage-list">
          <h2 className="mypage-h2">내 원고</h2>
          <div className="mypage-toolbar">
            <div className="filter-chips">
              {(
                [
                  { key: 'all', label: '전체' },
                  { key: 'cards', label: '카드 있는 것' },
                  { key: 'month', label: '이번 달' },
                ] as { key: Filter; label: string }[]
              ).map((f) => (
                <button
                  key={f.key}
                  className={`chip${filter === f.key ? ' chip-on' : ''}`}
                  onClick={() => setFilter(f.key)}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <input
              className="chip-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="키워드·제목 검색"
            />
          </div>

          {listErr && <p className="error">⚠ {listErr}</p>}
          {list && list.length === 0 && <p className="empty">아직 저장된 원고가 없어요.</p>}
          {list && list.length > 0 && filtered.length === 0 && (
            <p className="empty">조건에 맞는 원고가 없어요.</p>
          )}
          {filtered.length > 0 && (
            <table className="article-table">
              <thead>
                <tr>
                  <th>키워드·제목</th>
                  <th>카드</th>
                  <th>비용</th>
                  <th>저장 시각</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((a, i) => (
                  <tr key={a.id}>
                    <td>
                      <div className="row-keyword">
                        {a.keyword}
                        <span className="itag">{intentLabel(a.intent_type)}</span>
                      </div>
                      <div className="row-title">{a.title}</div>
                    </td>
                    <td className="num">
                      {cardCount(a.cards) > 0 ? (
                        <span className="cell-cards">{cardCount(a.cards)}</span>
                      ) : (
                        <span className="cell-empty">—</span>
                      )}
                    </td>
                    <td className="num">${Number(a.cost_usd).toFixed(4)}</td>
                    <td className="num">{fmtDate(a.created_at)}</td>
                    <td className="num">
                      <button
                        className={i === 0 ? 'btn-outline-gold' : 'ghost'}
                        onClick={() => openArticle(a.id)}
                      >
                        원고 보기 →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {openErr && <p className="error">⚠ {openErr}</p>}

          {open && (
            <section className="result mypage-open">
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
        </section>
      </div>
    </main>
  )
}
