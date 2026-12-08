import type { Rng } from '../../domain/rng'

export const BOOM_MIN_MS = 3000
export const BOOM_MAX_MS = 12000
/** 숫자가 1 오르는 데 걸리는 시간(초당 10) */
export const STEP_MS = 100
/** 점수를 보여 준 뒤 알림 카드까지 */
export const SHOW_MS = 800

/** 시작부터 터질 때까지의 시간(3~12초) */
export function boomDelay(rng: Rng): number {
  return BOOM_MIN_MS + Math.floor(rng() * (BOOM_MAX_MS - BOOM_MIN_MS))
}

/** 시작 후 elapsedMs가 지난 순간의 숫자 */
export function scoreAt(elapsedMs: number): number {
  return Math.max(0, Math.floor(elapsedMs / STEP_MS))
}

export interface NerveResult {
  loser: number
  /** 최저 점수인 사람들(2명 이상이면 동점) */
  lowest: number[]
}

/** 점수가 가장 낮은 사람. 동점이면 그중 rng로 한 명. */
export function judgeNerve(scores: number[], rng: Rng): NerveResult {
  const min = Math.min(...scores)
  const lowest = scores.flatMap((s, i) => (s === min ? [i] : []))
  return { loser: lowest[Math.min(lowest.length - 1, Math.floor(rng() * lowest.length))], lowest }
}
