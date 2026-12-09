import type { Rng } from '../../domain/rng'

export const LIMIT_START_MS = 1600
export const LIMIT_STEP_MS = 150
/** 보고 누르는 데 드는 시간(약 0.4초)에 가깝게 내려, 판이 끝없이 이어지지 않게 한다 */
export const LIMIT_MIN_MS = 450
export const WALK_MIN_MS = 1500
export const WALK_MAX_MS = 4000
/** 원 밖을 한 바퀴 도는 데 걸리는 기준 시간 */
export const LAP_MS = 2200

const TAU = Math.PI * 2

/** round번째 판(0부터)에서 수건을 잡아야 하는 제한 시간 */
export function limitFor(round: number): number {
  return Math.max(LIMIT_MIN_MS, LIMIT_START_MS - LIMIT_STEP_MS * Math.max(0, round))
}

/** 수건이 놓이기 전까지 도는 시간: 1.5~4초 */
export function walkMs(rng: Rng): number {
  return WALK_MIN_MS + rng() * (WALK_MAX_MS - WALK_MIN_MS)
}

export function pickTarget(players: number, rng: Rng): number {
  return Math.min(players - 1, Math.floor(rng() * players))
}

/** i번째 자리의 방향(라디안). 0번이 맨 위, 시계 방향으로 놓는다 */
export function seatAngle(i: number, players: number): number {
  return -Math.PI / 2 + (TAU * i) / players
}

/**
 * from 방향에서 출발해 ms 동안 돌아 target 자리 뒤에서 멈추려면 얼마나 돌아야 하는지(라디안, 시계 방향).
 * 도는 빠르기가 기준(LAP_MS에 한 바퀴)과 가장 비슷해지도록 바퀴 수를 정한다.
 */
export function planWalk(from: number, target: number, players: number, ms: number): number {
  const delta = (((seatAngle(target, players) - from) % TAU) + TAU) % TAU
  const ideal = (ms / LAP_MS) * TAU
  const turns = Math.max(0, Math.round((ideal - delta) / TAU))
  const total = delta + turns * TAU
  // 거의 움직이지 않고 멈추는 일이 없게 한다
  return total < TAU / 4 ? total + TAU : total
}

export interface Round {
  target: number
  walk: number
  from: number
  total: number
}

/** 한 판의 계획: 누구 뒤에, 얼마나 돌고 나서 놓을지 */
export function planRound(players: number, from: number, rng: Rng): Round {
  const target = pickTarget(players, rng)
  const walk = walkMs(rng)
  return { target, walk, from, total: planWalk(from, target, players, walk) }
}

/** 판이 시작되고 elapsed ms가 지났을 때 도는 친구의 방향 */
export function runnerAngle(round: Round, elapsed: number): number {
  const f = Math.min(1, Math.max(0, elapsed / round.walk))
  return round.from + round.total * f
}

export type PressResult = 'pass' | 'foul'

/** 수건이 놓인 사람이 누르면 통과, 그 밖에는 모두 반칙 */
export function judgePress(index: number, towelOn: boolean, target: number): PressResult {
  return towelOn && index === target ? 'pass' : 'foul'
}
