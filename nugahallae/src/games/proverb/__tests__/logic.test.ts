import { test, expect } from 'vitest'
import { CHOICES, MAX_MS, PROVERBS, ROUNDS, makeQuestionSets, makeQuestions, makeRecord, recordText, whyText, wrongText } from '../logic'
import { drawPieces } from '../../../domain/pieces'

const seeded = (seed: number) => {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

test('속담은 40개 이상, 앞부분과 뒷부분이 각각 겹치지 않는다', () => {
  expect(PROVERBS.length).toBeGreaterThanOrEqual(40)
  expect(new Set(PROVERBS.map((p) => p[0])).size).toBe(PROVERBS.length)
  expect(new Set(PROVERBS.map((p) => p[1])).size).toBe(PROVERBS.length)
  for (const [front, back] of PROVERBS) {
    expect(front.trim()).toBe(front)
    expect(back.trim()).toBe(back)
    expect(front.length).toBeGreaterThan(0)
    expect(back.length, back).toBeLessThanOrEqual(14)
  }
})

test('문제는 5개, 보기 4개에 정답이 하나, 보기는 서로 다르다', () => {
  for (const rng of [seeded(1), seeded(77), () => 0.5, () => 0, () => 0.999999]) {
    const qs = makeQuestions(rng)
    expect(qs).toHaveLength(ROUNDS)
    expect(new Set(qs.map((q) => q.front)).size).toBe(ROUNDS)
    for (const q of qs) {
      expect(q.options).toHaveLength(CHOICES)
      expect(new Set(q.options).size).toBe(CHOICES)
      expect(q.options.filter((o) => o === q.back)).toHaveLength(1)
      expect(PROVERBS.some((p) => p[0] === q.front && p[1] === q.back)).toBe(true)
    }
  }
})

test('사람마다 다른 문제: 10명까지 속담이 겹치지 않는다', () => {
  for (const rng of [seeded(1), seeded(77), () => 0, () => 0.999999]) {
    const sets = makeQuestionSets(10, rng)
    expect(sets).toHaveLength(10)
    expect(new Set(sets.flat().map((q) => q.front)).size).toBe(10 * ROUNDS)
    for (const q of sets.flat()) {
      expect(new Set(q.options).size).toBe(CHOICES)
      expect(q.options).toContain(q.back)
    }
  }
  makeQuestionSets(20, seeded(2)).forEach((s) => expect(new Set(s.map((q) => q.front)).size).toBe(ROUNDS))
})

test('오답 안내 문구', () => {
  const [p] = drawPieces(2, () => 0.5)
  expect(wrongText(makeRecord(p, 8350))).toBe('오답 없음')
  expect(wrongText(makeRecord(p, 12000, 2))).toBe('오답 2개 +4초')
  expect(wrongText(makeRecord(p, MAX_MS, 3))).toBe('시간 초과')
})

test('같은 rng면 같은 문제', () => {
  expect(makeQuestions(seeded(4))).toEqual(makeQuestions(seeded(4)))
  expect(makeQuestions(seeded(4))).not.toEqual(makeQuestions(seeded(5)))
})

test('기록: 10ms 단위, 상한, 문구', () => {
  const [p] = drawPieces(2, () => 0.5)
  expect(makeRecord(p, 7777).ms).toBe(7780)
  expect(makeRecord(p, MAX_MS * 2).ms).toBe(MAX_MS)
  expect(recordText(makeRecord(p, 7777))).toBe('7.78초')
  expect(whyText(makeRecord(p, 9000))).toBe('9.00초, 가장 오래 걸림')
})
