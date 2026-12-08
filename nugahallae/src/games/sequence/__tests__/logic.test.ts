import { test, expect } from 'vitest'
import { LEAD_MS, MAX_LEN, PADS, STEP_MS, judge, makeSequence, recordText, showMs, whyText } from '../logic'
import { drawPieces } from '../../../domain/pieces'

const seeded = (s: number) => () => {
  s = (s * 1664525 + 1013904223) % 4294967296
  return s / 4294967296
}
const piece = drawPieces(2, () => 0.5)[0]

test('순서는 최대 길이만큼, 칸 번호 범위 안, 같은 rng면 같다', () => {
  const seq = makeSequence(seeded(5))
  expect(seq).toHaveLength(MAX_LEN)
  expect(seq.every((p) => Number.isInteger(p) && p >= 0 && p < PADS)).toBe(true)
  expect(makeSequence(seeded(5))).toEqual(seq)
  expect(makeSequence(() => 1).every((p) => p === PADS - 1)).toBe(true)
})

test('판정: 틀림 / 더 눌러야 함 / 통과', () => {
  const seq = [2, 0, 3, 1, 1, 0, 2, 3, 0, 1]
  expect(judge(seq, 3, 0, 2)).toBe('more')
  expect(judge(seq, 3, 1, 0)).toBe('more')
  expect(judge(seq, 3, 2, 3)).toBe('cleared')
  expect(judge(seq, 3, 2, 1)).toBe('wrong')
  expect(judge(seq, 4, 2, 3)).toBe('more')
})

test('보여 주는 시간', () => {
  expect(showMs(3)).toBe(LEAD_MS + 3 * STEP_MS)
})

test('문구', () => {
  expect(recordText({ piece, passed: 0 })).toBe('통과 못 함')
  expect(recordText({ piece, passed: 5 })).toBe('5개까지 통과')
  expect(whyText({ piece, passed: 0 })).toBe('하나도 통과 못 함')
  expect(whyText({ piece, passed: 4 })).toBe('4개까지만 통과')
})
