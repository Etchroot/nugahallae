import { test, expect } from 'vitest'
import { HANDS, MAX_MS, ORDERS, ROUNDS, answerFor, makeQuestions, makeRecord, recordText, whyText } from '../logic'
import type { Hand } from '../logic'
import { drawPieces } from '../../../domain/pieces'

const seeded = (seed: number) => {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

test('손은 가위·바위·보 세 가지', () => {
  expect(HANDS.map((h) => h.name)).toEqual(['가위', '바위', '보'])
})

test('지시에 맞는 손: 이겨라·져라·비겨라', () => {
  // 가위(0)
  expect(answerFor({ hand: 0, order: 'win' })).toBe(1)
  expect(answerFor({ hand: 0, order: 'lose' })).toBe(2)
  expect(answerFor({ hand: 0, order: 'tie' })).toBe(0)
  // 바위(1)
  expect(answerFor({ hand: 1, order: 'win' })).toBe(2)
  expect(answerFor({ hand: 1, order: 'lose' })).toBe(0)
  // 보(2)
  expect(answerFor({ hand: 2, order: 'win' })).toBe(0)
  expect(answerFor({ hand: 2, order: 'lose' })).toBe(1)
  expect(answerFor({ hand: 2, order: 'tie' })).toBe(2)
})

test('문제는 10개, 바로 앞과 똑같은 문제가 이어지지 않는다', () => {
  for (const rng of [seeded(1), seeded(42), () => 0.5, () => 0, () => 0.999999]) {
    const qs = makeQuestions(rng)
    expect(qs).toHaveLength(ROUNDS)
    for (let i = 0; i < qs.length; i++) {
      expect([0, 1, 2]).toContain(qs[i].hand)
      expect(ORDERS).toContain(qs[i].order)
      if (i > 0) expect(qs[i].hand === qs[i - 1].hand && qs[i].order === qs[i - 1].order).toBe(false)
    }
  }
})

test('지시 비율은 늘 같다: 이겨라 4·져라 3·비겨라 3', () => {
  for (const rng of [seeded(1), seeded(42), seeded(99), () => 0, () => 0.999999]) {
    const qs = makeQuestions(rng)
    const count = (o: string) => qs.filter((q) => q.order === o).length
    expect([count('win'), count('lose'), count('tie')]).toEqual([4, 3, 3])
  }
})

test('같은 rng를 이어 쓰면 사람마다 다른 문제가 나온다', () => {
  const rng = seeded(5)
  expect(makeQuestions(rng)).not.toEqual(makeQuestions(rng))
})

test('같은 rng면 같은 문제', () => {
  expect(makeQuestions(seeded(7))).toEqual(makeQuestions(seeded(7)))
  const hands = new Set<Hand>(makeQuestions(seeded(7), 60).map((q) => q.hand))
  expect(hands.size).toBe(3)
})

test('기록: 10ms 단위, 상한, 문구', () => {
  const [p] = drawPieces(2, () => 0.5)
  expect(makeRecord(p, 8234).ms).toBe(8230)
  expect(makeRecord(p, MAX_MS + 500).ms).toBe(MAX_MS)
  expect(recordText(makeRecord(p, 8234))).toBe('8.23초')
  expect(whyText(makeRecord(p, 12000))).toBe('12.00초로 가장 느림')
})
