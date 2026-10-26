// evergreen.ts self-check (순수 함수 pickCandidates·gradeOf + 검색수·도메인 파싱). 실행: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { gradeOf, pickCandidates, VOLUME_MAX, VOLUME_MIN } from "./evergreen.ts";
import { adVolume } from "../_shared/naver.ts";
import { AI_BANNED_HOSTS, BLOCKED_HOSTS, hostMatches } from "../_shared/hosts.ts";

const kw = (keyword: string, volume: number) => ({ keyword, volume });

test("pickCandidates — 검색수 구간 밖은 빼고 큰 순으로", () => {
  const out = pickCandidates(
    [kw("국산참기름", 10870), kw("저당케찹", 870), kw("케첩유통기한", 0), kw("마요네즈유통기한", 4100), kw("끝값", VOLUME_MIN)],
    [],
  );
  assert.deepEqual(out.map((o) => o.keyword), ["마요네즈유통기한", "저당케찹", "끝값"]);
  assert.ok(VOLUME_MAX < 10870);
});

test("pickCandidates — 이미 쓴 키워드는 공백 무시하고 서로 포함이면 제외", () => {
  const out = pickCandidates(
    [kw("그릭요거트", 3000), kw("마요네즈유통기한", 3000), kw("저당소스", 2000)],
    ["그릭 요거트 vs 일반 요거트", "마요네즈 유통기한"],
  );
  assert.deepEqual(out.map((o) => o.keyword), ["저당소스"]);
});

test("pickCandidates — 빈 발행 키워드가 전부를 지우지 않는다", () => {
  assert.equal(pickCandidates([kw("저당소스", 2000)], ["", " "]).length, 1);
});

test("gradeOf — 경쟁 구간 그대로 A/B/C", () => {
  assert.equal(gradeOf(100), "A");
  assert.equal(gradeOf(3000), "B");
  assert.equal(gradeOf(90000), "C");
});

test("adVolume — '< 10'은 0, 숫자는 그대로", () => {
  assert.equal(adVolume("< 10"), 0);
  assert.equal(adVolume(1370), 1370);
});

test("hostMatches — 하위 도메인 포함, 잘못된 URL은 차단", () => {
  assert.equal(hostMatches("https://m.blog.naver.com/x", BLOCKED_HOSTS), true);
  assert.equal(hostMatches("https://www.hani.co.kr/arti/1", AI_BANNED_HOSTS), true);
  assert.equal(hostMatches("https://www.donga.com/news/1", [...AI_BANNED_HOSTS, ...BLOCKED_HOSTS]), false);
  assert.equal(hostMatches("not a url", BLOCKED_HOSTS), true);
});
