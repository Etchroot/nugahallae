import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

/** 지름은 무대 한 변에 대한 비율(0~1) */
export const START_D = 0.12
/** 풍선이 커질 수 있는 한계. 여기까지 가면 저절로 멈춘다 */
export const MAX_D = 1
export const TARGET_MIN = 0.45
export const TARGET_MAX = 0.8

export interface Puzzle {
  /** 목표 지름 */
  target: number
  /** 1ms마다 커지는 지름 */
  rate: number
}

export interface InflateRecord {
  piece: Piece
  /** 불어 놓은 지름 */
  d: number
  /** 목표 지름과의 차이(%), 소수 1자리 */
  pct: number
  over: boolean
}

/** 목표 크기와 속도를 한 번 정해 모두에게 같게 쓴다. 목표까지 2~3초 걸린다 */
export function makePuzzle(rng: Rng): Puzzle {
  const target = TARGET_MIN + rng() * (TARGET_MAX - TARGET_MIN)
  const ms = 2000 + rng() * 1000
  return { target, rate: (target - START_D) / ms }
}

/** 누른 시간 → 지름. 일정한 속도로 커지고 한계에서 멈춘다 */
export function sizeAt(p: Puzzle, heldMs: number): number {
  return Math.min(MAX_D, START_D + p.rate * Math.max(0, heldMs))
}

/** 한계까지 커지는 데 걸리는 시간 */
export function maxHoldMs(p: Puzzle): number {
  return (MAX_D - START_D) / p.rate
}

export function diffPct(p: Puzzle, d: number): number {
  return Math.round((Math.abs(d - p.target) / p.target) * 1000) / 10
}

export function makeRecord(piece: Piece, p: Puzzle, d: number): InflateRecord {
  return { piece, d, pct: diffPct(p, d), over: d > p.target }
}

export function recordText(r: InflateRecord): string {
  if (r.pct === 0) return '딱 맞음'
  return `${r.pct.toFixed(1)}% ${r.over ? '큼' : '작음'}`
}

export function whyText(r: InflateRecord): string {
  return `테두리와 ${r.pct.toFixed(1)}% 다름`
}
