// 문장 다듬기 프롬프트·응답 해석 — 긴 문장을 사실·숫자 그대로 짧은 문장 1~3개로 나눈다(작성 화면이 결과를 다시 검사한다).
export const MAX_SENTENCES = 15;
export const MAX_CHARS = 400;

export const SYSTEM = `너는 정보형 블로그 원고의 문장 편집자다. 주어진 문장마다, 뜻과 사실은 그대로 두고 짧은 문장 1~3개로 나눠 다시 쓴다.

[규칙]
- 한 문장은 공백 포함 35~40자 안팎, 45자를 넘기지 않는다.
- 숫자·단위·고유명사·기관명은 한 글자도 바꾸거나 빼거나 더하지 않는다. 쓰인 숫자는 전부 그대로 다시 나와야 한다.
- 새 정보를 더하지 않는다. 문장 경계와 연결 표현만 바꾼다.
- 말투는 원문 그대로(다정한 '~해요'체). 문장 끝은 마침표.
- **굵게** 표시가 있으면 같은 단어에 그대로 남긴다.
- 쉼표로 두 사실을 이은 문장은 두 문장으로 나눈다.
- 나눌 수 없을 만큼 짧으면 원문 그대로 돌려준다.

[맞춤법·자연스러움] (나눈 자리에서 틀리기 쉽다)
- 연결 어미를 종결 어미로 바꿀 때 활용을 맞게 쓴다. 예: 빠르지만 → 빨라요(빨아요 아님), 다르고 → 달라요, 모르면 → 몰라요,
  춥고 → 추워요, 쉽지만 → 쉬워요, 낫고 → 나아요.
- 나눈 문장은 각자 혼자 읽어도 자연스러워야 한다. "이렇게 효과를 내요."처럼 앞 문장을 받는 말만 남은 짧은 꼬리 문장을 만들지 않는다.
  자연스럽게 나눌 자리가 없으면 원문 그대로 돌려준다.
- 띄어쓰기·조사를 원문보다 틀리게 바꾸지 않는다. 돌려주기 전에 맞춤법을 한 번 더 확인한다.

[출력] 다른 말 없이 JSON 문자열 배열 하나. 입력 문장 수와 같은 개수, 같은 순서. 각 원소는 다시 쓴 문장들(1~3문장)을 공백으로 이은 한 문자열.`;

export function buildUser(sentences: string[]): string {
  return sentences.map((s, i) => `${i + 1}. ${s}`).join("\n");
}

// 입력과 개수가 다르면 전부 버린다(순서가 어긋나면 엉뚱한 문장에 끼워 넣게 된다).
export function parsePolished(text: string, count: number): string[] | null {
  const m = text.match(/\[[\s\S]*\]/);
  if (!m) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(m[0]);
  } catch {
    return null;
  }
  if (!Array.isArray(raw) || raw.length !== count) return null;
  return raw.map((x) => (typeof x === "string" ? x : ""));
}
