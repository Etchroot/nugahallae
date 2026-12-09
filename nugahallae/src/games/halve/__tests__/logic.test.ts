import { test, expect } from 'vitest'
import {
  BOX,
  area,
  centroid,
  cutPolygon,
  cutResult,
  makePolygon,
  makePolygons,
  pctText,
  recordText,
  strokeHits,
  whyText,
} from '../logic'
import type { Pt } from '../logic'
import { drawPieces } from '../../../domain/pieces'

const piece = drawPieces(2, () => 0.5)
const square: Pt[] = [
  { x: 0, y: 0 },
  { x: 100, y: 0 },
  { x: 100, y: 100 },
  { x: 0, y: 100 },
]
const p = (x: number, y: number): Pt => ({ x, y })

/** 간단한 시드 난수 */
const seeded = (n: number) => {
  let seed = (n * 2654435761) % 4294967296
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed / 4294967296
  }
}

test('신발끈 공식 넓이(꼭짓점 방향과 무관)', () => {
  expect(area(square)).toBe(10000)
  expect(area([...square].reverse())).toBe(10000)
  expect(area([p(0, 0), p(40, 0), p(0, 30)])).toBe(600)
})

test('만든 도형은 꼭짓점 5~7개의 볼록 다각형이고 판 안에 들어온다', () => {
  const counts = new Set<number>()
  for (let s = 1; s <= 60; s++) {
    const poly = makePolygon(seeded(s))
    counts.add(poly.length)
    expect(poly.length).toBeGreaterThanOrEqual(5)
    expect(poly.length).toBeLessThanOrEqual(7)
    let pos = 0
    let neg = 0
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i]
      const b = poly[(i + 1) % poly.length]
      const c = poly[(i + 2) % poly.length]
      const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x)
      if (cross > 0) pos++
      else neg++
    }
    expect(pos === 0 || neg === 0).toBe(true)
    for (const q of poly) {
      expect(q.x).toBeGreaterThan(10)
      expect(q.x).toBeLessThan(BOX - 10)
      expect(q.y).toBeGreaterThan(10)
      expect(q.y).toBeLessThan(BOX - 10)
    }
    expect(area(poly)).toBeGreaterThan(BOX * BOX * 0.15)
  }
  expect([...counts].sort()).toEqual([5, 6, 7])
  expect(makePolygon(() => 0.5)).toEqual(makePolygon(() => 0.5))
})

test('사람마다 다른 도형, 꼭짓점 수는 모두 같다', () => {
  for (let s = 1; s <= 20; s++) {
    const shapes = makePolygons(seeded(s), 4)
    expect(shapes).toHaveLength(4)
    for (const poly of shapes) expect(poly).toHaveLength(shapes[0].length)
    expect(shapes[0]).not.toEqual(shapes[1])
  }
})

test('직선으로 자르면 두 조각의 넓이 합이 원래 넓이', () => {
  const cut = cutPolygon(square, p(30, -10), p(30, 50))!
  expect(area(cut[0]) + area(cut[1])).toBeCloseTo(10000, 6)
  expect([area(cut[0]), area(cut[1])].sort((a, b) => a - b)).toEqual([3000, 7000])
  const diag = cutPolygon(square, p(0, 0), p(100, 100))!
  expect(area(diag[0])).toBeCloseTo(5000, 6)
  expect(area(diag[1])).toBeCloseTo(5000, 6)
  for (let s = 1; s <= 20; s++) {
    const poly = makePolygon(seeded(s))
    const c = cutPolygon(poly, p(20, 40 + s * 5), p(280, 260 - s * 7))
    if (c) expect(area(c[0]) + area(c[1])).toBeCloseTo(area(poly), 6)
  }
})

test('직선이 도형을 지나지 않거나 변에만 닿으면 null', () => {
  expect(cutPolygon(square, p(150, 0), p(150, 100))).toBeNull()
  expect(cutPolygon(square, p(0, 0), p(100, 0))).toBeNull()
  expect(cutPolygon(square, p(-10, 10), p(10, -10))).toBeNull()
  expect(cutPolygon(square, p(5, 5), p(5, 5))).toBeNull()
})

test('그은 선이 도형에 닿았는지', () => {
  expect(strokeHits(square, p(50, 50), p(60, 60))).toBe(true)
  expect(strokeHits(square, p(-20, 50), p(120, 50))).toBe(true)
  expect(strokeHits(square, p(-20, 50), p(10, 50))).toBe(true)
  expect(strokeHits(square, p(150, 20), p(150, 80))).toBe(false)
  // 늘이면 도형을 지나지만 실제로 그은 선은 바깥에만 있다
  expect(strokeHits(square, p(-80, 50), p(-20, 50))).toBe(false)
  expect(cutResult(square, p(-80, 50), p(-20, 50))).toBeNull()
})

test('비율은 왼쪽 조각부터, 합은 100, 50과의 차이', () => {
  const r = cutResult(square, p(30, 10), p(30, 90))!
  expect(r.pct).toEqual([30, 70])
  expect(r.diff).toBe(20)
  expect(centroid(r.parts[0]).x).toBeLessThan(centroid(r.parts[1]).x)
  // 선을 반대 방향으로 그어도 같다
  expect(cutResult(square, p(30, 90), p(30, 10))!.pct).toEqual([30, 70])
  const half = cutResult(square, p(10, 50), p(90, 50))!
  expect(half.pct).toEqual([50, 50])
  expect(half.diff).toBe(0)
  const odd = cutResult(square, p(52.34, 10), p(52.34, 90))!
  expect(odd.pct).toEqual([52.3, 47.7])
  expect(odd.diff).toBe(2.3)
})

test('문구', () => {
  expect(pctText([52.3, 47.7])).toBe('52.3% : 47.7%')
  expect(recordText({ piece: piece[0], pct: [50, 50], diff: 0 })).toBe('50.0% : 50.0%')
  expect(whyText({ piece: piece[0], pct: [30, 70], diff: 20 })).toBe('30.0% : 70.0%로 반반에서 가장 벗어남')
})
