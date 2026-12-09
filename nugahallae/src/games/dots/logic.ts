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
  /** 문제별 오차(개) */
  errors: number[]
  /** 오차 합(개) */
  total: number
}

/**
 * 한 사람이 받는 세 문제의 개수 구간. 사람마다 문제는 새로 내되
 * 적은·중간·많은 문제를 하나씩 받게 해 난이도 구성을 같게 맞춘다.
 */
export const BANDS: [number, number][] = [
  [12, 20],
  [21, 30],
  [31, 40],
]

export function makeRound(rng: Rng, min = MIN_COUNT, max = MAX_COUNT): DotsRound {
  const span = max - min + 1
  const count = min + Math.min(span - 1, Math.floor(rng() * span))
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

/** 한 사람 몫의 세 문제. 구간마다 하나씩 만들고 나오는 순서를 섞는다 */
export function makeRounds(rng: Rng): DotsRound[] {
  const rounds = BANDS.map(([min, max]) => makeRound(rng, min, max))
  for (let i = rounds.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rng() * (i + 1)))
    ;[rounds[i], rounds[j]] = [rounds[j], rounds[i]]
  }
  return rounds
}

export function clampGuess(n: number): number {
  return Math.min(MAX_GUESS, Math.max(0, Math.round(n)))
}

export function makeRecord(piece: Piece, guesses: number[], rounds: DotsRound[]): DotsRecord {
  const errors = guesses.map((g, i) => Math.abs(g - rounds[i].count))
  return { piece, guesses, errors, total: errors.reduce((a, b) => a + b, 0) }
}

/** 문제가 사람마다 달라 고른 숫자 대신 문제별 오차를 보여 준다 */
export function recordText(r: DotsRecord): string {
  return `오차 합 ${r.total} (${r.errors.join(' · ')})`
}

export function whyText(r: DotsRecord): string {
  return `오차 합 ${r.total}개로 가장 큼`
}
