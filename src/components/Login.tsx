// 로그인 화면 — 비로그인 사용자에게는 이것만 보인다. 카카오 OAuth 후 이 페이지(루트)로 돌아온다.
import { useState } from 'react'
import { supabase } from '../supabase.ts'

export function Login() {
  const [err, setErr] = useState('')

  async function signIn() {
    setErr('')
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'kakao',
      options: { redirectTo: window.location.origin },
    })
    if (error) setErr(error.message)
  }

  return (
    <main className="wrap login">
      <h1>Blogsmith</h1>
      <p className="login-desc">키워드 하나로 정보형 블로그 원고를 만들고, 네이버에 바로 붙여넣으세요.</p>
      <button className="kakao-btn" onClick={signIn}>
        카카오로 시작하기
      </button>
      {err && <p className="error">⚠ {err}</p>}
    </main>
  )
}
