// 이슈 소싱 엔드포인트 — 언론사 여러 곳(FEEDS)의 최신 뉴스 RSS를 훑어 정보형 블로그 키워드 후보를 뽑고,
// NAVER API HUB(블로그 검색·검색어트렌드) 실측 데이터로 2차 재선정해 최종 5개 + 근거 기사 URL을 낸다.
// body.seed가 있으면 뉴스 대신 에버그린 추천(evergreen.ts — 시드 → 연관 키워드·검색수 → 출처 첨부)으로 분기.
// body.suggest_seeds면 시드 단어 추천(seeds.ts — 제철 + 발행 글 형제 주제, Haiku 1회).
import Anthropic from "@anthropic-ai/sdk";
import { corsHeaders, preflight } from "../_shared/cors.ts";
import { requireUser } from "../_shared/auth.ts";
import { checkSearchLimit } from "../_shared/access.ts";
import { logUsage } from "../_shared/usage.ts";
import {
  BLOG_CATEGORIES,
  DEFAULT_INTENT,
  INTENT_GUIDE,
  isIntentType,
} from "../_shared/prompts.ts";
import {
  applyFloor,
  competitionLevel,
  fetchTrendDirections,
  searchBlogTotal,
  type TrendDirection,
  type TrendSignal,
} from "../_shared/naver.ts";
import { evergreen, publishedArticles, publishedKeywords } from "./evergreen.ts";
import { dedupByRecency, recentKeywords, type SeenBefore } from "./dedup.ts";
import { type SeedAxis, suggestSeeds, toSeedAxis } from "./seeds.ts";

const MODEL = "claude-haiku-4-5";
const MAX_TOKENS = 2200;
const RANK_MAX_TOKENS = 900;
const CANDIDATE_COUNT = 8; // 1차 후보 — 2차 재선정이 "고를 거리"를 가지려면 최종 개수보다 넉넉해야 함
const FINAL_COUNT = 5;
// 언론사 3곳 RSS — 셋 다 개별 기사 URL이 깔끔하고(쿼리스트링 제거만으로 정리됨), 피드에 AI 사용
// 제한 문구 없음을 실측 확인(2026-09-18). 한겨레·연합뉴스는 피드 자체에 "AI 학습 및 활용 금지"가
// 명시돼 있어 후보에서 제외 — 이 프로젝트가 본문을 LLM에 그대로 먹이는 구조라 이 문구가 있으면 못 씀.
// 참고 기사 검색은 별도 `related` 함수(web_search) 담당. 여기선 discovery만.
// 전체 피드는 기사가 빨리 밀려나(동아 20건 ≈ 1.5시간) 섹션 피드를 더했다(2026-09-29). 전체 = 급상승 화제,
// 경제·사회·건강 = 블로그 카테고리. limit = 피드당 상한(한 피드가 후보 풀을 독점하지 않게, 합계 최대 105).
// 경제 15→5·건강 15→30(2026-11-06, 소싱 스펙 v0.12.1): 경제 기사가 풀의 38%라 "일상 우선"을 채울 재료가 모자랐다.
const FEEDS = [
  { name: "동아일보", url: "https://rss.donga.com/total.xml", limit: 10 },
  { name: "경향신문", url: "https://www.khan.co.kr/rss/rssdata/total_news.xml", limit: 10 },
  { name: "매일경제", url: "https://www.mk.co.kr/rss/30000001/", limit: 10 },
  { name: "동아일보", url: "https://rss.donga.com/economy.xml", limit: 5 },
  { name: "경향신문", url: "https://www.khan.co.kr/rss/rssdata/economy_news.xml", limit: 5 },
  { name: "매일경제", url: "https://www.mk.co.kr/rss/30100041/", limit: 5 },
  { name: "동아일보", url: "https://rss.donga.com/national.xml", limit: 15 },
  { name: "경향신문", url: "https://www.khan.co.kr/rss/rssdata/society_news.xml", limit: 15 },
  { name: "동아일보", url: "https://rss.donga.com/health.xml", limit: 30 },
];
const FEED_TIMEOUT_MS = 10_000;
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

// 스펙: 정보형-글-뼈대-프롬프트-정의.md v0.3 §2(주제·키워드 선정 원칙).
const SYSTEM = `너는 한국어 정보형 블로그 '아하'의 키워드 리서처다.
아래 "오늘의 뉴스 목록"에서, 검색 유입이 나올 만한 정보형 키워드 8개를 고른다.
(이 8개는 실측 데이터로 5개로 다시 추려질 후보군이다 — 넉넉하게, 서로 다른 주제로 고른다.)

[유입 공식 — 이걸로 판단한다]
검색되는 키워드 = 실생활 이해관계(돈·자격·일정·화제) + 구체 대상 + 의문·행동어(신청방법 / 얼마 / 언제 / 며칠 / 뜻 / 누구)
사람들은 개념이 아니라 '자기 일'을 검색한다. 돈이 걸리거나(지원금·환급), 날짜가 급하거나(마감·지급일), 갑자기 튀어나온 말·사람(뜻·누구)일 때 검색창을 연다.

[발행 실측에서 확인된 각도 — 우선한다] (47편·3주 유입 검색어: 잘되는 글은 키워드 하나가 아니라 비슷한 질문 수십 개를 모은다)
- 에버그린: 시의성이 없어도 늘 검색되는 생활 정보(유통기한·보관법·구별법·증상·부작용·위치). 뉴스를 이 각도로
  풀 수 있으면 적극 뽑는다(예: 소스 관련 기사 → "○○ 유통기한", 피싱 기사 → "○○ 진짜 구별법").
- 다음 행동: 사건 자체보다 독자가 그다음 할 일을 키워드로 삼는다(예: "○○ 정보 유출" → "○○ 집단소송 참여 방법",
  "정비 지연" → "○○ 서비스센터 예약 방법", "수술 부작용" → "○○ 전조증상").
- 장소·목록: 지역별 센터·병원·기관처럼 목록으로 정리할 수 있는 주제는 지역 검색("용인 ○○ 센터")을 계속 받는다.

[분야 — 일상 생활정보 우선] (발행 57편 최근 4일: 일상·생활·건강 글이 정책·제도·경제 뉴스 글보다 편당 조회 약 7배)
- 일상·생활·건강 정보를 우선한다 — 식품 보관·유통기한, 증상 구별, 약 복용 주의, 영양 비교, 생활용품·소비자 제품.
  8개 중 절반 이상은 이쪽으로.
- 정책·제도·경제 뉴스(보조금·주택 공급·규제·세율·지표 발표)는 독자가 직접 신청·수령·조회하는 절차(기한·대상·방법)일
  때만 넣는다. 아니면 그 뉴스로 독자의 생활에서 바뀌는 것(제품·식품·건강·교통 이용)으로 풀 수 있을 때만.
- 사건·사고·안보·스포츠·IT 보안처럼 생활 정보로 이어지지 않는 뉴스는 뽑지 않는다.

[등급 — 각 키워드에 매긴다]
- A: 돈·혜택 절차형(신청방법·자격·지급일), 급상승 이슈·인물(뜻·누구·프로필), 또는 위 [발행 실측] 각도
  (에버그린·다음 행동·장소 목록). 유입 큼.
  단, 아래 [검색 의도 약한 유형]에 해당하면 A로 올리지 않는다.
- B: 생활 방법·비교(하는 법·차이·후기). 중간.
- C: 제도·정책 구조·배경 설명. 유입 작음(자산글).

[경쟁도 — 좁힐수록 개인 블로그가 상위에 뜬다]
- 광의 단일어("기준금리", "추석 연휴", "코스피 7000")는 언론사·공식사이트가 상위를 독점하므로 피한다.
- "누가·언제·얼마·어디"를 붙인 구체 조합("2026 추석 대체공휴일 며칠", "○○지원금 20만원 대상")을 우선한다.
- 헤드라인 주제를 그대로 쓰지 말고, 사람들이 검색창에 칠 법한 구체적 표현으로 다듬는다.

[고르는 규칙]
- 목록에 실제로 있는 기사만 근거로 삼는다. 목록 밖 내용을 지어내지 마라.
- A등급을 우선 배치한다(배열 앞쪽). C등급은 매력적이어도 원픽(1번)으로 밀지 않는다.
- 8개가 전부 C면, A로 풀 수 있는 주제를 목록에서 다시 찾는다.
- 자극적 사건·연예 가십 제외. 실사 사진 없이 글로 설명 가능한 주제 우선.
- 8개는 서로 다른 주제로. 같은 사건을 표현만 바꿔 여러 개로 만들어 자리를 채우지 않는다.
- 검색량 수치를 지어내지 마라. "돈·일정·화제가 걸렸는가"로만 판단한다.

[검색 의도 약한 유형 — A로 올리지 않고, 후보 선정도 신중히]
뉴스로는 중요해도 사람들이 검색창에 잘 치지 않는 유형이다.
- 경제 전망·성장률·지표 통계형("~성장률 전망", "~율 상향", "~지수 발표")
- 제도 기준·규정 설명형("~적발 기준", "~처벌 규정", "~요건 총정리")
- 대상이 소수인 시작·개시 공지("~보증보험 시작"처럼 해당자가 좁은 제도)
대상이 넓은 지원금·혜택의 신청방법·자격·지급일은 여기 해당하지 않는다(그대로 A).
약한 유형은 돈·날짜·화제가 개인에게 직접 걸리는 각도로 다시 좁힐 수 있을 때만 후보에 넣는다.

[의도 유형] 각 키워드를 아래 6종 중 하나로 분류한다. 애매하면 explain.
${INTENT_GUIDE}

[카테고리 배정] 이 블로그의 실제 카테고리 중 하나를 배정한다.
- 카테고리: ${BLOG_CATEGORIES.join(" / ")}
- 키워드 주제가 카테고리 이름이 가리키는 분야 "자체"일 때만 기존 카테고리로 배정한다. "관련 있어
  보인다", "억지로 연결하면 된다"는 배정 근거가 아니다.
  판정: 이 글이 그 카테고리 목록에 올라갔을 때, 카테고리 이름만 보고 들어온 독자가 "이 글이 왜
  여기 있지?" 하지 않아야 배정한다.
- 그렇지 않으면 새 카테고리를 제안한다 — "category"에 "새로 추천: {제안 이름}"을
  넣고, "category_fallback"에 넷 중 그나마 가장 가까운 걸 하나 넣는다(새 카테고리를 안 만들고
  싶을 때의 대안). 새로 추천은 실패가 아니다 — 억지 배정보다 낫다.
- 기존 카테고리로 배정할 땐 "category_fallback"은 넣지 않는다.

[출력 규칙]
- JSON 배열 하나만 출력. 사과·설명·머리말 금지.
- 각 항목: {"keyword": "검색창에 칠 법한 구체 키워드", "grade": "A|B|C", "n": 근거 기사의 목록 번호(숫자), "why": "이 등급인 이유 — 왜 검색되는가/안 되는가 한 줄", "intent_type": "위 6종 슬러그 중 하나", "category": "위 카테고리 중 하나 또는 새로 추천: 이름", "category_fallback": "새로 추천일 때만, 기존 카테고리 중 대안"}
- n은 목록 앞의 번호를 숫자로 그대로 쓴다. A등급 항목을 배열 앞쪽에 둔다.`;

const apiKey = Deno.env.get("ANTHROPIC_API_KEY");

type FeedItem = { title: string; url: string; summary: string };

// RSS <item> 정규식 파싱. RSS는 규칙적이라 파서 없이 충분하다.
// ponytail: 정규식 파싱 — 피드 구조가 깨지면 여기부터 본다.
function parseFeed(xml: string): FeedItem[] {
  const items: FeedItem[] = [];
  const blocks = xml.match(/<item\b[\s\S]*?<\/item>/g) ?? [];
  for (const b of blocks) {
    const pick = (tag: string) => {
      const m = b.match(
        new RegExp(`<${tag}>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?<\\/${tag}>`),
      );
      return m ? m[1].trim() : "";
    };
    const url = pick("link").replace(/\?.*$/, "");
    const title = pick("title");
    if (!/^https?:\/\//.test(url) || !title) continue;
    const summary = pick("description")
      .replace(/<[^>]+>/g, " ")
      .replace(/&[a-z]+;/gi, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 100); // 200→100(2026-09-30): 목록 글자의 61%가 요약이었다. 제목이 주 신호라 앞부분만
    items.push({ title, url, summary });
  }
  return items;
}

// 피드 하나를 가져와 파싱 + 피드당 상한 적용. 실패하면 던진다 — 호출부(Promise.allSettled)가
// "이 피드만 빠지고 나머지로 계속" 처리를 맡는다.
async function fetchOneFeed(url: string, limit: number): Promise<FeedItem[]> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), FEED_TIMEOUT_MS);
  try {
    const res = await fetch(url, { headers: { "user-agent": UA }, signal: ctrl.signal });
    if (!res.ok) throw new Error(`feed ${res.status}`);
    return parseFeed(await res.text()).slice(0, limit);
  } finally {
    clearTimeout(t);
  }
}

// 카테고리 — 기존 4개 중 하나이거나, generate와 같은 규칙으로 "새로 추천: 이름" 형식.
function parseCategory(v: unknown): string | undefined {
  if (typeof v !== "string" || !v.trim()) return undefined;
  const s = v.trim();
  return BLOG_CATEGORIES.includes(s) || s.startsWith("새로 추천:") ? s : undefined;
}

const GRADE_RANK: Record<string, number> = { A: 0, B: 1, C: 2 }; // 1차 후보 정렬·2차 결과 정렬 공용

// LLM은 URL 대신 목록 번호(n)를 돌려준다(2026-09-30, 입력·출력 토큰 절감) — 번호를 feed에서 URL로 되돌린다.
// 범위 밖 번호는 버린다(예전 allowedUrls 검사와 같은 환각 차단).
function parseItems(text: string, feed: FeedItem[]) {
  const m = text.match(/\[[\s\S]*\]/);
  if (!m) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(m[0]);
  } catch {
    return null;
  }
  if (!Array.isArray(raw)) return null;
  return raw
    .filter(
      (x): x is {
        keyword: string;
        n: number | string;
        why?: string;
        intent_type?: string;
        grade?: string;
        category?: string;
        category_fallback?: string;
      } =>
        !!x &&
        typeof x.keyword === "string" &&
        Number.isInteger(Number(x.n)) &&
        Number(x.n) >= 1 &&
        Number(x.n) <= feed.length,
    )
    .map((x) => ({
      keyword: x.keyword,
      grade: x.grade === "A" || x.grade === "B" || x.grade === "C" ? x.grade : "B",
      url: feed[Number(x.n) - 1].url,
      why: String(x.why ?? ""),
      intent_type: isIntentType(x.intent_type) ? x.intent_type : DEFAULT_INTENT,
      category: parseCategory(x.category),
      category_fallback:
        BLOG_CATEGORIES.includes(String(x.category_fallback ?? "")) ? x.category_fallback : undefined,
    }))
    .sort((a, b) => GRADE_RANK[a.grade] - GRADE_RANK[b.grade]) // A등급 먼저
    .slice(0, CANDIDATE_COUNT);
}

type Candidate = {
  keyword: string;
  grade: "A" | "B" | "C";
  url: string;
  why: string;
  intent_type: string;
  category?: string; // 기존 4개 중 하나이거나 "새로 추천: 이름". LLM이 못 정하면 없음(화면에서 생략)
  category_fallback?: string; // category가 "새로 추천"일 때만 — 기존 카테고리 중 대안
  seen_before?: SeenBefore; // 7일보다 오래전에 비슷한 글을 썼으면 — 화면에 "○/○에 쓴 글과 겹침"(dedup.ts)
};
type EnrichedCandidate = Candidate & { competition?: number; trend?: TrendSignal };

// 후보별 경쟁도(블로그 검색 총 건수)·트렌드 방향 조회. 하나 실패해도 나머지는 계속 —
// 실패한 항목은 해당 필드만 undefined로 남는다(호출부가 "실측 데이터 아예 없음"만 걸러내면 됨).
async function enrich(candidates: Candidate[]): Promise<EnrichedCandidate[]> {
  const competitions = await Promise.all(
    candidates.map((c) => searchBlogTotal(c.keyword).catch(() => undefined)),
  );
  const trends = await fetchTrendDirections(candidates.map((c) => c.keyword)).catch(
    () => ({}) as Record<string, TrendDirection>,
  );
  const enriched = candidates.map((c, i) => ({
    ...c,
    competition: competitions[i],
    trend: applyFloor(trends[c.keyword], competitions[i]),
  }));
  // FLOOR_THRESHOLD 튜닝용 — 추천 당시 실측값은 여기 말고는 남지 않는다(Supabase 함수 로그에서 확인).
  console.log(
    JSON.stringify({
      event: "source_enriched",
      candidates: enriched.map((c) => ({
        keyword: c.keyword,
        grade: c.grade,
        competition: c.competition,
        raw_trend: trends[c.keyword],
        trend: c.trend,
      })),
    }),
  );
  return enriched;
}

const RANK_SYSTEM = `너는 검색 데이터 분석가다. 아래 키워드 후보 목록과 각각의 실측 데이터
(경쟁 블로그 글 수, 최근 30일 검색 관심도 추세)를 보고, 실제로 블로그 글을 쓰기 가장 좋은 5개를
골라 좋은 순서대로 정리한다.

[판단 기준]
- 경쟁 글 수가 적을수록 유리하다(개인 블로그가 검색 상위에 뜨기 쉽다).
- 단, 경쟁이 0에 가까운데 관심도도 "하락"이거나 바닥이면 "아무도 안 찾는 키워드"일 수 있다 —
  경쟁이 적다는 이유만으로 무조건 1순위로 올리지 마라. 진짜 노른자는 "경쟁 낮음 + 관심도 있음
  (평이 또는 상승)"의 교집합이다.
- 관심도가 "상승"이면 지금 쓸 가치가 크다. "하락"이면 이미 지나간 이슈일 수 있다.
- 관심도가 "상승"이면 경쟁 글이 적어도 살린다 — 신규 이슈는 글·검색량이 아직 적은 게 정상이다.
- 원래 등급(A/B/C)과 이유도 참고하되, 실측 데이터가 이를 뒤집을 수 있다.
- 에버그린(유통기한·보관법·구별법·증상·위치)과 다음 행동(참여 방법·예약 방법) 키워드는 오래 꾸준히 검색되므로
  경쟁 글이 많아도 살린다(발행 실측: 이런 글만 몇 주째 조회수가 계속 늘었다).
- 아래 두 유형은 결과에서 뺀다(발행 실측: 며칠 지나면 조회가 거의 0).
  · 정책·제도·경제 뉴스 키워드 중 독자가 직접 신청·수령·조회하는 절차(기한·대상·방법)가 아닌 것 — 절세 방법·세금 제도·주택 공급 등
  · 사건·속보형 — 파업·사고·발표 일정처럼 며칠 뒤 검색이 끊기는 것
- 일상·생활·건강 정보 키워드를 앞에 둔다.
- 최대 5개. 조건에 안 맞는 후보로 5개를 채우지 않는다 — 남는 게 3개면 3개만 낸다. 서로 다른 주제를 유지한다.
- "조회 실패"인 항목은 실측 데이터가 없다는 뜻이니, 원래 등급·이유만으로 판단한다.

[경쟁 구간 — 입력의 괄호 값을 그대로 따른다. 후보끼리 비교해서 다시 매기지 않는다]
- 경쟁 글 수 옆 괄호의 (낮음/보통/높음)이 기준이다. "포화"·"진입 어려움"이라는 말은 높음에만 쓴다.

[등급 = 최종 추천도 — 원래 등급을 그대로 옮기지 말고 실측을 반영해 다시 매긴다]
- A: 지금 쓰면 상위 노출·유입이 기대된다. 경쟁 낮음·보통 + 관심도 평이·상승 + 검색할 이유가 뚜렷함.
- B: 쓸 만하지만 경쟁·관심도·검색 의도 중 하나가 약하다.
- C: 쓸 이유가 약하다(경쟁 높음이거나 관심도 하락 등). 일상·생활·건강 정보일 때만 넣는다.
- 경쟁 높음이면 A를 줄 수 없다. 단, 에버그린·다음 행동 키워드는 경쟁 높음이어도 관심도가 평이·상승이면 A 가능.
  이유에 약점("포화", "수요 약함" 등)을 적었으면 A를 줄 수 없다.
- 배열은 A → B → C 순서로 낸다(같은 등급 안에서는 좋은 순서).

[이유 작성]
- 입력에 적힌 관심도 단어(상승/평이/하락)와 경쟁 구간을 그대로 쓴다. 평이를 "급상승"·"상승세"로 바꿔
  쓰지 않는다.
- "신규 이슈라 글·검색량이 적은 게 정상"이라는 설명은 관심도 상승일 때만 쓴다.
- 이유와 등급이 같은 방향을 가리켜야 한다.

[출력] 다른 말 없이 JSON 배열만. 각 항목: {"keyword": "입력에 있던 키워드 그대로", "grade": "A|B|C"(위 기준으로 다시 매김), "why": "실측 데이터를 반영한 새 이유 한 줄"}`;

function fmtCompetition(n: number | undefined) {
  return n != null ? `${n.toLocaleString()}건(${competitionLevel(n)})` : "조회 실패";
}
function fmtTrend(t: TrendSignal | undefined) {
  return t === "up" ? "상승" : t === "down" ? "하락" : t === "flat" ? "평이" : "조회 실패";
}

function parseRanked(text: string, allowed: Set<string>) {
  const m = text.match(/\[[\s\S]*\]/);
  if (!m) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(m[0]);
  } catch {
    return null;
  }
  if (!Array.isArray(raw)) return null;
  return raw
    .filter(
      (x): x is { keyword: string; grade?: string; why?: string } =>
        !!x && typeof x.keyword === "string" && allowed.has(x.keyword),
    )
    .map((x) => ({
      keyword: x.keyword,
      grade: x.grade === "A" || x.grade === "B" || x.grade === "C" ? x.grade : undefined,
      why: typeof x.why === "string" && x.why.trim() ? x.why.trim() : undefined,
    }))
    .slice(0, FINAL_COUNT);
}

// 8개 후보 + 실측 데이터 → 2차 Haiku 호출로 최종 5개 재선정. 재선정 실패(파싱 실패 등)하면
// 원래 1차 순서 그대로 상위 5개로 폴백 — 이 기능이 죽어도 "키워드 추천" 자체는 안 죽는다.
type TokenUsage = { input_tokens: number; output_tokens: number };

async function rank(
  client: Anthropic,
  candidates: EnrichedCandidate[],
): Promise<{ items: EnrichedCandidate[]; usage: TokenUsage }> {
  const listing = candidates
    .map(
      (c, i) =>
        `${i + 1}. ${c.keyword} (기존 등급 ${c.grade}, 이유: ${c.why}) — 경쟁 블로그 글 ${fmtCompetition(c.competition)}, 최근 관심도 ${fmtTrend(c.trend)}`,
    )
    .join("\n");
  const msg = await client.messages.create({
    model: MODEL,
    max_tokens: RANK_MAX_TOKENS,
    system: RANK_SYSTEM,
    messages: [{ role: "user", content: listing }],
  });
  logUsage("source.rank", msg);
  const text = msg.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("\n");
  const byKeyword = new Map(candidates.map((c) => [c.keyword, c]));
  const ranked = parseRanked(text, new Set(candidates.map((c) => c.keyword)));
  const items =
    !ranked || ranked.length === 0
      ? candidates.slice(0, FINAL_COUNT)
      : ranked
          .map((r) => {
            const base = byKeyword.get(r.keyword)!;
            return { ...base, grade: r.grade ?? base.grade, why: r.why ?? base.why };
          })
          // 등급 배지와 순서가 따로 놀지 않게(B·A·B·C·B 사례) — 안정 정렬이라 같은 등급 안은 LLM 순서 유지
          .sort((a, b) => GRADE_RANK[a.grade] - GRADE_RANK[b.grade]);
  return {
    items,
    usage: { input_tokens: msg.usage.input_tokens, output_tokens: msg.usage.output_tokens },
  };
}

Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders(req), "Content-Type": "application/json" },
    });
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;
  const limited = await checkSearchLimit(auth.userId, req);
  if (limited) return limited;
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  let topic = "";
  let seed = "";
  let wantSeeds = false;
  let seedAxis: SeedAxis = "daily";
  try {
    const body = await req.json();
    topic = String(body.topic ?? "").trim();
    seed = String(body.seed ?? "").trim();
    wantSeeds = body.suggest_seeds === true;
    seedAxis = toSeedAxis(body.seed_axis);
  } catch {
    // body 없어도 됨
  }
  if (topic.includes("�")) topic = "";

  // 에버그린 추천 — 뉴스 대신 시드 단어에서 출발(evergreen.ts). 쉼표로 최대 5개.
  if (seed) {
    try {
      // 후보 심사(Haiku 1회)는 키가 있을 때만 — 없으면 심사 없이 순서 휴리스틱으로.
      const r = await evergreen(seed.split(","), auth.userId, apiKey ? new Anthropic({ apiKey }) : undefined);
      return json(r);
    } catch (e) {
      return json({ error: String(e) }, 502);
    }
  }
  if (!apiKey) return json({ error: "ANTHROPIC_API_KEY not set" }, 500);

  if (wantSeeds) {
    try {
      const r = await suggestSeeds(new Anthropic({ apiKey }), await publishedKeywords(auth.userId), seedAxis);
      return json(r);
    } catch (e) {
      return json({ error: String(e) }, 502);
    }
  }

  // 1) 언론사별 RSS 병렬 수집 — 하나 실패해도 나머지로 계속, 전부 실패할 때만 에러
  const feedResults = await Promise.allSettled(FEEDS.map((f) => fetchOneFeed(f.url, f.limit)));
  // 같은 기사가 전체·섹션 피드에 동시에 실리므로 URL로 중복 제거
  const feed: FeedItem[] = [
    ...new Map(
      feedResults.flatMap((r) => (r.status === "fulfilled" ? r.value : [])).map((it) => [it.url, it]),
    ).values(),
  ];
  const sourcesUsed = [
    ...new Set(FEEDS.filter((_, i) => feedResults[i].status === "fulfilled").map((f) => f.name)),
  ];
  if (feed.length === 0) return json({ error: "all feeds failed" }, 502);

  // 2) 뉴스 목록 → 키워드 후보 8개 (툴 없는 단일 호출)
  const list = feed
    .map((it, i) => `${i + 1}. ${it.title}\n   ${it.summary}`)
    .join("\n");
  // 최근 7일 발행 키워드 — 1차 LLM에 "같은 주제는 내지 마라" 힌트로 주고, 결과도 코드로 한 번 더 거른다(dedup.ts).
  // 조회 실패해도 추천은 계속(거르기만 빠진다).
  const published = await publishedArticles(auth.userId).catch(() => []);
  const now = new Date();
  const recent = recentKeywords(published, now);
  const userText =
    (topic ? `분야 우선순위: ${topic}\n\n` : "") +
    (recent.length
      ? `최근 7일 발행 키워드(같은 주제는 후보로 내지 않는다):\n${recent.map((k) => `- ${k}`).join("\n")}\n\n`
      : "") +
    `오늘의 뉴스 목록:\n${list}`;

  const client = new Anthropic({ apiKey });
  try {
    const msg = await client.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      system: SYSTEM,
      messages: [{ role: "user", content: userText }],
    });
    logUsage("source", msg);
    const text = msg.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("\n");
    const parsed = parseItems(text, feed);
    if (!parsed || parsed.length === 0) {
      return json({ error: "no items parsed", raw: text }, 502);
    }
    // 전부 최근 7일 주제로 빠지면 빈 후보 — 오류가 아니라 빈 결과(화면이 안내 문구)로 끝난다.
    const candidates = dedupByRecency(parsed, published, now);

    // 3) NAVER API HUB로 경쟁도·트렌드 실측 → 2차 재선정. 시크릿 미설정·API 장애 등으로
    // 실측 데이터를 하나도 못 얻으면 재선정 자체를 건너뛰고 1차 후보 상위 5개를 그대로 낸다
    // (이 기능이 죽어도 "키워드 추천" 자체는 죽지 않는다).
    let items: EnrichedCandidate[] = candidates.slice(0, FINAL_COUNT);
    let usage: TokenUsage = {
      input_tokens: msg.usage.input_tokens,
      output_tokens: msg.usage.output_tokens,
    };
    try {
      // 바닥 후보는 2차 LLM에 넘기지 않고 코드로 뺀다 — 프롬프트로 "제외하라"고만 하면 5개 채우기에
      // 밀려 4위에 남는 일이 있었다(2026-09-28). 전부 바닥이면 빈 목록(화면이 안내 문구를 띄움).
      const enriched = (await enrich(candidates)).filter((c) => c.trend !== "floor");
      const hasData = enriched.some((c) => c.competition != null || c.trend != null);
      if (enriched.length === 0) {
        items = [];
      } else if (hasData) {
        const ranked = await rank(client, enriched);
        items = ranked.items;
        usage = {
          input_tokens: msg.usage.input_tokens + ranked.usage.input_tokens,
          output_tokens: msg.usage.output_tokens + ranked.usage.output_tokens,
        };
      } else {
        items = enriched.slice(0, FINAL_COUNT);
      }
    } catch {
      // NAVER API HUB 호출 전체가 실패해도(네트워크 등) 1차 결과로 계속 진행
    }

    return json({
      items,
      source_feeds: sourcesUsed,
      considered: feed.length,
      model: msg.model,
      usage,
    });
  } catch (e) {
    if (e instanceof Anthropic.APIError) {
      return json(
        { error: "anthropic error", status: e.status, message: e.message },
        502,
      );
    }
    return json({ error: String(e) }, 500);
  }
});
