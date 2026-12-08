import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

/** 점이 놓이는 정사각형 무대(그림 좌표) */
export const FIELD = 320
/** 무대를 8×8칸으로 나누고, 한 칸에 점 하나만 둔다(그래서 겹치지 않는다) */
export const GRID = 8
export const CELL = FIELD / GRID
export const DOT_R = 8
/** 칸 가운데에서 흔들 수 있는 최대 거리: 점이 칸 밖으로 나가지 않는다 */
export const JITTER = CELL / 2 - DOT_R - 1
export const MIN_COUNT = 12
export const MAX_COUNT = 40
export const ROUNDS = 3
/** 점이 보이는 시간 */
export const SHOW_MS = 1200
/** 답을 정한 뒤 다음 문제까지 쉬는 시간 */
export const GAP_MS = 700
export const START_GUESS = 20
export const MAX_GUESS = 99

export interface Dot {
  x: number
  y: number
}

export interface DotsRound {
  count: number
  dots: Dot[]
}

export interface DotsRecord {
  piece: Piece
  guesses: number[]
  /** 오차 합(개) */
  total: number
}

export function makeRound(rng: Rng): DotsRound {
  const span = MAX_COUNT - MIN_COUNT + 1
  const count = MIN_COUNT + Math.min(span - 1, Math.floor(rng() * span))
  const cells = Array.from({ length: GRID * GRID }, (_, i) => i)
  for (let i = cells.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rng() * (i + 1)))
    ;[cells[i], cells[j]] = [cells[j], cells[i]]
  }
  const dots = cells.slice(0, count).map((c) => ({
    x: (c % GRID) * CELL + CELL / 2 + (rng() * 2 - 1) * JITTER,
    y: Math.floor(c / GRID) * CELL + CELL / 2 + (rng() * 2 - 1) * JITTER,
  }))
  return { count, dots }
}

export function makeRounds(rng: Rng): DotsRound[] {
  return Array.from({ length: ROUNDS }, () => makeRound(rng))
}

export function clampGuess(n: number): number {
  return Math.min(MAX_GUESS, Math.max(0, Math.round(n)))
}

export function makeRecord(piece: Piece, guesses: number[], rounds: DotsRound[]): DotsRecord {
  const total = guesses.reduce((sum, g, i) => sum + Math.abs(g - rounds[i].count), 0)
  return { piece, guesses, total }
}

export function recordText(r: DotsRecord): string {
  return `${r.guesses.join(' · ')} (오차 합 ${r.total})`
}

export function whyText(r: DotsRecord): string {
  return `오차 합 ${r.total}개로 가장 큼`
}

export function answerText(rounds: DotsRound[]): string {
  return `정답은 ${rounds.map((r) => r.count).join(' · ')}개`
}
