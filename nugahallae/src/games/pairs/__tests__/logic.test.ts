import { test, expect } from 'vitest'
import { FACES, endMismatch, flipCard, initPairs, loseText, makeDeck } from '../logic'

const seeded = (s: number) => () => {
  s = (s * 1664525 + 1013904223) % 4294967296
  return s / 4294967296
}

test('카드는 16장, 그림마다 정확히 두 장', () => {
  const deck = makeDeck(seeded(7))
  expect(deck).toHaveLength(16)
  for (let f = 0; f < FACES.length; f++) expect(deck.filter((d) => d === f)).toHaveLength(2)
  expect(makeDeck(seeded(7))).toEqual(deck)
  expect(makeDeck(() => 0.999999)).toHaveLength(16)
})

test('같은 그림이면 점수를 얻고 차례가 그대로다', () => {
  const s0 = initPairs(seeded(1), 3)
  const a = 0
  const b = s0.deck.findIndex((f, i) => i !== a && f === s0.deck[a])
  const s1 = flipCard(s0, a)
  expect(s1.open).toEqual([a])
  expect(flipCard(s1, a)).toBe(s1)
  const s2 = flipCard(s1, b)
  expect(s2.scores).toEqual([1, 0, 0])
  expect(s2.turn).toBe(0)
  expect(s2.open).toEqual([])
  expect(s2.owner[a]).toBe(0)
  expect(s2.owner[b]).toBe(0)
  expect(flipCard(s2, a)).toBe(s2)
})

test('다른 그림이면 잠깐 멈췄다가 덮이고 다음 사람', () => {
  const s0 = initPairs(seeded(1), 2)
  const b = s0.deck.findIndex((f) => f !== s0.deck[0])
  const s2 = flipCard(flipCard(s0, 0), b)
  expect(s2.phase).toBe('mismatch')
  expect(s2.open).toEqual([0, b])
  expect(flipCard(s2, 5)).toBe(s2)
  const s3 = endMismatch(s2)
  expect(s3).toMatchObject({ phase: 'pick', open: [], turn: 1, scores: [0, 0] })
  expect(endMismatch(s3)).toBe(s3)
  expect(endMismatch(flipCard(flipCard(s3, 0), b)).turn).toBe(0)
})

test('8쌍을 다 맞추면 끝', () => {
  let s = initPairs(seeded(3), 2)
  for (let f = 0; f < FACES.length; f++) {
    const [a, b] = s.deck.map((d, i) => (d === f ? i : -1)).filter((i) => i >= 0)
    s = flipCard(flipCard(s, a), b)
  }
  expect(s.phase).toBe('done')
  expect(s.scores).toEqual([8, 0])
  expect(flipCard(s, 0)).toBe(s)
})

test('문구', () => {
  expect(loseText(0)).toBe('한 쌍도 못 찾음')
  expect(loseText(2)).toBe('2쌍, 가장 적음')
})
