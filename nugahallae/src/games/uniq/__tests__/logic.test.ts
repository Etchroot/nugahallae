import { expect, test } from 'vitest'
import { judgeUniq } from '../logic'

test('혼자 고른 수 중 가장 작은 수를 고른 사람이 벌칙', () => {
  expect(judgeUniq([3, 3, 5, 2]).loser).toBe(3)
  expect(judgeUniq([1, 1, 4, 5]).loser).toBe(2)
})

test('겹친 수는 더 작아도 안전하다', () => {
  const r = judgeUniq([1, 1, 5])
  expect(r.loser).toBe(2)
  expect(r.alone).toEqual([false, false, true])
})

test('모두 겹치면 벌칙자가 없다', () => {
  expect(judgeUniq([2, 2, 2]).loser).toBeNull()
  expect(judgeUniq([1, 4, 1, 4]).loser).toBeNull()
})

test('모두 다른 수면 가장 작은 수', () => {
  expect(judgeUniq([4, 2, 5]).loser).toBe(1)
})
