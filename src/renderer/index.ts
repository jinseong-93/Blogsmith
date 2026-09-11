// 규칙 엔진 (렌더 레이어) — 구조화 텍스트(##, **, 표, > ) → 네이버용 서식 HTML.
// 설계문서 §4.1. 색·형광펜은 코드 규칙으로만 입힌다. 네이버가 class·<style>를 지우므로 전부 인라인 style.
//
// 네이버 실측(2026-09-11): 붙여넣기 시 span의 color·font-size·background는 살아남지만
// <p>/<h*>의 margin은 네이버가 자체 블록 간격으로 덮어써 버려서 안 먹는다(진단 페이지로 확인).
// 그래서 문단·섹션 간격은 CSS margin이 아니라 실제 빈 문단(SPACER)을 끼워 넣어 만든다.
import { info, type Preset } from './palette.ts'

const SPACER = '<p>&nbsp;</p>'

// 문단당 색 앵커 1개, 섹션당 형광펜 최대 3개 (정보형 스펙 §9.6).
const MAX_HL_PER_SECTION = 3

// 숫자+단위 / 날짜 — 문단에서 첫 1개만 색 강조 대상.
const ANCHOR =
  /\d{4}년\s*\d{1,2}월(?:\s*\d{1,2}일)?|\d[\d,]*(?:\.\d+)?\s*(?:%|퍼센트|원|억원?|만원?|천원|명|건|개|가지|일간|일째|년|개월|주|시간|분|초|배|포인트|위|호|㎡|평|㎞|km|kg|톤|℃|도)/

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

// 문자열 해시 → 시드. 같은 원고 = 같은 서식, 다른 원고 = 다른 변주(자동생성 티 감소).
function seedOf(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}
function mulberry32(a: number): () => number {
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

type Block =
  | { t: 'h'; text: string }
  | { t: 'p'; lines: string[] }
  | { t: 'quote'; lines: string[] }
  | { t: 'ul' | 'ol'; items: string[] }
  | { t: 'table'; rows: string[][] }

function parseBlocks(src: string): Block[] {
  const lines = src.replace(/\r\n?/g, '\n').split('\n')
  const blocks: Block[] = []
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    const trimmed = line.trim()
    if (trimmed === '') {
      i++
      continue
    }
    if (/^#{2,3}\s+/.test(trimmed)) {
      blocks.push({ t: 'h', text: trimmed.replace(/^#{2,3}\s+/, '') })
      i++
      continue
    }
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      const rows: string[][] = []
      while (
        i < lines.length &&
        lines[i].trim().startsWith('|') &&
        lines[i].trim().endsWith('|')
      ) {
        const cells = lines[i]
          .trim()
          .slice(1, -1)
          .split('|')
          .map((c) => c.trim())
        if (!cells.every((c) => /^:?-{2,}:?$/.test(c) || c === '')) rows.push(cells)
        i++
      }
      if (rows.length) blocks.push({ t: 'table', rows })
      continue
    }
    if (trimmed.startsWith('>')) {
      const qs: string[] = []
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        qs.push(lines[i].trim().replace(/^>\s?/, ''))
        i++
      }
      blocks.push({ t: 'quote', lines: qs })
      continue
    }
    const ol = /^\d+[.)]\s+/
    const ul = /^[-*]\s+/
    if (ol.test(trimmed) || ul.test(trimmed)) {
      const ordered = ol.test(trimmed)
      const items: string[] = []
      while (
        i < lines.length &&
        (ordered ? ol : ul).test(lines[i].trim())
      ) {
        items.push(lines[i].trim().replace(ordered ? ol : ul, ''))
        i++
      }
      blocks.push({ t: ordered ? 'ol' : 'ul', items })
      continue
    }
    // 문단 — 빈 줄 전까지 이어진 텍스트 줄들
    const ps: string[] = []
    while (i < lines.length && lines[i].trim() !== '') {
      const t = lines[i].trim()
      if (/^#{2,3}\s+/.test(t) || t.startsWith('|') || t.startsWith('>')) break
      ps.push(t)
      i++
    }
    blocks.push({ t: 'p', lines: ps })
  }
  return blocks
}

// ** 강조 → <b>. 텍스트는 먼저 escape 된 상태로 들어온다.
function bold(s: string): string {
  return s.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
}

export function renderToHtml(article: string, preset: Preset = info): string {
  const rnd = mulberry32(seedOf(article))
  const blocks = parseBlocks(article)
  const out: string[] = []
  let hlInSection = 0

  for (const [i, b] of blocks.entries()) {
    // 블록 사이 실제 간격 — 새 섹션(헤딩) 앞은 두 줄, 헤딩 바로 다음(그 섹션 첫 문단)은 0,
    // 그 외 문단·문단 사이는 한 줄. 맨 앞은 없음.
    const prev = blocks[i - 1]
    if (i > 0) {
      if (b.t === 'h') out.push(SPACER + '\n' + SPACER)
      else if (prev?.t !== 'h') out.push(SPACER)
    }

    if (b.t === 'h') {
      hlInSection = 0
      out.push(
        `<p style="${preset.heading.wrap}"><span style="${preset.heading.text}">${bold(esc(b.text))}</span></p>`,
      )
      continue
    }
    if (b.t === 'quote') {
      out.push(
        `<blockquote style="${preset.quote}">${b.lines
          .map((l) => bold(esc(l)))
          .join('<br>')}</blockquote>`,
      )
      continue
    }
    if (b.t === 'ul' || b.t === 'ol') {
      const tag = b.t
      out.push(
        `<${tag}>${b.items
          .map(
            (it) =>
              `<li><span style="${preset.para.text}">${bold(esc(it))}</span></li>`,
          )
          .join('')}</${tag}>`,
      )
      continue
    }
    if (b.t === 'table') {
      const [head, ...body] = b.rows
      const th = head
        .map((c) => `<th style="${preset.table.th}">${bold(esc(c))}</th>`)
        .join('')
      const rows = body
        .map(
          (r) =>
            `<tr>${r
              .map((c) => `<td style="${preset.table.td}">${bold(esc(c))}</td>`)
              .join('')}</tr>`,
        )
        .join('')
      out.push(
        `<table style="${preset.table.wrap}"><thead><tr>${th}</tr></thead><tbody>${rows}</tbody></table>`,
      )
      continue
    }
    if (b.t !== 'p') continue
    // 문단 — 문장 사이는 <br> 한 번만. 문단·섹션 구분은 위에서 끼운 SPACER가 담당한다.
    const raw = b.lines.join('\n')
    const hasBold = /\*\*.+?\*\*/.test(raw)
    let html = bold(esc(raw)).replace(/\n/g, '<br>')

    // ** 강조가 없는 문단만 앵커 1개 색 강조 (문단당 강조 1개 규칙)
    if (!hasBold) {
      const m = html.match(ANCHOR)
      if (m) {
        const anchor = m[0]
        const highlight =
          hlInSection < MAX_HL_PER_SECTION && rnd() < 0.55
        // 형광펜 붙는 소수만 굵게. 나머지 색 전용 앵커는 굵기 없이 — 문단이 많은 원고에서
        // 숫자마다 굵어져 "전부 다 볼드"로 보이는 걸 막는다.
        const style = highlight
          ? `color:${preset.accent};font-weight:700;background-color:${preset.highlights[Math.floor(rnd() * preset.highlights.length)]}`
          : `color:${preset.accent}`
        if (highlight) hlInSection++
        html = html.replace(anchor, `<span style="${style}">${anchor}</span>`)
      }
    }
    out.push(
      `<p style="${preset.para.wrap}"><span style="${preset.para.text}">${html}</span></p>`,
    )
  }
  return out.join('\n')
}

// 클립보드 text/plain 용 — 마크다운 마커 제거한 평문.
export function renderToPlain(article: string): string {
  return article
    .replace(/^#{2,3}\s+/gm, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/^>\s?/gm, '')
    .trim()
}
