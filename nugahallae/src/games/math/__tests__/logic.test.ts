import { test, expect } from 'vitest'
import { COUNT, MAX_DIGITS, makeProblem, makeProblems, makeRecord, pushDigit, recordText, whyText } from '../logic'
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
      expect(p.answer).toBeGreaterThanOrEqual(0)
      if (p.kind === 'mul') {
        for (const n of [p.a, p.b]) expect(n >= 2 && n <= 9).toBe(true)
        expect(p.answer).toBe(p.a * p.b)
        expect(p.text).toBe(`${p.a} × ${p.b}`)
      } else {
        for (const n of [p.a, p.b]) expect(n >= 10 && n <= 99).toBe(true)
        expect(p.answer).toBe(p.kind === 'add' ? p.a + p.b : p.a - p.b)
      }
      expect(String(p.answer).length).toBeLessThanOrEqual(MAX_DIGITS)
    }
  }
})

test('뺄셈은 큰 수가 앞, 극단값에서도 범위 안', () => {
  let n = 0
  const flip = () => (n++ % 2 === 0 ? 0 : 0.999999)
  expect(makeProblem('sub', flip)).toMatchObject({ a: 99, b: 10, answer: 89, text: '99 − 10' })
  expect(makeProblem('add', () => 1)).toMatchObject({ a: 99, b: 99, answer: 198 })
  expect(makeProblem('mul', () => 0)).toMatchObject({ a: 2, b: 2, answer: 4 })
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
