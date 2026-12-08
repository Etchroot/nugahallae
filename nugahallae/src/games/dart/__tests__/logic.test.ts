import { test, expect } from 'vitest'
import { SHOTS, SWAY_AMP, aimAt, distanceOf, makeRecord, makeSway, recordText, scoreOf, whyText } from '../logic'
import { drawPieces } from '../../../domain/pieces'

const piece = drawPieces(2, () => 0.5)

test('흔들림은 rng로 한 번 정해지고 가로·세로 주기가 다르다', () => {
  const s = makeSway(() => 0.5)
  expect(s).toEqual({ px: 1700, py: 1200, phx: Math.PI, phy: Math.PI })
  for (const v of [0, 0.2, 0.77, 0.999, 1]) {
    const w = makeSway(() => v)
    expect(w.px).toBeGreaterThanOrEqual(1500)
    expect(w.px).toBeLessThanOrEqual(1900)
    expect(w.py).toBeGreaterThanOrEqual(1000)
    expect(w.py).toBeLessThanOrEqual(1300)
    expect(w.px).not.toBe(w.py)
  }
})

test('조준점은 시간만으로 정해지고 과녁 안에서 돈다', () => {
  const s = { px: 1600, py: 1200, phx: 0, phy: 0 }
  expect(aimAt(s, 0)).toEqual({ x: 0, y: 0 })
  expect(aimAt(s, 400).x).toBeCloseTo(SWAY_AMP, 10)
  expect(aimAt(s, 300).y).toBeCloseTo(SWAY_AMP, 10)
  expect(aimAt(s, 1234)).toEqual(aimAt(s, 1234))
  for (let t = 0; t < 5000; t += 37) {
    const p = aimAt(s, t)
    expect(Math.abs(p.x)).toBeLessThanOrEqual(SWAY_AMP)
    expect(Math.abs(p.y)).toBeLessThanOrEqual(SWAY_AMP)
  }
})

test('거리 구간별 점수: 한가운데 10점, 과녁 밖 0점', () => {
  expect(scoreOf(0)).toBe(10)
  expect(scoreOf(0.099)).toBe(10)
  expect(scoreOf(0.1)).toBe(9)
  expect(scoreOf(0.3)).toBe(7)
  expect(scoreOf(0.55)).toBe(5)
  expect(scoreOf(0.999)).toBe(1)
  expect(scoreOf(1)).toBe(0)
  expect(scoreOf(1.2)).toBe(0)
  expect(distanceOf({ x: 0.3, y: 0.4 })).toBeCloseTo(0.5, 10)
})

test('기록: 못 던진 발은 0점, 합계와 문구', () => {
  expect(SHOTS).toBe(3)
  const r = makeRecord(piece[0], [10, 7])
  expect(r.shots).toEqual([10, 7, 0])
  expect(r.sum).toBe(17)
  expect(recordText(r)).toBe('17점 (10 · 7 · 0)')
  expect(whyText(r)).toBe('합계 17점으로 가장 낮음')
})
