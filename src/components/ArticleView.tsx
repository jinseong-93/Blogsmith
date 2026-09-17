// 원고 보기 — 규칙 엔진 미리보기 / 원문 토글 + 서식째 복사. 작성 화면과 마이페이지가 같이 쓴다.
import { useEffect, useRef, useState } from 'react'
import { renderToHtml, renderToPlain } from '../renderer/index.ts'
import { attachCopyHandler, copyFormatted, copyText } from '../clipboard.ts'
import type { Cards } from '../db.ts'
import { CardExport } from './cards/CardExport.tsx'
import { ThumbnailCard } from './cards/ThumbnailCard.tsx'
import { DataCard } from './cards/DataCard.tsx'

// 카드 2장 — 썸네일(항상) + 데이터카드(있으면). 각각 PNG 저장·이미지 복사 버튼 포함.
// scale=0.5 — 원본(760px)대로 두면 카드만으로 화면을 다 채워 원고가 안 보였다(사용자 피드백).
// 화면 표시만 축소, 클릭하면 CardExport 자체 라이트박스로 원본 크기를 보여준다. PNG 저장·복사는
// 항상 원본 DOM 기준(transform은 캡처 해상도에 영향 없음 — CardExport 주석 참고).
function CardsPreview({ cards }: { cards: Cards }) {
  return (
    <div className="result">
      <CardExport filename="thumbnail.png" scale={0.5}>
        <ThumbnailCard thumb={cards.thumb} />
      </CardExport>
      {cards.data && (
        <CardExport filename="data-card.png" scale={0.5}>
          <DataCard data={cards.data} />
        </CardExport>
      )}
    </div>
  )
}

export function ArticleView({
  article,
  title,
  cards,
}: {
  article: string
  title?: string
  cards?: Cards | null
}) {
  const [view, setView] = useState<'preview' | 'raw'>('preview')
  const [copied, setCopied] = useState(false)
  const [titleCopied, setTitleCopied] = useState(false)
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

  async function copyTitle() {
    if (!title) return
    setCopyErr('')
    try {
      await copyText(title)
      setTitleCopied(true)
      setTimeout(() => setTitleCopied(false), 1500)
    } catch {
      setCopyErr('제목 복사 실패')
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
        {title && (
          <button className="ghost" onClick={copyTitle}>
            {titleCopied ? '복사됨 ✓' : '제목 복사'}
          </button>
        )}
      </div>
      {copyErr && <p className="error">⚠ {copyErr}</p>}
      {cards && <CardsPreview cards={cards} />}
      {view === 'preview' ? (
        <div className="plate">
          <div
            ref={previewRef}
            className="preview"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        </div>
      ) : (
        <pre className="article">{article}</pre>
      )}
    </>
  )
}
