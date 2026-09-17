// 저장 원고 열람 — 마이페이지에서 독립된 화면(2b). 브레드크럼+이전/다음, 탭(서식 미리보기/원문/카드).
import { useEffect, useState } from 'react'
import { getArticle, type Article, type ArticleSummary } from '../db.ts'
import { intentLabel } from '../intents.ts'
import { renderToHtml, renderToPlain } from '../renderer/index.ts'
import { copyFormatted, copyText } from '../clipboard.ts'
import { CardExport } from './cards/CardExport.tsx'
import { ThumbnailCard } from './cards/ThumbnailCard.tsx'
import { DataCard } from './cards/DataCard.tsx'

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' })

type Tab = 'preview' | 'raw' | 'cards'

export function ArticlePage({
  list,
  id,
  onOpen,
  onBack,
  onReuse,
}: {
  list: ArticleSummary[]
  id: string
  onOpen: (id: string) => void
  onBack: () => void
  onReuse: (a: Article) => void
}) {
  const [article, setArticle] = useState<Article | null>(null)
  const [err, setErr] = useState('')
  const [tab, setTab] = useState<Tab>('preview')
  const [copyMsg, setCopyMsg] = useState('')
  const [titleCopyMsg, setTitleCopyMsg] = useState('')

  // id가 바뀌면 App이 key={id}로 이 컴포넌트를 통째로 새로 마운트한다 — article/tab 초기값이 이미 깨끗해서
  // 여기서 따로 리셋할 필요 없다(리셋을 이펙트에서 하면 렌더 캐스케이드가 생김).
  useEffect(() => {
    getArticle(id)
      .then(setArticle)
      .catch((e: Error) => setErr(e.message))
  }, [id])

  const index = list.findIndex((a) => a.id === id)
  const prevId = index > 0 ? list[index - 1].id : null
  const nextId = index >= 0 && index < list.length - 1 ? list[index + 1].id : null

  async function copy() {
    if (!article) return
    setCopyMsg('')
    try {
      await copyFormatted(renderToHtml(article.body), renderToPlain(article.body))
      setCopyMsg('복사됨 ✓')
      setTimeout(() => setCopyMsg(''), 1500)
    } catch {
      setCopyMsg('⚠ 복사 실패 — 미리보기에서 직접 드래그해 Ctrl+C 하세요')
    }
  }

  async function copyTitleOnly() {
    if (!article) return
    setTitleCopyMsg('')
    try {
      await copyText(article.title)
      setTitleCopyMsg('복사됨 ✓')
      setTimeout(() => setTitleCopyMsg(''), 1500)
    } catch {
      setTitleCopyMsg('⚠ 실패')
    }
  }

  return (
    <main className="article-page">
      <div className="article-breadcrumb">
        <button className="link-change" onClick={onBack}>
          ← 내 원고
        </button>
        {article && (
          <>
            <span className="row-keyword">{article.keyword}</span>
            <span className="itag">{intentLabel(article.intent_type)}</span>
          </>
        )}
        {index >= 0 && (
          <span className="breadcrumb-nav">
            {list.length}편 중 {index + 1}번째
            <button className="ghost" disabled={!prevId} onClick={() => prevId && onOpen(prevId)}>
              ←
            </button>
            <button className="ghost" disabled={!nextId} onClick={() => nextId && onOpen(nextId)}>
              →
            </button>
          </span>
        )}
      </div>

      {err && <p className="error">⚠ {err}</p>}
      {!article && !err && <p className="empty">불러오는 중…</p>}

      {article && (
        <div className="article-grid">
          <aside className="article-side">
            <p className="kicker">저장한 원고</p>
            <h2 className="article-title">{article.title}</h2>

            {article.source_urls.length > 0 && (
              <div className="mypage-section">
                {article.source_urls.map((u, i) => (
                  <div className="source-row" key={u}>
                    {i === 0 && <span className="tag-main">주 </span>}
                    <a href={u} target="_blank" rel="noreferrer" className="source-url">
                      {u}
                    </a>
                  </div>
                ))}
              </div>
            )}

            <div className="mypage-section">
              <table className="record-table">
                <tbody>
                  {article.category && (
                    <tr>
                      <td>카테고리</td>
                      <td
                        className={`num${article.category.startsWith('새로 추천') ? ' category-new' : ''}`}
                      >
                        {article.category}
                      </td>
                    </tr>
                  )}
                  <tr>
                    <td>저장</td>
                    <td className="num">{fmtDate(article.created_at)}</td>
                  </tr>
                  <tr>
                    <td>모델</td>
                    <td className="num">{article.model}</td>
                  </tr>
                  <tr>
                    <td>토큰</td>
                    <td className="num">
                      in {article.input_tokens.toLocaleString()} / out{' '}
                      {article.output_tokens.toLocaleString()}
                    </td>
                  </tr>
                  <tr>
                    <td>비용</td>
                    <td className="num">${Number(article.cost_usd).toFixed(4)}</td>
                  </tr>
                </tbody>
              </table>
              <p className="brief-hint">비용은 생성 당시 단가로 박제된 값이에요.</p>
            </div>

            <div className="mypage-section article-actions">
              <div className="row">
                <button className="btn-outline-gold" onClick={copy}>
                  서식째 복사
                </button>
                <button className="ghost" onClick={copyTitleOnly}>
                  제목 복사
                </button>
              </div>
              {copyMsg && <p className={copyMsg.startsWith('⚠') ? 'error' : 'ok'}>{copyMsg}</p>}
              {titleCopyMsg && (
                <p className={titleCopyMsg.startsWith('⚠') ? 'error' : 'ok'}>{titleCopyMsg}</p>
              )}
              <div className="row">
                <button className="ghost" disabled={!article.cards} onClick={() => setTab('cards')}>
                  카드 PNG
                </button>
                <button className="ghost" onClick={() => onReuse(article)}>
                  이 설정으로 새로
                </button>
              </div>
            </div>
          </aside>

          <section className="article-stage">
            <div className="stage-toolbar">
              {(
                [
                  { key: 'preview', label: '서식 미리보기' },
                  { key: 'raw', label: '원문' },
                  ...(article.cards ? [{ key: 'cards' as Tab, label: '카드' }] : []),
                ] as { key: Tab; label: string }[]
              ).map((t) => (
                <button
                  key={t.key}
                  className={`tab-btn${tab === t.key ? ' tab-btn-on' : ''}`}
                  onClick={() => setTab(t.key)}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {tab === 'preview' && (
              <div className="plate">
                <div className="preview" dangerouslySetInnerHTML={{ __html: renderToHtml(article.body) }} />
              </div>
            )}
            {tab === 'raw' && <pre className="article">{article.body}</pre>}
            {tab === 'cards' && article.cards && (
              <div className="result">
                <p className="kicker">저장된 카드 {article.cards.data ? 2 : 1}장</p>
                <CardExport filename="thumbnail.png" scale={0.5}>
                  <ThumbnailCard thumb={article.cards.thumb} />
                </CardExport>
                {article.cards.data && (
                  <CardExport filename="data-card.png" scale={0.5}>
                    <DataCard data={article.cards.data} />
                  </CardExport>
                )}
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  )
}
