import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

/** 무대 크기(그림 좌표 = 화면 px) */
export const STAGE_W = 320
export const STAGE_H = 320
/** 보물은 늘 무대 중심에서 이만큼 떨어져 있다(방향만 사람마다 다르다) */
export const TREASURE_DIST = 112
/** 이 반경 안에서 */
export const FIND_RADIUS = 28
/** 이만큼 머물면 찾은 것 */
export const DWELL_MS = 400
export const LIMIT_MS = 30000
/** 원 크기·진하기가 바닥에 닿는 거리 */
const FAR = 260
const MIN_SIZE = 28
const MAX_SIZE = 132

export interface Point {
  x: number
  y: number
}

export interface TreasureRecord {
  piece: Piece
  /** 처음 손을 댄 때부터 찾을 때까지(ms). 못 찾으면 LIMIT_MS */
  ms: number
  found: boolean
}

export function treasureFor(rng: Rng): Point {
  const a = rng() * Math.PI * 2
  return {
    x: STAGE_W / 2 + TREASURE_DIST * Math.cos(a),
    y: STAGE_H / 2 + TREASURE_DIST * Math.sin(a),
  }
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

/** 가까움 0(멀다)~1(바로 위). 가까이 갈수록 빠르게 커진다 */
export function closeness(dist: number): number {
  const c = 1 - Math.min(1, Math.max(0, dist) / FAR)
  return c * c
}

export function ringSize(dist: number): number {
  return MIN_SIZE + (MAX_SIZE - MIN_SIZE) * closeness(dist)
}

export function ringOpacity(dist: number): number {
  return 0.12 + 0.78 * closeness(dist)
}

export function isOnTreasure(finger: Point, treasure: Point): boolean {
  return distance(finger, treasure) <= FIND_RADIUS
}

/** 무대 밖으로 나간 손가락은 가장자리로 붙인다 */
export function clampPoint(p: Point): Point {
  return { x: Math.min(STAGE_W, Math.max(0, p.x)), y: Math.min(STAGE_H, Math.max(0, p.y)) }
}

/** 화면 좌표 → 무대 좌표. 크기를 알 수 없으면(테스트 환경) 화면 좌표를 그대로 쓴다 */
export function toLocal(
  rect: { left: number; top: number; width: number; height: number } | undefined,
  clientX: number,
  clientY: number,
): Point {
  if (!rect || rect.width <= 0 || rect.height <= 0) return clampPoint({ x: clientX, y: clientY })
  return clampPoint({
    x: ((clientX - rect.left) / rect.width) * STAGE_W,
    y: ((clientY - rect.top) / rect.height) * STAGE_H,
  })
}

export function makeRecord(piece: Piece, elapsedMs: number, found: boolean): TreasureRecord {
  const ms = found ? Math.min(LIMIT_MS, Math.round(elapsedMs / 10) * 10) : LIMIT_MS
  return { piece, ms, found }
}

export function recordText(r: TreasureRecord): string {
  return r.found ? `${(r.ms / 1000).toFixed(2)}초` : '30초 안에 못 찾음'
}

export function whyText(r: TreasureRecord): string {
  return r.found ? `${(r.ms / 1000).toFixed(2)}초로 가장 오래 걸림` : '30초 안에 못 찾음'
}
