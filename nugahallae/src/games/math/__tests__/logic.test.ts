import { test, expect } from 'vitest'
import { COUNT, MAX_DIGITS, makeProblem, makeProblemSets, makeProblems, makeRecord, pushDigit, recordText, whyText } from '../logic'
import { drawPieces } from '../../../domain/pieces'

const seeded = (s: number) => () => {
  s = (s * 1664525 + 1013904223) % 4294967296
  return s / 4294967296
}
const piece = drawPieces(2, () => 0.5)[0]

test('다섯 문제: 세 종류가 모두 나오고 수 범위와 답이 맞다', () => {
  for (let seed = 1; seed <= 50; seed++) {
    const ps = makeProblems(seeded(seed))
    expect(ps).toHaveLength(COUNT)
    expect(new Set(ps.map((p) => p.kind)).size).toBe(3)
    for (const p of ps) {
      if (p.kind === 'mul') {
        for (const n of [p.a, p.b]) expect(n >= 3 && n <= 9).toBe(true)
        expect(p.answer).toBe(p.a * p.b)
        expect(p.text).toBe(`${p.a} × ${p.b}`)
      } else if (p.kind === 'add') {
        for (const n of [p.a, p.b]) expect(n >= 20 && n <= 89).toBe(true)
        expect(p.answer).toBe(p.a + p.b)
      } else {
        expect(p.a >= 30 && p.a <= 99 && p.b >= 10).toBe(true)
        expect(p.answer).toBe(p.a - p.b)
        // 너무 쉬운 뺄셈(15 − 12)이 나오지 않게 답은 두 자리
        expect(p.answer).toBeGreaterThanOrEqual(10)
      }
      expect(String(p.answer).length).toBeLessThanOrEqual(MAX_DIGITS)
    }
  }
})

test('뺄셈은 큰 수가 앞, 극단값에서도 범위 안', () => {
  let n = 0
  const flip = () => (n++ % 2 === 0 ? 0 : 0.999999)
  expect(makeProblem('sub', flip)).toMatchObject({ a: 30, b: 20, answer: 10, text: '30 − 20' })
  expect(makeProblem('sub', () => 0)).toMatchObject({ a: 30, b: 10, answer: 20 })
  expect(makeProblem('sub', () => 1)).toMatchObject({ a: 99, b: 89, answer: 10 })
  expect(makeProblem('add', () => 1)).toMatchObject({ a: 89, b: 89, answer: 178 })
  expect(makeProblem('mul', () => 0)).toMatchObject({ a: 3, b: 3, answer: 9 })
  expect(makeProblems(seeded(6))).toEqual(makeProblems(seeded(6)))
})

test('숫자판 입력', () => {
  expect(pushDigit('', 7)).toBe('7')
  expect(pushDigit('7', 0)).toBe('70')
  expect(pushDigit('0', 5)).toBe('5')
  expect(pushDigit('', 0)).toBe('0')
  expect(pushDigit('1234', 5)).toBe('1234')
})

test('기록과 문구', () => {
  expect(recordText(makeRecord(piece, 12345, 0))).toBe('12.35초')
  expect(recordText(makeRecord(piece, 9000, 2))).toBe('9.00초 (틀림 2)')
  expect(whyText(makeRecord(piece, 9000, 2))).toBe('9.00초, 가장 오래 걸림')
})

test('사람 수만큼의 문제 묶음: 종류와 순서는 같고 수는 사람마다 다르다', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const sets = makeProblemSets(seeded(seed), 10)
    expect(sets).toHaveLength(10)
    const kinds = sets[0].map((p) => p.kind)
    expect(new Set(kinds).size).toBe(3)
    for (const ps of sets) {
      expect(ps).toHaveLength(COUNT)
      expect(ps.map((p) => p.kind)).toEqual(kinds)
    }
    expect(new Set(sets.map((ps) => ps.map((p) => p.text).join('|'))).size).toBeGreaterThan(1)
  }
})
