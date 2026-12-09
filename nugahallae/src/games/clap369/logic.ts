export const MAX_NUMBER = 99
/** 차례 전환 직후 이 시간 동안은 입력을 무시한다(이전 사람의 연타 방지) */
export const SWITCH_IGNORE_MS = 150

/** n의 각 자리 중 3·6·9의 개수 = 필요한 짝 수 */
export function clapCount(n: number): number {
  return String(Math.abs(Math.trunc(n)))
    .split('')
    .filter((d) => d === '3' || d === '6' || d === '9').length
}

/**
 * 숫자를 본 뒤 누를 때까지의 제한 시간.
 * 2.5초에서 시작해 숫자마다 0.05초씩 줄고 27부터 1.2초: 준비 버튼 없이 이어지므로 처음부터 박자가 빠르고, 30대에서 승부가 난다.
 */
export function limitMs(n: number): number {
  return Math.max(1200, 2500 - 50 * (n - 1))
}

export function nextNumber(n: number): number {
  return n >= MAX_NUMBER ? 1 : n + 1
}

export type TapAction = 'skip' | 'clap'
export type TapResult = 'pass' | 'wrong' | 'continue'

export const WHY_LATE = '시간 초과'

/** 틀린 누름의 이유(결과 화면에 그대로 나온다) */
export function wrongWhy(n: number, action: TapAction): string {
  if (action === 'skip') return '넘기면 안 되는 숫자'
  return clapCount(n) === 0 ? '짝이 아닌 숫자' : '짝을 더 침'
}

/** claps: 지금까지 이 숫자에서 누른 짝 수(이번 탭 제외) */
export function judgeTap(n: number, claps: number, action: TapAction): TapResult {
  const k = clapCount(n)
  if (action === 'skip') return k === 0 ? 'pass' : 'wrong'
  if (k === 0) return 'wrong'
  const total = claps + 1
  if (total > k) return 'wrong'
  return total === k ? 'pass' : 'continue'
}
