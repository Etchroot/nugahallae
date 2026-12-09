import { expect, test } from 'vitest'
import { BOOM_MAX_MS, BOOM_MIN_MS, TIE_GAP, boomDelay, judgeNerve, scoreAt } from '../logic'

test('터지는 순간은 3~12초 사이', () => {
  expect(boomDelay(() => 0)).toBe(BOOM_MIN_MS)
  expect(boomDelay(() => 0.5)).toBe(7500)
  expect(boomDelay(() => 0.9999)).toBeLessThan(BOOM_MAX_MS)
  expect(boomDelay(() => 0.9999)).toBeGreaterThan(BOOM_MAX_MS - 100)
})

test('숫자는 초당 10씩 오른다', () => {
  expect(scoreAt(0)).toBe(0)
  expect(scoreAt(99)).toBe(0)
  expect(scoreAt(100)).toBe(1)
  expect(scoreAt(2550)).toBe(25)
  expect(scoreAt(-5)).toBe(0)
})

const none = [false, false, false]

test('모두 터지기 전에 떼면 가장 먼저 뗀 사람이 벌칙', () => {
  expect(judgeNerve([30, 12, 45], none, () => 0.9)).toEqual({ loser: 1, lowest: [1], boomed: false })
})

test('먼저 뗀 사람을 0.5초 안에 따라 떼면 같은 후보가 된다(따라 떼기만으로는 못 피한다)', () => {
  expect(judgeNerve([12, 12 + TIE_GAP, 40], none, () => 0)).toEqual({ loser: 0, lowest: [0, 1], boomed: false })
  expect(judgeNerve([12, 12 + TIE_GAP, 40], none, () => 0.99)).toEqual({ loser: 1, lowest: [0, 1], boomed: false })
  expect(judgeNerve([12, 12 + TIE_GAP + 1, 40], none, () => 0.99).lowest).toEqual([0])
})

test('터질 때 누르고 있던 사람 중에서만 벌칙자를 정한다(먼저 뗀 사람은 안전)', () => {
  // 0번은 1점에서 일찍 뗐지만 터질 때 누르고 있던 1·2번 중에서 정한다
  expect(judgeNerve([1, 0, 0], [false, true, true], () => 0)).toEqual({ loser: 1, lowest: [1, 2], boomed: true })
  expect(judgeNerve([1, 0, 0], [false, true, true], () => 0.99)).toEqual({ loser: 2, lowest: [1, 2], boomed: true })
  expect(judgeNerve([0, 25, 0], [false, false, true], () => 0)).toEqual({ loser: 2, lowest: [2], boomed: true })
})
