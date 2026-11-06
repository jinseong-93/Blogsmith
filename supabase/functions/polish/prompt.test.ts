// polish/prompt.ts self-check — 응답 해석(개수 불일치면 전부 버림).
import test from "node:test";
import assert from "node:assert/strict";
import { buildUser, parsePolished } from "./prompt.ts";

test("buildUser — 번호 붙여 한 줄씩", () => {
  assert.equal(buildUser(["가.", "나."]), "1. 가.\n2. 나.");
});

test("parsePolished — 앞뒤 말이 붙어도 배열만, 개수가 다르면 null", () => {
  assert.deepEqual(parsePolished('결과\n["가요. 나요.", "다요."]', 2), ["가요. 나요.", "다요."]);
  assert.equal(parsePolished('["가요."]', 2), null);
  assert.equal(parsePolished("없음", 1), null);
  assert.deepEqual(parsePolished('["가요.", 3]', 2), ["가요.", ""]);
});
