import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

export const DIRS = ['up', 'down', 'left', 'right'] as const
export type Dir = (typeof DIRS)[number]

export const DIR_LABEL: Record<Dir, string> = { up: '위', down: '아래', left: '왼쪽', right: '오른쪽' }

/** 첫 고리의 지름(px) */
export const START_PX = 120
/** 단계마다 줄어드는 비율. 0.72에서는 마지막 고리가 3.2px라 찍기가 됐다. 0.79면 마지막이 약 9px(틈 1.8px)로 보인다 */
export const SHRINK = 0.79
export const MAX_STAGE = 12
/** 한 단계를 고를 수 있는 시간 */
export const LIMIT_MS = 5000

export interface EyeRecord {
  piece: Piece
  passed: number
}

/** 단계(0부터)의 고리 지름. 모두에게 같다 */
export function sizeAt(stage: number): number {
  return Math.round(START_PX * SHRINK ** stage * 10) / 10
}

/** 트인 방향을 새로 뽑는다. 직전과 같은 방향은 피한다(바뀐 것이 보이게) */
export function pickDir(rng: Rng, prev?: Dir): Dir {
  const pool = DIRS.filter((d) => d !== prev)
  return pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))]
}

/**
 * 고리 그림(지름 100, 선 굵기 20, 트인 틈 20)에서 틈이 오른쪽 가운데에 오게 한 뒤 돌리는 각도.
 * 원둘레의 끝 20만큼을 비우므로 틈의 절반 각도만큼 먼저 돌려 가운데를 맞춘다.
 */
export const RING_R = 40
export const RING_GAP = 20
export function gapRotation(dir: Dir): number {
  const half = (RING_GAP / 2 / RING_R) * (180 / Math.PI)
  const base = { right: 0, down: 90, left: 180, up: 270 }[dir]
  return base + half
}

export function recordText(r: EyeRecord): string {
  return `${r.passed}단계`
}

export function whyText(r: EyeRecord): string {
  return r.passed === 0 ? '첫 단계에서 멈춤' : `${r.passed}단계까지만 통과`
}
