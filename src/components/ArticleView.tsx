// 원고 보기 — 규칙 엔진 미리보기 / 원문 토글 + 서식째 복사. 작성 화면과 마이페이지가 같이 쓴다.
import { useEffect, useRef, useState } from 'react'
import { renderToHtml, renderToPlain } from '../renderer/index.ts'
import { attachCopyHandler, copyFormatted } from '../clipboard.ts'
import type { Cards } from '../db.ts'

// 카드 데이터 요약 표시 — 실제 카드 이미지·PNG 저장은 I.5에서 컴포넌트로 대체될 임시 표시.
function CardsPreview({ cards }: { cards: Cards }) {
  return (
    <div className="meta" style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
      <div>
        📷 썸네일 — [{cards.thumb.category}] {cards.thumb.title}
        {cards.thumb.amount ? ` · ${cards.thumb.amount}` : ''}
      </div>
      {cards.data && (
        <div>
          📊 데이터카드 — {cards.data.title}:{' '}
          {cards.data.rows.map((r) => `${r.name} ${r.amount ?? r.count ?? ''}`).join(', ')}
        </div>
      )}
    </div>
  )
}

export function ArticleView({ article, cards }: { article: string; cards?: Cards | null }) {
  const [view, setView] = useState<'preview' | 'raw'>('preview')
  const [copied, setCopied] = useState(false)
  const [copyErr, setCopyErr] = useState('')
  const previewRef = useRef<HTMLDivElement>(null)

  const html = renderToHtml(article)
  const plain = renderToPlain(article)

  // 드래그 + Ctrl+C 도 서식째 복사되게 copy 이벤트 가로채기
  useEffect(() => {
    const el = previewRef.current
    if (!el) return
    return attachCopyHandler(el, html, plain)
  }, [html, plain, view])

  async function copy() {
    setCopyErr('')
    try {
      await copyFormatted(html, plain)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      setCopyErr('복사 실패 — 미리보기에서 직접 드래그해 Ctrl+C 하세요')
    }
  }

  return (
    <>
      <div className="view-toggle">
        <button
          className={view === 'preview' ? '' : 'ghost'}
          onClick={() => setView('preview')}
        >
          미리보기
        </button>
        <button className={view === 'raw' ? '' : 'ghost'} onClick={() => setView('raw')}>
          원문
        </button>
        <button className="copy-btn" onClick={copy}>
          {copied ? '복사됨 ✓' : '서식째 복사'}
        </button>
      </div>
      {copyErr && <p className="error">⚠ {copyErr}</p>}
      {cards && <CardsPreview cards={cards} />}
      {view === 'preview' ? (
        <div
          ref={previewRef}
          className="preview"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      ) : (
        <pre className="article">{article}</pre>
      )}
    </>
  )
}
