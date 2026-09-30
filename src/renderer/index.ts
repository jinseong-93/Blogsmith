// 규칙 엔진 (렌더 레이어) — 구조화 텍스트(##, **, 표, > ) → 네이버용 서식 HTML.
// 규격: `네이버-서식-매핑-규칙엔진-스펙-v0.3.md`. 색은 소제목 1색만, 강조는 볼드만. 네이버가 class·<style>를 지우므로 전부 인라인 style.
//
// 네이버 실측(2026-09-11): 붙여넣기 시 span의 color·font-size·background는 살아남지만
// <p>/<h*>의 margin은 네이버가 자체 블록 간격으로 덮어써 버려서 안 먹는다(진단 페이지로 확인).
// 그래서 문단·섹션 간격은 CSS margin이 아니라 실제 빈 문단(SPACER)을 끼워 넣어 만든다.
import { info, type Preset } from './palette.ts'

const SPACER = '<p>&nbsp;</p>'

// 섹션당 볼드 최대 3개, 초과분은 볼드 해제 (스펙 §5).
const MAX_BOLD_PER_SECTION = 3
// 인용 블록은 🔍 결론부터 포함 전체 2곳까지, 연속 금지 (스펙 §3.1).
const MAX_QUOTES = 2

// 원고에 남으면 안 되는 근거 추적 태그 — (참고1)·(주 출처)·[출처1: 매체 날짜]·[주 출처]·[참고 N] (스펙 §5).
const REF_TAG =
  /[ \t]*(?:\((?:참고\s*\d+|주\s*출처)\)|\[(?:출처\s*\d+[^\]\n]*|참고\s*\d+|주\s*출처)\])/g

// 원고 밖 메모 줄 — "Note: 참고 매체로 …" 같은 모델의 부연. 줄째 삭제 (콘텐츠 스펙 v0.6 3.6).
const NOTE_LINE = /^[ \t]*(?:\*\*)?Note\s*[:：].*(?:\n|$)/gim

// 연속된 해시태그 줄(2줄 이상) — 프롬프트는 "한 줄"인데 모델이 가끔 나눠 쓴다(2026-09-30). `## 소제목`은 # 뒤가 #라 제외.
const TAG_LINES = /^(?:[ \t]*(?:#[^\s#]+[ \t]*)+(?:\n|$)){2,}/gm

// 근거 태그·메모 줄 제거 + 태그 줄 한 줄로 — html·plain 공통 전처리.
function clean(article: string): string {
  return article
    .replace(REF_TAG, '')
    .replace(NOTE_LINE, '')
    .replace(TAG_LINES, (m) => m.trim().split(/\s+/).join(' ') + (m.endsWith('\n') ? '\n' : ''))
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

type Block =
  | { t: 'h'; text: string }
  | { t: 'p'; lines: string[] }
  | { t: 'quote'; lines: string[] }
  | { t: 'ul' | 'ol'; items: string[] }
  | { t: 'table'; rows: string[][] }
  | { t: 'image'; kind: 'thumb' | 'data' }

// 카드 이미지 자리표시자 — 카드 이미지 스펙 §4. 단독 줄만 인정(다른 텍스트와 섞이면 그냥 문단).
const IMAGE_LINE = /^\[이미지:\s*(썸네일|데이터카드)\]$/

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
    const img = trimmed.match(IMAGE_LINE)
    if (img) {
      blocks.push({ t: 'image', kind: img[1] === '썸네일' ? 'thumb' : 'data' })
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
      const marker = ordered ? ol : ul
      const items: string[] = []
      // 항목 사이 빈 줄은 리스트를 끊지 않는다 — 바로 다음 비어있지 않은 줄도 같은 종류의
      // 리스트 항목이면 "항목 사이 여백"으로 보고 계속 이어 붙인다. 안 그러면 <ol>이 항목마다
      // 새로 열려서(매번 1부터 다시 셈) 네이버에 "1. 1. 1. 1."로 붙는 버그가 있었다(2026-09-21).
      while (i < lines.length) {
        const t = lines[i].trim()
        if (marker.test(t)) {
          items.push(t.replace(marker, ''))
          i++
          continue
        }
        if (t === '') {
          let j = i + 1
          while (j < lines.length && lines[j].trim() === '') j++
          if (j < lines.length && marker.test(lines[j].trim())) {
            i = j
            continue
          }
        }
        break
      }
      blocks.push({ t: ordered ? 'ol' : 'ul', items })
      continue
    }
    // 문단 — 빈 줄 전까지 이어진 텍스트 줄들
    const ps: string[] = []
    while (i < lines.length && lines[i].trim() !== '') {
      const t = lines[i].trim()
      if (/^#{2,3}\s+/.test(t) || t.startsWith('|') || t.startsWith('>') || IMAGE_LINE.test(t))
        break
      ps.push(t)
      i++
    }
    blocks.push({ t: 'p', lines: ps })
  }
  return blocks
}

// 🔍 결론부터 섹션의 문단·인용을 인용 블록 하나로 합친다. 제목은 소제목 그대로 박스 밖 (스펙 §3.2).
// 섹션 중간의 이미지 자리표시자는 인용 박스를 가르지 않게 박스 뒤로 옮긴다(생성 스펙 v0.8 한 문단 한 문장 + v0.7 데이터카드 위치).
function wrapConclusion(blocks: Block[]): Block[] {
  const res: Block[] = []
  const held: Block[] = []
  let inConclusion = false
  for (const b of blocks) {
    if (inConclusion && b.t === 'image') {
      held.push(b)
      continue
    }
    if (inConclusion && (b.t === 'p' || b.t === 'quote')) {
      const last = res[res.length - 1]
      // 문단 경계는 빈 줄('')로 남긴다 — 렌더링에서 <br><br>이 돼 박스 안 문장이 벽처럼 붙지 않는다(2026-09-29).
      if (last?.t === 'quote') last.lines.push('', ...b.lines)
      else res.push({ t: 'quote', lines: [...b.lines] })
      continue
    }
    res.push(...held.splice(0))
    if (b.t === 'h') inConclusion = b.text.includes('결론부터')
    res.push(b)
  }
  res.push(...held)
  return res
}

// ** 강조 → <b>. 텍스트는 먼저 escape 된 상태로 들어온다. 소제목용 — 상한을 세지 않는다.
function bold(s: string): string {
  return s.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
}

export function renderToHtml(article: string, preset: Preset = info): string {
  const blocks = wrapConclusion(parseBlocks(clean(article)))
  const out: string[] = []
  let boldLeft = MAX_BOLD_PER_SECTION
  let quotes = 0
  // 직전에 낸 본문 블록 종류 — 소제목은 건너뛴다(소제목만 사이에 있어도 인용 "연속"으로 본다).
  let lastBody: Block['t'] | undefined

  // 본문용 — 섹션 볼드 상한을 넘은 ** 는 마커만 벗긴다.
  const fmt = (s: string) =>
    esc(s).replace(/\*\*(.+?)\*\*/g, (_, t: string) =>
      boldLeft-- > 0 ? `<b>${t}</b>` : t,
    )
  const para = (lines: string[]) =>
    `<p style="${preset.para.wrap}"><span style="${preset.para.text}">${fmt(lines.join('\n')).replace(/\n/g, '<br>')}</span></p>`

  for (const [i, b] of blocks.entries()) {
    // 블록 사이 실제 간격 — 새 섹션(헤딩) 앞은 두 줄 사이에 구분선, 헤딩 바로 다음(그 섹션 첫 문단)은 0,
    // 그 외 문단·문단 사이는 한 줄. 맨 앞은 없음.
    const prev = blocks[i - 1]
    if (i > 0) {
      if (b.t === 'h') out.push(SPACER + '\n<hr>\n' + SPACER)
      else if (prev?.t !== 'h') out.push(SPACER)
    }

    if (b.t === 'h') {
      boldLeft = MAX_BOLD_PER_SECTION
      out.push(
        `<p style="${preset.heading.wrap}"><span style="${preset.heading.text}">${bold(esc(b.text))}</span></p>`,
      )
      continue
    }
    const kind = lastBody
    lastBody = b.t
    if (b.t === 'image') {
      const label = b.kind === 'thumb' ? '대표 이미지(썸네일)' : '데이터 카드 이미지'
      out.push(
        `<p style="margin:0"><span style="font-size:16px;font-weight:700;color:${preset.accent};background-color:${preset.imageBg};padding:14px 16px;border:2px dashed ${preset.accent};border-radius:8px;display:inline-block;width:100%;box-sizing:border-box;text-align:center;line-height:1.6">📷 여기에 ${label}를 붙여넣으세요</span></p>`,
      )
      continue
    }
    if (b.t === 'quote') {
      if (quotes >= MAX_QUOTES || kind === 'quote') {
        // 상한 초과·연속 인용은 일반 문단으로 강등
        lastBody = 'p'
        out.push(para(b.lines))
        continue
      }
      quotes++
      out.push(
        `<p style="${preset.quote.wrap}"><span style="${preset.quote.text}">${b.lines
          .map((l) => fmt(l))
          .join('<br>')}</span></p>`,
      )
      continue
    }
    if (b.t === 'ul' || b.t === 'ol') {
      const tag = b.t
      // 항목 사이 여백은 margin이 아니라 padding으로 — margin은 <p>/<h*>처럼 네이버가 무시할 걸로
      // 보고(실측 §서식 스펙), 이미 <td>에서 살아남는 걸 확인한 padding으로 안전하게 간격을 낸다.
      out.push(
        `<${tag}>${b.items
          .map(
            (it) =>
              `<li style="padding-bottom:8px"><span style="${preset.para.text}">${fmt(it)}</span></li>`,
          )
          .join('')}</${tag}>`,
      )
      continue
    }
    if (b.t === 'table') {
      const [head, ...body] = b.rows
      const th = head
        .map((c) => `<th style="${preset.table.th}">${fmt(c)}</th>`)
        .join('')
      const rows = body
        .map(
          (r) =>
            `<tr>${r
              .map((c) => `<td style="${preset.table.td}">${fmt(c)}</td>`)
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
    out.push(para(b.lines))
  }
  return out.join('\n')
}

// 클립보드 text/plain 용 — 마크다운 마커·근거 태그·메모 줄 제거한 평문.
export function renderToPlain(article: string): string {
  return clean(article)
    .replace(/^#{2,3}\s+/gm, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/^>\s?/gm, '')
    .trim()
}
