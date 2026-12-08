import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

/** 무대 크기(가상 단위). 화면에서는 비율로 그린다 */
export const FIELD_W = 300
export const FIELD_H = 170
/** 땅 높이(위에서부터) */
export const GROUND_Y = 140
/** 내 동물이 서 있는 가로 위치(중심) */
export const PLAYER_X = 60
/** 판정에 쓰는 내 동물 폭(그림보다 좁게) */
export const PLAYER_W = 16
export const OBSTACLE_W = 12
export const OBSTACLE_H = 28
export const JUMP_MS = 500
export const JUMP_HEIGHT = 72
export const OBSTACLES = 30
const FIRST_MS = 1500
const GAP_START_MS = 950
const GAP_SHRINK_MS = 10
const GAP_SPREAD_MS = 400
/** 처음 속도(단위/ms)와 가속도 */
const SPEED_START = 0.18
const ACCEL = 0.000006

export interface JumpRecord {
  piece: Piece
  n: number
}

/** 장애물이 내 자리에 도착하는 시각들(ms). 간격은 점점 줄지만 한 번 뛰고 내려올 시간은 남는다 */
export function makeArrivals(rng: Rng): number[] {
  const out: number[] = []
  let t = FIRST_MS
  for (let i = 0; i < OBSTACLES; i++) {
    out.push(Math.round(t))
    t += GAP_START_MS - GAP_SHRINK_MS * i + rng() * GAP_SPREAD_MS
  }
  return out
}

/** 시작부터 그 시각까지 땅이 흘러간 거리. 점점 빨라진다 */
export function distanceAt(elapsedMs: number): number {
  return SPEED_START * elapsedMs + (ACCEL * elapsedMs * elapsedMs) / 2
}

/** 그 시각의 장애물 가로 위치(중심) */
export function obstacleX(arrival: number, elapsedMs: number): number {
  return PLAYER_X + distanceAt(arrival) - distanceAt(elapsedMs)
}

/** 뛴 뒤 지난 시간 → 땅에서 뜬 높이(포물선). 뛰는 중이 아니면 0 */
export function jumpHeight(sinceJumpMs: number | null): number {
  if (sinceJumpMs === null || sinceJumpMs <= 0 || sinceJumpMs >= JUMP_MS) return 0
  const u = sinceJumpMs / JUMP_MS
  return 4 * JUMP_HEIGHT * u * (1 - u)
}

const REACH = (PLAYER_W + OBSTACLE_W) / 2

/** 장애물과 부딪혔는지: 가로로 겹쳐 있는데 장애물보다 낮게 떠 있다 */
export function hits(obstacleCenterX: number, height: number): boolean {
  return Math.abs(obstacleCenterX - PLAYER_X) < REACH && height < OBSTACLE_H
}

/** 내 뒤로 완전히 지나간 장애물 수 */
export function clearedCount(arrivals: number[], elapsedMs: number): number {
  return arrivals.filter((a) => obstacleX(a, elapsedMs) <= PLAYER_X - REACH).length
}

export function anyHit(arrivals: number[], elapsedMs: number, height: number): boolean {
  return arrivals.some((a) => hits(obstacleX(a, elapsedMs), height))
}

/** 지금 화면에 보이는 장애물들 */
export function visibleObstacles(arrivals: number[], elapsedMs: number): { i: number; x: number }[] {
  const out: { i: number; x: number }[] = []
  arrivals.forEach((a, i) => {
    const x = obstacleX(a, elapsedMs)
    if (x > -OBSTACLE_W && x < FIELD_W + OBSTACLE_W) out.push({ i, x })
  })
  return out
}

export function recordText(r: JumpRecord): string {
  return r.n >= OBSTACLES ? `${r.n}개 (모두 넘음)` : `${r.n}개`
}

export function whyText(r: JumpRecord): string {
  return `${r.n}개로 가장 적게 넘음`
}
