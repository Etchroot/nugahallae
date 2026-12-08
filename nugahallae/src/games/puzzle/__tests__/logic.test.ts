import { test, expect } from 'vitest'
import {
  MAX_MS,
  SHUFFLE_MOVES,
  SOLVED,
  isSolved,
  misplaced,
  neighbors,
  recordText,
  scoreOf,
  shuffle,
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

test('섞은 판은 완성 상태가 아니고, 10수 안에 반드시 풀린다', () => {
  expect(SHUFFLE_MOVES).toBe(10)
  for (let seed = 1; seed <= 30; seed++) {
    const tiles = shuffle(seeded(seed))
    expect([...tiles].sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8])
    expect(isSolved(tiles)).toBe(false)
    const path = solvePuzzle(tiles)!
    expect(path).not.toBeNull()
    expect(path.length).toBeGreaterThan(0)
    expect(path.length).toBeLessThanOrEqual(SHUFFLE_MOVES)
  }
  expect(shuffle(seeded(5))).toEqual(shuffle(seeded(5)))
  // rng가 한 값만 내도 끝난다
  expect(isSolved(shuffle(() => 0.5))).toBe(false)
  expect(isSolved(shuffle(() => 0))).toBe(false)
})

test('직전 수를 되돌리지 않으므로 10번 섞으면 최소 2수는 걸린다', () => {
  for (let seed = 1; seed <= 30; seed++) {
    expect(solvePuzzle(shuffle(seeded(seed)))!.length).toBeGreaterThanOrEqual(2)
  }
})

test('점수: 시간, 넘기면 60초 + 남은 칸 수', () => {
  const [p] = drawPieces(2, () => 0.5)
  expect(MAX_MS).toBe(60000)
  expect(scoreOf({ piece: p, ms: 12340, left: 0 })).toBeCloseTo(12.34, 10)
  expect(scoreOf({ piece: p, ms: 60000, left: 3 })).toBe(63)
  expect(recordText({ piece: p, ms: 12340, left: 0 })).toBe('12.34초')
  expect(recordText({ piece: p, ms: 60000, left: 3 })).toBe('시간 초과 · 3칸 남음')
  expect(whyText({ piece: p, ms: 12340, left: 0 })).toBe('12.34초, 가장 오래 걸림')
  expect(whyText({ piece: p, ms: 60000, left: 3 })).toBe('시간 초과(3칸 남음)')
})
