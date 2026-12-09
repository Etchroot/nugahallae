import { test, expect } from 'vitest'
import { CHOICES, GROUPS, ITEMS, MAX_MS, ROUNDS, makeQuestionSets, makeQuestions, makeRecord, recordText, whyText } from '../logic'
import { drawPieces } from '../../../domain/pieces'

const seeded = (seed: number) => {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

test('그림은 40개 이상, 그림과 이름이 각각 겹치지 않는다', () => {
  expect(ITEMS.length).toBeGreaterThanOrEqual(40)
  expect(new Set(ITEMS.map((i) => i.emoji)).size).toBe(ITEMS.length)
  expect(new Set(ITEMS.map((i) => i.name)).size).toBe(ITEMS.length)
  for (const g of GROUPS) expect(g.length).toBeGreaterThanOrEqual(CHOICES)
})

test('사람 얼굴·국기는 없다', () => {
  for (const { emoji } of ITEMS) {
    const cp = emoji.codePointAt(0)!
    // 얼굴(1F600~1F64F, 1F910~1F92F), 사람(1F466~1F487), 국기(지역 표시 문자 1F1E6~1F1FF)
    expect(cp >= 0x1f600 && cp <= 0x1f64f, emoji).toBe(false)
    expect(cp >= 0x1f910 && cp <= 0x1f92f, emoji).toBe(false)
    expect(cp >= 0x1f466 && cp <= 0x1f487, emoji).toBe(false)
    expect(cp >= 0x1f1e6 && cp <= 0x1f1ff, emoji).toBe(false)
  }
})

test('문제는 6개, 보기 4개에 정답이 하나, 같은 묶음의 보기가 둘 이상 섞인다', () => {
  for (const rng of [seeded(1), seeded(31), () => 0.5, () => 0, () => 0.999999]) {
    const qs = makeQuestions(rng)
    expect(qs).toHaveLength(ROUNDS)
    expect(new Set(qs.map((q) => q.name)).size).toBe(ROUNDS)
    for (const q of qs) {
      expect(q.options).toHaveLength(CHOICES)
      expect(new Set(q.options).size).toBe(CHOICES)
      expect(q.options.filter((o) => o === q.name)).toHaveLength(1)
      expect(ITEMS.find((i) => i.name === q.name)?.emoji).toBe(q.emoji)
      const own = GROUPS.find((g) => g.some((x) => x.name === q.name))!
      const near = q.options.filter((o) => o !== q.name && own.some((x) => x.name === o))
      expect(near.length).toBeGreaterThanOrEqual(2)
    }
  }
})

test('같은 rng면 같은 문제', () => {
  expect(makeQuestions(seeded(4))).toEqual(makeQuestions(seeded(4)))
  expect(makeQuestions(seeded(4))).not.toEqual(makeQuestions(seeded(5)))
})

test('기록: 10ms 단위, 상한, 문구', () => {
  const [p] = drawPieces(2, () => 0.5)
  expect(makeRecord(p, 5554).ms).toBe(5550)
  expect(makeRecord(p, MAX_MS + 3000).ms).toBe(MAX_MS)
  expect(recordText(makeRecord(p, 5554))).toBe('5.55초')
  expect(whyText(makeRecord(p, 9000))).toBe('9.00초로 가장 느림')
})

test('사람끼리 그림이 겹치지 않고, 10명이어도 각자 6문제가 서로 다르다', () => {
  for (const rng of [seeded(2), seeded(19), () => 0, () => 0.999999]) {
    const nine = makeQuestionSets(rng, 9)
    const names = nine.flat().map((q) => q.name)
    expect(new Set(names).size).toBe(names.length)
    const ten = makeQuestionSets(rng, 10)
    expect(ten).toHaveLength(10)
    for (const set of ten) {
      expect(set).toHaveLength(ROUNDS)
      expect(new Set(set.map((q) => q.name)).size).toBe(ROUNDS)
    }
  }
})
