import { test, expect } from 'vitest'
import { PIECES } from '../../../domain/pieces'
import {
  MAX_D,
  START_D,
  TARGET_MAX,
  TARGET_MIN,
  diffPct,
  makePuzzle,
  makeRecord,
  maxHoldMs,
  recordText,
  sizeAt,
  whyText,
} from '../logic'

const seq = (values: number[]) => {
  let i = 0
  return () => values[i++ % values.length]
}

test('목표 크기는 범위 안이고, 목표까지 2~3초 걸린다', () => {
  for (const [a, b] of [[0, 0], [0.999999, 0.999999], [0.3, 0.7], [0.9, 0.1]]) {
    const p = makePuzzle(seq([a, b]))
    expect(p.target).toBeGreaterThanOrEqual(TARGET_MIN)
    expect(p.target).toBeLessThanOrEqual(TARGET_MAX)
    const ms = (p.target - START_D) / p.rate
    expect(ms).toBeGreaterThanOrEqual(2000)
    expect(ms).toBeLessThanOrEqual(3000)
    expect(maxHoldMs(p)).toBeLessThan(10000)
  }
})

test('일정한 속도로 커지고 목표를 넘어 한계에서 멈춘다', () => {
  const p = makePuzzle(seq([0.5, 0.5])) // 목표 0.625, 2500ms
  expect(p.target).toBeCloseTo(0.625)
  expect(sizeAt(p, 0)).toBe(START_D)
  expect(sizeAt(p, -50)).toBe(START_D)
  expect(sizeAt(p, 1250)).toBeCloseTo((START_D + 0.625) / 2)
  expect(sizeAt(p, 2500)).toBeCloseTo(0.625)
  expect(sizeAt(p, 3000)).toBeGreaterThan(p.target)
  expect(sizeAt(p, maxHoldMs(p))).toBeCloseTo(MAX_D)
  expect(sizeAt(p, 60000)).toBe(MAX_D)
})

test('차이는 목표 지름에 대한 %, 소수 1자리', () => {
  const p = { target: 0.5, rate: 0.0002 }
  expect(diffPct(p, 0.5)).toBe(0)
  expect(diffPct(p, 0.55)).toBe(10)
  expect(diffPct(p, 0.45)).toBe(10)
  expect(diffPct(p, 0.5617)).toBe(12.3)
})

test('기록 문구', () => {
  const p = { target: 0.5, rate: 0.0002 }
  expect(recordText(makeRecord(PIECES[0], p, 0.55))).toBe('10.0% 큼')
  expect(recordText(makeRecord(PIECES[0], p, 0.4))).toBe('20.0% 작음')
  expect(recordText(makeRecord(PIECES[0], p, 0.5))).toBe('딱 맞음')
  expect(whyText(makeRecord(PIECES[0], p, 0.4))).toBe('테두리와 20.0% 다름')
})
