import { expect, test } from 'vitest'
import { BOOM_MAX_MS, BOOM_MIN_MS, boomDelay, judgeNerve, scoreAt } from '../logic'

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

test('점수가 가장 낮은 사람이 벌칙', () => {
  expect(judgeNerve([30, 12, 45], () => 0.9)).toEqual({ loser: 1, lowest: [1] })
})

test('동점이면 그중 rng로 한 명', () => {
  expect(judgeNerve([0, 20, 0], () => 0)).toEqual({ loser: 0, lowest: [0, 2] })
  expect(judgeNerve([0, 20, 0], () => 0.99)).toEqual({ loser: 2, lowest: [0, 2] })
})
