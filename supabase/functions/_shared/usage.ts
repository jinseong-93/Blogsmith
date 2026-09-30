// Claude 호출 사용량 로그 — Supabase 함수 로그에서 event:"usage"로 걸러 함수·호출별 토큰을 집계한다(토큰 절감 측정용).
export function logUsage(fn: string, msg: { model: string; usage: unknown }): void {
  console.log(JSON.stringify({ event: "usage", fn, model: msg.model, usage: msg.usage }));
}
