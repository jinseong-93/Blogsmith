// 출처로 쓰면 안 되는 도메인 — 개인 블로그·카페·위키(베끼기·신뢰도)와 "AI 학습·활용 금지" 언론사(소싱 스펙 §3.1).

// 개인 블로그·카페·지식인·위키 도메인 — 모델이 놓쳐도 코드에서 거른다.
export const BLOCKED_HOSTS = [
  "tistory.com",
  "blog.naver.com",
  "cafe.naver.com",
  "in.naver.com",
  "blog.daum.net",
  "cafe.daum.net",
  "brunch.co.kr",
  "namu.wiki",
  "wikipedia.org",
  "velog.io",
  "medium.com",
  "youtube.com",
  "youtu.be",
];

// 피드에 "AI 학습 및 활용 금지"를 명시한 언론사 — 본문을 LLM에 그대로 먹이는 구조라 출처로 못 쓴다.
export const AI_BANNED_HOSTS = ["hani.co.kr", "yna.co.kr"];

export function hostMatches(url: string, hosts: string[]): boolean {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    return hosts.some((b) => host === b || host.endsWith(`.${b}`));
  } catch {
    return true; // URL이 아니면 차단 쪽으로
  }
}
