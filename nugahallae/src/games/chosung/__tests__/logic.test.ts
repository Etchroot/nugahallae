import { test, expect } from 'vitest'
import { MIN_MS, PAIRS, START_MS, lapOf, limitFor, pickPair } from '../logic'

test('초성 조합은 30개 이상이고 겹치지 않으며 모두 자음 두 글자', () => {
  expect(PAIRS.length).toBeGreaterThanOrEqual(30)
  expect(new Set(PAIRS).size).toBe(PAIRS.length)
  for (const p of PAIRS) expect(p).toMatch(/^[ㄱ-ㅎ]{2}$/)
})

test('제한 시간은 8초에서 바퀴마다 1초씩 줄어 4초에서 멈춘다', () => {
  expect(limitFor(0)).toBe(START_MS)
  expect(limitFor(1)).toBe(7000)
  expect(limitFor(4)).toBe(MIN_MS)
  expect(limitFor(20)).toBe(MIN_MS)
})

test('바퀴 수는 넘어간 차례 수를 인원으로 나눈 몫', () => {
  expect(lapOf(0, 3)).toBe(0)
  expect(lapOf(2, 3)).toBe(0)
  expect(lapOf(3, 3)).toBe(1)
  expect(lapOf(7, 3)).toBe(2)
})

test('pickPair는 범위 안에서 고르고 exclude는 피한다', () => {
  expect(pickPair(() => 0)).toBe(0)
  expect(pickPair(() => 0.9999)).toBe(PAIRS.length - 1)
  expect(pickPair(() => 0, 0)).toBe(1)
  for (let k = 0; k < 50; k++) expect(pickPair(() => k / 50, 5)).not.toBe(5)
})
