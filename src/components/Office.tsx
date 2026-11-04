// AI 사무실 — 작성 화면의 실제 진행 상태를 탑뷰 픽셀 사무실로 그리는 페이지. 단계가 끝나면 직원이 서류를 들고 다음 책상까지 걸어간다.
import { useEffect, useRef, useState } from 'react'
import {
  CABINET,
  deskSpot,
  handoffSpot,
  officeDesks,
  tripPath,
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

// 역할별 옷·머리색 — 사이트 토큰(금·먹색)과 어울리는 톤.
const LOOK: Record<string, { shirt: string; hair: string }> = {
  researcher: { shirt: '#7d5411', hair: '#201f1d' },
  collector: { shirt: '#4f6b5a', hair: '#5a3a22' },
  copywriter: { shirt: '#9b4f3f', hair: '#201f1d' },
  writer: { shirt: '#b68235', hair: '#3b2a1e' },
  editor: { shirt: '#3f5873', hair: '#201f1d' },
  archivist: { shirt: '#6b5b7b', hair: '#8a6a3a' },
}

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

type Walker = { pos: Point; dur: number; carrying: boolean; walking: boolean }

// 직원별 현재 위치 — 평소엔 자기 자리, 서류 전달 중엔 경유지를 하나씩 지나간다.
function useWalkers(desks: Desk[]) {
  const seats = Object.fromEntries(desks.map((d, i) => [d.id, deskSpot(i).seat]))
  const [walkers, setWalkers] = useState<Record<string, Walker>>(() =>
    Object.fromEntries(desks.map((d) => [d.id, { pos: seats[d.id], dur: 0, carrying: false, walking: false }])),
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
      // 완료 순간에만 — 다음 책상으로, 마지막(기록 담당)은 서류함으로.
      const seat = seats[d.id]
      const target = i < desks.length - 1 ? handoffSpot(i + 1) : CABINET
      const go = i < desks.length - 1 ? tripPath(seat, target) : tripPath(seat, target, CABINET.y)
      const back = [...go.slice(0, -1).reverse(), seat]
      walk(d.id, seat, go, true, () => walk(d.id, target, back, false, () => {}))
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

// 픽셀 캐릭터(12×16) — 위에서 본 머리·어깨·팔·다리. 걷는 중엔 다리가 번갈아 움직인다.
function Person({ id, w, status }: { id: string; w: Walker; status: Status }) {
  const look = LOOK[id]
  const cls = ['px-person', `px-${status}`, w.walking ? 'px-walking' : ''].join(' ')
  return (
    <g
      className={cls}
      style={{ transform: `translate(${w.pos.x}px, ${w.pos.y}px)`, transition: `transform ${w.dur}s linear` }}
    >
      <g className="px-bob">
        <rect className="px-leg-l" x="3" y="12" width="2" height="4" fill="#201f1d" />
        <rect className="px-leg-r" x="7" y="12" width="2" height="4" fill="#201f1d" />
        <rect x="1" y="6" width="10" height="7" fill={look.shirt} />
        <rect x="0" y="7" width="1" height="4" fill="#e8c9a0" />
        <rect x="11" y="7" width="1" height="4" fill="#e8c9a0" />
        <rect x="3" y="0" width="6" height="6" fill="#e8c9a0" />
        <rect x="3" y="0" width="6" height="2" fill={look.hair} />
        <rect x="4" y="3" width="1" height="1" fill="#201f1d" />
        <rect x="7" y="3" width="1" height="1" fill="#201f1d" />
        {w.carrying && (
          <g>
            <rect x="8" y="7" width="6" height="7" fill="#fbfaf7" stroke="#201f1d" strokeWidth="0.5" />
            <rect x="9" y="9" width="4" height="0.8" fill="#7d5411" />
            <rect x="9" y="11" width="3" height="0.8" fill="#7d5411" />
          </g>
        )}
      </g>
      {!w.walking && status === 'working' && (
        <g className="px-dots">
          <rect x="1" y="-6" width="2" height="2" fill="#b68235" />
          <rect x="5" y="-6" width="2" height="2" fill="#b68235" />
          <rect x="9" y="-6" width="2" height="2" fill="#b68235" />
        </g>
      )}
      {!w.walking && status === 'error' && (
        <g>
          <rect x="5" y="-9" width="2" height="5" fill="#b3261e" />
          <rect x="5" y="-3" width="2" height="1.5" fill="#b3261e" />
        </g>
      )}
    </g>
  )
}

// 책상 한 개 — 상판·모니터(작업 중이면 화면이 깜빡임)·의자·명패.
function DeskArt({ i, d }: { i: number; d: Desk }) {
  const { desk, seat } = deskSpot(i)
  const screen = d.status === 'working' ? '#e1ad66' : d.status === 'error' ? '#e57368' : d.status === 'done' ? '#9fc2a8' : '#4a4743'
  return (
    <g>
      <rect x={seat.x - 2} y={seat.y + 4} width="16" height="12" rx="2" fill="#8a6a3a" />
      <rect x={desk.x} y={desk.y} width="44" height="14" fill="#a07a48" />
      <rect x={desk.x} y={desk.y + 12} width="44" height="2" fill="#7d5a30" />
      <rect x={desk.x + 15} y={desk.y + 1} width="14" height="9" fill="#201f1d" />
      <rect className={d.status === 'working' ? 'px-screen' : ''} x={desk.x + 16} y={desk.y + 2} width="12" height="6" fill={screen} />
      <rect x={desk.x + 4} y={desk.y + 4} width="7" height="5" fill="#fbfaf7" />
      <rect x={desk.x + 34} y={desk.y + 3} width="4" height="5" fill="#fbfaf7" />
      <text x={desk.x + 22} y={seat.y + 26} className="px-label" textAnchor="middle">
        {d.role}
      </text>
    </g>
  )
}

// 벽·창문·바닥·소품 — 상태와 무관한 배경.
function Room() {
  const tiles = []
  for (let y = 24; y < H; y += 16) {
    for (let x = 0; x < W; x += 16) {
      if ((x / 16 + y / 16) % 2 === 0) tiles.push(<rect key={`${x}-${y}`} x={x} y={y} width="16" height="16" fill="#e4dccd" />)
    }
  }
  return (
    <g>
      <rect x="0" y="24" width={W} height={H - 24} fill="#ebe4d6" />
      {tiles}
      <rect x="0" y="0" width={W} height="24" fill="#d8cdb8" />
      <rect x="0" y="22" width={W} height="2" fill="#b9ab90" />
      {[40, 140, 240].map((x) => (
        <g key={x}>
          <rect x={x} y="4" width="40" height="14" fill="#9fc2d4" />
          <rect x={x + 19} y="4" width="2" height="14" fill="#d8cdb8" />
          <rect x={x} y="10" width="40" height="1" fill="#d8cdb8" />
        </g>
      ))}
      <rect x="296" y="5" width="12" height="12" rx="6" fill="#fbfaf7" />
      <rect x="301.5" y="7" width="1" height="5" fill="#201f1d" />
      <rect x="302" y="11" width="4" height="1" fill="#201f1d" />
      {/* 커피머신·정수기 */}
      <rect x="6" y="176" width="16" height="22" fill="#4a4743" />
      <rect x="9" y="180" width="10" height="6" fill="#201f1d" />
      <rect x="11" y="190" width="6" height="5" fill="#fbfaf7" />
      <text x="14" y="208" className="px-label" textAnchor="middle">
        커피
      </text>
      {/* 화분 */}
      {[
        [4, 30],
        [300, 30],
        [150, 190],
      ].map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <rect x={x + 2} y={y + 10} width="10" height="8" fill="#8a5a3a" />
          <rect x={x} y={y} width="14" height="10" fill="#5f8a5a" />
          <rect x={x + 3} y={y - 3} width="8" height="4" fill="#78a872" />
        </g>
      ))}
      {/* 서류함 */}
      <rect x="296" y="176" width="18" height="30" fill="#8a8173" />
      <rect x="296" y="186" width="18" height="1" fill="#5c564c" />
      <rect x="296" y="196" width="18" height="1" fill="#5c564c" />
      <rect x="303" y="180" width="4" height="2" fill="#d8cdb8" />
      <rect x="303" y="190" width="4" height="2" fill="#d8cdb8" />
      <text x="305" y="214" className="px-label" textAnchor="middle">
        서류함
      </text>
    </g>
  )
}

// 사무실 장면(벽·책상·캐릭터·걷기) — 사무실 페이지와 작성 화면 미니 창이 같이 쓴다.
// compact(미니 창)면 SVG 이름표·말풍선을 숨긴다 — 폭 340px에선 글씨가 6px대라 못 읽는다.
function OfficeScene({ desks, compact = false }: { desks: Desk[]; compact?: boolean }) {
  const walkers = useWalkers(desks)
  return (
    <div className={compact ? 'office-scene office-scene-compact' : 'office-scene'}>
      <svg viewBox={`0 0 ${W} ${H}`} shapeRendering="crispEdges" role="img" aria-label="AI 사무실 장면">
        <Room />
        {desks.map((d, i) => (
          <DeskArt key={d.id} i={i} d={d} />
        ))}
        {desks.map((d) => (
          <Person key={d.id} id={d.id} w={walkers[d.id]} status={d.status} />
        ))}
      </svg>
      {!compact &&
        desks.map((d, i) => {
          if (walkers[d.id].walking || (d.status !== 'working' && d.status !== 'error')) return null
          // 책상 윗변 위에 띄운다(머리 위면 책상·모니터를 가린다). 양 끝 열은 안쪽으로 정렬해 장면 밖으로 안 잘리게.
          const { desk } = deskSpot(i)
          const col = i % 3
          const x = col === 0 ? desk.x : col === 2 ? desk.x + 44 : desk.x + 22
          return (
            <div
              key={d.id}
              className={`office-bubble bubble-${d.status} bubble-col-${col}`}
              style={{ left: `${(x / W) * 100}%`, top: `${((desk.y - 2) / H) * 100}%` }}
            >
              {d.say}
            </div>
          )
        })}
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
