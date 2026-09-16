// 랜딩 — 비로그인 사용자에게는 이것만 보인다. 서비스 소개 + 카카오 로그인 유도(4a).
// 카카오 OAuth 후 이 페이지(루트)로 돌아온다. 로그인 전용 화면은 따로 없다 — CTA가 곧 로그인이다.
// onEnter가 오면 로그인한 사용자가 로고를 눌러 "메인"으로 온 것 — CTA는 signIn 대신 onEnter로,
// 다크 상단바는 생략(App의 로그인 후 상단바가 이미 떠 있어 중복이라).
import { useState } from 'react'
import { supabase } from '../supabase.ts'
import { renderToHtml } from '../renderer/index.ts'

const STEPS = [
  { n: '01', title: '키워드 추천', desc: '분야만 넣으면 유입 등급과 근거 기사까지 함께 나와요.' },
  { n: '02', title: '기사 URL 합치기', desc: '주 출처 하나에 참고 기사 두 개까지. 본문은 자동 추출.' },
  { n: '03', title: '서식까지 입혀서', desc: '소제목·구분선·인용·표를 규칙대로. 버튼 하나로 서식째 복사.' },
  { n: '04', title: '카드 이미지', desc: '썸네일과 데이터 카드를 PNG로. 숫자는 본문과 대조해요.' },
]

const CHECKS = [
  { n: '01', text: '본문에 언론사 이름이 남았는지 — 하단 출처 한 줄만 남기도록 알려줘요.' },
  { n: '02', text: '카드에만 있는 숫자 — 본문과 대조해 지어낸 수치를 잡습니다.' },
  { n: '03', text: '강조·인용 밀도 — 굵게와 인용 박스를 규칙 안에서만 씁니다.' },
]

// 카카오 공식 브랜드 심볼(말풍선). 로그인 버튼에는 카카오 아이콘을 넣는 게 가이드라인이라 인라인 SVG로 둔다.
function KakaoIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <path
        fill="#191919"
        d="M9 1C4.03 1 0 4.14 0 8c0 2.52 1.71 4.73 4.27 5.97-.14.5-.9 3.14-.93 3.36 0 0-.02.15.08.21.1.06.22.02.22.02.29-.04 3.36-2.2 3.89-2.57.48.07.98.11 1.47.11 4.97 0 9-3.14 9-7s-4.03-8-9-8Z"
      />
    </svg>
  )
}

// 서식 미리보기 실물 예시 — 렌더러 그대로 써서 진짜 결과물을 보여준다(디자인 문서 원칙).
const SAMPLE_HTML = renderToHtml(
  `## 🔍 결론부터

기준금리는 **0.25%p** 내렸어요.
대출 이자는 다음 금리 변경일부터 줄어듭니다.

## 무엇이 달라지나

금융통화위원회는 기준금리를 **연 2.50%**로 결정했어요.

[이미지: 데이터카드]`,
)

export function Landing({ onEnter }: { onEnter?: () => void } = {}) {
  const [err, setErr] = useState('')
  const loggedIn = !!onEnter

  async function signIn() {
    setErr('')
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'kakao',
      options: { redirectTo: window.location.origin },
    })
    if (error) setErr(error.message)
  }

  const go = onEnter ?? signIn

  return (
    <main className="landing">
      <div className="landing-hero">
        {!loggedIn && (
          <div className="landing-topbar">
            <span className="brand">Blogsmith</span>
            <nav className="landing-nav">
              <a href="#how">어떻게 쓰나</a>
              <a href="#rules">서식 규칙</a>
              <button className="btn-kakao" onClick={signIn}>
                <KakaoIcon />
                카카오로 시작
              </button>
            </nav>
          </div>
        )}
        <div className="landing-hero-grid">
          <div>
            <p className="kicker">키워드 → 원고 → 서식 → 카드</p>
            <h1 className="landing-h1">
              오늘의 이슈를
              <br />
              붙여넣을 수 있는
              <br />
              원고로
            </h1>
            <p className="landing-body">
              추천받은 키워드에 기사 URL을 더하면 정보형 뼈대에 맞춘 원고가 나옵니다. 네이버 서식과
              카드 이미지까지 붙여 한 편을 끝내세요. 완전 자동은 아니고, 마지막은 사람이 봅니다.
            </p>
            <div className="landing-cta-row">
              <button className={loggedIn ? 'btn-solid-gold' : 'btn-kakao'} onClick={go}>
                {!loggedIn && <KakaoIcon />}
                {loggedIn ? '원고 작성하러 가기' : '카카오로 시작하기'}
              </button>
              {!loggedIn && (
                <span className="landing-cta-note">닉네임만 받아요 · 원고는 내 계정에만</span>
              )}
            </div>
            {err && <p className="error">⚠ {err}</p>}
          </div>
          <div className="landing-shot-frame">
            <div className="landing-shot-placeholder">작성 화면 스크린샷 — 1380×900</div>
          </div>
        </div>
      </div>

      <section className="landing-steps" id="how">
        {STEPS.map((s) => (
          <div className="landing-step" key={s.n}>
            <span className="step-n">{s.n}</span>
            <h3>{s.title}</h3>
            <p>{s.desc}</p>
          </div>
        ))}
      </section>

      <section className="landing-check" id="rules">
        <div className="landing-check-list">
          <p className="kicker kicker-ink">붙여넣기 전에 걸러주는 것</p>
          <h2>원고가 아니라, 발행 직전 상태로</h2>
          {CHECKS.map((c) => (
            <div className="check-item" key={c.n}>
              <span className="step-n step-n-ink">{c.n}</span>
              <p>{c.text}</p>
            </div>
          ))}
        </div>
        <div className="plate landing-sample">
          <div className="preview" dangerouslySetInnerHTML={{ __html: SAMPLE_HTML }} />
        </div>
      </section>

      <section className="landing-closing">
        <div>
          <h2>{loggedIn ? '이어서 한 편 더' : '오늘 한 편, 지금 시작'}</h2>
          <p>
            {loggedIn
              ? '왼쪽 위 로고를 누르면 언제든 여기로 돌아와요.'
              : '카카오 로그인 후 바로 키워드 추천을 받을 수 있어요. 생성한 원고는 마이페이지에 자동 저장됩니다.'}
          </p>
        </div>
        <button className={loggedIn ? 'btn-outline-gold btn-lg' : 'btn-kakao btn-lg'} onClick={go}>
          {!loggedIn && <KakaoIcon />}
          {loggedIn ? '원고 작성하러 가기' : '카카오로 시작하기'}
        </button>
      </section>
    </main>
  )
}
