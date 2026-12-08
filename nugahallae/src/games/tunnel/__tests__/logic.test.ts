import { test, expect } from 'vitest'
import {
  AUTO_MS,
  ENTRY,
  EXIT,
  ROUNDS,
  START_X,
  carX,
  diffText,
  exitMs,
  isOverdue,
  makeRecord,
  makeSpeeds,
  recordText,
  signedDiff,
  whyText,
} from '../logic'
import { drawPieces } from '../../../domain/pieces'

const pieces = drawPieces(2, () => 0.5)

function seeded(seed: number) {
  // 이웃한 seed끼리 첫 값이 비슷해지지 않게 한 번 섞는다
  let s = (seed * 2654435761) % 4294967296
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

test('세 번의 속도는 서로 다르고, 터널 안에 있는 시간은 1~2.5초', () => {
  expect(ROUNDS).toBe(3)
  const orders = new Set<string>()
  for (let seed = 1; seed <= 200; seed++) {
    const speeds = makeSpeeds(seeded(seed))
    expect(speeds).toHaveLength(3)
    const sorted = [...speeds].sort((a, b) => a - b)
    expect(sorted[1] - sorted[0]).toBeGreaterThan(0.02)
    expect(sorted[2] - sorted[1]).toBeGreaterThan(0.02)
    for (const v of speeds) {
      const inside = ((EXIT - ENTRY) / v) * 1000
      expect(inside).toBeGreaterThanOrEqual(1000)
      expect(inside).toBeLessThanOrEqual(2500)
      expect(exitMs(v)).toBeLessThan(4500)
    }
    orders.add(speeds.map((v) => sorted.indexOf(v)).join(''))
  }
  expect(orders.size).toBeGreaterThan(3)
})

test('차는 등속으로 달리고, 앞머리가 터널 끝에 닿는 시각이 정답', () => {
  expect(carX(0.25, 0)).toBe(START_X)
  expect(carX(0.25, 1000)).toBeCloseTo(START_X + 0.25, 10)
  expect(carX(0.25, exitMs(0.25))).toBeCloseTo(EXIT, 10)
  expect(exitMs(0.36)).toBeCloseTo(2000, 6)
})

test('차이는 초 단위 소수 2자리, 늦으면 양수', () => {
  expect(signedDiff(0.36, 2000)).toBe(0)
  expect(signedDiff(0.36, 2314)).toBe(0.31)
  expect(signedDiff(0.36, 1500)).toBe(-0.5)
  expect(diffText(0.31)).toBe('0.31초 늦음')
  expect(diffText(-0.5)).toBe('0.50초 빠름')
  expect(diffText(0)).toBe('딱 맞음')
})

test('터널을 지나고 2초가 넘으면 자동 확정 대상', () => {
  expect(AUTO_MS).toBe(2000)
  expect(isOverdue(0.36, 3999)).toBe(false)
  expect(isOverdue(0.36, 4001)).toBe(true)
})

test('기록은 차이의 절댓값 합', () => {
  const r = makeRecord(pieces[0], [0.31, -0.5, 2])
  expect(r.diffs).toEqual([0.31, 0.5, 2])
  expect(r.total).toBe(2.81)
  expect(recordText(r)).toBe('차이 합 2.81초')
  expect(whyText(r)).toBe('차이 합 2.81초로 가장 큼')
})
