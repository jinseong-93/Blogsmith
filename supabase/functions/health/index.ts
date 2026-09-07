// 배포·기동 확인용 health 엔드포인트
Deno.serve(() => {
  return new Response(
    JSON.stringify({ status: "ok", ts: new Date().toISOString() }),
    { headers: { "Content-Type": "application/json" } },
  );
});
