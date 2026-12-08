import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

/** 그림 좌표(SVG viewBox). 반원의 중심은 (CX, CY), 0도는 오른쪽 기준선 */
export const VIEW_W = 320
export const VIEW_H = 196
export const CX = 160
export const CY = 172
export const RADIUS = 140
export const ROUNDS = 2
/** 문제마다 바늘이 처음 서 있는 각도 */
export const START_ANGLE = 90
/** 두 문제의 목표는 이만큼 이상 떨어뜨린다 */
const MIN_GAP = 30

const CANDIDATES = Array.from({ length: 31 }, (_, i) => 15 + i * 5)
const pick = (list: number[], rng: Rng) => list[Math.min(list.length - 1, Math.floor(rng() * list.length))]
const round1 = (n: number) => Math.round(n * 10) / 10

export interface AngleRecord {
  piece: Piece
  errs: number[]
  /** 오차 합(도, 소수 1자리) */
  total: number
}

/** 목표 각도 두 개: 15~165도, 5도 단위, 서로 30도 이상 차이 */
export function makeTargets(rng: Rng): number[] {
  const first = pick(CANDIDATES, rng)
  const second = pick(
    CANDIDATES.filter((c) => Math.abs(c - first) >= MIN_GAP),
    rng,
  )
  return [first, second]
}

/** 그림 좌표의 한 점 → 바늘 각도(0~180도, 소수 1자리). 기준선 아래쪽은 가까운 끝으로 붙인다 */
export function angleFromPoint(x: number, y: number): number {
  const dx = x - CX
  const dy = CY - y
  if (dy <= 0) return dx >= 0 ? 0 : 180
  return round1((Math.atan2(dy, dx) * 180) / Math.PI)
}

/** 각도 → 바늘 끝 좌표 */
export function tipOf(angle: number, r = RADIUS): { x: number; y: number } {
  const rad = (angle * Math.PI) / 180
  return { x: CX + r * Math.cos(rad), y: CY - r * Math.sin(rad) }
}

export function errorOf(angle: number, target: number): number {
  return round1(Math.abs(angle - target))
}

/** 화면 좌표 → 그림 좌표. 크기를 알 수 없으면(테스트 환경) 화면 좌표를 그대로 쓴다 */
export function toLocal(
  rect: { left: number; top: number; width: number; height: number } | undefined,
  clientX: number,
  clientY: number,
): { x: number; y: number } {
  if (!rect || rect.width <= 0 || rect.height <= 0) return { x: clientX, y: clientY }
  return {
    x: ((clientX - rect.left) / rect.width) * VIEW_W,
    y: ((clientY - rect.top) / rect.height) * VIEW_H,
  }
}

export function makeRecord(piece: Piece, errs: number[]): AngleRecord {
  return { piece, errs, total: round1(errs.reduce((a, b) => a + b, 0)) }
}

export function recordText(r: AngleRecord): string {
  return `오차 합 ${r.total.toFixed(1)}도`
}

export function whyText(r: AngleRecord): string {
  return `오차 합 ${r.total.toFixed(1)}도, 가장 큼`
}
