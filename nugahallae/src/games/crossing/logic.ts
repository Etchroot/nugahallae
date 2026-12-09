import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

export const LANE_COUNT = 5
/** 줄 번호: 0 = 출발선, 1~5 = 차선, 6 = 도착 */
export const GOAL_ROW = LANE_COUNT + 1
export const ROW_COUNT = GOAL_ROW + 1
export const LIMIT_MS = 30000
/** 내 동물의 가로 위치(가운데)와 너비. 길 너비가 1 */
export const PLAYER_X = 0.5
export const PLAYER_W = 0.1
/** 살짝 스친 것은 봐준다 */
export const GRACE = 0.012
/** 시간 안에 못 건넌 한 칸이 기록에 더하는 시간 */
export const ROW_PENALTY_MS = 1000

export interface Lane {
  /** 1초에 움직이는 거리(길 너비 대비). 음수면 왼쪽으로 */
  speed: number
  /** 차 앞머리에서 다음 차 앞머리까지 */
  period: number
  carW: number
  /** 시작할 때 첫 차의 위치 */
  offset: number
}

export interface CrossingRecord {
  piece: Piece
  /** 건너는 데 걸린 시간. 못 건넜으면 LIMIT_MS */
  ms: number
  /** 도착까지 남은 칸 */
  left: number
}

/** 차선 5개의 속도·간격 */
export function makeLanes(rng: Rng): Lane[] {
  return Array.from({ length: LANE_COUNT }, (_, i) => {
    const carW = 0.16 + rng() * 0.06
    const period = 0.58 + rng() * 0.22
    const speed = (0.22 + rng() * 0.2) * (i % 2 === 0 ? 1 : -1)
    return { speed, period, carW, offset: rng() * period }
  })
}

/**
 * 사람마다 쓸 길. 속도·간격·차 길이는 모두 같고(난이도 같음) 차가 출발하는 위치만 새로 뽑는다.
 * 앞사람을 보고 "시작하고 몇 박자 뒤에 가면 된다"를 외워도 쓸 수 없다.
 */
export function makeLaneSets(people: number, rng: Rng): Lane[][] {
  const base = makeLanes(rng)
  return Array.from({ length: people }, (_, p) =>
    p === 0 ? base : base.map((l) => ({ ...l, offset: rng() * l.period })),
  )
}

/** 시작 후 ms에 길 위에 걸쳐 있는 차들의 왼쪽 끝 위치 */
export function carsAt(lane: Lane, ms: number): number[] {
  const raw = lane.offset + (lane.speed * ms) / 1000
  const base = ((raw % lane.period) + lane.period) % lane.period
  const xs: number[] = []
  for (let x = base - lane.period; x < 1; x += lane.period) {
    if (x + lane.carW > 0) xs.push(x)
  }
  return xs
}

/** 그 차선에 서 있으면 차에 닿는지 */
export function hitsCar(lane: Lane, ms: number): boolean {
  const lo = PLAYER_X - PLAYER_W / 2 + GRACE
  const hi = PLAYER_X + PLAYER_W / 2 - GRACE
  return carsAt(lane, ms).some((x) => x < hi && x + lane.carW > lo)
}

/** row에 서 있을 때 차에 닿는지(출발선·도착은 안전) */
export function hitAtRow(lanes: Lane[], row: number, ms: number): boolean {
  if (row < 1 || row > LANE_COUNT) return false
  return hitsCar(lanes[row - 1], ms)
}

export function makeRecord(piece: Piece, ms: number, row: number): CrossingRecord {
  if (row < GOAL_ROW) return { piece, ms: LIMIT_MS, left: GOAL_ROW - Math.max(0, row) }
  return { piece, ms: Math.min(LIMIT_MS, Math.round(ms)), left: 0 }
}

/** 클수록 나쁜 기록 */
export function scoreOf(r: CrossingRecord): number {
  return r.ms + r.left * ROW_PENALTY_MS
}

export function secText(ms: number): string {
  return `${(ms / 1000).toFixed(2)}초`
}

export function recordText(r: CrossingRecord): string {
  return r.left > 0 ? `30초 (${r.left}칸 남음)` : secText(r.ms)
}

export function whyText(r: CrossingRecord): string {
  return r.left > 0 ? `끝까지 못 건넘` : `${secText(r.ms)}로 가장 오래 걸림`
}
