import type { Rng } from '../../domain/rng'

// 20칸은 연타만으로 술래가 한 번 돌아보기 전에 끝났다(2.3초에 18칸).
// 40칸이면 초당 8번 눌러도 5초라 돌아보기를 두세 번은 넘겨야 한다.
export const GOAL = 40
export const BACK = 3
export const LIMIT_MS = 60000
/** 돌아보기 직전 예고 시간(뒤돌아 있는 시간의 마지막 구간) */
export const WARN_MS = 300
export const AWAY_MIN_MS = 1200
export const AWAY_MAX_MS = 3000
export const LOOK_MIN_MS = 800
export const LOOK_MAX_MS = 1500

/** 술래가 뒤돌아 있는 시간(예고 포함) */
export function awayMs(rng: Rng): number {
  return AWAY_MIN_MS + Math.floor(rng() * (AWAY_MAX_MS - AWAY_MIN_MS))
}

/** 술래가 돌아보고 있는 시간 */
export function lookMs(rng: Rng): number {
  return LOOK_MIN_MS + Math.floor(rng() * (LOOK_MAX_MS - LOOK_MIN_MS))
}

/** 한 번 눌렀을 때의 새 위치: 뒤돌아 있으면 +1, 돌아봤으면 -3 */
export function step(pos: number, looking: boolean): number {
  return looking ? Math.max(0, pos - BACK) : Math.min(GOAL, pos + 1)
}

/** 아직 도착하지 못한 사람들 */
export function remaining(positions: number[]): number[] {
  return positions.flatMap((p, i) => (p < GOAL ? [i] : []))
}

export interface TimeoutResult {
  loser: number
  /** 가장 뒤에 있는 사람들(2명 이상이면 동점) */
  last: number[]
}

/** 시간이 다 됐을 때: 도착하지 못한 사람 중 가장 뒤에 있는 사람. 동점이면 그중 rng로 한 명. */
export function judgeTimeout(positions: number[], rng: Rng): TimeoutResult {
  const left = remaining(positions)
  const min = Math.min(...left.map((i) => positions[i]))
  const last = left.filter((i) => positions[i] === min)
  return { loser: last[Math.min(last.length - 1, Math.floor(rng() * last.length))], last }
}
