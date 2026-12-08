import type { Piece } from '../../domain/pieces'

export const DURATION_MS = 5000
/** 중심에서 이만큼 안쪽은 각도가 크게 튀므로 세지 않는다(px) */
export const DEAD_ZONE_MIN_PX = 12
/** 손잡이 원 반지름 대비 안쪽 무시 구역 비율 */
export const DEAD_ZONE_RATIO = 0.25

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

/** 이전 각도에서 다음 각도로 움직였을 때의 누적 각도. 방향과 상관없이 쌓인다 */
export function addTurn(totalDeg: number, prevDeg: number, nextDeg: number): number {
  return totalDeg + Math.abs(normDelta(nextDeg - prevDeg))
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
