// 키워드 추천 방식 변경 이력 — DEVLOG 중 추천 방식이 바뀐 항목만 버전별로 요약해 보여주는 화면.
// ponytail: 수기 요약 데이터 — source(키워드 추천) 방식을 바꾸는 커밋에서 맨 앞에 버전 하나를 같이 추가한다.

type Version = { v: string; date: string; title: string; points: string[] }

// 최신이 위. 원문 근거는 DEVLOG.md의 같은 날짜 항목.
const VERSIONS: Version[] = [
  {
    v: 'v10',
    date: '2026-09-29',
    title: '카테고리 배정 판정 기준',
    points: [
      '특정 반례 대신 "카테고리 이름만 보고 들어온 독자가 어색해하지 않을 때만 배정"으로 판정',
    ],
  },
  {
    v: 'v9',
    date: '2026-09-28',
    title: '재선정 정합성 — 바닥 제외·경쟁 구간·등급 순 정렬',
    points: [
      '관심도 "바닥" 후보를 2차 재선정 전에 코드로 제외 — 추천이 5개 미만일 수 있음',
      '경쟁 글 수를 낮음(500 미만)·보통(5,000 이하)·높음으로 구분, "포화"는 높음에만',
      '2차 등급 = 최종 추천도(경쟁 높음이면 A 금지), 결과는 A→B→C 순, 카테고리 억지 배정 금지',
    ],
  },
  {
    v: 'v8',
    date: '2026-09-25',
    title: '관심도 "바닥" 판정 + 검색 의도 약한 유형',
    points: [
      '관심도 평이·하락이면서 블로그 글 100건 미만이면 "바닥"(아무도 안 찾는 주제)',
      '전망·통계·제도 기준·소수 대상 공지형은 A등급 금지',
    ],
  },
  {
    v: 'v7',
    date: '2026-09-22',
    title: '카테고리 배정 + 경쟁 0 함정 경고',
    points: [
      '후보마다 블로그 카테고리(4개) 배정, 안 맞으면 "새로 추천"',
      '같은 사건을 표현만 바꿔 자리 채우기 금지, "경쟁 0 + 관심도 하락은 무관심일 수 있다" 경고',
    ],
  },
  {
    v: 'v6',
    date: '2026-09-18',
    title: '뉴스 출처 1곳 → 3곳',
    points: ['동아일보에 경향신문·매일경제 추가(언론사당 최대 20건), 한 곳이 실패해도 나머지로 계속'],
  },
  {
    v: 'v5',
    date: '2026-09-17',
    title: '네이버 실측 데이터로 2차 재선정',
    points: [
      '1차 후보를 8개로 넓히고, 네이버 블로그 글 수(경쟁)·검색어 트렌드(관심도)를 조회',
      '실측 데이터를 보고 LLM이 최종 5개를 다시 고름 — 카드에 경쟁·관심도 배지',
    ],
  },
  {
    v: 'v4',
    date: '2026-09-09',
    title: '모델을 Haiku 4.5로 교체',
    points: ['추천 1회 비용 약 $0.05 → $0.018, 키워드 품질은 유지'],
  },
  {
    v: 'v3',
    date: '2026-09-09',
    title: '유입 등급 A/B/C',
    points: [
      '돈·자격·일정·화제가 걸린 주제 우선, 헤드라인 대신 검색창에 칠 법한 구체 표현으로',
      'A(신청방법·급상승 이슈) / B(방법·비교) / C(배경 설명) 등급, A를 앞에',
    ],
  },
  {
    v: 'v2',
    date: '2026-09-08',
    title: '의도 유형 자동 분류',
    points: ['키워드마다 글 유형(뜻설명·방법·비교 등 6종)을 함께 추천해 자동 선택'],
  },
  {
    v: 'v1',
    date: '2026-09-08',
    title: '첫 도입 — 뉴스 RSS에서 키워드 추천',
    points: ['동아일보 최신 뉴스 RSS를 읽어 LLM(Sonnet) 한 번 호출로 키워드 5개 + 근거 기사 URL'],
  },
]

export function KeywordHistory() {
  return (
    <main className="history">
      <h2 className="mypage-h2">키워드 추천 방식 변경 이력</h2>
      <ol className="history-list">
        {VERSIONS.map((ver) => (
          <li key={ver.v}>
            <p className="history-head">
              <span className="history-v">{ver.v}</span>
              <span className="history-date">{ver.date}</span>
              <strong>{ver.title}</strong>
            </p>
            <ul>
              {ver.points.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </main>
  )
}
