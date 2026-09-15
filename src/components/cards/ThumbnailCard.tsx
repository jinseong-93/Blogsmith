// 썸네일 카드 — 원고 맨 앞에 붙는 대표 이미지. 760px 고정폭, 소제목과 같은 파랑 + 전구만 노랑(색 통일 결정).
// 모바일에서 축소돼 보이므로 폰트를 크게 잡는다(카드 이미지 스펙 §3.5).
import type { CardThumb } from '../../db.ts'

const BLUE = '#1a73c2'
const BLUE_BG = '#eef5fc'
const YELLOW = '#f5b301'
const FONT = "'Apple SD Gothic Neo', '맑은 고딕', sans-serif"

export function ThumbnailCard({ thumb }: { thumb: CardThumb }) {
  return (
    <div
      style={{
        width: 760,
        boxSizing: 'border-box',
        padding: '56px 64px',
        background: '#fff',
        border: `1px solid ${BLUE_BG}`,
        borderRadius: 20,
        fontFamily: FONT,
        color: '#1b1b1b',
      }}
    >
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 8,
          background: BLUE_BG,
          color: BLUE,
          fontWeight: 700,
          fontSize: 22,
          padding: '10px 20px',
          borderRadius: 999,
        }}
      >
        <span style={{ color: YELLOW, fontSize: 24 }}>💡</span>
        {thumb.category}
      </div>
      <div
        style={{
          marginTop: 28,
          fontSize: 44,
          fontWeight: 800,
          lineHeight: 1.35,
          whiteSpace: 'pre-line',
        }}
      >
        {thumb.title}
      </div>
      {thumb.amount && (
        <div style={{ marginTop: 24, fontSize: 56, fontWeight: 800, color: BLUE }}>
          {thumb.amount}
        </div>
      )}
      {thumb.sub && <div style={{ marginTop: 16, fontSize: 26, color: '#555' }}>{thumb.sub}</div>}
      {thumb.caption && (
        <div style={{ marginTop: 40, fontSize: 20, color: '#999', textAlign: 'right' }}>
          {thumb.caption}
        </div>
      )}
    </div>
  )
}
