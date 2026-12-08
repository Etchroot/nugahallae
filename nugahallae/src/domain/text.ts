/**
 * 문장 단위로 나눈다: 마침표·느낌표·물음표(연속 포함) 뒤에 공백이 오면 거기서 끊는다.
 * 소수점(1.5초)이나 닫는 괄호 앞의 마침표처럼 뒤에 공백이 없는 곳은 끊지 않는다.
 */
export function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?。])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
}
