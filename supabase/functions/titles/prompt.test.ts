// 제목 추천 프롬프트 self-check. 실행: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { buildTitlesSystem, SYSTEM } from "./prompt.ts";

test("buildTitlesSystem — 에버그린이면 이벤트·브랜드 제외 규칙을 붙이고, 아니면 공통 규칙만", () => {
  assert.equal(buildTitlesSystem(), SYSTEM);
  const ev = buildTitlesSystem(true);
  assert.ok(ev.startsWith(SYSTEM));
  assert.ok(ev.includes("업체·브랜드명은 제목에 넣지 않는다"));
});
