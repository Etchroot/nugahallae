import { test, expect } from 'vitest'
import {
  PERIOD_MIN_MS,
  WINDOW_MIN_MS,
  beatAt,
  caughtOf,
  closeAt,
  inWindow,
  periodOf,
  pickOne,
  ropePhase,
  windowOf,
} from '../logic'

test('주기는 1.4초에서 바퀴마다 4%씩 빨라지고 0.7초에서 멈춘다', () => {
  expect(periodOf(0)).toBe(1400)
  expect(periodOf(1)).toBeCloseTo(1344, 5)
  expect(periodOf(2)).toBeCloseTo(1290.24, 5)
  expect(periodOf(16)).toBeGreaterThan(PERIOD_MIN_MS)
  expect(periodOf(17)).toBe(PERIOD_MIN_MS)
  expect(periodOf(200)).toBe(PERIOD_MIN_MS)
})

test('구간은 ±220ms에서 점점 좁아져 ±130ms에서 멈춘다', () => {
  expect(windowOf(0)).toBe(220)
  expect(windowOf(1)).toBeLessThan(220)
  expect(windowOf(15)).toBe(WINDOW_MIN_MS)
  expect(windowOf(100)).toBe(WINDOW_MIN_MS)
  for (let lap = 1; lap < 40; lap++) expect(windowOf(lap)).toBeLessThanOrEqual(windowOf(lap - 1))
})

test('앞 바퀴의 구간과 다음 바퀴의 구간은 겹치지 않는다', () => {
  for (let lap = 0; lap < 60; lap++) expect(closeAt(lap)).toBeLessThan(beatAt(lap + 1) - windowOf(lap + 1))
})

test('바닥을 지나는 시각은 주기를 차례로 더한 값', () => {
  expect(beatAt(0)).toBe(1400)
  expect(beatAt(1)).toBeCloseTo(2744, 5)
  expect(closeAt(0)).toBe(1620)
})

test('구간 안팎 판정', () => {
  expect(inWindow(1400, 0)).toBe(true)
  expect(inWindow(1180, 0)).toBe(true)
  expect(inWindow(1620, 0)).toBe(true)
  expect(inWindow(1179, 0)).toBe(false)
  expect(inWindow(1621, 0)).toBe(false)
  expect(inWindow(300, 0)).toBe(false)
})

test('줄 위치: 바닥에서 출발해 반 바퀴에 꼭대기, 한 바퀴에 다시 바닥', () => {
  expect(ropePhase(0)).toBe(0)
  expect(ropePhase(700)).toBeCloseTo(0.5, 5)
  expect(ropePhase(1399)).toBeCloseTo(1, 2)
  expect(ropePhase(1400)).toBe(0)
  expect(ropePhase(1400 + 672)).toBeCloseTo(0.5, 5)
  expect(ropePhase(-50)).toBe(0)
})

test('걸린 사람: 안 누른 사람과 구간 밖에서 누른 사람', () => {
  expect(caughtOf(4, new Set([0, 1, 2, 3]), new Set())).toEqual([])
  expect(caughtOf(4, new Set([0, 2]), new Set())).toEqual([1, 3])
  expect(caughtOf(4, new Set([0, 1, 3]), new Set([2]))).toEqual([2])
  expect(caughtOf(3, new Set([0, 1, 2]), new Set([1]))).toEqual([1])
})

test('여럿이 걸리면 rng로 한 명', () => {
  expect(pickOne([1, 3], () => 0)).toBe(1)
  expect(pickOne([1, 3], () => 0.99)).toBe(3)
  expect(pickOne([2], () => 0.999999)).toBe(2)
})
