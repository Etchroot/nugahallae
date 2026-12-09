import { test, expect } from 'vitest'
import {
  MAX_MS,
  OPTIMAL_MOVES,
  SOLVED,
  boardsAt,
  isSolved,
  makeBoards,
  misplaced,
  neighbors,
  recordText,
  scoreOf,
  tapTile,
  whyText,
} from '../logic'
import { drawPieces } from '../../../domain/pieces'
import { solvePuzzle } from './solver'

function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

test('이웃 칸', () => {
  expect(neighbors(0).sort()).toEqual([1, 3])
  expect(neighbors(4).sort()).toEqual([1, 3, 5, 7])
  expect(neighbors(8).sort()).toEqual([5, 7])
})

test('빈칸 옆 칸만 옮겨진다', () => {
  // 빈칸은 8번 칸
  expect(tapTile(SOLVED, 7)).toEqual([1, 2, 3, 4, 5, 6, 7, 0, 8])
  expect(tapTile(SOLVED, 5)).toEqual([1, 2, 3, 4, 5, 0, 7, 8, 6])
  expect(tapTile(SOLVED, 4)).toBe(SOLVED)
  expect(tapTile(SOLVED, 8)).toBe(SOLVED)
})

test('완성 판정과 제자리가 아닌 칸 수', () => {
  expect(isSolved(SOLVED)).toBe(true)
  expect(misplaced(SOLVED)).toBe(0)
  const one = tapTile(SOLVED, 7)
  expect(isSolved(one)).toBe(false)
  expect(misplaced(one)).toBe(1)
})

test('8수짜리 판은 116가지, 모두 가장 짧은 풀이가 정확히 8수', () => {
  expect(OPTIMAL_MOVES).toBe(8)
  const all = boardsAt(OPTIMAL_MOVES)
  expect(all).toHaveLength(116)
  expect(new Set(all.map((t) => t.join(''))).size).toBe(116)
  for (const tiles of all) {
    expect([...tiles].sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8])
    expect(solvePuzzle(tiles)!.length).toBe(OPTIMAL_MOVES)
  }
})

test('사람마다 다른 판: 10명까지 겹치지 않고, 같은 rng면 같다', () => {
  for (const rng of [seeded(1), seeded(9), () => 0, () => 0.999999]) {
    const boards = makeBoards(10, rng)
    expect(boards).toHaveLength(10)
    expect(new Set(boards.map((t) => t.join(''))).size).toBe(10)
    boards.forEach((t) => expect(isSolved(t)).toBe(false))
  }
  expect(makeBoards(4, seeded(5))).toEqual(makeBoards(4, seeded(5)))
  expect(makeBoards(4, seeded(5))).not.toEqual(makeBoards(4, seeded(6)))
})

test('점수: 시간, 넘기면 제한 시간 + 남은 칸 수', () => {
  const [p] = drawPieces(2, () => 0.5)
  expect(MAX_MS).toBe(30000)
  expect(scoreOf({ piece: p, ms: 12340, left: 0 })).toBeCloseTo(12.34, 10)
  expect(scoreOf({ piece: p, ms: MAX_MS, left: 3 })).toBe(33)
  expect(recordText({ piece: p, ms: 12340, left: 0 })).toBe('12.34초')
  expect(recordText({ piece: p, ms: 60000, left: 3 })).toBe('시간 초과 · 3칸 남음')
  expect(whyText({ piece: p, ms: 12340, left: 0 })).toBe('12.34초, 가장 오래 걸림')
  expect(whyText({ piece: p, ms: 60000, left: 3 })).toBe('시간 초과, 3칸 남음')
})
