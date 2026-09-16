// 카드 1장 + [PNG 저장]·[이미지 복사] 버튼. html2canvas로 캡처(카드 이미지 스펙 §3.5).
// scale — 화면에 작게 보여줄 때만(저장 원고 열람 2b). transform은 레이아웃 크기를 안 바꿔서
// PNG 캡처(ref 대상의 offsetWidth/Height)엔 영향 없다 — zoom과 달리 안전하다.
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
          scale !== 1 ? { width: 760 * scale, height: frameHeight, overflow: 'hidden' } : undefined
        }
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
    </div>
  )
}
