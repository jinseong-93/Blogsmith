// 정보형 장르 스타일 프리셋 — 색·형광펜·간격만 여기서 바꾸면 톤이 통째로 바뀐다(프롬프트 무관).
// 설계문서 §4.1: 규칙 엔진을 장르별 프리셋으로 둔다. 정보형 = 차분한 파랑 계열.

export type Preset = {
  // 소제목 — <h3> 대신 <p><span>으로 낸다. 네이버 에디터가 h1~h6은 자기 스타일로
  // 정규화해버려 font-size가 안 먹지만, <span> 인라인 스타일은 그대로 살린다(실측 확인).
  heading: { wrap: string; text: string }
  para: string // 문단 <p> 인라인 스타일 (문단 간격·행간)
  accent: string // 핵심 앵커 글자색
  highlights: string[] // 형광펜 배경색 후보 (변주로 골라 씀)
  quote: string // blockquote 인라인 스타일
  table: { wrap: string; th: string; td: string }
}

export const info: Preset = {
  heading: {
    wrap: 'margin:44px 0 16px',
    text: 'font-size:20px;font-weight:700;color:#16324f;line-height:1.5',
  },
  para: 'margin:0 0 26px;line-height:1.9;font-size:16px',
  accent: '#1a73c2',
  highlights: ['#e8f1fb', '#fff3bf', '#e9f7ef'],
  quote:
    'margin:26px 0;padding:14px 18px;border-left:3px solid #1a73c2;background:#f6f9fc;color:#333;line-height:1.9',
  table: {
    wrap: 'border-collapse:collapse;width:100%;margin:26px 0;font-size:15px',
    th: 'border:1px solid #d0dae5;background:#f2f6fb;padding:9px 12px;font-weight:700;text-align:left',
    td: 'border:1px solid #d0dae5;padding:9px 12px',
  },
}
