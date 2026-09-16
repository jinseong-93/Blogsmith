// 클립보드 레이어 — 규칙 엔진이 만든 서식 HTML을 네이버 에디터가 읽도록 클립보드에 얹는다.
// 설계문서 부록: 네이버 커스텀 MIME 불필요. 표준 text/html + text/plain 이면 서식째로 붙는다.

// 버튼용 — 표준 Clipboard API. text/html 을 같이 넣어야 네이버가 서식을 살린다.
export async function copyFormatted(html: string, plain: string): Promise<void> {
  const item = new ClipboardItem({
    'text/html': new Blob([html], { type: 'text/html' }),
    'text/plain': new Blob([plain], { type: 'text/plain' }),
  })
  await navigator.clipboard.write([item])
}

// 제목만 복사 — 네이버 제목 입력칸에 붙여넣을 때. 서식 없는 순수 텍스트.
export async function copyText(text: string): Promise<void> {
  await navigator.clipboard.writeText(text)
}

// 미리보기 요소에서 드래그 + Ctrl+C 로 복사할 때도 서식이 딸려가게 copy 이벤트를 가로챈다.
// 반환값은 해제 함수(useEffect cleanup 용).
export function attachCopyHandler(
  el: HTMLElement,
  html: string,
  plain: string,
): () => void {
  const onCopy = (e: ClipboardEvent) => {
    if (!e.clipboardData) return
    e.preventDefault()
    e.clipboardData.setData('text/html', html)
    e.clipboardData.setData('text/plain', plain)
  }
  el.addEventListener('copy', onCopy)
  return () => el.removeEventListener('copy', onCopy)
}
