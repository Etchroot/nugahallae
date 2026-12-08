import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

/** 무대 크기(그림 좌표 = 화면 px) */
export const STAGE_W = 320
export const STAGE_H = 320
/** 표적 지름 */
export const TARGET_SIZE = 64
export const TARGET_R = TARGET_SIZE / 2
export const DURATION_MS = 10000
/** 표적 중심이 움직이는 폭(가장자리에서 표적이 잘리지 않는다) */
const AMP_X = STAGE_W / 2 - TARGET_R - 4
const AMP_Y = STAGE_H / 2 - TARGET_R - 4

export interface Point {
  x: number
  y: number
}

/** 사인파 하나: 비중·각속도(rad/s)·시작 위상 */
export interface Wave {
  weight: number
  speed: number
  phase: number
}

export interface Path {
  x: Wave[]
  y: Wave[]
}

export interface Tally {
  /** 지금까지 흐른 시간(ms) */
  total: number
  /** 그중 손가락이 표적 안에 있던 시간(ms) */
  inside: number
}

export interface TrackingRecord {
  piece: Piece
  /** 표적 안에 있던 시간의 비율(%, 소수 1자리) */
  pct: number
}

const between = (rng: Rng, lo: number, hi: number) => lo + rng() * (hi - lo)

function makeAxis(rng: Rng): Wave[] {
  // 느리고 큰 흔들림 + 빠르고 작은 흔들림. 비중의 합은 1이라 폭을 넘지 않는다
  return [
    { weight: 0.62, speed: between(rng, 0.9, 1.4), phase: between(rng, 0, Math.PI * 2) },
    { weight: 0.38, speed: between(rng, 2.0, 2.8), phase: between(rng, 0, Math.PI * 2) },
  ]
}

export function makePath(rng: Rng): Path {
  return { x: makeAxis(rng), y: makeAxis(rng) }
}

const axisAt = (waves: Wave[], tSec: number) =>
  waves.reduce((sum, w) => sum + w.weight * Math.sin(w.speed * tSec + w.phase), 0)

/** 시작 뒤 t(ms)의 표적 중심 */
export function targetAt(path: Path, tMs: number): Point {
  const t = tMs / 1000
  return {
    x: STAGE_W / 2 + AMP_X * axisAt(path.x, t),
    y: STAGE_H / 2 + AMP_Y * axisAt(path.y, t),
  }
}

export function isInside(finger: Point | null, target: Point): boolean {
  if (!finger) return false
  return Math.hypot(finger.x - target.x, finger.y - target.y) <= TARGET_R
}

export const EMPTY_TALLY: Tally = { total: 0, inside: 0 }

/** 직전 갱신 뒤로 흐른 시간 dt(ms)를 더한다. 10초를 넘는 부분은 버린다 */
export function accumulate(tally: Tally, dtMs: number, inside: boolean): Tally {
  const dt = Math.min(Math.max(0, dtMs), DURATION_MS - tally.total)
  return { total: tally.total + dt, inside: tally.inside + (inside ? dt : 0) }
}

export function isOver(tally: Tally): boolean {
  return tally.total >= DURATION_MS
}

export function percentOf(tally: Tally): number {
  if (tally.total <= 0) return 0
  return Math.round((tally.inside / tally.total) * 1000) / 10
}

/** 화면 좌표 → 무대 좌표. 크기를 알 수 없으면(테스트 환경) 화면 좌표를 그대로 쓴다 */
export function toLocal(
  rect: { left: number; top: number; width: number; height: number } | undefined,
  clientX: number,
  clientY: number,
): Point {
  if (!rect || rect.width <= 0 || rect.height <= 0) return { x: clientX, y: clientY }
  return {
    x: ((clientX - rect.left) / rect.width) * STAGE_W,
    y: ((clientY - rect.top) / rect.height) * STAGE_H,
  }
}

export function makeRecord(piece: Piece, tally: Tally): TrackingRecord {
  return { piece, pct: percentOf(tally) }
}

export function recordText(r: TrackingRecord): string {
  return `${r.pct.toFixed(1)}%`
}

export function whyText(r: TrackingRecord): string {
  return `표적 위 시간 ${r.pct.toFixed(1)}%`
}
