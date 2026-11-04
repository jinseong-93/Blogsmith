// AI 사무실 — 작성 화면의 실제 진행 상태를 아기자기한 픽셀 사무실로 그리는 페이지·미니 창. 단계가 끝나면 직원이 서류를 들고 다음 책상까지 걸어간다.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  CHAR_W,
  DESK_W,
  deskSpot,
  officeDesks,
  route,
  type Desk,
  type OfficeInput,
  type Point,
  type Status,
} from '../office.ts'

const STATUS_LABEL: Record<Status, string> = { idle: '대기', working: '작업 중', done: '완료', error: '실패' }
const W = 320
const H = 220
const SPEED = 70 // 걷는 속도(SVG 단위/초)
const PAUSE_MS = 500 // 서류 건네는 동안 멈춤
const INK = '#2b2421' // 외곽선

// --- 픽셀 맵: 문자열 한 칸 = 1px. 가로로 이어진 같은 색은 rect 하나로 합친다. '.'은 투명.
function Pix({ rows, pal, x = 0, y = 0 }: { rows: string[]; pal: Record<string, string>; x?: number; y?: number }) {
  const out: ReactNode[] = []
  rows.forEach((row, r) => {
    let c = 0
    while (c < row.length) {
      const ch = row[c]
      let e = c
      while (e < row.length && row[e] === ch) e++
      if (ch !== '.' && pal[ch]) out.push(<rect key={`${r}-${c}`} x={x + c} y={y + r} width={e - c} height="1" fill={pal[ch]} />)
      c = e
    }
  })
  return <>{out}</>
}

// 캐릭터 14×18 — 머리·얼굴(눈·볼터치)·옷(명암)·손. 다리는 걷기 애니메이션 때문에 따로.
const BODY = [
  '....OOOOOO....',
  '...OHHHHHHO...',
  '..OHHHHHHHHO..',
  '..OHHSSSSHHO..',
  '..OHSSSSSSSO..',
  '..OSSESSESSO..',
  '..OSBSSSSBSO..',
  '...OSSSSSSO...',
  '....OOSSOO....',
  '...OTTWWTTO...',
  '..OTTTTTTTtO..',
  '.OTTTTTTTTTtO.',
  '.OTTTTTTTTTtO.',
  '.OSOTTTTTTOSO.',
]
const LEG_L = ['OPPP', 'OPPO', 'OPPO', 'OKKO']
const LEG_R = ['PPPO', 'OPPO', 'OPPO', 'OKKO']

type Look = { hair: string; shirt: string; shade: string; extra: 'glasses' | 'bob' | 'cap' | 'bun' | 'phones' | 'long'; acc?: string }
// 역할별 머리 모양·옷 — 한눈에 구분되게.
const LOOK: Record<string, Look> = {
  researcher: { hair: '#3b2a1e', shirt: '#d08b34', shade: '#a86a22', extra: 'glasses' },
  collector: { hair: '#6b3e22', shirt: '#5f9474', shade: '#47745a', extra: 'bob' },
  copywriter: { hair: '#2b2421', shirt: '#d9785b', shade: '#b35a40', extra: 'cap', acc: '#3f5f8f' },
  writer: { hair: '#4a2f22', shirt: '#5a82b4', shade: '#41648f', extra: 'bun' },
  editor: { hair: '#2b2421', shirt: '#8a6bb8', shade: '#6a4f94', extra: 'phones', acc: '#2b2421' },
  archivist: { hair: '#b07a45', shirt: '#3f9a92', shade: '#2e7770', extra: 'long' },
}

function Extra({ look }: { look: Look }) {
  const h = look.hair
  switch (look.extra) {
    case 'glasses':
      return (
        <>
          <rect x="4" y="5" width="3" height="1" fill={INK} />
          <rect x="7" y="5" width="3" height="1" fill={INK} />
        </>
      )
    case 'bob':
      return (
        <>
          <rect x="2" y="3" width="2" height="5" fill={h} />
          <rect x="10" y="3" width="2" height="5" fill={h} />
          <rect x="1" y="3" width="1" height="5" fill={INK} />
          <rect x="12" y="3" width="1" height="5" fill={INK} />
        </>
      )
    case 'cap':
      return (
        <>
          <rect x="3" y="1" width="8" height="2" fill={look.acc} />
          <rect x="2" y="3" width="11" height="1" fill={look.acc} />
          <rect x="11" y="3" width="2" height="1" fill={INK} />
        </>
      )
    case 'bun':
      return (
        <>
          <rect x="5" y="-3" width="4" height="3" fill={INK} />
          <rect x="6" y="-2" width="2" height="2" fill={h} />
        </>
      )
    case 'phones':
      return (
        <>
          <rect x="2" y="0" width="10" height="1" fill={look.acc} />
          <rect x="1" y="3" width="2" height="4" fill={look.acc} />
          <rect x="11" y="3" width="2" height="4" fill={look.acc} />
          <rect x="1" y="4" width="1" height="2" fill="#e05a4f" />
        </>
      )
    case 'long':
      return (
        <>
          <rect x="2" y="4" width="2" height="7" fill={h} />
          <rect x="10" y="4" width="2" height="7" fill={h} />
          <rect x="1" y="4" width="1" height="7" fill={INK} />
          <rect x="12" y="4" width="1" height="7" fill={INK} />
        </>
      )
  }
}

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

type Walker = { pos: Point; dur: number; carrying: boolean; walking: boolean }

// 직원별 현재 위치 — 평소엔 자기 자리, 서류 전달 중엔 경유지를 하나씩 지나간다.
function useWalkers(desks: Desk[]) {
  const [walkers, setWalkers] = useState<Record<string, Walker>>(() =>
    Object.fromEntries(desks.map((d, i) => [d.id, { pos: deskSpot(i).seat, dur: 0, carrying: false, walking: false }])),
  )
  const prev = useRef<Record<string, Status>>(Object.fromEntries(desks.map((d) => [d.id, d.status])))
  const timers = useRef<number[]>([])

  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  const statusKey = desks.map((d) => d.status).join()
  useEffect(() => {
    desks.forEach((d, i) => {
      const was = prev.current[d.id]
      prev.current[d.id] = d.status
      if (was === 'done' || d.status !== 'done' || reducedMotion()) return
      // 완료 순간에만 — 책상 옆으로 나와 통로로 다음 책상(마지막은 서류함)까지 갔다가 같은 길로 복귀.
      const seat = deskSpot(i).seat
      const go = route(i)
      const back = [...go.slice(0, -1).reverse(), seat]
      walk(d.id, seat, go, true, () => walk(d.id, go[go.length - 1], back, false, () => {}))
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusKey])

  // 경유지를 하나씩 — 구간 거리에 비례한 시간만큼 CSS transition으로 이동.
  function walk(id: string, from: Point, points: Point[], carrying: boolean, done: () => void) {
    let at = from
    let t = 0
    points.forEach((p, k) => {
      const dur = Math.hypot(p.x - at.x, p.y - at.y) / SPEED
      timers.current.push(
        window.setTimeout(() => setWalkers((w) => ({ ...w, [id]: { pos: p, dur, carrying, walking: true } })), t),
      )
      t += dur * 1000
      at = p
      if (k === points.length - 1) {
        timers.current.push(
          window.setTimeout(() => {
            setWalkers((w) => ({ ...w, [id]: { ...w[id], walking: false } }))
            timers.current.push(window.setTimeout(done, carrying ? PAUSE_MS : 0))
          }, t),
        )
      }
    })
  }

  return walkers
}

// 머리 위 픽셀 말풍선 — 작업 중이면 점 세 개가 차례로 깜빡, 실패면 빨간 "!".
function Bubble({ status }: { status: Status }) {
  const err = status === 'error'
  const line = err ? '#c0392b' : INK
  return (
    <g className="px-bubble">
      <rect x="-1" y="-13" width="16" height="10" fill={line} />
      <rect x="0" y="-12" width="14" height="8" fill="#fffdf7" />
      <rect x="3" y="-3" width="3" height="1" fill={line} />
      <rect x="4" y="-2" width="1" height="1" fill={line} />
      <rect x="4" y="-4" width="1" height="1" fill="#fffdf7" />
      {err ? (
        <>
          <rect x="6" y="-11" width="2" height="4" fill={line} />
          <rect x="6" y="-6" width="2" height="1" fill={line} />
        </>
      ) : (
        <g className="px-dots">
          <rect x="2" y="-9" width="2" height="2" fill={INK} />
          <rect x="6" y="-9" width="2" height="2" fill={INK} />
          <rect x="10" y="-9" width="2" height="2" fill={INK} />
        </g>
      )}
    </g>
  )
}

// 캐릭터 — 앉아 있으면 하체는 책상에 가려진다(책상을 나중에 그림). 걷는 중엔 다리가 번갈아 움직이고 그림자가 따라온다.
function Person({ id, w, status }: { id: string; w: Walker; status: Status }) {
  const look = LOOK[id]
  const pal = { O: INK, H: look.hair, S: '#f5d2ab', E: INK, B: '#ec9c8c', T: look.shirt, t: look.shade, W: '#fffdf7', P: '#3d3a4a', K: INK }
  const cls = ['px-person', `px-${status}`, w.walking ? 'px-walking' : ''].join(' ')
  return (
    <g className={cls} style={{ transform: `translate(${w.pos.x}px, ${w.pos.y}px)`, transition: `transform ${w.dur}s linear` }}>
      {w.walking && <rect x="2" y="17" width="10" height="2" fill="#000" opacity="0.15" />}
      <g className="px-bob">
        <g className="px-leg-l">
          <Pix rows={LEG_L} pal={pal} x={3} y={14} />
        </g>
        <g className="px-leg-r">
          <Pix rows={LEG_R} pal={pal} x={7} y={14} />
        </g>
        <Pix rows={BODY} pal={pal} />
        <Extra look={look} />
        {w.carrying && (
          <g>
            <rect x="8" y="9" width="8" height="9" fill={INK} />
            <rect x="9" y="10" width="6" height="7" fill="#fffdf7" />
            <rect x="10" y="12" width="4" height="1" fill="#b68235" />
            <rect x="10" y="14" width="3" height="1" fill="#b68235" />
          </g>
        )}
      </g>
      {!w.walking && (status === 'working' || status === 'error') && <Bubble status={status} />}
    </g>
  )
}

// 의자 등받이 — 캐릭터 뒤에 먼저 그린다.
function Chair({ i }: { i: number }) {
  const { seat } = deskSpot(i)
  return (
    <g>
      <rect x={seat.x - 2} y={seat.y - 3} width={CHAR_W + 4} height="12" fill={INK} />
      <rect x={seat.x - 1} y={seat.y - 2} width={CHAR_W + 2} height="10" fill="#5b5470" />
      <rect x={seat.x} y={seat.y - 1} width={CHAR_W} height="2" fill="#736b8c" />
    </g>
  )
}

// 책상 — 상판(하이라이트)·앞판·다리·그림자, 옆으로 놓인 모니터(뒷면, 작업 중엔 빛)·키보드·머그(작업 중엔 김)·서류.
function DeskArt({ i, d, label }: { i: number; d: Desk; label: boolean }) {
  const { desk } = deskSpot(i)
  const x = desk.x
  const y = desk.y
  const working = d.status === 'working'
  const glow = working ? '#ffd27a' : d.status === 'error' ? '#ff8a7a' : d.status === 'done' ? '#bfe6c4' : null
  return (
    <g>
      <rect x={x + 1} y={y + 17} width={DESK_W} height="3" fill="#000" opacity="0.12" />
      <rect x={x + 2} y={y + 14} width="3" height="4" fill="#6e4b2c" />
      <rect x={x + DESK_W - 5} y={y + 14} width="3" height="4" fill="#6e4b2c" />
      <rect x={x - 1} y={y - 1} width={DESK_W + 2} height="17" fill={INK} />
      <rect x={x} y={y} width={DESK_W} height="9" fill="#c99257" />
      <rect x={x} y={y} width={DESK_W} height="1" fill="#deac72" />
      <rect x={x} y={y + 9} width={DESK_W} height="6" fill="#9c6a3d" />
      <rect x={x + 20} y={y + 11} width="8" height="2" fill="#7a5130" />
      {/* 키보드 */}
      <rect x={x + 17} y={y + 3} width="14" height="4" fill={INK} />
      <rect x={x + 18} y={y + 4} width="12" height="2" fill="#ece6da" />
      {/* 모니터(뒷면) — 얼굴을 안 가리게 오른쪽 */}
      {glow && <rect className={working ? 'px-glow' : ''} x={x + 31} y={y - 14} width="16" height="13" fill={glow} opacity="0.55" />}
      <rect x={x + 32} y={y - 12} width="14" height="11" fill={INK} />
      <rect x={x + 33} y={y - 11} width="12" height="9" fill="#7c8190" />
      <rect x={x + 33} y={y - 11} width="12" height="1" fill="#9aa0ae" />
      <rect x={x + 37} y={y - 1} width="4" height="3" fill={INK} />
      {/* 머그·서류 */}
      <rect x={x + 4} y={y + 1} width="6" height="6" fill={INK} />
      <rect x={x + 5} y={y + 2} width="4" height="4" fill="#fffdf7" />
      <rect x={x + 5} y={y + 2} width="4" height="1" fill="#6b3e22" />
      {working && (
        <g className="px-steam">
          <rect x={x + 6} y={y - 3} width="1" height="2" fill="#ffffff" opacity="0.8" />
          <rect x={x + 8} y={y - 5} width="1" height="2" fill="#ffffff" opacity="0.8" />
        </g>
      )}
      <rect x={x + 11} y={y + 2} width="5" height="6" fill="#fffdf7" />
      <rect x={x + 12} y={y + 4} width="3" height="1" fill="#b9b2a6" />
      {label && (
        <text x={x + DESK_W / 2} y={y + 27} className="px-label" textAnchor="middle">
          {d.role}
        </text>
      )}
    </g>
  )
}

// 방 — 벽지·징두리·창문·책장·액자·화이트보드·시계, 나무 마루·햇살·러그, 커피 카운터·정수기·화분·서류함.
function Room({ label }: { label: boolean }) {
  const out: ReactNode[] = []
  // 마루 — 7px 판자, 줄마다 이음매 위치를 엇갈리게
  for (let r = 0, y = 33; y < H; r++, y += 7) {
    out.push(<rect key={`f${r}`} x="0" y={y} width={W} height="7" fill={r % 2 ? '#cfa77a' : '#d6b086'} />)
    out.push(<rect key={`fs${r}`} x="0" y={y} width={W} height="1" fill="#b98f62" />)
    for (let x = r % 2 ? 24 : 0; x < W; x += 48) out.push(<rect key={`fv${r}-${x}`} x={x} y={y} width="1" height="7" fill="#b98f62" />)
  }
  // 벽지 줄무늬
  for (let x = 0; x < W; x += 10) out.push(<rect key={`w${x}`} x={x} y="0" width="5" height="22" fill="#e6d8bd" />)
  return (
    <g>
      <rect x="0" y="0" width={W} height={H} fill="#d6b086" />
      {out}
      <rect x="0" y="0" width={W} height="22" fill="#efe3cb" opacity="0.6" />
      {/* 징두리 판자·걸레받이 */}
      <rect x="0" y="22" width={W} height="9" fill="#b98c5c" />
      <rect x="0" y="22" width={W} height="1" fill="#8f6538" />
      {Array.from({ length: 16 }, (_, k) => (
        <rect key={`wp${k}`} x={k * 20 + 9} y="23" width="1" height="8" fill="#a37a4c" />
      ))}
      <rect x="0" y="31" width={W} height="2" fill="#6e4b2c" />
      {/* 햇살 */}
      {[60, 134, 238].map((x) => (
        <polygon key={`sun${x}`} points={`${x},33 ${x + 34},33 ${x + 60},90 ${x + 26},90`} fill="#fff6d8" opacity="0.18" />
      ))}
      {/* 러그 — 위 줄 이름표와 안 겹치게 통로 아래쪽으로 */}
      <g transform="translate(0 5)">
        <rect x="96" y="82" width="128" height="30" fill={INK} />
        <rect x="97" y="83" width="126" height="28" fill="#b5584a" />
        <rect x="100" y="86" width="120" height="22" fill="#c96b5a" />
        <rect x="103" y="89" width="114" height="16" fill="#b5584a" />
        {[0, 1, 2, 3, 4, 5].map((k) => (
          <rect key={`rg${k}`} x={110 + k * 18} y="95" width="6" height="4" fill="#e3a27f" />
        ))}
      </g>
      {/* 책장 */}
      <rect x="5" y="1" width="34" height="32" fill={INK} />
      <rect x="6" y="2" width="32" height="30" fill="#8a5a33" />
      {[3, 13, 23].map((sy, k) => (
        <g key={`sh${sy}`}>
          {['#c0392b', '#3f6fb0', '#e0a23a', '#5f9474', '#8a6bb8', '#d9785b'].map((c, b) => (
            <rect key={c} x={8 + b * 5 + (k % 2)} y={sy + (b % 2)} width="4" height={8 - (b % 2)} fill={c} />
          ))}
          <rect x="6" y={sy + 8} width="32" height="2" fill="#6e4b2c" />
        </g>
      ))}
      {/* 창문 */}
      {[58, 132, 236].map((x) => (
        <g key={`win${x}`}>
          <rect x={x - 1} y="3" width="38" height="18" fill={INK} />
          <rect x={x} y="4" width="36" height="16" fill="#a9d6e5" />
          <rect x={x + 3} y="6" width="2" height="6" fill="#e6f5fa" />
          <rect x={x + 6} y="6" width="1" height="3" fill="#e6f5fa" />
          <rect x={x + 22} y="7" width="2" height="5" fill="#e6f5fa" />
          <rect x={x + 17} y="4" width="2" height="16" fill="#8f6538" />
          <rect x={x} y="11" width="36" height="1" fill="#8f6538" />
          <rect x={x - 3} y="20" width="42" height="2" fill="#e8d3a6" />
        </g>
      ))}
      {/* 액자 */}
      <rect x="103" y="6" width="18" height="13" fill={INK} />
      <rect x="104" y="7" width="16" height="11" fill="#c99257" />
      <rect x="106" y="9" width="12" height="7" fill="#bfe3ee" />
      <rect x="106" y="13" width="12" height="3" fill="#78a872" />
      <rect x="113" y="10" width="2" height="2" fill="#f5c542" />
      {/* 화이트보드 */}
      <rect x="179" y="4" width="48" height="17" fill={INK} />
      <rect x="180" y="5" width="46" height="15" fill="#fbfaf6" />
      <rect x="183" y="8" width="18" height="1" fill="#3f6fb0" />
      <rect x="183" y="11" width="26" height="1" fill="#c0392b" />
      <rect x="183" y="14" width="14" height="1" fill="#3f6fb0" />
      <rect x="212" y="8" width="10" height="8" fill="#f5d76e" />
      <rect x="180" y="20" width="46" height="1" fill="#9aa0a8" />
      {/* 시계 */}
      <rect x="282" y="5" width="14" height="14" fill={INK} />
      <rect x="283" y="6" width="12" height="12" fill="#fffdf7" />
      <rect x="288" y="8" width="1" height="5" fill={INK} />
      <rect x="289" y="12" width="4" height="1" fill={INK} />
      {/* 화분(오른쪽 위) */}
      <Plant x={298} y={36} />
      {/* 커피 카운터 */}
      <rect x="5" y="171" width="42" height="26" fill={INK} />
      <rect x="6" y="172" width="40" height="5" fill="#c99257" />
      <rect x="6" y="177" width="40" height="19" fill="#9c6a3d" />
      <rect x="25" y="179" width="1" height="16" fill="#6e4b2c" />
      <rect x="20" y="185" width="3" height="1" fill="#e8d3a6" />
      <rect x="28" y="185" width="3" height="1" fill="#e8d3a6" />
      <rect x="9" y="157" width="14" height="16" fill={INK} />
      <rect x="10" y="158" width="12" height="14" fill="#4a4743" />
      <rect x="12" y="160" width="8" height="4" fill="#2b2421" />
      <rect x="19" y="166" width="2" height="1" fill="#e05a4f" />
      <rect x="13" y="167" width="5" height="4" fill="#fffdf7" />
      <rect x="30" y="167" width="5" height="5" fill="#fffdf7" />
      <rect x="37" y="168" width="5" height="4" fill="#d9785b" />
      {/* 정수기 */}
      <rect x="121" y="159" width="14" height="37" fill={INK} />
      <rect x="123" y="160" width="10" height="11" fill="#9fd3ec" />
      <rect x="124" y="161" width="3" height="6" fill="#d9f0fa" />
      <rect x="122" y="171" width="12" height="24" fill="#e9e6df" />
      <rect x="125" y="177" width="2" height="2" fill="#3f6fb0" />
      <rect x="129" y="177" width="2" height="2" fill="#c0392b" />
      {/* 큰 화분 */}
      <Plant x={170} y={168} big />
      {/* 서류함 */}
      <rect x="291" y="147" width="24" height="50" fill={INK} />
      <rect x="292" y="148" width="22" height="48" fill="#8c919a" />
      {[0, 1, 2].map((k) => (
        <g key={`dr${k}`}>
          <rect x="294" y={150 + k * 15} width="18" height="13" fill="#a2a7b0" />
          <rect x="300" y={155 + k * 15} width="6" height="2" fill={INK} />
        </g>
      ))}
      <rect x="292" y="196" width="22" height="2" fill="#000" opacity="0.15" />
      {label && (
        <>
          <text x="26" y="206" className="px-label" textAnchor="middle">
            커피
          </text>
          <text x="303" y="206" className="px-label" textAnchor="middle">
            서류함
          </text>
        </>
      )}
    </g>
  )
}

function Plant({ x, y, big = false }: { x: number; y: number; big?: boolean }) {
  const s = big ? 1.4 : 1
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="1" y="11" width="12" height="10" fill={INK} />
      <rect x="2" y="12" width="10" height="8" fill="#c0683f" />
      <rect x="2" y="12" width="10" height="2" fill="#d98457" />
      <rect x="0" y="2" width="14" height="10" fill="#3f7a46" />
      <rect x="2" y="0" width="5" height="6" fill="#5fa266" />
      <rect x="7" y="-2" width="5" height="7" fill="#4c8f55" />
      <rect x="3" y="5" width="8" height="5" fill="#6db874" />
    </g>
  )
}

// 사무실 장면 — 사무실 페이지와 작성 화면 미니 창이 같이 쓴다. compact(미니 창)면 글자 이름표를 숨긴다(6px대라 못 읽음).
// 그리는 순서: 방 → 의자 → 사람 → 책상(앉은 사람 하체를 가림).
function OfficeScene({ desks, compact = false }: { desks: Desk[]; compact?: boolean }) {
  const walkers = useWalkers(desks)
  return (
    <div className={compact ? 'office-scene office-scene-compact' : 'office-scene'}>
      <svg viewBox={`0 0 ${W} ${H}`} shapeRendering="crispEdges" role="img" aria-label="AI 사무실 장면">
        <Room label={!compact} />
        {desks.map((d, i) => (
          <Chair key={d.id} i={i} />
        ))}
        {desks.map((d) => (
          <Person key={d.id} id={d.id} w={walkers[d.id]} status={d.status} />
        ))}
        {desks.map((d, i) => (
          <DeskArt key={d.id} i={i} d={d} label={!compact} />
        ))}
      </svg>
    </div>
  )
}

export function Office({ input, onWrite }: { input: OfficeInput; onWrite: () => void }) {
  const desks = officeDesks(input)
  const busy = desks.some((d) => d.status === 'working')
  return (
    <main className="office">
      <header className="office-head">
        <h1>AI 사무실</h1>
        <p>
          작성 화면에서 실제로 돌고 있는 작업을 직원들의 사무실로 보여줍니다. 한 단계가 끝나면 그 직원이 결과 서류를 들고
          다음 직원에게 건네러 갑니다.
        </p>
        <div className="office-meta">
          <span>오늘의 안건 · {input.keyword.trim() || '아직 없음'}</span>
          <span>이번 세션 비용 · ${input.spent.toFixed(3)}</span>
          <span className={busy ? 'office-live on' : 'office-live'}>{busy ? '근무 중' : '조용함'}</span>
        </div>
      </header>

      <OfficeScene desks={desks} />

      <ol className="office-roster">
        {desks.map((d) => (
          <li key={d.id}>
            <span className="roster-dot" style={{ background: LOOK[d.id].shirt }} />
            <strong>{d.role}</strong>
            <span className={`desk-badge badge-${d.status}`}>{STATUS_LABEL[d.status]}</span>
            <span className="roster-say">{d.say}</span>
            <span className="roster-who">{d.who}</span>
          </li>
        ))}
      </ol>

      <button className="ghost office-go" onClick={onWrite}>
        작성 화면으로
      </button>
    </main>
  )
}

const MINI_KEY = 'blogsmith.miniOffice.open'

// 처음 상태 — 기억한 값, 없으면 넓은 화면은 펼침·모바일은 접힘. 저장소가 막혀 있어도 동작한다.
function initialOpen(): boolean {
  try {
    const v = localStorage.getItem(MINI_KEY)
    if (v !== null) return v === '1'
  } catch {
    // 개인 정보 보호 모드 등 — 기본값으로
  }
  return !window.matchMedia?.('(max-width: 560px)').matches
}

// 미니 창 한 줄 상태 — 작업 중 > 실패 > 마지막으로 끝난 직원 > 대기 안내 순.
function miniLine(desks: Desk[]): string {
  const d =
    desks.find((x) => x.status === 'working') ??
    desks.find((x) => x.status === 'error') ??
    [...desks].reverse().find((x) => x.status === 'done')
  return d ? `${d.role} · ${d.say}` : '추천이나 생성을 시작하면 직원들이 일해요'
}

// 작성 화면 오른쪽 아래에 떠 있는 작은 사무실 — 짧은 작업(추천·제목·참고 찾기)도 화면을 안 옮기고 보이게.
export function MiniOffice({ input, onOpen }: { input: OfficeInput; onOpen: () => void }) {
  const [open, setOpen] = useState(initialOpen)
  const desks = officeDesks(input)
  const busy = desks.some((d) => d.status === 'working')
  function toggle() {
    setOpen((o) => {
      try {
        localStorage.setItem(MINI_KEY, o ? '0' : '1')
      } catch {
        // 저장 못 해도 이번 화면에선 동작
      }
      return !o
    })
  }
  return (
    <>
      {/* 창 높이만큼 페이지 끝을 늘려, 스크롤하면 맨 아래 내용(생성 버튼·원고 판)도 창에 안 가린다 */}
      <div className={open ? 'mini-spacer open' : 'mini-spacer'} aria-hidden="true" />
      <aside className={open ? 'mini-office open' : 'mini-office'} aria-label="AI 사무실 미니 창">
        <div className="mini-head">
          <span className={busy ? 'office-live on' : 'office-live'} />
          <strong>AI 사무실</strong>
          <button className="mini-btn" onClick={onOpen}>
            크게 보기
          </button>
          <button className="mini-btn" onClick={toggle} aria-expanded={open}>
            {open ? '접기' : '펴기'}
          </button>
        </div>
        {open && <OfficeScene desks={desks} compact />}
        <p className="mini-line">{miniLine(desks)}</p>
      </aside>
    </>
  )
}
