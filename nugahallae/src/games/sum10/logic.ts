import type { Piece } from '../../domain/pieces'
import type { Rng } from '../../domain/rng'

export const SIDE = 4
export const CELL_COUNT = SIDE * SIDE
export const TARGET = 10
/** 짝이 아닌 두 칸을 골랐을 때 더해지는 시간 */
export const PENALTY_MS = 1000
export const MAX_MS = 45000

/** 칸마다 숫자. 지워진 칸은 null */
export type Cells = readonly (number | null)[]

export interface PlayState {
  cells: Cells
  /** 먼저 골라 둔 칸 */
  selected: number | null
  /** 틀린 횟수 */
  misses: number
}

export type PickResult = 'select' | 'unselect' | 'match' | 'miss' | 'ignore'

export interface Sum10Record {
  piece: Piece
  /** 걸린 시간 + 틀려서 더해진 시간 */
  ms: number
  /** 끝났을 때 남은 칸 수(다 지우면 0) */
  left: number
}

const pickInt = (rng: Rng, n: number) => Math.min(n - 1, Math.floor(rng() * n))

/** 합이 10인 짝 8쌍을 뽑아 4×4에 섞어 놓는다 */
export function makeBoard(rng: Rng): number[] {
  const cells: number[] = []
  for (let i = 0; i < CELL_COUNT / 2; i++) {
    const a = 1 + pickInt(rng, 9)
    cells.push(a, TARGET - a)
  }
  for (let i = cells.length - 1; i > 0; i--) {
    const j = pickInt(rng, i + 1)
    ;[cells[i], cells[j]] = [cells[j], cells[i]]
  }
  return cells
}

/** 같은 숫자 묶음의 자리만 다시 섞는다 */
export function reshuffle(board: readonly number[], rng: Rng): number[] {
  const cells = [...board]
  for (let i = cells.length - 1; i > 0; i--) {
    const j = pickInt(rng, i + 1)
    ;[cells[i], cells[j]] = [cells[j], cells[i]]
  }
  return cells
}

/**
 * 사람마다 다른 판. 짝 구성(숫자 묶음)은 모두 같아 난이도가 같고,
 * 자리만 달라 앞사람이 푸는 동안 짝 위치를 봐 둘 수 없다.
 */
export function makeBoards(rng: Rng, people: number): number[][] {
  const first = makeBoard(rng)
  return Array.from({ length: people }, (_, i) => (i === 0 ? first : reshuffle(first, rng)))
}

export function initialState(board: Cells): PlayState {
  return { cells: board, selected: null, misses: 0 }
}

export function remaining(cells: Cells): number {
  return cells.filter((v) => v !== null).length
}

/** i번 칸을 눌렀을 때의 다음 상태와 일어난 일 */
export function pickCell(s: PlayState, i: number): { state: PlayState; result: PickResult } {
  const v = s.cells[i]
  if (v === null || v === undefined) return { state: s, result: 'ignore' }
  if (s.selected === null) return { state: { ...s, selected: i }, result: 'select' }
  if (s.selected === i) return { state: { ...s, selected: null }, result: 'unselect' }
  const first = s.cells[s.selected]
  if (first !== null && first + v === TARGET) {
    const cells = s.cells.map((c, k) => (k === i || k === s.selected ? null : c))
    return { state: { cells, selected: null, misses: s.misses }, result: 'match' }
  }
  return { state: { ...s, selected: null, misses: s.misses + 1 }, result: 'miss' }
}

/** 초 단위 점수: 걸린 시간(틀린 만큼 더한 값) + 못 지운 칸 수 */
export function scoreOf(r: Sum10Record): number {
  return r.ms / 1000 + r.left
}

export function recordText(r: Sum10Record): string {
  const sec = `${(r.ms / 1000).toFixed(2)}초`
  return r.left === 0 ? sec : `${sec} · ${r.left}칸 남음`
}

export function whyText(r: Sum10Record): string {
  return r.left === 0 ? `${(r.ms / 1000).toFixed(2)}초로 가장 느림` : `시간 안에 못 지움(${r.left}칸 남음)`
}
