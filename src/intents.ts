// 의도 유형 6종 — prompts.ts INTENT_BLOCKS 슬러그와 일치. 작성 화면 드롭다운·마이페이지 목록이 같이 쓴다.
export const INTENTS = [
  { slug: 'explain', label: '설명형 — ○○이 뭐야?' },
  { slug: 'news', label: '사건·속보형 — ○○ 무슨 일?' },
  { slug: 'cause', label: '원인·전망형 — ○○ 왜 올라/떨어져?' },
  { slug: 'howto', label: '방법·정보형 — ○○ 신청/받는 법' },
  { slug: 'person', label: '인물·화제형 — ○○ 누구?' },
  { slug: 'compare', label: '비교·논쟁형 — A vs B' },
]

export const intentLabel = (slug: string) =>
  INTENTS.find((i) => i.slug === slug)?.label.split(' — ')[0] ?? slug
