// 데이터 카드 4종(ranking 막대·bignumber 핵심 수치·change 전→후·compare A vs B) — 남색 잉크+전구 노랑, 아하 마크, 760px 고정폭
// (카드 이미지 스펙 §3·§3.5). 공통 헤더(마크·제목)·푸터(노트·출처·워터마크) 안에 type별 본문만 바뀐다.
import type { ReactNode } from 'react'
import type { CardData, CardRow, CardValue, CompareRow } from '../../db.ts'

export const INK = '#16324f'
export const LINE = '#1a3d5c'
export const AMBER = '#f5b301'
const AMBER_SOFT = '#ffd873'
export const PAPER = '#f6f9fc'
const TRACK = '#dbe4ee'
export const MUTED = '#6b7d90'
export const FONT = "'Apple SD Gothic Neo', 'Malgun Gothic', '맑은 고딕', sans-serif"
const CONTENT_W = 648 // 760 - 좌우 패딩 56×2

// 글자 폭을 em 단위로 어림(영숫자·기호 0.6, 한글 1). 긴 숫자가 카드 폭을 넘지 않게 폰트를 줄이는 데 쓴다.
// ponytail: 글자 수 어림 — 실제 글꼴 폭과 조금 다를 수 있다. 넘치는 사례가 나오면 계수부터 조정.
const em = (s = '') => [...s].reduce((w, c) => w + (c.charCodeAt(0) < 128 ? 0.6 : 1), 0)

// amount에 이미 단위가 들어 있으면(LLM이 "216,000원"+unit "원"처럼 줌) 단위를 다시 붙이지 않는다 — "216,000원원" 방지(2026-10-08).
// "10만원대"처럼 단위가 중간에 낀 경우도 있어 endsWith가 아니라 includes로 본다.
const unitAfter = (amount = '', unit?: string) => (unit && !amount.includes(unit) ? unit : undefined)

export function Mark() {
  return (
    // position:relative — 배경 있는 부모(썸네일 카테고리 알약) 안에서 html2canvas가 배경을 SVG 위에 덮어 그려
    // 캡처 PNG에서 마크가 사라졌다(2026-09-29 실측). relative로 올리면 배경 뒤에 그려진다.
    <svg width="44" height="44" viewBox="0 0 48 48" fill="none" style={{ flex: 'none', marginTop: 2, position: 'relative' }}>
      <path
        d="M24 7c9 0 16 5.6 16 13.3 0 7.6-7 13.2-16 13.2-1.6 0-3.2-.2-4.6-.5l-7 4.4 1.7-6.6C10.2 28.4 8 24.7 8 20.3 8 12.6 15 7 24 7Z"
        stroke={LINE}
        strokeWidth="2.2"
      />
      <path
        d="M24 15a5 5 0 0 0-3.3 8.7c.5.5.8 1 .8 1.7v.6h5v-.6c0-.7.3-1.2.8-1.7A5 5 0 0 0 24 15Z"
        fill={AMBER}
      />
      <path d="M22 28h4M22.6 30h2.8" stroke={LINE} strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}

function Frame({ data, children }: { data: CardData; children: ReactNode }) {
  return (
    <div
      style={{
        width: 760,
        boxSizing: 'border-box',
        padding: '52px 56px 44px',
        background: '#fff',
        border: '1px solid #e3eaf1',
        fontFamily: FONT,
        color: INK,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 15 }}>
        <Mark />
        <div>
          <div style={{ fontSize: 40, fontWeight: 800, letterSpacing: -1, lineHeight: 1.2 }}>{data.title}</div>
          {data.subtitle && (
            <div style={{ marginTop: 8, fontSize: 18, color: MUTED, fontWeight: 600 }}>{data.subtitle}</div>
          )}
        </div>
      </div>
      <div style={{ height: 3, width: 52, background: INK, margin: '24px 0 6px', borderRadius: 2 }} />
      {children}
      {data.note && (
        <div
          style={{
            marginTop: 22,
            background: PAPER,
            borderLeft: `3px solid ${AMBER}`,
            padding: '14px 18px',
            fontSize: 17,
            fontWeight: 600,
            color: LINE,
            borderRadius: '0 8px 8px 0',
          }}
        >
          {data.note}
        </div>
      )}
      <div style={{ marginTop: 24, display: 'flex', alignItems: 'center', fontSize: 15, color: MUTED }}>
        {data.source}
        <span style={{ marginLeft: 'auto', fontSize: 19, fontWeight: 800, color: INK }}>
          아<span style={{ color: AMBER }}>하</span>
        </span>
      </div>
    </div>
  )
}

function Ranking({ rows }: { rows: CardRow[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value ?? 0))
  return rows.map((r, i) => {
    const lead = r.value != null && r.value === max // 1위만 강조색
    const unit = unitAfter(r.amount ?? r.count, r.unit)
    return (
      <div key={i} style={{ padding: '20px 0', borderBottom: i < rows.length - 1 ? '1px solid #eef2f6' : 0 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 16 }}>
          <span style={{ fontSize: 23, fontWeight: 700, minWidth: 0 }}>{r.name}</span>
          <span style={{ fontSize: 34, fontWeight: 800, letterSpacing: -1, whiteSpace: 'nowrap', color: lead ? INK : LINE }}>
            {r.amount ?? r.count ?? ''}
            {unit && <small style={{ fontSize: 19, fontWeight: 700 }}>{unit}</small>}
          </span>
        </div>
        {r.value != null && (
          <div style={{ marginTop: 12, height: 12, background: TRACK, borderRadius: 999, overflow: 'hidden' }}>
            <div
              style={{
                width: `${Math.max(4, (r.value / max) * 100)}%`,
                height: '100%',
                background: lead ? INK : '#cdd9e6',
                borderRadius: 999,
              }}
            />
          </div>
        )}
      </div>
    )
  })
}

function BigNumber({ data }: { data: Extract<CardData, { type: 'bignumber' }> }) {
  // 숫자 132px·단위 60px(비율 0.45) 기준, 한 줄 폭이 본문 폭을 넘으면 같이 줄인다.
  const unit = unitAfter(data.hero, data.unit)
  const size = Math.min(132, Math.floor((CONTENT_W - 16) / (em(data.hero) + 0.45 * em(unit))))
  return (
    <>
      <div style={{ marginTop: 14, display: 'flex', alignItems: 'baseline', gap: 6 }}>
        <span style={{ fontSize: size, fontWeight: 800, lineHeight: 0.92, letterSpacing: -size / 33 }}>
          {data.hero}
        </span>
        {unit && (
          <span style={{ fontSize: Math.round(size * 0.45), fontWeight: 800, color: AMBER }}>{unit}</span>
        )}
      </div>
      {data.heroLabel && (
        <div style={{ marginTop: 10, fontSize: 26, fontWeight: 700, color: MUTED }}>{data.heroLabel}</div>
      )}
      {data.subs.length > 0 && (
        <div style={{ marginTop: 26, display: 'flex', flexDirection: 'column', gap: 12 }}>
          {data.subs.map((s, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 20, fontWeight: 600, color: LINE }}>
              <span style={{ flex: 'none', width: 9, height: 9, borderRadius: '50%', background: AMBER }} />
              {s}
            </div>
          ))}
        </div>
      )}
    </>
  )
}

const BOX_W = 270 // change 카드 전·후 칸 폭((648 - 화살표 칸) / 2 안쪽)

function ValueBox({ v, size, after }: { v: CardValue; size: number; after?: boolean }) {
  const unit = unitAfter(v.amount, v.unit)
  return (
    <div
      style={{
        width: BOX_W,
        boxSizing: 'border-box',
        padding: '20px 22px',
        borderRadius: 12,
        background: after ? '#fff' : PAPER,
        border: `2px solid ${after ? INK : PAPER}`,
      }}
    >
      <div style={{ fontSize: 19, fontWeight: 700, color: MUTED }}>{v.label}</div>
      <div
        style={{
          marginTop: 8,
          fontSize: size,
          fontWeight: 800,
          letterSpacing: -1,
          whiteSpace: 'nowrap',
          color: after ? INK : '#9aabbc',
        }}
      >
        {v.amount}
        {unit && <span style={{ fontSize: Math.round(size * 0.5) }}>{unit}</span>}
      </div>
    </div>
  )
}

function Change({ data }: { data: Extract<CardData, { type: 'change' }> }) {
  // 전·후 같은 크기로(한쪽만 작으면 대비가 왜곡돼 보인다) — 긴 쪽 기준으로 줄인다.
  const fit = (v: CardValue) => (BOX_W - 48) / (em(v.amount) + 0.5 * em(unitAfter(v.amount, v.unit)))
  const size = Math.min(60, Math.floor(Math.min(fit(data.before), fit(data.after))))
  return (
    <>
      <div style={{ marginTop: 18, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <ValueBox v={data.before} size={size} />
        <span style={{ fontSize: 40, fontWeight: 800, color: AMBER }}>→</span>
        <ValueBox v={data.after} size={size} after />
      </div>
      {data.diff && (
        <div
          style={{
            marginTop: 20,
            display: 'inline-block',
            background: AMBER_SOFT,
            padding: '10px 18px',
            borderRadius: 999,
            fontSize: 22,
            fontWeight: 800,
            color: INK,
          }}
        >
          {data.diff}
        </div>
      )}
    </>
  )
}

// compare — A·B 두 열 표. 항목명은 왼쪽 좁은 칸, A는 남색 머리표, B는 연한 머리표(대칭으로 보이되 구분되게).
const ITEM_W = 132
const COL_W = (CONTENT_W - ITEM_W - 16) / 2

function Compare({ data }: { data: { left: string; right: string; rows: CompareRow[] } }) {
  const head = (label: string, strong: boolean) => (
    <div
      style={{
        width: COL_W,
        boxSizing: 'border-box',
        padding: '12px 16px',
        borderRadius: 10,
        background: strong ? INK : PAPER,
        color: strong ? '#fff' : INK,
        fontSize: 24,
        fontWeight: 800,
        textAlign: 'center',
      }}
    >
      {label}
    </div>
  )
  return (
    <>
      <div style={{ marginTop: 18, display: 'flex', gap: 8, paddingLeft: ITEM_W }}>
        {head(data.left, true)}
        {head(data.right, false)}
      </div>
      {data.rows.map((r, i) => (
        <div
          key={i}
          style={{
            display: 'flex',
            gap: 8,
            alignItems: 'center',
            padding: '16px 0',
            borderBottom: i < data.rows.length - 1 ? '1px solid #eef2f6' : 0,
          }}
        >
          <div style={{ width: ITEM_W, flex: 'none', fontSize: 19, fontWeight: 700, color: MUTED }}>{r.item}</div>
          {[r.left, r.right].map((v, k) => (
            <div
              key={k}
              style={{ width: COL_W, boxSizing: 'border-box', padding: '0 16px', fontSize: 21, fontWeight: 700, lineHeight: 1.35, textAlign: 'center', wordBreak: 'keep-all', color: k ? LINE : INK }}
            >
              {v}
            </div>
          ))}
        </div>
      ))}
    </>
  )
}

export function DataCard({ data }: { data: CardData }) {
  return (
    <Frame data={data}>
      {data.type === 'bignumber' ? (
        <BigNumber data={data} />
      ) : data.type === 'change' ? (
        <Change data={data} />
      ) : data.type === 'compare' ? (
        <Compare data={data} />
      ) : (
        <Ranking rows={data.rows} />
      )}
    </Frame>
  )
}
