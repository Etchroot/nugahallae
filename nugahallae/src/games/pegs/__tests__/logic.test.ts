import { test, expect } from 'vitest'
import { PIECES } from '../../../domain/pieces'
import { BINS, MAX_X, ROWS, binOf, dropPath, makeScores, pinsOfRow, recordText, whyText } from '../logic'

const lcg = (seed: number) => {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647
  }
}

test('칸 점수는 7칸, 1~5점', () => {
  expect(makeScores(() => 0)).toEqual([1, 1, 1, 1, 1, 1, 1])
  expect(makeScores(() => 0.999999)).toEqual([5, 5, 5, 5, 5, 5, 5])
  const scores = makeScores(lcg(4))
  expect(scores).toHaveLength(BINS)
  expect(scores.every((s) => Number.isInteger(s) && s >= 1 && s <= 5)).toBe(true)
  expect(new Set(scores).size).toBeGreaterThan(1)
})

test('핀 한 줄마다 반 칸씩 튕기고 여섯 줄 뒤에는 칸 가운데에 떨어진다', () => {
  const rng = lcg(8)
  for (let start = 0; start < BINS; start++) {
    for (let n = 0; n < 50; n++) {
      const path = dropPath(start, rng)
      expect(path).toHaveLength(ROWS + 1)
      expect(path[0]).toBe(start * 2)
      for (let k = 1; k < path.length; k++) {
        expect(Math.abs(path[k] - path[k - 1])).toBe(1)
        expect(path[k]).toBeGreaterThanOrEqual(0)
        expect(path[k]).toBeLessThanOrEqual(MAX_X)
      }
      const bin = binOf(path)
      expect(Number.isInteger(bin)).toBe(true)
      expect(bin).toBeGreaterThanOrEqual(0)
      expect(bin).toBeLessThan(BINS)
    }
  }
})

test('rng 0.5 미만이면 왼쪽, 아니면 오른쪽', () => {
  expect(dropPath(3, () => 0.1)).toEqual([6, 5, 4, 3, 2, 1, 0])
  expect(dropPath(3, () => 0.9)).toEqual([6, 7, 8, 9, 10, 11, 12])
})

test('가장자리에서는 안쪽으로만 튕긴다', () => {
  expect(dropPath(0, () => 0.1)).toEqual([0, 1, 0, 1, 0, 1, 0])
  expect(dropPath(6, () => 0.9)).toEqual([12, 11, 12, 11, 12, 11, 12])
})

test('공은 언제나 그 줄의 핀 바로 위에 온다', () => {
  const path = dropPath(2, lcg(31))
  for (let r = 0; r < ROWS; r++) expect(pinsOfRow(r)).toContain(path[r])
  expect(pinsOfRow(0)).toHaveLength(7)
  expect(pinsOfRow(1)).toHaveLength(6)
})

test('기록 문구', () => {
  const rec = { piece: PIECES[0], total: 4 }
  expect(recordText(rec)).toBe('4점')
  expect(whyText(rec)).toBe('합 4점, 가장 낮음')
})
