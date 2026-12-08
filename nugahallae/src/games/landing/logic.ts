import type { Piece } from '../../domain/pieces'

/** 시작 높이(바닥 0) */
export const TOP = 100
/** 아래로 당기는 가속도(높이/초²) */
export const GRAVITY = 14
/** 분사할 때 위로 미는 가속도 */
export const THRUST = 32
/** 분사할 수 있는 시간(초) */
export const FUEL_SEC = 3
/** 한 사람의 최대 시간(초) */
export const MAX_SEC = 20
/** 시작할 때의 내려가는 속도 */
export const START_V = 6

export interface Lander {
  /** 바닥에서의 높이 0~TOP */
  y: number
  /** 내려가는 속도(아래가 +) */
  v: number
  /** 남은 연료(초) */
  fuel: number
  /** 지난 시간(초) */
  t: number
  landed: boolean
  /** 바닥에 닿은 순간의 속도(소수 1자리). 닿기 전에는 0 */
  impact: number
}

export interface LandingRecord {
  piece: Piece
  speed: number
}

const round1 = (n: number) => Math.round(n * 10) / 10

export function initialLander(): Lander {
  return { y: TOP, v: START_V, fuel: FUEL_SEC, t: 0, landed: false, impact: 0 }
}

/**
 * 물리 한 스텝(dt초). 가속도가 일정한 구간이라 등가속도 식으로 정확히 계산한다.
 * 연료가 스텝 도중에 떨어지면 그 시점에서 둘로 나눠 계산한다.
 */
export function stepLander(s: Lander, thrusting: boolean, dt: number): Lander {
  if (s.landed || !(dt > 0)) return s
  const burning = thrusting && s.fuel > 0
  if (burning && s.fuel < dt) {
    const mid = stepLander(s, true, s.fuel)
    return stepLander({ ...mid, fuel: 0 }, false, dt - s.fuel)
  }
  const a = GRAVITY - (burning ? THRUST : 0)
  let v = s.v + a * dt
  let y = s.y - s.v * dt - (a * dt * dt) / 2
  const fuel = burning ? Math.max(0, s.fuel - dt) : s.fuel
  const t = s.t + dt
  if (y <= 0) {
    const impact = round1(Math.sqrt(Math.max(0, s.v * s.v + 2 * a * s.y)))
    return { y: 0, v: 0, fuel, t, landed: true, impact }
  }
  if (y >= TOP) {
    // 화면 위로 나가지 않게 막는다
    y = TOP
    if (v < 0) v = 0
  }
  if (t >= MAX_SEC) {
    // 시간이 다 되면 그대로 떨어진 것으로 친다
    const impact = round1(Math.sqrt(v * v + 2 * GRAVITY * y))
    return { y: 0, v: 0, fuel, t, landed: true, impact }
  }
  return { y, v, fuel, t, landed: false, impact: 0 }
}

export function recordText(r: LandingRecord): string {
  return `속도 ${r.speed.toFixed(1)}`
}

export function whyText(r: LandingRecord): string {
  return `속도 ${r.speed.toFixed(1)}, 가장 세게 닿음`
}
