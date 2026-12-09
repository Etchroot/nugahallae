import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

export const ROUNDS = 2
export const MAX_HUE = 359
/** 두 문제의 목표 색은 이만큼 이상 떨어뜨린다 */
const TARGET_GAP = 60
/** 막대 시작 위치는 목표에서 이만큼 이상 떨어진 곳 */
export const START_GAP = 90

export interface HueRecord {
  piece: Piece
  diffs: number[]
  /** 색상 각도 차이 합(도) */
  total: number
}

const below = (rng: Rng, n: number) => Math.min(n - 1, Math.floor(rng() * n))

export function hueColor(h: number): string {
  return `hsl(${h}, 70%, 55%)`
}

/** 목표 색상 두 개(0~359). 둘은 색상환에서 60도 이상 떨어져 있다 */
export function makeTargets(rng: Rng): number[] {
  const first = below(rng, 360)
  const second = (first + TARGET_GAP + below(rng, 360 - TARGET_GAP * 2 + 1)) % 360
  return [first, second]
}

/**
 * 사람마다 다른 목표 색. 앞사람의 손잡이 위치를 봐도 베낄 수 없게 새로 뽑는다.
 * 문제 수와 막대(색상환 한 바퀴)는 모두 같아 난이도는 같다.
 */
export function makeTargetSets(rng: Rng, players: number): number[][] {
  return Array.from({ length: players }, () => makeTargets(rng))
}

/** 색상환 위의 거리(0~180) */
export function hueDistance(a: number, b: number): number {
  const d = Math.abs(a - b) % 360
  return d > 180 ? 360 - d : d
}

/** 막대가 처음 놓이는 색상: 목표에서 90도 이상 떨어진 곳 */
export function startHue(target: number, rng: Rng): number {
  return (target + START_GAP + below(rng, 360 - START_GAP * 2 + 1)) % 360
}

export function makeRecord(piece: Piece, diffs: number[]): HueRecord {
  return { piece, diffs, total: diffs.reduce((a, b) => a + b, 0) }
}

export function recordText(r: HueRecord): string {
  return `색 차이 합 ${r.total}도`
}

export function whyText(r: HueRecord): string {
  return `색 차이 합 ${r.total}도로 가장 큼`
}
