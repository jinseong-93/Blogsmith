// 정보형 장르 스타일 프리셋 — 색·형광펜만 여기서 바꾸면 톤이 통째로 바뀐다(프롬프트 무관).
// 설계문서 §4.1: 규칙 엔진을 장르별 프리셋으로 둔다. 정보형 = 차분한 파랑 계열.

export type Preset = {
  heading: string // h3 인라인 스타일
  accent: string // 핵심 앵커 글자색
  highlights: string[] // 형광펜 배경색 후보 (변주로 골라 씀)
  quote: string // blockquote 인라인 스타일
  table: { wrap: string; th: string; td: string }
}

export const info: Preset = {
  heading:
    'font-size:19px;font-weight:700;margin:28px 0 12px;color:#16324f;line-height:1.4',
  accent: '#1a73c2',
  highlights: ['#e8f1fb', '#fff3bf', '#e9f7ef'],
  quote:
    'margin:16px 0;padding:12px 16px;border-left:3px solid #1a73c2;background:#f6f9fc;color:#333',
  table: {
    wrap: 'border-collapse:collapse;width:100%;margin:16px 0;font-size:15px',
    th: 'border:1px solid #d0dae5;background:#f2f6fb;padding:8px 10px;font-weight:700;text-align:left',
    td: 'border:1px solid #d0dae5;padding:8px 10px',
  },
}
