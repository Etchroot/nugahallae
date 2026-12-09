import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

export const SIZE = 4
export const CELLS = SIZE * SIZE
export const ROUNDS = 3
export const MIN_FILLED = 5
export const MAX_FILLED = 7
/** 칠해진 칸을 보여 주는 시간 */
export const SHOW_MS = 1500
/** 정한 뒤 정답과 견줘 보여 주는 시간 */
export const REVEAL_MS = 1000
/** 칠할 수 있는 시간(넘기면 그때까지 칠한 대로 정해진다) */
export const LIMIT_MS = 10000

export interface GridRecord {
  piece: Piece
  /** 세 문제의 틀린 칸 수 합 */
  errors: number
}

/** 칠해진 칸 수(5~7) 하나 */
export function drawCount(rng: Rng): number {
  const span = MAX_FILLED - MIN_FILLED + 1
  return MIN_FILLED + Math.min(span - 1, Math.floor(rng() * span))
}

/** 칸 16개 중 count개(없으면 5~7개)가 칠해진 무늬 하나 */
export function makePattern(rng: Rng, count: number = drawCount(rng)): boolean[] {
  const cells = Array.from({ length: CELLS }, (_, i) => i)
  for (let i = cells.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rng() * (i + 1)))
    ;[cells[i], cells[j]] = [cells[j], cells[i]]
  }
  const pattern = Array.from({ length: CELLS }, () => false)
  for (const c of cells.slice(0, count)) pattern[c] = true
  return pattern
}

export function makePatterns(rng: Rng): boolean[][] {
  return Array.from({ length: ROUNDS }, () => makePattern(rng))
}

/**
 * 사람마다 다른 무늬 묶음. 앞사람 무늬를 봐도 베낄 수 없게 사람마다 새로 뽑되,
 * 문제별 칠해진 칸 수는 모두 같게 해 난이도를 맞춘다.
 */
export function makePatternSets(rng: Rng, players: number): boolean[][][] {
  const counts = Array.from({ length: ROUNDS }, () => drawCount(rng))
  return Array.from({ length: players }, () => counts.map((c) => makePattern(rng, c)))
}

export function emptyGrid(): boolean[] {
  return Array.from({ length: CELLS }, () => false)
}

/** 틀린 칸 수 = 빠뜨린 칸 + 잘못 칠한 칸 */
export function countErrors(pattern: boolean[], painted: boolean[]): number {
  let n = 0
  for (let i = 0; i < pattern.length; i++) if (pattern[i] !== !!painted[i]) n += 1
  return n
}

export function recordText(r: GridRecord): string {
  return `틀린 칸 ${r.errors}개`
}

export function whyText(r: GridRecord): string {
  return `틀린 칸 ${r.errors}개로 가장 많음`
}
