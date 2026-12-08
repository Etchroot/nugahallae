import { test, expect } from 'vitest'
import { FUEL_SEC, GRAVITY, MAX_SEC, START_V, THRUST, TOP, initialLander, recordText, stepLander, whyText } from '../logic'
import type { Lander } from '../logic'
import { drawPieces } from '../../../domain/pieces'

const run = (s: Lander, thrusting: (s: Lander) => boolean, dt = 1 / 60) => {
  let cur = s
  for (let i = 0; i < 5000 && !cur.landed; i++) cur = stepLander(cur, thrusting(cur), dt)
  return cur
}

test('처음 상태: 맨 위, 연료 3초', () => {
  expect(initialLander()).toEqual({ y: TOP, v: START_V, fuel: 3, t: 0, landed: false, impact: 0 })
  expect(FUEL_SEC).toBe(3)
})

test('분사하지 않으면 중력만큼 빨라진다', () => {
  const s = stepLander(initialLander(), false, 0.5)
  expect(s.v).toBeCloseTo(START_V + GRAVITY * 0.5, 10)
  expect(s.y).toBeCloseTo(TOP - START_V * 0.5 - (GRAVITY * 0.25) / 2, 10)
  expect(s.fuel).toBe(3)
})

test('분사하면 속도가 줄고 연료가 닳는다', () => {
  const mid = { ...initialLander(), y: 50, v: 20 }
  const s = stepLander(mid, true, 0.5)
  expect(s.v).toBeCloseTo(20 + (GRAVITY - THRUST) * 0.5, 10)
  expect(s.fuel).toBeCloseTo(2.5, 10)
})

test('연료가 스텝 도중에 떨어지면 그 뒤는 그냥 떨어진다', () => {
  const mid = { ...initialLander(), y: 50, v: 20, fuel: 0.2 }
  const s = stepLander(mid, true, 0.5)
  expect(s.fuel).toBe(0)
  expect(s.v).toBeCloseTo(20 + (GRAVITY - THRUST) * 0.2 + GRAVITY * 0.3, 10)
  // 연료가 없으면 눌러도 소용없다
  const e = stepLander({ ...mid, fuel: 0 }, true, 0.5)
  expect(e.v).toBeCloseTo(20 + GRAVITY * 0.5, 10)
})

test('그냥 떨어지면 닿는 속도는 스텝 크기와 상관없이 같다', () => {
  const expected = Math.round(Math.sqrt(START_V ** 2 + 2 * GRAVITY * TOP) * 10) / 10
  expect(run(initialLander(), () => false, 1 / 60).impact).toBe(expected)
  expect(run(initialLander(), () => false, 0.1).impact).toBe(expected)
  expect(run(initialLander(), () => false).y).toBe(0)
})

test('끝에 몰아서 분사하면 훨씬 살살 닿는다', () => {
  const soft = run(initialLander(), (s) => s.y < 44)
  const hard = run(initialLander(), () => false)
  expect(soft.impact).toBeLessThan(hard.impact / 2)
})

test('위쪽에서 막힌다', () => {
  let s = initialLander()
  for (let i = 0; i < 120; i++) {
    s = stepLander(s, true, 1 / 60)
    expect(s.y).toBeLessThanOrEqual(TOP)
  }
  expect(s.y).toBe(TOP)
  expect(s.v).toBe(0)
})

test('20초가 지나면 그대로 떨어진 속도로 끝난다', () => {
  const s = stepLander({ ...initialLander(), y: 50, v: 0, fuel: 0, t: MAX_SEC - 0.01 }, false, 0.02)
  expect(s.landed).toBe(true)
  expect(s.impact).toBeGreaterThan(30)
})

test('닿은 뒤에는 더 움직이지 않는다', () => {
  const done = run(initialLander(), () => false)
  expect(stepLander(done, true, 1)).toBe(done)
})

test('문구', () => {
  const [p] = drawPieces(2, () => 0.5)
  expect(recordText({ piece: p, speed: 12 })).toBe('속도 12.0')
  expect(whyText({ piece: p, speed: 53.3 })).toBe('속도 53.3, 가장 세게 닿음')
})
