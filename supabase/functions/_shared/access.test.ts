// access.ts self-check (순수 함수만 — getProfile/patchProfile은 실제 fetch라 여기선 안 다룸).
// 실행: npm test (node --test)
import test from "node:test";
import assert from "node:assert/strict";
import { kstDateString, todaysCount } from "./access.ts";

test("kstDateString — UTC 오후는 KST로 이미 다음날", () => {
  // 2026-09-16 15:30 UTC = 2026-09-17 00:30 KST
  assert.equal(kstDateString(new Date("2026-09-16T15:30:00Z")), "2026-09-17");
});

test("kstDateString — UTC 새벽은 KST로 아직 같은 날 낮", () => {
  // 2026-09-16 05:00 UTC = 2026-09-16 14:00 KST
  assert.equal(kstDateString(new Date("2026-09-16T05:00:00Z")), "2026-09-16");
});

test("todaysCount — 프로필 없으면 0", () => {
  assert.equal(todaysCount(undefined, "2026-09-16"), 0);
});

test("todaysCount — 저장된 날짜가 오늘과 다르면 0(날짜 바뀜)", () => {
  assert.equal(
    todaysCount({ can_write: false, search_count: 2, search_date: "2026-09-15" }, "2026-09-16"),
    0,
  );
});

test("todaysCount — 저장된 날짜가 오늘이면 그 값 그대로", () => {
  assert.equal(
    todaysCount({ can_write: false, search_count: 2, search_date: "2026-09-16" }, "2026-09-16"),
    2,
  );
});
