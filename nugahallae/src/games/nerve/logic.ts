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

/**
 * 가장 먼저 뗀 사람과 이 점수 차(0.5초) 안이면 같이 뗀 것으로 본다.
 * 남이 떼는 것을 보고 바로 따라 떼는 데 걸리는 시간이 0.3초 안팎이라,
 * 따라 떼기만 해서는 먼저 뗀 사람보다 유리해지지 않게 한다.
 */
export const TIE_GAP = 5

export interface NerveResult {
  loser: number
  /** 벌칙 후보(2명 이상이면 그중 랜덤) */
  lowest: number[]
  /** 터질 때 누르고 있던 사람이 있어서 그중에서 정했는지 */
  boomed: boolean
}

/**
 * 벌칙자 정하기.
 * - 터질 때 누르고 있던 사람이 있으면 그중 한 명(먼저 뗀 사람은 안전).
 * - 모두 터지기 전에 뗐으면 가장 먼저 뗀 사람. TIE_GAP 안에 따라 뗀 사람도 같은 후보.
 * holding[i]: 터지는 순간 i번 사람이 누르고 있었는지.
 */
export function judgeNerve(scores: number[], holding: boolean[], rng: Rng): NerveResult {
  const held = holding.flatMap((h, i) => (h ? [i] : []))
  const boomed = held.length > 0
  const min = Math.min(...scores)
  const lowest = boomed ? held : scores.flatMap((s, i) => (s <= min + TIE_GAP ? [i] : []))
  return { loser: lowest[Math.min(lowest.length - 1, Math.floor(rng() * lowest.length))], lowest, boomed }
}
