import { test, expect } from 'vitest'
import {
  START_GAP,
  hueColor,
  hueDistance,
  makeRecord,
  makeTargets,
  recordText,
  startHue,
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

test('색은 hsl(h, 70%, 55%)', () => {
  expect(hueColor(210)).toBe('hsl(210, 70%, 55%)')
})

test('색상환 거리는 0~180, 0과 359는 가깝다', () => {
  expect(hueDistance(10, 10)).toBe(0)
  expect(hueDistance(0, 359)).toBe(1)
  expect(hueDistance(350, 20)).toBe(30)
  expect(hueDistance(0, 180)).toBe(180)
  expect(hueDistance(90, 300)).toBe(150)
})

test('목표 두 개는 0~359이고 서로 60도 이상 떨어져 있다', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const [a, b] = makeTargets(seeded(seed))
    for (const t of [a, b]) {
      expect(Number.isInteger(t)).toBe(true)
      expect(t).toBeGreaterThanOrEqual(0)
      expect(t).toBeLessThanOrEqual(359)
    }
    expect(hueDistance(a, b)).toBeGreaterThanOrEqual(60)
  }
  expect(makeTargets(() => 0.5)).toEqual([180, 0])
  expect(makeTargets(() => 0.9999)).toEqual([359, 299])
})

test('막대 시작 위치는 목표와 90도 이상 떨어져 있다', () => {
  const rng = seeded(7)
  for (let target = 0; target < 360; target += 7) {
    for (let k = 0; k < 20; k++) {
      const s = startHue(target, rng)
      expect(s).toBeGreaterThanOrEqual(0)
      expect(s).toBeLessThanOrEqual(359)
      expect(hueDistance(s, target)).toBeGreaterThanOrEqual(START_GAP)
    }
  }
  expect(hueDistance(startHue(40, () => 0), 40)).toBe(90)
  expect(hueDistance(startHue(40, () => 0.9999), 40)).toBe(90)
})

test('기록 문구', () => {
  const r = makeRecord(pieces[0], [12, 30])
  expect(r.total).toBe(42)
  expect(recordText(r)).toBe('색 차이 합 42도')
  expect(whyText(r)).toBe('색 차이 합 42도로 가장 큼')
})
