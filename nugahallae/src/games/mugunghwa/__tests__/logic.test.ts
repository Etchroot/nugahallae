import { expect, test } from 'vitest'
import {
  AWAY_MAX_MS,
  AWAY_MIN_MS,
  GOAL,
  LOOK_MAX_MS,
  LOOK_MIN_MS,
  awayMs,
  judgeTimeout,
  lookMs,
  remaining,
  step,
} from '../logic'

test('뒤돌아 있는 시간은 1.2~3초, 돌아보는 시간은 0.8~1.5초', () => {
  expect(awayMs(() => 0)).toBe(AWAY_MIN_MS)
  expect(awayMs(() => 0.9999)).toBeLessThan(AWAY_MAX_MS)
  expect(lookMs(() => 0)).toBe(LOOK_MIN_MS)
  expect(lookMs(() => 0.9999)).toBeLessThan(LOOK_MAX_MS)
})

test('뒤돌아 있으면 한 칸 전진, 돌아봤으면 세 칸 뒤로(0 아래로는 안 간다)', () => {
  expect(step(5, false)).toBe(6)
  expect(step(GOAL - 1, false)).toBe(GOAL)
  expect(step(GOAL, false)).toBe(GOAL)
  expect(step(5, true)).toBe(2)
  expect(step(2, true)).toBe(0)
})

test('remaining은 도착하지 못한 사람만', () => {
  expect(remaining([GOAL, 3, GOAL, 19])).toEqual([1, 3])
})

test('시간이 다 되면 남은 사람 중 가장 뒤에 있는 사람', () => {
  expect(judgeTimeout([GOAL, 7, 12], () => 0.9)).toEqual({ loser: 1, last: [1] })
})

test('가장 뒤가 여럿이면 그중 rng로 한 명', () => {
  expect(judgeTimeout([4, 9, 4], () => 0)).toEqual({ loser: 0, last: [0, 2] })
  expect(judgeTimeout([4, 9, 4], () => 0.99)).toEqual({ loser: 2, last: [0, 2] })
})
