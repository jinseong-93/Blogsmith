// 앱 셸 + 작성 화면 — 로그인 게이트 → 소싱(키워드 추천) → extract → generate → 자동 저장 → 규칙 엔진 미리보기.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { User } from '@supabase/supabase-js'
import './App.css'
import {
  findAcronyms,
  findCommaJoinedConclusion,
  findExtraBodySections,
  findLongSentences,
  findMediaInBody,
  findMissingCardNumbers,
  findRelativeDates,
  findRepeatedThumbNumbers,
  findSectionsWithoutBold,
  findUnsupportedCardNumbers,
  LONG_SENTENCE,
  MAX_BODY_SECTIONS,
} from './renderer/lint.ts'
import { applyPolish, polishTargets } from './renderer/polish.ts'
import { insertRelated, pickRelated } from './related.ts'
import { supabase } from './supabase.ts'
import { getProfile, listArticles, saveArticle, type Article, type ArticleSummary, type Cards } from './db.ts'
import { INTENTS, intentLabel } from './intents.ts'
import { ArticleView } from './components/ArticleView.tsx'
import { ArticlePage } from './components/ArticlePage.tsx'
import { Landing } from './components/Landing.tsx'
import { MyPage } from './components/MyPage.tsx'
import { KeywordHistory } from './components/KeywordHistory.tsx'
import { KeywordProcess } from './components/KeywordProcess.tsx'
import { MiniOffice, Office } from './components/Office.tsx'
import type { OfficeInput } from './office.ts'

// "이 설정으로 새로"(F) — 저장된 원고의 입력값으로 작성 화면을 미리 채운다.
type Seed = { keyword: string; url: string; ref1: string; ref2: string; title: string; intent: string }

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL

// Edge Function 호출 — 로그인 사용자 토큰으로. 함수가 사용자 JWT만 통과시킨다(_shared/auth.ts).
async function callFn<T>(name: string, body: unknown): Promise<T> {
  const { data: auth } = await supabase.auth.getSession()
  const token = auth.session?.access_token
  if (!token) throw new Error('로그인이 필요해요 — 새로고침 후 다시 로그인해 주세요')
  const res = await fetch(`${SUPABASE_URL}/functions/v1/${name}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.message || data.error || `${name} ${res.status}`)
  return data as T
}

type SourceItem = {
  keyword: string
  grade: string
  url: string
  why: string
  intent_type: string
  competition?: number // NAVER 블로그 검색 총 건수 — 경쟁도. 조회 실패하면 없음
  trend?: 'up' | 'down' | 'flat' // 최근 30일 검색 관심도 자기-상대 추세. 조회 실패하면 없음 (바닥 후보는 서버에서 제외)
  category?: string // 기존 카테고리 중 하나이거나 "새로 추천: 이름". LLM이 못 정하면 없음
  category_fallback?: string // category가 "새로 추천"일 때만 — 기존 카테고리 중 대안
  volume?: number // 에버그린 추천만 — 검색광고 월간 검색수(PC+모바일)
  seen_before?: { keyword: string; date: string } // 뉴스 추천 — 7일보다 오래전에 비슷한 글을 씀(새로 쓸지 예전 글을 고칠지 판단용)
}

type Usage = { input_tokens: number; output_tokens: number }
type SourceResult = { items: SourceItem[]; model: string; usage: Usage }
type ExtractResult = {
  title: string | null
  text: string
  length: number
  site?: string | null // og:site_name 매체명 (재배포 전 캐시엔 없음)
  published?: string | null
}

// 입력 태그 [출처n: 매체명 날짜] — 콘텐츠 스펙 v0.6 3.2. 출처1 = 주 출처.
// URL은 넣지 않는다 — 매체명 없이 URL만 주던 때 모델이 도메인(hidomin.com)을 "하이도민"으로 음역해 본문에 썼음.
const siteOf = (ex: ExtractResult, u: string) =>
  ex.site || new URL(u).hostname.replace(/^www\./, '')
function sourceTag(n: number, ex: ExtractResult, u: string): string {
  const date = ex.published?.slice(0, 10)
  return `[출처${n}: ${siteOf(ex, u)}${date ? ` ${date}` : ''}]`
}
type TitlesResult = { titles: string[]; model: string; usage: Usage }
type GenerateResult = {
  article: string
  intent_label: string
  model: string
  usage: Usage
  cards: Cards | null
  category: string | null
  stop_reason?: string // 'max_tokens'면 출력 상한에서 잘린 것 — 맨 끝 카드 JSON부터 사라진다
}

// [입력 $/1M, 출력 $/1M]. 모르는 모델은 Sonnet 기준으로 추정.
const PRICE: Record<string, [number, number]> = {
  'claude-sonnet-5': [2, 10],
  'claude-haiku-4-5': [1, 5],
}
function usd(u: Usage, model?: string) {
  const [pi, po] = PRICE[model ?? ''] ?? [2, 10]
  return (u.input_tokens / 1e6) * pi + (u.output_tokens / 1e6) * po
}

function UsageMeta({ model, usage }: { model: string; usage: Usage }) {
  return (
    <div className="meta">
      <span>{model}</span>
      <span>
        in {usage.input_tokens.toLocaleString()} / out{' '}
        {usage.output_tokens.toLocaleString()} 토큰
      </span>
      <span>≈ ${usd(usage, model).toFixed(4)}</span>
    </div>
  )
}

// "새로 추천: 이름" → 이름만 뽑고 새 카테고리인지 표시 (generate 결과와 같은 규칙, category.ts 참고).
function splitCategory(category: string): { name: string; isNew: boolean } {
  const m = category.match(/^새로 추천:\s*(.+)$/)
  return m ? { name: m[1], isNew: true } : { name: category, isNew: false }
}

// 01(추천 목록)·03(선택 카드)이 같은 모양을 쓴다 — action만 다르다(선택 버튼 vs 참고 URL 링크).
function KeywordCard({ item, action }: { item: SourceItem; action?: ReactNode }) {
  const cat = item.category ? splitCategory(item.category) : null
  return (
    <li>
      <div className="kw">
        <span className={`grade grade-${item.grade}`}>{item.grade}</span>
        {item.keyword}
        <span className="itag">{intentLabel(item.intent_type)}</span>
        {item.volume != null && <span className="itag">월 검색 {item.volume.toLocaleString()}회</span>}
        {item.competition != null && (
          <span className="itag">경쟁 {item.competition.toLocaleString()}건</span>
        )}
        {item.trend && (
          <span className="itag">
            관심도 {item.trend === 'up' ? '↑' : item.trend === 'down' ? '↓' : '→'}
          </span>
        )}
        {cat && (
          <span className={`itag${cat.isNew ? ' category-new' : ''}`}>
            카테고리: {cat.name}
            {cat.isNew && ' (추가)'}
          </span>
        )}
        {cat?.isNew && item.category_fallback && (
          <span className="itag">대안: {item.category_fallback}</span>
        )}
      </div>
      <div className="why">{item.why}</div>
      {item.seen_before && (
        <div className="why">
          ↺ {item.seen_before.date.slice(5).replace('-', '/')}에 쓴 「{item.seen_before.keyword}」과 겹쳐요 — 새로 쓸지, 예전 글을 고칠지 골라 주세요.
        </div>
      )}
      <a href={item.url} target="_blank" rel="noreferrer">
        {item.url}
      </a>
      {action}
    </li>
  )
}

// 4단계 공정 — 완료는 파생값(값이 채워졌는가)으로 판단, 별도 상태로 안 둔다(디자인 문서 State Management).
type Step = 1 | 2 | 3 | 4

// 생성 진행 로그(3b) — run()이 단계마다 갱신한다.
type StageStatus = 'pending' | 'active' | 'done' | 'error'
type StageRow = { key: string; label: string; status: StageStatus; ms?: number; detail?: string }
const STAGE_DEFS: { key: string; label: string }[] = [
  { key: 'main', label: '주 출처 본문 추출' },
  { key: 'refs', label: '참고 추출' },
  { key: 'gen', label: '원고 생성 — 정보형 뼈대 + 카드 이미지' },
  { key: 'polish', label: '문장 다듬기 — 긴 문장·쉼표 결론 (Haiku)' },
  { key: 'check', label: '서식 입히기 · 붙여넣기 전 검사' },
  { key: 'save', label: '원고 저장' },
]

function Writer({
  seed,
  onSeeded,
  onOffice,
}: {
  seed: Seed | null
  onSeeded: () => void
  onOffice: (o: OfficeInput) => void
}) {
  // 소싱
  const [topic, setTopic] = useState('')
  const [seedOpts, setSeedOpts] = useState<string[] | null>(null) // 시드 추천 결과 — 칩을 누르면 seedWord에 채움
  const [seedUnverified, setSeedUnverified] = useState(false) // 경쟁도 검사를 통과한 시드가 없어 1차 통과 시드를 대신 받음
  const [seeding, setSeeding] = useState(false)
  const [seedAxis, setSeedAxis] = useState('daily') // 시드 추천 축 — 일상(기본) / 돈·제도(실험, docs/growth-strategy.md)
  const [seedWord, setSeedWord] = useState('') // 에버그린 추천 시드 단어 — 쉼표로 여러 개
  const [sourcing, setSourcing] = useState(false)
  const [sourceErr, setSourceErr] = useState('')
  const [srcRes, setSrcRes] = useState<SourceResult | null>(null)
  const [srcMode, setSrcMode] = useState<'news' | 'seed'>('news') // 결과 안내 문구용 — 마지막 추천이 뉴스인지 에버그린인지

  // 이번 세션 누적 비용(추정)
  const [spent, setSpent] = useState(0)

  // 생성
  const [url, setUrl] = useState('')
  const [ref1, setRef1] = useState('')
  const [ref2, setRef2] = useState('')
  const [keyword, setKeyword] = useState('')
  const [title, setTitle] = useState('')
  const [intent, setIntent] = useState('explain')

  // 제목 추천
  const [titling, setTitling] = useState(false)
  const [titleErr, setTitleErr] = useState('')
  const [titleOpts, setTitleOpts] = useState<string[] | null>(null)

  // 참고 기사 검색
  const [finding, setFinding] = useState(false)
  const [relErr, setRelErr] = useState('')

  const [pickedItem, setPickedItem] = useState<SourceItem | null>(null) // 03 화면에 그대로 보여줄 선택한 키워드 카드

  const [busy, setBusy] = useState<'' | 'extract' | 'generate'>('')
  const [error, setError] = useState('')
  const [source, setSource] = useState<ExtractResult | null>(null)
  const [result, setResult] = useState<GenerateResult | null>(null)
  const [media, setMedia] = useState<string[]>([]) // 이번 생성에 쓴 출처 매체명 — 본문 잔존 검사용
  const [saveMsg, setSaveMsg] = useState('') // 자동 저장 결과
  const [log, setLog] = useState<StageRow[] | null>(null) // 생성 진행 로그(3b) — run() 호출마다 새로 만든다
  const [excludedRefs, setExcludedRefs] = useState<string[]>([]) // 본문 추출 실패로 제외된 참고 URL

  // 지금 보고 있는 단계 — 명시적 이동(공정 바·바꾸기 클릭, 추천 선택·생성 시작 같은 "확정" 행동)에서만 바뀐다.
  // done(파생값)으로 매 렌더 다시 계산하면 타이핑 한 글자에 값이 채워지자마자 입력창이 접혀버리는 문제가 있었다
  // (완료=파생값이라는 원칙과, "지금 편집 중인 단계"는 서로 다른 것이었다 — 2026-09-16 실기기 확인으로 발견·수정).
  const [viewStep, setViewStep] = useState<Step>(1)

  const mediaInBody = result ? findMediaInBody(result.article, media) : []
  const missingCardNumbers = result ? findMissingCardNumbers(result.article, result.cards) : []
  // source.text = 생성에 넣은 출처 합본(run()에서 설정) — 카드 보조 문구 숫자를 출처와도 대조한다
  const unsupportedCardNumbers = result
    ? findUnsupportedCardNumbers(result.article, source?.text ?? '', result.cards)
    : []
  const truncated = result?.stop_reason === 'max_tokens'
  const noBoldSections = result ? findSectionsWithoutBold(result.article) : []
  const repeatedThumbNumbers = findRepeatedThumbNumbers(result?.cards ?? null)
  const longSentences = result ? findLongSentences(result.article) : []
  const commaJoined = result ? findCommaJoinedConclusion(result.article) : []
  const acronyms = result ? findAcronyms(result.article, result.cards) : []
  const extraSections = result ? findExtraBodySections(result.article) : []
  const relativeDates = result ? findRelativeDates(result.article) : []
  const relatedLinks = result ? (result.article.match(/^👉 /gm) ?? []).length : 0

  // AI 사무실 페이지에 올려 줄 진행 상태 — 기존 상태에서 파생만 한다(Office.tsx).
  const office: OfficeInput = {
    keyword,
    seeding,
    sourcing,
    srcMode,
    srcCount: srcRes ? srcRes.items.length : null,
    seedCount: seedOpts ? seedOpts.length : null,
    sourceErr,
    finding,
    relErr,
    refCount: [ref1, ref2].filter((r) => r.trim()).length,
    titling,
    titleCount: titleOpts ? titleOpts.length : null,
    titleErr,
    log,
    warnings:
      [
        mediaInBody,
        missingCardNumbers,
        unsupportedCardNumbers,
        noBoldSections,
        repeatedThumbNumbers,
        longSentences,
        commaJoined,
        acronyms.slice(0, 1), // 약어는 종류가 여러 개여도 경고 1건(붙여넣기 전 확인과 같게)
        extraSections,
      ].reduce((n, a) => n + a.length, 0) + (truncated ? 1 : 0),
    spent,
  }
  const officeKey = JSON.stringify(office)
  useEffect(() => {
    onOffice(office)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [officeKey])

  // "이 설정으로 새로"(F) — 저장 원고 열람에서 넘어온 시드값을 한 번만 채워 넣는다.
  useEffect(() => {
    if (!seed) return
    setKeyword(seed.keyword)
    setUrl(seed.url)
    setRef1(seed.ref1)
    setRef2(seed.ref2)
    setTitle(seed.title)
    setIntent(seed.intent)
    setViewStep(4)
    onSeeded()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seed])

  // url별 extract 결과 캐시 — 제목 추천·원고 생성이 본문을 한 번만 추출
  const extractCache = useRef<Record<string, ExtractResult>>({})
  async function ensureExtract(u: string): Promise<ExtractResult> {
    const hit = extractCache.current[u]
    if (hit) return hit
    const ex = await callFn<ExtractResult>('extract', { url: u })
    extractCache.current[u] = ex
    return ex
  }

  async function suggestSeedWords() {
    setSourceErr('')
    setSeeding(true)
    try {
      const r = await callFn<{ seeds: string[]; unverified?: boolean; model: string; usage: Usage }>('source', {
        suggest_seeds: true,
        seed_axis: seedAxis,
      })
      setSeedOpts(r.seeds)
      setSeedUnverified(r.unverified === true)
      setSpent((s) => s + usd(r.usage, r.model))
    } catch (e) {
      setSourceErr(e instanceof Error ? e.message : String(e))
    } finally {
      setSeeding(false)
    }
  }

  async function recommend(mode: 'news' | 'seed' = 'news') {
    setSourceErr('')
    setSrcRes(null)
    setSrcMode(mode)
    setSourcing(true)
    try {
      const r = await callFn<SourceResult>('source', mode === 'seed' ? { seed: seedWord.trim() } : { topic: topic.trim() })
      setSrcRes(r)
      setSpent((s) => s + usd(r.usage, r.model))
    } catch (e) {
      setSourceErr(e instanceof Error ? e.message : String(e))
    } finally {
      setSourcing(false)
    }
  }

  function pick(item: SourceItem) {
    setKeyword(item.keyword)
    setUrl(item.url)
    setRef1('')
    setRef2('')
    setIntent(item.intent_type)
    setTitle('')
    setTitleOpts(null)
    setTitleErr('')
    setRelErr('')
    setPickedItem(item)
    setViewStep(3) // 키워드·출처가 한 번에 채워지니 다음은 03 제목
  }

  // 04 "새 원고" — 전부 비우고 01부터 다시.
  function resetAll() {
    setTopic('')
    setSrcRes(null)
    setSourceErr('')
    setUrl('')
    setRef1('')
    setRef2('')
    setKeyword('')
    setTitle('')
    setIntent('explain')
    setTitleOpts(null)
    setTitleErr('')
    setRelErr('')
    setPickedItem(null)
    setError('')
    setSource(null)
    setResult(null)
    setSaveMsg('')
    setLog(null)
    setExcludedRefs([])
    setViewStep(1)
  }

  // 에버그린 추천 카드(월 검색수가 붙음)에서 고른 키워드 그대로면 상시 검색형 — generate·related가 키워드 정규식에 안 걸려도
  // 상시 검색형 규칙을 쓰게 알려 준다(교체시기·카드발급 등). 키워드를 손으로 바꾸면 해제.
  const evergreen = pickedItem?.volume != null && pickedItem.keyword === keyword

  async function findRefs() {
    setRelErr('')
    setFinding(true)
    try {
      const r = await callFn<{ refs: string[]; model: string; usage: Usage }>(
        'related',
        { keyword, evergreen },
      )
      setSpent((s) => s + usd(r.usage, r.model))
      if (r.refs.length === 0) {
        setRelErr('관련 기사를 못 찾았어요. 직접 붙여넣으세요.')
        return
      }
      setRef1(r.refs[0] ?? '')
      setRef2(r.refs[1] ?? '')
    } catch (e) {
      setRelErr(e instanceof Error ? e.message : String(e))
    } finally {
      setFinding(false)
    }
  }

  async function suggestTitles() {
    setTitleErr('')
    setTitleOpts(null)
    setTitling(true)
    try {
      const ex = await ensureExtract(url)
      const r = await callFn<TitlesResult>('titles', {
        keyword,
        source_text: ex.text,
        intent_type: intent,
        evergreen,
      })
      setTitleOpts(r.titles)
      setSpent((s) => s + usd(r.usage, r.model))
    } catch (e) {
      setTitleErr(e instanceof Error ? e.message : String(e))
    } finally {
      setTitling(false)
    }
  }

  // opts.skipRefs — "참고 URL 없이 생성"(3b 실패 상태 재시도용). 지시서 입력값은 절대 안 지운다.
  async function run(opts?: { skipRefs?: boolean }) {
    setError('')
    setSource(null)
    setResult(null)
    setSaveMsg('')
    setExcludedRefs([])
    setViewStep(4) // 원고·카드 판으로 이동해 진행 로그를 보여준다
    const rows = STAGE_DEFS.map((d) => ({ ...d, status: 'pending' as StageStatus }))
    setLog(rows)
    const setStage = (key: string, patch: Partial<StageRow>) =>
      setLog((l) => l?.map((s) => (s.key === key ? { ...s, ...patch } : s)) ?? null)

    try {
      setBusy('extract')
      setStage('main', { status: 'active' })
      let t = performance.now()
      const main = await ensureExtract(url)
      setStage('main', { status: 'done', ms: performance.now() - t, detail: `${main.length.toLocaleString()}자` })

      // 참고 URL은 선택 — 추출 실패하면 건너뛰고 계속. skipRefs면 아예 안 붙인다.
      const refUrls = opts?.skipRefs ? [] : [ref1, ref2].map((s) => s.trim()).filter(Boolean)
      const refs: { url: string; ex: ExtractResult }[] = []
      const skipped: string[] = []
      if (refUrls.length) {
        setStage('refs', { status: 'active' })
        t = performance.now()
        for (const r of refUrls) {
          try {
            refs.push({ url: r, ex: await ensureExtract(r) })
          } catch {
            skipped.push(r)
          }
        }
        setStage('refs', {
          status: 'done',
          ms: performance.now() - t,
          detail: `${refs.length}건 성공${skipped.length ? ` · ${skipped.length}건 실패(제외)` : ''}`,
        })
        setExcludedRefs(skipped)
      } else {
        setStage('refs', { status: 'done', detail: opts?.skipRefs ? '참고 URL 없이 생성' : '없음' })
      }

      const combined = [
        `${sourceTag(1, main, url)}\n${main.text}`,
        ...refs.map((r, i) => `${sourceTag(i + 2, r.ex, r.url)}\n${r.ex.text}`),
      ].join('\n\n---\n\n')
      setSource({ ...main, text: combined, length: combined.length })
      setMedia([siteOf(main, url), ...refs.map((r) => siteOf(r.ex, r.url))])

      setBusy('generate')
      setStage('gen', { status: 'active' })
      t = performance.now()
      const gen = await callFn<GenerateResult>('generate', {
        keyword,
        title,
        intent_type: intent,
        source_text: combined,
        evergreen,
      })
      setStage('gen', { status: 'done', ms: performance.now() - t })
      setResult(gen)
      setSpent((s) => s + usd(gen.usage, gen.model))

      // 문장 다듬기 — 긴 문장·쉼표 결론만 Haiku에 보내고, 숫자·볼드가 그대로인 결과만 끼워 넣는다(src/renderer/polish.ts).
      // 실패해도 원문으로 계속 간다 — 다듬기는 품질 보조라 생성·저장을 막지 않는다.
      let article = gen.article
      const targets = polishTargets(article)
      if (targets.length === 0) {
        setStage('polish', { status: 'done', detail: '다듬을 문장 없음' })
      } else {
        setStage('polish', { status: 'active' })
        t = performance.now()
        try {
          const p = await callFn<{ rewrites: string[]; model: string; usage: Usage }>('polish', { sentences: targets })
          setSpent((s) => s + usd(p.usage, p.model))
          const r = applyPolish(article, targets, p.rewrites)
          article = r.article
          setStage('polish', { status: 'done', ms: performance.now() - t, detail: `${targets.length}문장 중 ${r.fixed}개 다듬음` })
        } catch {
          setStage('polish', { status: 'done', ms: performance.now() - t, detail: '다듬기 실패 — 원문 유지' })
        }
        setResult({ ...gen, article })
      }

      // 내부링크 — 예전 원고 중 비슷한 글 제목을 출처 줄 앞에 넣는다(src/related.ts). 목록을 못 받으면 건너뛴다.
      const past = await listArticles().catch(() => [])
      const related = pickRelated(keyword, gen.category, past)
      if (related.length) {
        article = insertRelated(article, related)
        setResult({ ...gen, article })
      }

      setStage('check', { status: 'done' })

      // 생성 직후 자동 저장 — 실패해도 원고는 화면에 남는다.
      setStage('save', { status: 'active' })
      setSaveMsg('저장 중…')
      t = performance.now()
      try {
        await saveArticle({
          keyword,
          title,
          body: article,
          intent_type: intent,
          source_urls: [url, ...refs.map((r) => r.url)],
          model: gen.model,
          input_tokens: gen.usage.input_tokens,
          output_tokens: gen.usage.output_tokens,
          cost_usd: usd(gen.usage, gen.model),
          cards: gen.cards,
          category: gen.category,
        })
        setStage('save', { status: 'done', ms: performance.now() - t })
        setSaveMsg('원고가 저장됐어요 ✓')
      } catch (e) {
        setStage('save', { status: 'error', detail: '저장 실패' })
        setSaveMsg(`⚠ 저장 실패 — ${e instanceof Error ? e.message : String(e)}`)
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      setError(msg)
      setLog((l) => l?.map((s) => (s.status === 'active' ? { ...s, status: 'error', detail: msg } : s)) ?? null)
    } finally {
      setBusy('')
    }
  }

  const canRun = url.trim() && keyword.trim() && title.trim() && !busy

  // 완료 = 값이 채워졌는가(파생값) — 왼쪽 필드를 접을지 결정할 때만 쓴다. 지금 보는 단계는 viewStep.
  const done = { k: !!keyword.trim(), u: !!url.trim(), t: !!title.trim(), r: !!result }
  const step = viewStep
  const refCount = [ref1, ref2].filter((r) => r.trim()).length
  const warnCount =
    mediaInBody.length +
    missingCardNumbers.length +
    unsupportedCardNumbers.length +
    noBoldSections.length +
    repeatedThumbNumbers.length +
    longSentences.length +
    commaJoined.length +
    (acronyms.length ? 1 : 0) +
    (extraSections.length ? 1 : 0) +
    (relativeDates.length ? 1 : 0) +
    (relatedLinks ? 1 : 0) +
    (truncated ? 1 : 0)

  return (
    <main className="writer">
      <div className="process-bar">
        {(
          [
            { n: 1, label: '키워드', val: keyword },
            { n: 2, label: '출처', val: done.u ? `출처 ${1 + refCount}건` : '' },
            { n: 3, label: '제목', val: done.t ? '확정' : '' },
            { n: 4, label: '원고·카드', val: '' },
          ] as { n: Step; label: string; val: string }[]
        ).map((c) => (
          <button
            key={c.n}
            className={`process-cell${step === c.n ? ' active' : ''}`}
            onClick={() => setViewStep(c.n)}
          >
            <span className="process-n">0{c.n}</span> {c.label}
            {c.val && <span className="process-val"> — {c.val}</span>}
          </button>
        ))}
      </div>

      <div className="writer-grid">
        <aside className="writer-brief">
          <h2>원고 지시서</h2>
          <p className="brief-desc">
            키워드를 고르고 기사 URL을 붙이면 아래 지시서가 그대로 생성 요청이 됩니다. 완료된 단계는
            한 줄로 접혀요.
          </p>

          {done.k && step !== 1 ? (
            <div className="brief-item">
              <span className="brief-n">01</span>
              <div className="brief-body">
                <div className="brief-title">{keyword}</div>
                <div className="brief-sub">의도 유형: {intentLabel(intent)}</div>
              </div>
              <button className="link-change" onClick={() => setViewStep(1)}>
                바꾸기
              </button>
            </div>
          ) : (
            <div className="brief-field">
              <label>
                키워드
                <input
                  value={keyword}
                  onChange={(e) => {
                    setKeyword(e.target.value)
                    setPickedItem(null)
                  }}
                  onFocus={() => setViewStep(1)}
                  placeholder="예: 기준금리 인하"
                />
              </label>
              <label>
                의도 유형
                <select
                  value={intent}
                  onChange={(e) => setIntent(e.target.value)}
                  onFocus={() => setViewStep(1)}
                >
                  {INTENTS.map((i) => (
                    <option key={i.slug} value={i.slug}>
                      {i.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}

          {done.u && step !== 2 ? (
            <div className="brief-item">
              <span className="brief-n">02</span>
              <div className="brief-body">
                <div className="brief-title">출처 {1 + refCount}건</div>
                {[url, ref1, ref2]
                  .filter((u) => u.trim())
                  .map((u, i) => (
                    <div className="brief-sub" key={i}>
                      {u}
                      {i === 0 && <span className="tag-main"> 주</span>}
                    </div>
                  ))}
              </div>
              <button className="link-change" onClick={() => setViewStep(2)}>
                바꾸기
              </button>
            </div>
          ) : (
            <div className="brief-field">
              <label>
                기사 URL (주 출처)
                <input
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  onFocus={() => setViewStep(2)}
                  placeholder="https://..."
                />
              </label>
              <label>
                <span className="label-row">
                  참고 URL (선택, 최대 2개)
                  <button
                    type="button"
                    className="ghost"
                    onClick={findRefs}
                    disabled={finding || !keyword.trim()}
                  >
                    {finding ? '기사 찾는 중…' : '참고 기사 찾기'}
                  </button>
                </span>
                <input
                  value={ref1}
                  onChange={(e) => setRef1(e.target.value)}
                  onFocus={() => setViewStep(2)}
                  placeholder="https://... — 원고에 함께 참고할 기사"
                />
              </label>
              <input
                value={ref2}
                onChange={(e) => setRef2(e.target.value)}
                onFocus={() => setViewStep(2)}
                placeholder="https://..."
              />
              {relErr && <p className="error">⚠ {relErr}</p>}
            </div>
          )}

          {done.t && step !== 3 ? (
            <div className="brief-item brief-item-title">
              <span className="brief-n">03</span>
              <div className="brief-body">
                <div className="confirmed-title">{title}</div>
                {titleOpts
                  ?.filter((t) => t !== title)
                  .map((t, i) => (
                    <div className="title-candidate" key={i}>
                      {t}
                    </div>
                  ))}
              </div>
              <button className="link-change" onClick={() => setViewStep(3)}>
                바꾸기
              </button>
            </div>
          ) : (
            <label className="brief-field">
              제목
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onFocus={() => setViewStep(3)}
                placeholder="오른쪽에서 고르거나, 여기 직접 쓰세요"
                disabled={!url.trim() || !keyword.trim()}
              />
            </label>
          )}

          <div className="brief-item brief-generate">
            <span className="brief-n">04</span>
            <div className="brief-body">
              <div className="row">
                <button onClick={() => run()} disabled={!canRun}>
                  {busy === 'extract'
                    ? '본문 추출 중…'
                    : busy === 'generate'
                      ? '원고 생성 중…'
                      : result
                        ? '다시 생성'
                        : '원고 생성'}
                </button>
                {result && (
                  <button className="ghost" onClick={resetAll}>
                    새 원고
                  </button>
                )}
              </div>
              {!canRun && !busy && (
                <p className="brief-hint">키워드 · 주 출처 · 제목이 채워지면 열립니다</p>
              )}
              {result && (
                <div className="meta">
                  {result.category && (
                    <span className={result.category.startsWith('새로 추천') ? 'category-new' : ''}>
                      카테고리: {result.category}
                    </span>
                  )}
                  <span>{result.intent_label}</span>
                  <span>{result.model}</span>
                  <span>
                    in {result.usage.input_tokens.toLocaleString()} / out{' '}
                    {result.usage.output_tokens.toLocaleString()} 토큰
                  </span>
                  <span>≈ ${usd(result.usage, result.model).toFixed(4)}</span>
                  <span>세션 누적 ${spent.toFixed(4)}</span>
                </div>
              )}
              {saveMsg && <p className={saveMsg.startsWith('⚠') ? 'error' : 'ok'}>{saveMsg}</p>}
            </div>
          </div>

          {warnCount > 0 && (
            <div className="brief-warn">
              <div className="brief-warn-title">붙여넣기 전 확인 {warnCount}</div>
              {truncated && <p>출력 한도에서 잘렸어요. 끝부분(카드·카테고리)이 빠졌을 수 있으니 다시 생성하세요.</p>}
              {mediaInBody.length > 0 && (
                <p>본문에 매체명이 남아 있어요: {mediaInBody.join(', ')}</p>
              )}
              {repeatedThumbNumbers.length > 0 && (
                <p>데이터 카드가 썸네일과 같은 숫자를 반복해요: {repeatedThumbNumbers.join(', ')}</p>
              )}
              {noBoldSections.length > 0 && (
                <p>볼드가 하나도 없는 섹션이에요: {noBoldSections.join(', ')}</p>
              )}
              {longSentences.length > 0 && (
                <p>
                  {LONG_SENTENCE}자 넘는 문장이 {longSentences.length}개예요:{' '}
                  {longSentences.map((s) => `「${s.slice(0, 20)}…」(${s.length}자)`).join(', ')}
                </p>
              )}
              {commaJoined.length > 0 && (
                <p>결론부터에서 두 사실을 쉼표로 이었어요: {commaJoined.map((s) => `「${s.slice(0, 20)}…」`).join(', ')}</p>
              )}
              {acronyms.length > 0 && (
                <p>
                  영문 약어·측정 단위가 {acronyms.length}종이에요(쉬운 말로 풀었는지 확인): {acronyms.join(', ')}
                </p>
              )}
              {extraSections.length > 0 && (
                <p>
                  본문 소제목이 {extraSections.length}개예요(상한 {MAX_BODY_SECTIONS}개, 묶을 만한 섹션 확인): {extraSections.join(', ')}
                </p>
              )}
              {relatedLinks > 0 && (
                <p>"같이 보면 좋은 글" {relatedLinks}개 — 발행할 때 제목에 그 글 링크를 붙이세요. 아직 발행 안 한 글이면 그 줄을 지우세요.</p>
              )}
              {relativeDates.length > 0 && (
                <p>읽는 날에 따라 뜻이 바뀌는 날짜 표현이 있어요(월·일로 바꾸기): {relativeDates.join(', ')}</p>
              )}
              {missingCardNumbers.length > 0 && (
                <p>카드 핵심 수치가 본문에 없어요: {missingCardNumbers.join(', ')}</p>
              )}
              {unsupportedCardNumbers.length > 0 && (
                <p>카드 숫자가 본문에도 출처에도 없어요(지어낸 값 의심): {unsupportedCardNumbers.join(', ')}</p>
              )}
            </div>
          )}
        </aside>

        <section className="writer-stage">
          {step === 1 && (
            <>
              <div className="row">
                <input
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="분야 (선택) — 예: 경제, IT, 재테크"
                />
                <button onClick={() => recommend()} disabled={sourcing}>
                  {sourcing ? '이슈 검색 중…' : '키워드 추천받기'}
                </button>
              </div>
              <div className="row">
                <input
                  value={seedWord}
                  onChange={(e) => setSeedWord(e.target.value)}
                  placeholder="에버그린 시드 — 예: 케첩, 마요네즈"
                />
                <select value={seedAxis} onChange={(e) => setSeedAxis(e.target.value)} aria-label="시드 추천 분야">
                  <option value="daily">일상</option>
                  <option value="money">돈·제도</option>
                </select>
                <button className="ghost" onClick={suggestSeedWords} disabled={seeding}>
                  {seeding ? '시드 고르는 중…' : '시드 추천'}
                </button>
                <button onClick={() => recommend('seed')} disabled={sourcing || !seedWord.trim()}>
                  에버그린 추천받기
                </button>
              </div>
              {seedOpts && (
                <div className="filter-chips" style={{ flexWrap: 'wrap' }}>
                  {seedOpts.length === 0 && <span className="stage-hint">시드를 못 골랐어요. 다시 눌러 보세요.</span>}
                  {seedOpts.length > 0 && seedUnverified && (
                    <span className="stage-hint">
                      경쟁도 미확인 시드예요(A·B 카드가 확인된 시드가 없었어요). 눌러서 카드 등급을 보고, 전부 C면 다시 추천받으세요.
                    </span>
                  )}
                  {seedOpts.map((s) => (
                    <button key={s} className={`chip${seedWord === s ? ' chip-on' : ''}`} onClick={() => setSeedWord(s)}>
                      {s}
                    </button>
                  ))}
                </div>
              )}
              {sourceErr && <p className="error">⚠ {sourceErr}</p>}
              {srcRes && (
                <>
                  <UsageMeta model={srcRes.model} usage={srcRes.usage} />
                  {srcMode === 'seed' && srcRes.items.length < 5 && (
                    <p className="stage-hint">
                      이 시드로는 쓸 만한 키워드가 {srcRes.items.length === 0 ? '없어요' : '적어요'}. 시드 추천 칩 중 다른 걸 눌러 보세요.
                    </p>
                  )}
                  {srcMode === 'seed' && srcRes.items.length > 0 && (
                    <p className="stage-hint">
                      {srcRes.items.every((it) => it.grade === 'C')
                        ? '이 시드는 경쟁 글이 너무 많아요(전부 C). 쓰지 말고 다른 칩을 눌러 보세요.'
                        : 'A가 쓸 키워드예요(경쟁 글 3만 건 이하). 없으면 B, C는 건너뛰세요. 위에서부터 고르면 돼요.'}
                    </p>
                  )}
                  {srcMode === 'news' && srcRes.items.length === 0 && (
                    <p className="stage-hint">오늘 뉴스에서는 검색 수요가 있는 키워드를 못 찾았어요. 잠시 뒤 다시 추천받아 보세요.</p>
                  )}
                  {srcMode === 'news' && srcRes.items.length > 0 && srcRes.items.length < 5 && (
                    <p className="stage-hint">
                      오늘 뉴스에서 쓸 만한 일상 키워드는 {srcRes.items.length}개예요. 시드 추천 칩으로 에버그린 추천도 받아 보세요.
                    </p>
                  )}
                  <ul className="cards">
                    {srcRes.items.map((it, i) => (
                      <KeywordCard
                        key={i}
                        item={it}
                        action={
                          <button className="ghost" onClick={() => pick(it)}>
                            이 키워드 쓰기 →
                          </button>
                        }
                      />
                    ))}
                  </ul>
                </>
              )}
            </>
          )}

          {step === 2 && (
            <p className="stage-hint">
              키워드를 고르면 출처가 자동으로 채워져요. 직접 붙인 URL이면 왼쪽에 그대로 두고, 참고
              기사가 필요하면 "참고 기사 찾기"를 써보세요.
              {source && (
                <>
                  <br />
                  <br />
                  방금 추출한 본문: <strong>{source.title}</strong> ({source.length.toLocaleString()}자)
                </>
              )}
            </p>
          )}

          {step === 3 && (
            <>
              {pickedItem && (
                <ul className="cards">
                  <KeywordCard
                    item={pickedItem}
                    action={[ref1, ref2]
                      .filter((u) => u.trim())
                      .map((u, i) => (
                        <a key={i} href={u} target="_blank" rel="noreferrer">
                          참고: {u}
                        </a>
                      ))}
                  />
                </ul>
              )}
              <div className="stage-toolbar">
                <span className="kicker">네이버 노출용 제목 3안</span>
                <div className="row">
                  <button className="ghost" onClick={findRefs} disabled={finding || !keyword.trim()}>
                    {finding ? '기사 찾는 중…' : '참고 기사 찾기'}
                  </button>
                  <button className="ghost" onClick={suggestTitles} disabled={titling}>
                    {titleOpts ? '다시 뽑기' : titling ? '뽑는 중…' : '제목 추천받기'}
                  </button>
                </div>
              </div>
              {relErr && <p className="error">⚠ {relErr}</p>}
              {titleErr && <p className="error">⚠ {titleErr}</p>}
              {titleOpts && (
                <ul className="title-cards">
                  {titleOpts.map((t, i) => (
                    <li
                      key={i}
                      className={title === t ? 'picked' : ''}
                      onClick={() => {
                        setTitle(t)
                        setViewStep(4)
                      }}
                    >
                      <input type="radio" checked={title === t} readOnly />
                      {t}
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}

          {step === 4 && (
            <>
              {log && !result && (
                <div className="progress-log-wrap">
                  <ul className="progress-log">
                    {log.map((s) => (
                      <li key={s.key} className={`log-${s.status}`}>
                        <span className="log-glyph">
                          {s.status === 'done'
                            ? '✓'
                            : s.status === 'error'
                              ? '✕'
                              : s.status === 'active'
                                ? '●'
                                : '○'}
                        </span>
                        <span className="log-label">
                          {s.label}
                          {s.detail ? ` — ${s.detail}` : ''}
                        </span>
                        {s.ms != null && <span className="log-time">{(s.ms / 1000).toFixed(1)}s</span>}
                      </li>
                    ))}
                  </ul>
                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{
                        width: `${(log.filter((s) => s.status === 'done').length / log.length) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              )}
              {error && (
                <div className="fail-box">
                  <div className="fail-title">원고 생성이 중간에 끊겼어요</div>
                  <p>{error}</p>
                  {excludedRefs.length > 0 && (
                    <p className="fail-excluded">{excludedRefs.join(', ')} — 추출 실패로 제외됨</p>
                  )}
                  <div className="row">
                    <button onClick={() => run()}>다시 생성</button>
                    {(ref1.trim() || ref2.trim()) && (
                      <button className="ghost" onClick={() => run({ skipRefs: true })}>
                        참고 URL 없이 생성
                      </button>
                    )}
                  </div>
                </div>
              )}
              {result && <ArticleView article={result.article} title={title} cards={result.cards} />}
              {!result && !busy && !error && !log && (
                <p className="empty">아직 생성된 원고가 없어요. 왼쪽에서 "원고 생성"을 눌러보세요.</p>
              )}
            </>
          )}
        </section>
      </div>
    </main>
  )
}

type Page = 'landing' | 'write' | 'mypage' | 'article' | 'history' | 'process' | 'office'

// 로그인 게이트 + 상단 바. 작성 화면은 마이페이지에 다녀와도 입력·결과가 남도록 숨기기만 한다.
function App() {
  const [user, setUser] = useState<User | null | undefined>(undefined) // undefined = 세션 확인 중
  const [nickname, setNickname] = useState('')
  const [page, setPage] = useState<Page>('write')

  // 마이페이지·저장 원고 열람이 같이 쓰는 목록 — 두 화면 전환마다 새로 받아온다(F).
  const [list, setList] = useState<ArticleSummary[] | null>(null)
  const [listErr, setListErr] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const [seed, setSeed] = useState<Seed | null>(null)
  const [office, setOffice] = useState<OfficeInput | null>(null) // Writer가 올려 주는 진행 상태(AI 사무실)

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!user) return
    getProfile(user.id)
      .then((p) => setNickname(p.nickname))
      .catch(() => setNickname('사용자'))
  }, [user])

  useEffect(() => {
    if (!user || (page !== 'mypage' && page !== 'article')) return
    listArticles()
      .then(setList)
      .catch((e: Error) => setListErr(e.message))
  }, [user, page])

  if (user === undefined) return null
  if (!user) return <Landing />

  function openArticle(id: string) {
    setOpenId(id)
    setPage('article')
  }

  // "이 설정으로 새로" — 원고 지시서를 이 원고 값으로 채우고 작성 화면으로.
  function reuseArticle(a: Article) {
    const [url = '', ref1 = '', ref2 = ''] = a.source_urls
    setSeed({ keyword: a.keyword, url, ref1, ref2, title: a.title, intent: a.intent_type })
    setPage('write')
  }

  // 원고 삭제(G) 성공 후 — 서버는 이미 지워졌으니 목록에서만 지운다(재조회 안 함).
  function handleDeleted(id: string) {
    setList((l) => l?.filter((a) => a.id !== id) ?? l)
  }

  return (
    <>
      <nav className="topbar">
        <button className="brand-link" onClick={() => setPage('landing')}>
          Blogsmith
        </button>
        <span className="who">{nickname}님</span>
        {page !== 'write' && (
          <a href="#write" onClick={(e) => (e.preventDefault(), setPage('write'))}>
            원고 작성
          </a>
        )}
        {page !== 'mypage' && (
          <a href="#mypage" onClick={(e) => (e.preventDefault(), setPage('mypage'))}>
            마이페이지
          </a>
        )}
        {page !== 'office' && (
          <a href="#office" onClick={(e) => (e.preventDefault(), setPage('office'))}>
            AI 사무실
          </a>
        )}
        {page !== 'process' && (
          <a href="#process" onClick={(e) => (e.preventDefault(), setPage('process'))}>
            추천 방식
          </a>
        )}
        {page !== 'history' && (
          <a href="#history" onClick={(e) => (e.preventDefault(), setPage('history'))}>
            추천 방식 이력
          </a>
        )}
        <button className="ghost" onClick={() => supabase.auth.signOut()}>
          로그아웃
        </button>
      </nav>
      {page === 'landing' && <Landing onEnter={() => setPage('write')} />}
      <div hidden={page !== 'write'}>
        <Writer seed={seed} onSeeded={() => setSeed(null)} onOffice={setOffice} />
      </div>
      {page === 'mypage' && (
        <MyPage
          userId={user.id}
          list={list}
          listErr={listErr}
          nickname={nickname}
          onNicknameChange={setNickname}
          onNewArticle={() => setPage('write')}
          onOpen={openArticle}
          onDeleted={handleDeleted}
        />
      )}
      {page === 'office' && office && <Office input={office} onWrite={() => setPage('write')} />}
      {page === 'write' && office && <MiniOffice input={office} onOpen={() => setPage('office')} />}
      {page === 'process' && <KeywordProcess />}
      {page === 'history' && <KeywordHistory />}
      {page === 'article' && openId && (
        <ArticlePage
          key={openId}
          list={list ?? []}
          id={openId}
          onOpen={openArticle}
          onBack={() => setPage('mypage')}
          onReuse={reuseArticle}
        />
      )}
    </>
  )
}

export default App
