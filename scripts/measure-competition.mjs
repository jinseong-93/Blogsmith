// 경쟁 글 수 측정 — 발행 글 키워드의 NAVER 블로그 검색 total을 재서 34일 조회 증가와 나란히 본다(에버그린 등급 기준 재조정용).
// 실행: npm run measure:competition  (.env.local에 NCP_CLIENT_ID·NCP_CLIENT_SECRET 필요 — Supabase 함수와 같은 NAVER API HUB 키)
// 카드 등급(source/evergreen.ts gradeOf)은 붙여 쓴 키워드로 잰 값이라 "붙여씀" 열이 카드와 같은 기준이다.
import { readFileSync } from "node:fs";

const BASE = "https://naverapihub.apigw.ntruss.com";
const FILE = new URL("./competition-keywords.tsv", import.meta.url);
const DELAY_MS = 200; // 연속 호출 간격 — API 호출 한도에 걸리지 않게

const id = process.env.NCP_CLIENT_ID;
const secret = process.env.NCP_CLIENT_SECRET;
if (!id || !secret) {
  console.error(".env.local에 NCP_CLIENT_ID와 NCP_CLIENT_SECRET을 넣어 주세요.");
  process.exit(1);
}

async function blogTotal(query) {
  const res = await fetch(`${BASE}/search/v1/blog?query=${encodeURIComponent(query)}&display=1`, {
    headers: { "X-NCP-APIGW-API-KEY-ID": id, "X-NCP-APIGW-API-KEY": secret },
  });
  if (!res.ok) throw new Error(`blog search ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return (await res.json()).total ?? 0;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const median = (xs) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
};

const rows = readFileSync(FILE, "utf8")
  .split(/\r?\n/)
  .filter((l) => l.trim() && !l.startsWith("#"))
  .map((l) => {
    const [keyword, gain] = l.split("\t");
    return { keyword: keyword.trim(), gain: Number(gain) };
  });

const out = [];
for (const r of rows) {
  try {
    const joined = await blogTotal(r.keyword.replace(/\s+/g, ""));
    await sleep(DELAY_MS);
    const spaced = await blogTotal(r.keyword);
    await sleep(DELAY_MS);
    out.push({ ...r, joined, spaced });
  } catch (e) {
    out.push({ ...r, error: String(e) });
  }
}

console.log("\n키워드\t34일증가\t붙여씀\t띄어씀");
for (const r of out) {
  console.log(r.error ? `${r.keyword}\t${r.gain}\t오류: ${r.error}` : `${r.keyword}\t${r.gain}\t${r.joined}\t${r.spaced}`);
}

const ok = out.filter((r) => !r.error);
const group = (pred) => ok.filter(pred).map((r) => r.joined);
console.log("\n[요약 — 붙여씀 기준 중앙값]");
console.log(`34일 +10 이상: ${median(group((r) => r.gain >= 10))?.toLocaleString() ?? "-"}건`);
console.log(`34일 +1~9:     ${median(group((r) => r.gain >= 1 && r.gain < 10))?.toLocaleString() ?? "-"}건`);
console.log(`34일 0:        ${median(group((r) => r.gain === 0))?.toLocaleString() ?? "-"}건`);
console.log("\n위 결과 전체를 복사해 Claude에게 붙여 주세요.");
