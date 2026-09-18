// 카드 1장 + [PNG 저장]·[이미지 복사] 버튼. html2canvas로 캡처(카드 이미지 스펙 §3.5).
// scale — 화면에 작게 보여줄 때만(1이면 축소 없음). 캡처 대상(ref)은 항상 화면 밖에 원본 크기로 —
// 화면 표시용 축소 사본은 따로 렌더링한다(2026-09-18) — html2canvas는 대상 엘리먼트 자신에게 걸린
// transform도 그대로 그려서, 축소 transform이 걸린 노드를 직접 ref로 잡으면 캡처가 그 배율만큼
// 왼쪽 위 구석에 쪼그라들어 나머지가 잘려 보이는 버그가 있었다(ref 노드와 화면 표시 노드를 분리해 해결).
// 축소 중(scale!==1)엔 표시용 사본을 클릭하면 라이트박스로 원본 크기를 보여준다(2026-09-17).
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { copyPng, savePng } from './pngExport.ts'

export function CardExport({
  children,
  filename,
  scale = 1,
}: {
  children: ReactNode
  filename: string
  scale?: number
}) {
  const ref = useRef<HTMLDivElement>(null) // 캡처 전용 — 항상 원본 크기, 화면 밖에 둔다
  const [msg, setMsg] = useState('')
  const [frameHeight, setFrameHeight] = useState<number>()
  const [enlarged, setEnlarged] = useState(false) // 축소 표시 중일 때 클릭하면 원본 크기로 보여주는 라이트박스

  useLayoutEffect(() => {
    if (scale === 1 || !ref.current) return
    setFrameHeight(ref.current.offsetHeight * scale)
  }, [scale, children])

  async function onSave() {
    if (!ref.current) return
    try {
      await savePng(ref.current, filename)
    } catch (e) {
      setMsg(`⚠ 저장 실패 — ${e instanceof Error ? e.message : String(e)}`)
    }
  }

  async function onCopy() {
    if (!ref.current) return
    setMsg('')
    try {
      await copyPng(ref.current)
      setMsg('복사됨 ✓')
      setTimeout(() => setMsg(''), 1500)
    } catch {
      setMsg('⚠ 이미지 복사 실패 — PNG 저장을 쓰세요')
    }
  }

  return (
    <div className="plate" style={{ marginBottom: 20, display: 'inline-block' }}>
      {scale !== 1 && (
        <div ref={ref} style={{ position: 'fixed', top: 0, left: -9999, pointerEvents: 'none' }} aria-hidden>
          {children}
        </div>
      )}
      <div
        style={
          scale !== 1
            ? { width: 760 * scale, height: frameHeight, overflow: 'hidden', cursor: 'zoom-in' }
            : undefined
        }
        onClick={scale !== 1 ? () => setEnlarged(true) : undefined}
      >
        <div
          ref={scale === 1 ? ref : undefined}
          style={scale !== 1 ? { transform: `scale(${scale})`, transformOrigin: 'top left' } : undefined}
        >
          {children}
        </div>
      </div>
      <div className="row" style={{ marginTop: 8 }}>
        <button className="ghost" onClick={onSave}>
          PNG 저장
        </button>
        <button className="ghost" onClick={onCopy}>
          이미지 복사
        </button>
        {msg && <span className={msg.startsWith('⚠') ? 'error' : 'ok'}>{msg}</span>}
      </div>
      {enlarged && (
        <div className="modal-backdrop" onClick={() => setEnlarged(false)}>
          <div className="card-lightbox" onClick={(e) => e.stopPropagation()}>
            <button className="lightbox-close" onClick={() => setEnlarged(false)} aria-label="닫기">
              ✕
            </button>
            {children}
          </div>
        </div>
      )}
    </div>
  )
}
