// 카드 1장 + [PNG 저장]·[이미지 복사] 버튼. html2canvas로 캡처(카드 이미지 스펙 §3.5).
import { useRef, useState, type ReactNode } from 'react'
import { copyPng, savePng } from './pngExport.ts'

export function CardExport({ children, filename }: { children: ReactNode; filename: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [msg, setMsg] = useState('')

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
      <div ref={ref}>{children}</div>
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
