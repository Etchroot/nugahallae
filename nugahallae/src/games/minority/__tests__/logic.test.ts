import { expect, test } from 'vitest'
import { QUESTIONS, drawQuestion, finalLoser, resolveRound, trapCard } from '../logic'

test('질문은 40개 이상이고 양쪽이 서로 다르다', () => {
  expect(QUESTIONS.length).toBeGreaterThanOrEqual(40)
  expect(new Set(QUESTIONS.map((q) => q.join('|'))).size).toBe(QUESTIONS.length)
  for (const [a, b] of QUESTIONS) expect(a).not.toBe(b)
})

test('drawQuestion은 이미 나온 질문을 피한다', () => {
  expect(drawQuestion(() => 0, [])).toBe(0)
  expect(drawQuestion(() => 0, [0, 1])).toBe(2)
  expect(drawQuestion(() => 0.9999, [QUESTIONS.length - 1])).toBe(QUESTIONS.length - 2)
  expect(drawQuestion(() => 0, [0, 1, 2], 3)).toBe(0)
})

test('적은 쪽이 한 명이면 그 사람이 벌칙', () => {
  expect(resolveRound([0, 1, 2], [0, 1, 0])).toEqual({ kind: 'lose', loser: 1, side: 1 })
  expect(resolveRound([2, 5, 7, 8], [1, 1, 0, 1])).toEqual({ kind: 'lose', loser: 7, side: 0 })
})

test('적은 쪽이 여럿이면 그 사람들만 남는다', () => {
  expect(resolveRound([0, 1, 2, 3, 4], [0, 1, 0, 1, 1])).toEqual({ kind: 'narrow', alive: [0, 2], side: 0 })
  expect(resolveRound([0, 1, 2, 3, 4, 5, 6], [1, 1, 1, 0, 0, 0, 0])).toEqual({
    kind: 'narrow',
    alive: [0, 1, 2],
    side: 1,
  })
})

test('같은 수이거나 모두 한쪽이면 다시', () => {
  expect(resolveRound([0, 1, 2, 3], [0, 1, 0, 1])).toEqual({ kind: 'again', reason: 'even' })
  expect(resolveRound([0, 1, 2], [1, 1, 1])).toEqual({ kind: 'again', reason: 'oneSide' })
})

test('마지막 판: 벌칙 카드를 고르면 고른 사람, 아니면 다른 사람', () => {
  expect(trapCard(() => 0.2)).toBe(0)
  expect(trapCard(() => 0.7)).toBe(1)
  expect(finalLoser(3, 6, 1, 1)).toBe(3)
  expect(finalLoser(3, 6, 0, 1)).toBe(6)
})
