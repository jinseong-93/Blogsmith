// 썸네일 카드 — 원고 맨 앞에 붙는 대표 이미지. 760px 고정폭, 데이터 카드와 같은 남색 잉크+전구 노랑·아하 마크(2026-09-29 톤 통일).
// 모바일에서 축소돼 보이므로 폰트를 크게 잡는다(카드 이미지 스펙 §3.5).
import type { CardThumb } from '../../db.ts'
import { AMBER, FONT, INK, LINE, Mark, MUTED, PAPER } from './DataCard.tsx'

export function ThumbnailCard({ thumb }: { thumb: CardThumb }) {
  return (
    <div
      style={{
        width: 760,
        boxSizing: 'border-box',
        padding: '56px 64px 44px',
        background: '#fff',
        border: '1px solid #e3eaf1',
        fontFamily: FONT,
        color: INK,
      }}
    >
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 10,
          background: PAPER,
          color: LINE,
          fontWeight: 700,
          fontSize: 22,
          padding: '8px 22px 8px 12px',
          borderRadius: 999,
        }}
      >
        <Mark />
        {thumb.category}
      </div>
      <div
        style={{
          marginTop: 28,
          fontSize: 46,
          fontWeight: 800,
          letterSpacing: -1,
          lineHeight: 1.3,
          whiteSpace: 'pre-line',
        }}
      >
        {thumb.title}
      </div>
      <div style={{ height: 3, width: 52, background: INK, marginTop: 28, borderRadius: 2 }} />
      {thumb.amount && (
        <div style={{ marginTop: 22, fontSize: 52, fontWeight: 800, letterSpacing: -1, color: INK }}>
          <span style={{ borderBottom: `8px solid ${AMBER}` }}>{thumb.amount}</span>
        </div>
      )}
      {thumb.sub && (
        <div style={{ marginTop: 18, fontSize: 26, fontWeight: 600, color: MUTED, whiteSpace: 'pre-line' }}>
          {thumb.sub}
        </div>
      )}
      <div style={{ marginTop: 40, display: 'flex', alignItems: 'center', fontSize: 19, color: MUTED }}>
        {thumb.caption}
        <span style={{ marginLeft: 'auto', fontSize: 24, fontWeight: 800, color: INK }}>
          아<span style={{ color: AMBER }}>하</span>
        </span>
      </div>
    </div>
  )
}
