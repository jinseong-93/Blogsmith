// AI 사무실 — 작성 화면의 실제 진행 상태를 파이프라인 단계별 "직원" 책상으로 보여주는 페이지(백엔드 변경 없음).

import { officeDesks, type OfficeInput, type Status } from '../office.ts'

const STATUS_LABEL: Record<Status, string> = { idle: '대기', working: '작업 중', done: '완료', error: '실패' }

export function Office({ input, onWrite }: { input: OfficeInput; onWrite: () => void }) {
  const desks = officeDesks(input)
  const busy = desks.some((d) => d.status === 'working')
  return (
    <main className="office">
      <header className="office-head">
        <h1>AI 사무실</h1>
        <p>
          작성 화면에서 실제로 돌고 있는 작업을 단계별 직원으로 보여줍니다. 추천·생성을 시작하고 이 페이지로 오면
          진행 상황이 그대로 보입니다.
        </p>
        <div className="office-meta">
          <span>오늘의 안건 · {input.keyword.trim() || '아직 없음'}</span>
          <span>이번 세션 비용 · ${input.spent.toFixed(3)}</span>
          <span className={busy ? 'office-live on' : 'office-live'}>{busy ? '근무 중' : '조용함'}</span>
        </div>
      </header>
      <ol className="office-floor">
        {desks.map((d) => (
          <li key={d.id} className={`desk desk-${d.status}`}>
            <div className="desk-art" aria-hidden="true">
              <div className="desk-monitor">
                <i />
                <i />
                <i />
              </div>
              <div className="desk-person">
                <span className="desk-headshape" />
                <span className="desk-body" />
              </div>
              <div className="desk-table" />
            </div>
            <div className="desk-bubble">{d.say}</div>
            <div className="desk-name">
              <strong>{d.role}</strong>
              <span className={`desk-badge badge-${d.status}`}>{STATUS_LABEL[d.status]}</span>
            </div>
            <div className="desk-who">{d.who}</div>
          </li>
        ))}
      </ol>
      <button className="ghost office-go" onClick={onWrite}>
        작성 화면으로
      </button>
    </main>
  )
}
