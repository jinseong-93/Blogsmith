// 앱 셸 + 작성 화면 — 로그인 게이트 → 소싱(키워드 추천) → extract → generate → 자동 저장 → 규칙 엔진 미리보기.
import { useEffect, useRef, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import './App.css'
import { findMediaInBody, findMissingCardNumbers } from './renderer/lint.ts'
import { supabase } from './supabase.ts'
import { getProfile, saveArticle, type Cards } from './db.ts'
import { INTENTS, intentLabel } from './intents.ts'
import { ArticleView } from './components/ArticleView.tsx'
import { Landing } from './components/Landing.tsx'
import { MyPage } from './components/MyPage.tsx'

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
  refs: string[]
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

function Writer() {
  // 소싱
  const [topic, setTopic] = useState('')
  const [sourcing, setSourcing] = useState(false)
  const [sourceErr, setSourceErr] = useState('')
  const [srcRes, setSrcRes] = useState<SourceResult | null>(null)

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

  const [busy, setBusy] = useState<'' | 'extract' | 'generate'>('')
  const [error, setError] = useState('')
  const [source, setSource] = useState<ExtractResult | null>(null)
  const [result, setResult] = useState<GenerateResult | null>(null)
  const [media, setMedia] = useState<string[]>([]) // 이번 생성에 쓴 출처 매체명 — 본문 잔존 검사용
  const [saveMsg, setSaveMsg] = useState('') // 자동 저장 결과

  const mediaInBody = result ? findMediaInBody(result.article, media) : []
  const missingCardNumbers = result ? findMissingCardNumbers(result.article, result.cards) : []

  // url별 extract 결과 캐시 — 제목 추천·원고 생성이 본문을 한 번만 추출
  const extractCache = useRef<Record<string, ExtractResult>>({})
  async function ensureExtract(u: string): Promise<ExtractResult> {
    const hit = extractCache.current[u]
    if (hit) return hit
    const ex = await callFn<ExtractResult>('extract', { url: u })
    extractCache.current[u] = ex
    return ex
  }

  async function recommend() {
    setSourceErr('')
    setSrcRes(null)
    setSourcing(true)
    try {
      const r = await callFn<SourceResult>('source', { topic: topic.trim() })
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
    setRef1(item.refs[0] ?? '')
    setRef2(item.refs[1] ?? '')
    setIntent(item.intent_type)
    setTitle('')
    setTitleOpts(null)
    setTitleErr('')
    setRelErr('')
    window.scrollTo({ top: document.body.scrollHeight / 3, behavior: 'smooth' })
  }

  async function findRefs() {
    setRelErr('')
    setFinding(true)
    try {
      const r = await callFn<{ refs: string[]; model: string; usage: Usage }>(
        'related',
        { keyword },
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
      })
      setTitleOpts(r.titles)
      setSpent((s) => s + usd(r.usage, r.model))
    } catch (e) {
      setTitleErr(e instanceof Error ? e.message : String(e))
    } finally {
      setTitling(false)
    }
  }

  async function run() {
    setError('')
    setSource(null)
    setResult(null)
    setSaveMsg('')
    try {
      setBusy('extract')
      const main = await ensureExtract(url)

      // 참고 URL은 선택 — 추출 실패하면 건너뛰고 계속
      const refs: { url: string; ex: ExtractResult }[] = []
      const skipped: string[] = []
      for (const r of [ref1, ref2].map((s) => s.trim()).filter(Boolean)) {
        try {
          refs.push({ url: r, ex: await ensureExtract(r) })
        } catch {
          skipped.push(r)
        }
      }

      const combined = [
        `${sourceTag(1, main, url)}\n${main.text}`,
        ...refs.map((r, i) => `${sourceTag(i + 2, r.ex, r.url)}\n${r.ex.text}`),
      ].join('\n\n---\n\n')
      setSource({ ...main, text: combined, length: combined.length })
      setMedia([siteOf(main, url), ...refs.map((r) => siteOf(r.ex, r.url))])
      if (skipped.length) {
        setError(`참고 URL ${skipped.length}개는 본문 추출 실패로 제외됨`)
      }

      setBusy('generate')
      const gen = await callFn<GenerateResult>('generate', {
        keyword,
        title,
        intent_type: intent,
        source_text: combined,
      })
      setResult(gen)
      setSpent((s) => s + usd(gen.usage, gen.model))

      // 생성 직후 자동 저장 — 실패해도 원고는 화면에 남는다.
      setSaveMsg('저장 중…')
      try {
        await saveArticle({
          keyword,
          title,
          body: gen.article,
          intent_type: intent,
          source_urls: [url, ...refs.map((r) => r.url)],
          model: gen.model,
          input_tokens: gen.usage.input_tokens,
          output_tokens: gen.usage.output_tokens,
          cost_usd: usd(gen.usage, gen.model),
          cards: gen.cards,
        })
        setSaveMsg('마이페이지에 저장됐어요 ✓')
      } catch (e) {
        setSaveMsg(`⚠ 저장 실패 — ${e instanceof Error ? e.message : String(e)}`)
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy('')
    }
  }

  const canRun = url.trim() && keyword.trim() && title.trim() && !busy

  return (
    <main className="wrap">
      <h1>
        Blogsmith <span className="tag">관통 테스트</span>
        {spent > 0 && (
          <span className="spent">이번 세션 ≈ ${spent.toFixed(4)}</span>
        )}
      </h1>

      <section className="sourcing">
        <div className="row">
          <input
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="분야 (선택) — 예: 경제, IT, 재테크"
          />
          <button onClick={recommend} disabled={sourcing}>
            {sourcing ? '이슈 검색 중…' : '키워드 추천받기'}
          </button>
        </div>
        {sourceErr && <p className="error">⚠ {sourceErr}</p>}
        {srcRes && (
          <>
            <UsageMeta model={srcRes.model} usage={srcRes.usage} />
            <ul className="cards">
              {srcRes.items.map((it, i) => (
                <li key={i}>
                  <div className="kw">
                    <span className={`grade grade-${it.grade}`}>{it.grade}</span>
                    {it.keyword}
                    <span className="itag">{intentLabel(it.intent_type)}</span>
                  </div>
                  <div className="why">{it.why}</div>
                  <a href={it.url} target="_blank" rel="noreferrer">
                    {it.url}
                  </a>
                  <button className="ghost" onClick={() => pick(it)}>
                    이 키워드 쓰기 →
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <div className="form">
        <label>
          기사 URL (주 출처)
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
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
            placeholder="https://... — 원고에 함께 참고할 기사"
          />
          <input
            value={ref2}
            onChange={(e) => setRef2(e.target.value)}
            placeholder="https://..."
          />
        </label>
        {relErr && <p className="error">⚠ {relErr}</p>}
        <label>
          키워드
          <input
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="예: 기준금리 인하"
          />
        </label>
        <label>
          <span className="label-row">
            제목
            <button
              type="button"
              className="ghost"
              onClick={suggestTitles}
              disabled={titling || !url.trim() || !keyword.trim()}
            >
              {titling ? '제목 뽑는 중…' : '제목 추천'}
            </button>
          </span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="직접 입력하거나 '제목 추천'을 눌러 고르세요"
          />
        </label>
        {titleErr && <p className="error">⚠ {titleErr}</p>}
        {titleOpts && (
          <ul className="title-opts">
            {titleOpts.map((t, i) => (
              <li key={i}>
                <label>
                  <input
                    type="radio"
                    name="title-opt"
                    checked={title === t}
                    onChange={() => setTitle(t)}
                  />
                  {t}
                </label>
              </li>
            ))}
          </ul>
        )}
        <label>
          의도 유형
          <select value={intent} onChange={(e) => setIntent(e.target.value)}>
            {INTENTS.map((i) => (
              <option key={i.slug} value={i.slug}>
                {i.label}
              </option>
            ))}
          </select>
        </label>

        <button onClick={run} disabled={!canRun}>
          {busy === 'extract'
            ? '본문 추출 중…'
            : busy === 'generate'
              ? '원고 생성 중…'
              : '원고 생성'}
        </button>
      </div>

      {error && <p className="error">⚠ {error}</p>}

      {source && (
        <details className="source">
          <summary>추출된 본문 ({source.length.toLocaleString()}자)</summary>
          <p className="src-title">{source.title}</p>
          <pre>{source.text}</pre>
        </details>
      )}

      {result && (
        <section className="result">
          <div className="meta">
            <span>{result.intent_label}</span>
            <span>{result.model}</span>
            <span>
              in {result.usage.input_tokens.toLocaleString()} / out{' '}
              {result.usage.output_tokens.toLocaleString()} 토큰
            </span>
            <span>≈ ${usd(result.usage, result.model).toFixed(4)}</span>
          </div>
          {saveMsg && (
            <p className={saveMsg.startsWith('⚠') ? 'error' : 'ok'}>{saveMsg}</p>
          )}
          {mediaInBody.length > 0 && (
            <p className="error">
              ⚠ 본문에 매체명이 남아 있어요: {mediaInBody.join(', ')} — 붙여넣기 전에 "보도에 따르면" 등으로
              고쳐 주세요 (맨 아래 "출처:" 줄은 괜찮아요)
            </p>
          )}
          {missingCardNumbers.length > 0 && (
            <p className="error">
              ⚠ 카드에만 있고 본문엔 없는 숫자예요: {missingCardNumbers.join(', ')} — 카드가 본문에 없는
              수치를 지어냈을 수 있어요
            </p>
          )}
          <ArticleView article={result.article} cards={result.cards} />
        </section>
      )}
    </main>
  )
}

// 로그인 게이트 + 상단 바. 작성 화면은 마이페이지에 다녀와도 입력·결과가 남도록 숨기기만 한다.
function App() {
  const [user, setUser] = useState<User | null | undefined>(undefined) // undefined = 세션 확인 중
  const [nickname, setNickname] = useState('')
  const [page, setPage] = useState<'write' | 'mypage'>('write')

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

  if (user === undefined) return null
  if (!user) return <Landing />

  return (
    <>
      <nav className="topbar">
        <span className="brand">Blogsmith</span>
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
        <button className="ghost" onClick={() => supabase.auth.signOut()}>
          로그아웃
        </button>
      </nav>
      <div hidden={page !== 'write'}>
        <Writer />
      </div>
      {page === 'mypage' && (
        <MyPage userId={user.id} nickname={nickname} onNicknameChange={setNickname} />
      )}
    </>
  )
}

export default App
