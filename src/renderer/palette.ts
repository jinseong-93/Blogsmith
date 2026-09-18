// 정보형 장르 스타일 프리셋 — 색·간격만 여기서 바꾸면 톤이 통째로 바뀐다(프롬프트 무관).
// 설계문서 §4.1: 규칙 엔진을 장르별 프리셋으로 둔다. 정보형 = 차분한 파랑 계열.
// 서식 매핑 스펙 v0.2 §6: 색은 소제목용 1색만, 본문 색 강조·형광펜은 쓰지 않는다.
//
// 네이버 실측(2026-09-11, 진단 페이지): span의 color·font-size·background-color는 살아남지만
// <p>/<h*>의 margin은 네이버가 무시한다. 그래서 margin은 거의 0에 가깝게 두고(우리 자체
// 미리보기용 최소 여백만), 실제 간격은 index.ts가 빈 문단(SPACER)을 끼워 넣어 만든다.
// 헤딩은 <h3> 대신 <p><span>으로 낸다 — h3도 span도 스타일은 똑같이 살지만, <p><span>이
// 네이버가 자체 위젯으로 바꿔치기할 여지가 있는 시맨틱 태그를 피해서 더 안전하다.
//
// 문단도 마찬가지로 <p> 텍스트를 그대로 두지 않고 <span>으로 감싼다. <span> 없이 <p> 안에
// 맨텍스트만 넣으면 네이버가 자기 기본 서식(두껍게 보임)을 적용해버린다(실측) — 그래서
// font-weight:400을 span에 명시해 강제로 되돌린다.

export type Preset = {
  heading: { wrap: string; text: string }
  para: { wrap: string; text: string } // 문단 — text는 <span>에, wrap은 <p>에
  quote: { wrap: string; text: string } // 인용 — <blockquote> 안 씀(2026-09-18: 네이버가 자기 인용구
  // 위젯으로 바꿔치기해 가운데 정렬+장식 따옴표가 붙는 걸 실측 확인). heading·para와 같은 <p><span> 패턴.
  table: { wrap: string; th: string; td: string }
  accent: string // 포인트 색 — 소제목과 이미지 자리표시자가 공유(카드 이미지도 이 색으로 통일, 2026-09-15 결정)
  imageBg: string // 이미지 자리표시자 배경색
}

export const info: Preset = {
  heading: {
    wrap: 'margin:0',
    text: 'font-size:23px;font-weight:700;color:#1a73c2;line-height:1.5',
  },
  para: {
    wrap: 'margin:0',
    text: 'font-weight:400;line-height:1.9;font-size:16px',
  },
  quote: {
    wrap: 'margin:0;padding:14px 18px;border-left:3px solid #1a73c2;background:#f6f9fc',
    text: 'font-weight:400;line-height:1.9', // 본문 span과 마찬가지로 색 없음(스펙 §6 — 색은 소제목 1색만)
  },
  table: {
    wrap: 'border-collapse:collapse;width:100%;margin:0;font-size:15px',
    th: 'border:1px solid #d0dae5;background:#f2f6fb;padding:9px 12px;font-weight:700;text-align:left',
    td: 'border:1px solid #d0dae5;padding:9px 12px',
  },
  accent: '#1a73c2',
  imageBg: '#eef5fc',
}
