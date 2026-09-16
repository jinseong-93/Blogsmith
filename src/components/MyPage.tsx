// 마이페이지 — 요약 4칸 + 계정(닉네임·연결·의도 유형별) + 내 원고(필터·검색·표, 삭제). 원고 보기는 독립 화면(F, ArticlePage).
import { useMemo, useState } from 'react'
import { deleteArticle, NICKNAME_MAX, updateNickname, type ArticleSummary, type Cards } from '../db.ts'
import { INTENTS, intentLabel } from '../intents.ts'

// 삭제 확인 모달 (4c) — 평소엔 숨어 있다가 행 hover 시에만 "삭제" 링크가 뜨고, 눌러야 여기로 온다.
function DeleteModal({
  article,
  onCancel,
  onConfirm,
}: {
  article: ArticleSummary
  onCancel: () => void
  onConfirm: () => void
}) {
  const [deleting, setDeleting] = useState(false)
  const [err, setErr] = useState('')

  async function confirm() {
    setErr('')
    setDeleting(true)
    try {
      await deleteArticle(article.id)
      onConfirm()
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
      setDeleting(false)
    }
  }

  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <h2 className="modal-title">이 원고를 삭제할까요?</h2>
        <p>
          "{article.title}" — 원고와 저장된 카드가 함께 지워지고, 되돌릴 수 없어요.
        </p>
        <div className="meta">
          <span>{fmtDate(article.created_at)} 저장</span>
          <span>카드 {cardCount(article.cards)}장</span>
        </div>
        {err && <p className="error">⚠ {err}</p>}
        <div className="modal-actions">
          <button className="ghost" onClick={onCancel} disabled={deleting}>
            그대로 두기
          </button>
          <button className="btn-danger" onClick={confirm} disabled={deleting}>
            {deleting ? '삭제 중…' : '삭제'}
          </button>
        </div>
      </div>
    </div>
  )
}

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
  list,
  listErr,
  nickname,
  onNicknameChange,
  onNewArticle,
  onOpen,
  onDeleted,
}: {
  userId: string
  list: ArticleSummary[] | null
  listErr: string
  nickname: string
  onNicknameChange: (n: string) => void
  onNewArticle: () => void
  onOpen: (id: string) => void
  onDeleted: (id: string) => void
}) {
  const [draft, setDraft] = useState(nickname)
  const [saving, setSaving] = useState(false)
  const [nickMsg, setNickMsg] = useState('')

  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const [confirmDelete, setConfirmDelete] = useState<ArticleSummary | null>(null)
  const [deletedMsg, setDeletedMsg] = useState('')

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
          {deletedMsg && <p className="delete-notice">{deletedMsg}</p>}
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
                    <td className="num action-cell">
                      <button className="delete-link" onClick={() => setConfirmDelete(a)}>
                        삭제
                      </button>
                      <button
                        className={i === 0 ? 'btn-outline-gold' : 'ghost'}
                        onClick={() => onOpen(a.id)}
                      >
                        원고 보기 →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>

      {confirmDelete && (
        <DeleteModal
          article={confirmDelete}
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => {
            const remaining = (list?.length ?? 1) - 1
            setDeletedMsg(`원고 1편을 삭제했어요. 저장된 원고 ${remaining}편`)
            onDeleted(confirmDelete.id)
            setConfirmDelete(null)
          }}
        />
      )}
    </main>
  )
}
