import { test, expect } from 'vitest'
import {
  BEATS,
  LEAD_MS,
  TAP_LIMIT_MS,
  beatTime,
  beatsDue,
  deadlineAt,
  errorOf,
  idealTime,
  pickInterval,
  recordText,
  tapOpenAt,
  whyText,
} from '../logic'
import { drawPieces } from '../../../domain/pieces'

const piece = drawPieces(2, () => 0.5)

test('간격은 500~900ms 중 하나', () => {
  expect(pickInterval(() => 0)).toBe(500)
  expect(pickInterval(() => 0.5)).toBe(700)
  expect(pickInterval(() => 0.999)).toBe(900)
  expect(pickInterval(() => 1)).toBe(900)
  for (let k = 0; k < 50; k++) {
    const v = pickInterval(() => k / 50)
    expect([500, 600, 700, 800, 900]).toContain(v)
  }
})

test('박자 네 번 뒤에 같은 간격으로 누를 시각 네 번이 이어진다', () => {
  expect(BEATS).toBe(4)
  expect([0, 1, 2, 3].map((i) => beatTime(600, i))).toEqual([700, 1300, 1900, 2500].map((t) => t - 700 + LEAD_MS))
  expect(idealTime(600, 0) - beatTime(600, 3)).toBe(600)
  expect(idealTime(600, 3) - idealTime(600, 2)).toBe(600)
})

test('경과 시간까지 울린 박자 수', () => {
  expect(beatsDue(600, LEAD_MS - 1)).toBe(0)
  expect(beatsDue(600, LEAD_MS)).toBe(1)
  expect(beatsDue(600, LEAD_MS + 599)).toBe(1)
  expect(beatsDue(600, LEAD_MS + 600)).toBe(2)
  expect(beatsDue(600, LEAD_MS + 1800)).toBe(4)
  expect(beatsDue(600, 99999)).toBe(4)
})

test('누름은 마지막 박자가 지난 뒤부터, 8초 안에', () => {
  expect(tapOpenAt(600)).toBeGreaterThan(beatTime(600, 3))
  expect(tapOpenAt(600)).toBeLessThan(idealTime(600, 0))
  expect(deadlineAt(600)).toBe(beatTime(600, 3) + TAP_LIMIT_MS)
  expect(TAP_LIMIT_MS).toBe(8000)
})

test('오차는 누른 간격과 박자 간격의 차이 합', () => {
  const ideal = [0, 1, 2, 3].map((i) => idealTime(700, i))
  expect(errorOf(ideal, 700)).toBe(0)
  // 간격 620·755·680 → 80 + 55 + 20
  expect(errorOf([ideal[0] + 30, ideal[1] - 50, ideal[2] + 5, ideal[3] - 15], 700)).toBe(155)
  expect(errorOf([ideal[0] + 0.4, ideal[1], ideal[2], ideal[3]], 700)).toBe(0)
})

test('늦게 시작해도 간격만 맞으면 오차가 없다', () => {
  const late = [0, 1, 2, 3].map((i) => idealTime(700, i) + 1200)
  expect(errorOf(late, 700)).toBe(0)
})

test('못 누른 횟수마다 간격만큼 더한다', () => {
  const ideal = [0, 1, 2, 3].map((i) => idealTime(700, i))
  expect(errorOf([], 700)).toBe(2800)
  expect(errorOf([ideal[0] + 20], 700)).toBe(2100)
  expect(errorOf([ideal[0], ideal[1] + 40], 700)).toBe(40 + 1400)
  expect(errorOf([...ideal, ideal[3] + 700], 700)).toBe(0)
})

test('문구', () => {
  expect(recordText({ piece: piece[0], err: 123 })).toBe('오차 123ms')
  expect(whyText({ piece: piece[0], err: 400 })).toBe('오차 400ms로 가장 어긋남')
})
