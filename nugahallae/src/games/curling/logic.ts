import type { Piece } from '../../domain/pieces'

/** 길 길이를 1로 본다. 돌은 0에서 출발하고 1을 넘으면 길 밖 */
export const TARGET = 0.8
/** 마찰로 줄어드는 빠르기(길이/초²) */
export const FRICTION = 0.5
/** 처음 속도 상한(길이/초) */
export const V_MAX = 1.2
/**
 * 손가락 빠르기 → 돌의 처음 속도.
 * 0.4에서는 길(약 320px)을 초당 700px로 천천히 밀어야 과녁에 섰고 가볍게 튕기면 모두 길 밖이었다.
 * 0.2로 낮춰 초당 1400px 안팎의 가벼운 밀기가 과녁 근처에 서게 한다.
 */
export const FLICK_GAIN = 0.2
/** 이보다 느리면 민 것으로 치지 않는다(다시 밀기) */
export const V_MIN = 0.15
/** 한 사람이 미는 횟수 */
export const ATTEMPTS = 2
/** 길 밖으로 나간 시도의 기록 */
export const OUT = 100

export interface CurlingRecord {
  piece: Piece
  tries: number[]
  /** 두 번 중 더 좋은 기록: 과녁 중심과의 거리(길 전체를 100칸으로 본 칸 수) */
  best: number
}

/**
 * 손가락을 댄 곳에서 뗀 곳까지 위로 움직인 거리(px)와 걸린 시간(ms) → 돌의 처음 속도.
 * 아래로 밀었거나 거의 움직이지 않았으면 0.
 */
export function flickSpeed(upPx: number, dtMs: number, lanePx: number): number {
  if (lanePx <= 0 || upPx <= 0) return 0
  const up = upPx / lanePx
  if (up < 0.03) return 0
  const v = (up / (Math.max(16, dtMs) / 1000)) * FLICK_GAIN
  return Math.min(V_MAX, v)
}

/** 처음 속도 → 멈추는 위치(마찰만 받는 등감속) */
export function stopDistance(v0: number): number {
  return (v0 * v0) / (2 * FRICTION)
}

export function isOut(v0: number): boolean {
  return stopDistance(v0) > 1
}

/** 미끄러지는 시간: 멈출 때까지, 길 밖으로 나가면 끝 선을 넘을 때까지 */
export function slideMs(v0: number): number {
  if (v0 <= 0) return 0
  if (!isOut(v0)) return (v0 / FRICTION) * 1000
  return ((v0 - Math.sqrt(v0 * v0 - 2 * FRICTION)) / FRICTION) * 1000
}

/** 밀고 난 뒤 경과 시간 → 돌 위치. 애니메이션은 이 값을 따라간다 */
export function slideAt(v0: number, elapsedMs: number): number {
  const t = Math.min(Math.max(0, elapsedMs), slideMs(v0)) / 1000
  return v0 * t - (FRICTION * t * t) / 2
}

/** 한 번 민 기록: 과녁 중심과의 거리(칸, 길 전체 = 100칸). 길 밖이면 100 */
export function missOf(v0: number): number {
  if (isOut(v0)) return OUT
  return Math.round(Math.abs(stopDistance(v0) - TARGET) * 1000) / 10
}

export function makeRecord(piece: Piece, tries: number[]): CurlingRecord {
  return { piece, tries, best: tries.length ? Math.min(...tries) : OUT }
}

export function missText(miss: number): string {
  return miss >= OUT ? '길 밖' : `${miss.toFixed(1)}칸`
}

export function recordText(r: CurlingRecord): string {
  return r.best >= OUT ? '길 밖' : `과녁에서 ${r.best.toFixed(1)}칸`
}

export function whyText(r: CurlingRecord): string {
  return r.best >= OUT ? '두 번 다 길 밖' : `과녁에서 ${r.best.toFixed(1)}칸 벗어남`
}
