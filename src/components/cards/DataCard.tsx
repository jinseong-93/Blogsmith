// 데이터 카드 — 비교 수치 막대 카드. 썸네일과 같은 파랑 톤, 760px 고정폭(카드 이미지 스펙 §3.5).
import type { CardData } from '../../db.ts'

const BLUE = '#1a73c2'
const TRACK = '#eef1f5'
const FONT = "'Apple SD Gothic Neo', '맑은 고딕', sans-serif"

export function DataCard({ data }: { data: CardData }) {
  const max = Math.max(1, ...data.rows.map((r) => r.value ?? 0))
  return (
    <div
      style={{
        width: 760,
        boxSizing: 'border-box',
        padding: '48px 56px',
        background: '#fff',
        border: '1px solid #eef5fc',
        borderRadius: 20,
        fontFamily: FONT,
        color: '#1b1b1b',
      }}
    >
      <div style={{ fontSize: 34, fontWeight: 800 }}>{data.title}</div>
      {data.subtitle && <div style={{ marginTop: 8, fontSize: 22, color: '#666' }}>{data.subtitle}</div>}
      <div style={{ marginTop: 32, display: 'flex', flexDirection: 'column', gap: 24 }}>
        {data.rows.map((r, i) => {
          const pct = r.value ? Math.max(6, (r.value / max) * 100) : 0
          return (
            <div key={i}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: 24,
                  fontWeight: 700,
                  marginBottom: 8,
                }}
              >
                <span>{r.name}</span>
                <span style={{ color: BLUE }}>
                  {r.amount ?? r.count ?? ''}
                  {r.unit ?? ''}
                </span>
              </div>
              {r.value != null && (
                <div style={{ background: TRACK, borderRadius: 999, height: 28 }}>
                  <div style={{ width: `${pct}%`, background: BLUE, height: '100%', borderRadius: 999 }} />
                </div>
              )}
            </div>
          )
        })}
      </div>
      {data.note && <div style={{ marginTop: 28, fontSize: 20, color: '#777' }}>{data.note}</div>}
      {data.source && (
        <div style={{ marginTop: 16, fontSize: 18, color: '#999', textAlign: 'right' }}>
          {data.source}
        </div>
      )}
    </div>
  )
}
