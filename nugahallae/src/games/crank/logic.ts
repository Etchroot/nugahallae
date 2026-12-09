import type { Piece } from '../../domain/pieces'

export const DURATION_MS = 5000
/** 중심에서 이만큼 안쪽은 각도가 크게 튀므로 세지 않는다(px) */
export const DEAD_ZONE_MIN_PX = 12
/** 손잡이 원 반지름 대비 안쪽 무시 구역 비율. 가운데 가까이에서 작게 문질러 각도를 버는 것을 막으려고 손잡이 쪽 절반만 센다 */
export const DEAD_ZONE_RATIO = 0.5

export interface CrankRecord {
  piece: Piece
  /** 감은 바퀴 수(소수 1자리) */
  turns: number
}

/** 중심에서 본 점의 각도(도). 오른쪽이 0, 시계 방향으로 커진다 */
export function angleOf(cx: number, cy: number, x: number, y: number): number {
  return (Math.atan2(y - cy, x - cx) * 180) / Math.PI
}

/** 각도 차를 -180 이상 180 미만으로 맞춘다 */
export function normDelta(deg: number): number {
  return ((((deg + 180) % 360) + 360) % 360) - 180
}

/** 돌린 상태: 지금 위치(방향이 있는 누적 각도)와 양쪽으로 가장 멀리 간 곳 */
export interface Spin {
  pos: number
  hi: number
  lo: number
}

export const SPIN_ZERO: Spin = { pos: 0, hi: 0, lo: 0 }

/** 이전 각도에서 다음 각도로 움직인 만큼 위치를 옮긴다 */
export function stepSpin(s: Spin, prevDeg: number, nextDeg: number): Spin {
  const pos = s.pos + normDelta(nextDeg - prevDeg)
  return { pos, hi: Math.max(s.hi, pos), lo: Math.min(s.lo, pos) }
}

/**
 * 감은 각도 = 한쪽으로 가장 멀리 돌린 만큼.
 * 되돌아간 구간은 더해지지 않으므로 좌우로 흔들기만 해서는 쌓이지 않는다.
 */
export function spunDeg(s: Spin): number {
  return Math.max(s.hi, -s.lo)
}

export function deadZoneRadius(dialRadiusPx: number): number {
  return Math.max(DEAD_ZONE_MIN_PX, dialRadiusPx * DEAD_ZONE_RATIO)
}

export function inDeadZone(cx: number, cy: number, x: number, y: number, radiusPx: number): boolean {
  return Math.hypot(x - cx, y - cy) < radiusPx
}

/** 누적 각도 → 바퀴 수(소수 1자리, 버림) */
export function turnsOf(totalDeg: number): number {
  return Math.floor(totalDeg / 36 + 1e-9) / 10
}

export function recordText(r: CrankRecord): string {
  return `${r.turns.toFixed(1)}바퀴`
}

export function whyText(r: CrankRecord): string {
  return `${r.turns.toFixed(1)}바퀴로 가장 적게 감음`
}
