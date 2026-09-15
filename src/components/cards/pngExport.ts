// 카드 DOM → PNG 저장·클립보드 이미지 복사 (html2canvas, 카드 이미지 스펙 §3.5).
import html2canvas from 'html2canvas'

async function toCanvas(el: HTMLElement): Promise<HTMLCanvasElement> {
  return html2canvas(el, { scale: 2, backgroundColor: '#ffffff' })
}

export async function savePng(el: HTMLElement, filename: string): Promise<void> {
  const canvas = await toCanvas(el)
  const a = document.createElement('a')
  a.href = canvas.toDataURL('image/png')
  a.download = filename
  a.click()
}

export async function copyPng(el: HTMLElement): Promise<void> {
  const canvas = await toCanvas(el)
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('이미지 생성 실패')
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
}
