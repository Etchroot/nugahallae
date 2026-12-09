import { test, expect } from 'vitest'
import {
  DOT_R,
  FIELD,
  MAX_COUNT,
  MIN_COUNT,
  ROUNDS,
  SHOW_MS,
  clampGuess,
  makeRecord,
  makeRound,
  BANDS,
  makeRounds,
  recordText,
  whyText,
} from '../logic'
import { drawPieces } from '../../../domain/pieces'

const pieces = drawPieces(2, () => 0.5)

function seeded(seed: number) {
  // 이웃한 seed끼리 첫 값이 비슷해지지 않게 한 번 섞는다
  let s = (seed * 2654435761) % 4294967296
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

test('점은 1.2초 보이고 문제는 세 개', () => {
  expect(SHOW_MS).toBe(1200)
  expect(makeRounds(() => 0.5)).toHaveLength(ROUNDS)
  expect(ROUNDS).toBe(3)
})

test('개수는 12~40개, 점은 무대 안에 있고 서로 겹치지 않는다', () => {
  for (let seed = 1; seed <= 150; seed++) {
    const r = makeRound(seeded(seed))
    expect(r.count).toBeGreaterThanOrEqual(MIN_COUNT)
    expect(r.count).toBeLessThanOrEqual(MAX_COUNT)
    expect(r.dots).toHaveLength(r.count)
    for (let i = 0; i < r.dots.length; i++) {
      const a = r.dots[i]
      expect(a.x).toBeGreaterThanOrEqual(DOT_R)
      expect(a.x).toBeLessThanOrEqual(FIELD - DOT_R)
      expect(a.y).toBeGreaterThanOrEqual(DOT_R)
      expect(a.y).toBeLessThanOrEqual(FIELD - DOT_R)
      for (let j = i + 1; j < r.dots.length; j++) {
        const b = r.dots[j]
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(DOT_R * 2)
      }
    }
  }
  expect(makeRound(() => 0).count).toBe(12)
  expect(makeRound(() => 0.9999).count).toBe(40)
})

test('한 사람 몫은 적은·중간·많은 문제 하나씩, 사람마다 새 문제', () => {
  const inBand = (n: number) => BANDS.findIndex(([min, max]) => n >= min && n <= max)
  const seen = new Set<string>()
  for (let seed = 1; seed <= 60; seed++) {
    const rounds = makeRounds(seeded(seed))
    expect(rounds.map((r) => inBand(r.count)).sort()).toEqual([0, 1, 2])
    seen.add(rounds.map((r) => r.count).join(','))
  }
  expect(seen.size).toBeGreaterThan(30)
})

test('답은 0~99 사이로 묶인다', () => {
  expect(clampGuess(-3)).toBe(0)
  expect(clampGuess(104)).toBe(99)
  expect(clampGuess(21)).toBe(21)
})

test('오차 합과 문구', () => {
  const rounds = [
    { count: 20, dots: [] },
    { count: 31, dots: [] },
    { count: 12, dots: [] },
  ]
  const r = makeRecord(pieces[0], [18, 35, 12], rounds)
  expect(r.total).toBe(6)
  expect(r.errors).toEqual([2, 4, 0])
  expect(recordText(r)).toBe('오차 합 6 (2 · 4 · 0)')
  expect(whyText(r)).toBe('오차 합 6개로 가장 큼')
})
