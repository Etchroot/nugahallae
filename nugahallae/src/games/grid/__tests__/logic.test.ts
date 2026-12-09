import { test, expect } from 'vitest'
import { CELLS, MAX_FILLED, MIN_FILLED, ROUNDS, countErrors, emptyGrid, makePatternSets, makePatterns, recordText, whyText } from '../logic'
import { drawPieces } from '../../../domain/pieces'

const seeded = (s: number) => () => {
  s = (s * 1664525 + 1013904223) % 4294967296
  return s / 4294967296
}
const piece = drawPieces(2, () => 0.5)[0]

test('무늬 3개, 칸 16개 중 5~7칸이 칠해진다', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const ps = makePatterns(seeded(seed))
    expect(ps).toHaveLength(ROUNDS)
    for (const p of ps) {
      expect(p).toHaveLength(CELLS)
      const n = p.filter(Boolean).length
      expect(n).toBeGreaterThanOrEqual(MIN_FILLED)
      expect(n).toBeLessThanOrEqual(MAX_FILLED)
    }
  }
  expect(makePatterns(() => 0)[0].filter(Boolean)).toHaveLength(MIN_FILLED)
  expect(makePatterns(() => 1)[0].filter(Boolean)).toHaveLength(MAX_FILLED)
  expect(makePatterns(seeded(8))).toEqual(makePatterns(seeded(8)))
})

test('사람마다 다른 무늬, 문제별 칠해진 칸 수는 모두 같다', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const sets = makePatternSets(seeded(seed), 5)
    expect(sets).toHaveLength(5)
    for (let q = 0; q < ROUNDS; q++) {
      const n = sets[0][q].filter(Boolean).length
      for (const set of sets) expect(set[q].filter(Boolean)).toHaveLength(n)
    }
    expect(sets[0]).not.toEqual(sets[1])
  }
})

test('틀린 칸 = 빠뜨린 칸 + 잘못 칠한 칸', () => {
  const pattern = emptyGrid()
  pattern[0] = pattern[5] = pattern[10] = true
  expect(countErrors(pattern, pattern)).toBe(0)
  expect(countErrors(pattern, emptyGrid())).toBe(3)
  const painted = emptyGrid()
  painted[0] = painted[1] = true
  expect(countErrors(pattern, painted)).toBe(3) // 5, 10 빠뜨림 + 1 잘못
})

test('문구', () => {
  expect(recordText({ piece, errors: 4 })).toBe('틀린 칸 4개')
  expect(whyText({ piece, errors: 4 })).toBe('틀린 칸 4개로 가장 많음')
})
