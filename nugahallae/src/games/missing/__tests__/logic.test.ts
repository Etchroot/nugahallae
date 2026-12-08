import { test, expect } from 'vitest'
import { OPTIONS, POOL, QUESTIONS, SHOWN, makeQuestions, makeRecord, recordText, whyText } from '../logic'
import { drawPieces } from '../../../domain/pieces'

const seeded = (s: number) => () => {
  s = (s * 1664525 + 1013904223) % 4294967296
  return s / 4294967296
}
const piece = drawPieces(2, () => 0.5)[0]

test('그림 후보에 겹치는 것이 없다', () => {
  expect(new Set(POOL).size).toBe(POOL.length)
})

test('문제 5개: 6개 중 하나가 빠진 5개, 보기 4개에 정답이 하나', () => {
  for (const seed of [1, 2, 3, 99]) {
    const qs = makeQuestions(seeded(seed))
    expect(qs).toHaveLength(QUESTIONS)
    for (const q of qs) {
      expect(new Set(q.shown).size).toBe(SHOWN)
      expect(q.shown).toContain(q.gone)
      expect(q.after).toHaveLength(SHOWN - 1)
      expect([...q.after].sort()).toEqual(q.shown.filter((e) => e !== q.gone).sort())
      expect(new Set(q.options).size).toBe(OPTIONS)
      expect(q.options).toContain(q.gone)
      // 오답 보기는 화면에 남아 있는 그림이 아니다
      expect(q.options.filter((o) => q.shown.includes(o))).toEqual([q.gone])
    }
  }
})

test('같은 rng면 같은 문제, 극단값에서도 깨지지 않는다', () => {
  expect(makeQuestions(seeded(4))).toEqual(makeQuestions(seeded(4)))
  for (const v of [0, 0.999999, 1]) {
    const q = makeQuestions(() => v)[0]
    expect(q.options).toContain(q.gone)
    expect(q.after).toHaveLength(SHOWN - 1)
  }
})

test('기록과 문구', () => {
  expect(makeRecord(piece, 5234.4, 0).ms).toBe(5230)
  expect(recordText(makeRecord(piece, 5230, 0))).toBe('5.23초')
  expect(recordText(makeRecord(piece, 9000, 2))).toBe('9.00초 (틀림 2)')
  expect(whyText(makeRecord(piece, 7000, 1))).toBe('7.00초, 가장 오래 걸림')
})
