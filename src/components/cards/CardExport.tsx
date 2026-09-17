// 카드 1장 + [PNG 저장]·[이미지 복사] 버튼. html2canvas로 캡처(카드 이미지 스펙 §3.5).
// scale — 화면에 작게 보여줄 때만(1이면 축소 없음). transform은 레이아웃 크기를 안 바꿔서
// PNG 캡처(ref 대상의 offsetWidth/Height)엔 영향 없다 — zoom과 달리 안전하다.
// 축소 중(scale!==1)엔 클릭하면 라이트박스로 원본 크기를 보여준다(2026-09-17) — 저장·복사는
// 라이트박스 유무와 상관없이 항상 ref(원본 DOM)를 기준으로 하므로 축소 표시와 무관하게 원본 그대로 나간다.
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
  const ref = useRef<HTMLDivElement>(null)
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
      <div
        style={
          scale !== 1
            ? { width: 760 * scale, height: frameHeight, overflow: 'hidden', cursor: 'zoom-in' }
            : undefined
        }
        onClick={scale !== 1 ? () => setEnlarged(true) : undefined}
      >
        <div
          ref={ref}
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
