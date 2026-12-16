// DB 접근 — profiles(닉네임)·articles(생성 원고). 본인 행만 보이는 건 RLS가 보장한다(마이그레이션 참조).
import { supabase } from './supabase.ts'

export type Profile = { id: string; nickname: string }

// 카드 이미지 데이터 — `_shared/cards.ts`와 동일한 계약(카드 이미지 스펙 §2). 프론트는 Deno 함수 코드를
// import할 수 없어 타입만 미러링한다.
export type CardRow = { name: string; count?: string; amount?: string; unit?: string; value?: number }
export type CardValue = { label: string; amount: string; unit?: string }
export type CompareRow = { item: string; left: string; right: string }
// ranking의 type이 optional인 건 type 필드가 생기기 전(2026-09-29 이전) 저장분 호환 — 없으면 ranking.
export type CardData = { title: string; subtitle?: string; note?: string; source?: string } & (
  | { type?: 'ranking'; rows: CardRow[] }
  | { type: 'bignumber'; hero: string; unit?: string; heroLabel?: string; subs: string[] }
  | { type: 'change'; before: CardValue; after: CardValue; diff?: string }
  | { type: 'compare'; left: string; right: string; rows: CompareRow[] }
)
export type CardThumb = { category: string; title: string; amount?: string; sub?: string; caption?: string }
export type Cards = { thumb: CardThumb; data: CardData | null }

export type Article = {
  id: string
  keyword: string
  title: string
  body: string
  intent_type: string
  source_urls: string[]
  model: string
  input_tokens: number
  output_tokens: number
  cost_usd: number
  cards: Cards | null
  category: string | null // 생성 시 추천된 네이버 블로그 카테고리
  created_at: string
}

export type NewArticle = Omit<Article, 'id' | 'created_at'>
export type ArticleSummary = Pick<
  Article,
  'id' | 'keyword' | 'title' | 'intent_type' | 'cost_usd' | 'cards' | 'category' | 'created_at'
>

export const NICKNAME_MAX = 20

export async function getProfile(userId: string): Promise<Profile> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, nickname')
    .eq('id', userId)
    .single()
  if (error) throw new Error(error.message)
  return data
}

export async function updateNickname(userId: string, nickname: string): Promise<void> {
  const { error } = await supabase.from('profiles').update({ nickname }).eq('id', userId)
  if (error) throw new Error(error.message)
}

export async function saveArticle(a: NewArticle): Promise<void> {
  const { error } = await supabase.from('articles').insert(a)
  if (error) throw new Error(error.message)
}

export async function listArticles(): Promise<ArticleSummary[]> {
  const { data, error } = await supabase
    .from('articles')
    .select('id, keyword, title, intent_type, cost_usd, cards, category, created_at')
    .order('created_at', { ascending: false })
  if (error) throw new Error(error.message)
  return data
}

export async function getArticle(id: string): Promise<Article> {
  const { data, error } = await supabase.from('articles').select('*').eq('id', id).single()
  if (error) throw new Error(error.message)
  return data
}

export async function deleteArticle(id: string): Promise<void> {
  const { error } = await supabase.from('articles').delete().eq('id', id)
  if (error) throw new Error(error.message)
}
