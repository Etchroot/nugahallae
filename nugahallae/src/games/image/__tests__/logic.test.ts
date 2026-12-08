import { expect, test } from 'vitest'
import { QUESTIONS, judgeImage, pickQuestion, tally } from '../logic'

test('질문은 50개 이상이고 겹치지 않으며 모두 "사람"으로 끝난다', () => {
  expect(QUESTIONS.length).toBeGreaterThanOrEqual(50)
  expect(new Set(QUESTIONS).size).toBe(QUESTIONS.length)
  for (const q of QUESTIONS) expect(q.endsWith('사람')).toBe(true)
})

test('pickQuestion은 범위 안의 번호를 주고, exclude와 다른 것을 고른다', () => {
  expect(pickQuestion(() => 0)).toBe(0)
  expect(pickQuestion(() => 0.9999)).toBe(QUESTIONS.length - 1)
  for (const r of [0, 0.3, 0.5, 0.9999]) {
    for (const ex of [0, 7, QUESTIONS.length - 1]) {
      const k = pickQuestion(() => r, ex)
      expect(k).not.toBe(ex)
      expect(k).toBeGreaterThanOrEqual(0)
      expect(k).toBeLessThan(QUESTIONS.length)
    }
  }
})

test('tally는 사람별 득표수를 센다', () => {
  expect(tally([1, 2, 1, 0], 4)).toEqual([1, 2, 1, 0])
})

test('가장 많이 지목된 사람이 벌칙', () => {
  expect(judgeImage([1, 2, 1, 0], () => 0.9)).toEqual({ loser: 1, top: [1] })
})

test('동점이면 동점자 중 rng로 한 명', () => {
  expect(judgeImage([2, 0, 2], () => 0)).toEqual({ loser: 0, top: [0, 2] })
  expect(judgeImage([2, 0, 2], () => 0.99)).toEqual({ loser: 2, top: [0, 2] })
  expect(judgeImage([1, 1, 1], () => 0.5).loser).toBe(1)
})
