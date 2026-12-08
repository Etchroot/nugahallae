import type { Piece } from '../../domain/pieces'

export const BEAN_COUNT = 12
export const LIMIT_MS = 10000

export interface Point {
  /** 상 위의 위치(0~1). x는 가로, y는 세로 */
  x: number
  y: number
}

/** 그릇(타원): 가운데와 반지름. css의 .beans-bowl과 같은 값 */
export const BOWL = { cx: 0.74, cy: 0.5, rx: 0.22, ry: 0.4 }

export interface BeansRecord {
  piece: Piece
  count: number
  /** 12개를 다 담은 시간. 다 못 담았으면 LIMIT_MS */
  ms: number
}

/** 접시 위 콩의 제자리(3열 × 4줄) */
export function homeOf(i: number): Point {
  return { x: 0.1 + (i % 3) * 0.14, y: 0.14 + Math.floor(i / 3) * 0.24 }
}

/** 그릇에 n번째로 담긴 콩이 놓이는 자리(4열 × 3줄) */
export function bowlSlot(n: number): Point {
  return { x: BOWL.cx - 0.12 + (n % 4) * 0.08, y: BOWL.cy - 0.17 + Math.floor(n / 4) * 0.17 }
}

export function inBowl(p: Point): boolean {
  const dx = (p.x - BOWL.cx) / BOWL.rx
  const dy = (p.y - BOWL.cy) / BOWL.ry
  return dx * dx + dy * dy <= 1
}

export function makeRecord(piece: Piece, count: number, ms: number): BeansRecord {
  const full = count >= BEAN_COUNT
  return { piece, count: Math.min(BEAN_COUNT, count), ms: full ? Math.min(LIMIT_MS, Math.round(ms)) : LIMIT_MS }
}

/** 작을수록 나쁜 기록. 개수가 먼저, 다 담았으면 빨리 담은 쪽이 좋다 */
export function scoreOf(r: BeansRecord): number {
  return r.count * 100000 + (LIMIT_MS - r.ms)
}

export function secText(ms: number): string {
  return `${(ms / 1000).toFixed(2)}초`
}

export function recordText(r: BeansRecord): string {
  return r.count >= BEAN_COUNT ? `${r.count}개 (${secText(r.ms)})` : `${r.count}개`
}

export function whyText(r: BeansRecord): string {
  return r.count >= BEAN_COUNT
    ? `${r.count}개를 ${secText(r.ms)}에 담아 가장 느림`
    : `${r.count}개로 가장 적게 담음`
}
