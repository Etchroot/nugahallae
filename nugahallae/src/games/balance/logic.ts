import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

export interface BallState {
  /** 막대 기울기(라디안). 양수면 오른쪽이 내려간다 */
  angle: number
  /** 공 위치. 막대 가운데 0, 양 끝 ±1 */
  x: number
  /** 공 속도(1초에 막대 반 길이의 몇 배) */
  v: number
}

export interface BalanceRecord {
  piece: Piece
  /** 버틴 시간(ms) */
  ms: number
}

export type Input = -1 | 0 | 1

/** 최대 기울기 */
export const MAX_ANGLE = 0.4
/** 버튼을 누르는 동안 기우는 빠르기(라디안/초) */
export const TILT_RATE = 1.1
/** 기울기에 따른 공의 가속 */
export const GRAVITY = 4
/** 구르는 공이 느려지는 정도(1/초) */
export const DAMP = 1
/** 한 사람의 상한. 다 버티면 이 기록. 10명이어도 한 판이 길어지지 않게 20초 */
export const LIMIT_MS = 20000
/** 물리 계산 한 스텝 */
export const STEP_MS = 10
/** 바람이 바뀌는 간격 */
export const WIND_SEG_MS = 1200

export const START: BallState = { angle: 0, x: 0, v: 0 }

/**
 * 바람 일정: 구간마다 막대를 한쪽으로 미는 빠르기(라디안/초). 뒤로 갈수록 세진다.
 * 게임을 시작할 때 한 번 만들어 모두 같은 일정을 쓴다.
 */
export function makeWind(rng: Rng): number[] {
  const n = Math.ceil(LIMIT_MS / WIND_SEG_MS)
  return Array.from({ length: n }, (_, i) => {
    // 끝으로 갈수록 버튼 힘(TILT_RATE 1.1)에 가까워져, 상한까지 버티는 동점이 드물다
    const strength = 0.25 + 0.8 * (i / n)
    const sign = rng() < 0.5 ? -1 : 1
    return sign * strength * (0.5 + 0.5 * Math.min(1, Math.max(0, rng())))
  })
}

export function windAt(wind: number[], ms: number): number {
  if (wind.length === 0) return 0
  return wind[Math.min(wind.length - 1, Math.max(0, Math.floor(ms / WIND_SEG_MS)))]
}

/** 물리 한 스텝. dt는 초 */
export function step(s: BallState, input: Input, wind: number, dt: number): BallState {
  const angle = Math.min(MAX_ANGLE, Math.max(-MAX_ANGLE, s.angle + (input * TILT_RATE + wind) * dt))
  const v = s.v + (GRAVITY * Math.sin(angle) - DAMP * s.v) * dt
  return { angle, x: s.x + v * dt, v }
}

/** 공이 막대 끝을 벗어났는지 */
export function isOff(s: BallState): boolean {
  return Math.abs(s.x) > 1
}

export function recordText(r: BalanceRecord): string {
  return `${(r.ms / 1000).toFixed(2)}초`
}

export function whyText(r: BalanceRecord): string {
  return `${(r.ms / 1000).toFixed(2)}초 만에 떨어뜨림`
}
