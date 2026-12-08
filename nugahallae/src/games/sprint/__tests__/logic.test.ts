import { test, expect } from 'vitest'
import {
  GOAL_M,
  MAX_MS,
  START,
  STEPS,
  isGoal,
  makeRecord,
  makeTimeoutRecord,
  meters,
  press,
  progress,
  recordText,
  whyText,
} from '../logic'
import type { Foot, Run } from '../logic'
import { drawPieces } from '../../../domain/pieces'

const [piece] = drawPieces(2, () => 0.5)
const walk = (feet: Foot[], from: Run = START) => feet.reduce(press, from)

test('100m는 50걸음', () => {
  expect(STEPS).toBe(50)
  expect(GOAL_M).toBe(100)
})

test('번갈아 누르면 한 걸음(2m)씩 나아간다', () => {
  const r = walk(['L', 'R', 'L'])
  expect(r.steps).toBe(3)
  expect(meters(r)).toBe(6)
  expect(progress(r)).toBeCloseTo(0.06, 10)
})

test('오른발부터 시작해도 된다', () => {
  expect(walk(['R', 'L']).steps).toBe(2)
})

test('같은 발을 연달아 누르면 무효', () => {
  const r = walk(['L', 'L', 'L', 'R', 'R'])
  expect(r.steps).toBe(2)
  expect(r.last).toBe('R')
  const same = press(r, 'R')
  expect(same).toBe(r)
})

test('50걸음에 도착하고 그 뒤로는 늘지 않는다', () => {
  const feet = Array.from({ length: 60 }, (_, i): Foot => (i % 2 === 0 ? 'L' : 'R'))
  const r = walk(feet)
  expect(r.steps).toBe(STEPS)
  expect(isGoal(r)).toBe(true)
  expect(progress(r)).toBe(1)
  expect(isGoal(walk(feet.slice(0, 49)))).toBe(false)
})

test('기록: 도착 시간, 못 들어오면 남은 걸음만큼 더 늦은 것으로 친다', () => {
  const done = makeRecord(piece, 9876.4)
  expect(done.ms).toBe(9876)
  expect(recordText(done)).toBe('9.88초')
  expect(whyText(done)).toBe('9.88초로 가장 늦게 도착')
  const late = makeTimeoutRecord(piece, 40)
  const later = makeTimeoutRecord(piece, 10)
  expect(late.ms).toBeGreaterThan(MAX_MS)
  expect(later.ms).toBeGreaterThan(late.ms)
  expect(recordText(late)).toBe('80m (시간 초과)')
  expect(whyText(late)).toBe('80m에서 시간 종료')
})
