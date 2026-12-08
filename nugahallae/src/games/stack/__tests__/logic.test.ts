import { test, expect } from 'vitest'
import { BASE, MAX_FLOORS, SNAP, land, movingX, recordText, speedOf, whyText } from '../logic'
import { drawPieces } from '../../../domain/pieces'

const piece = drawPieces(2, () => 0.5)

test('층마다 조금씩 빨라진다', () => {
  expect(MAX_FLOORS).toBe(20)
  expect(speedOf(0)).toBeCloseTo(0.5, 10)
  for (let f = 1; f < MAX_FLOORS; f++) expect(speedOf(f)).toBeGreaterThan(speedOf(f - 1))
})

test('블록은 무대 양 끝 사이를 오가고, 층마다 출발하는 쪽이 바뀐다', () => {
  // 폭 0.4 → 오갈 수 있는 거리 0.6, 0층 빠르기 0.5/초 → 1.2초에 한쪽 끝에서 반대쪽 끝
  expect(movingX(0.4, 0, 0)).toBe(0)
  expect(movingX(0.4, 0, 600)).toBeCloseTo(0.3, 10)
  expect(movingX(0.4, 0, 1200)).toBeCloseTo(0.6, 10)
  expect(movingX(0.4, 0, 1800)).toBeCloseTo(0.3, 10)
  expect(movingX(0.4, 0, 2400)).toBeCloseTo(0, 10)
  expect(movingX(0.4, 1, 0)).toBeCloseTo(0.6, 10)
  expect(movingX(0.4, 1, 100)).toBeLessThan(0.6)
  for (let t = 0; t < 6000; t += 53) {
    const x = movingX(0.25, 7, t)
    expect(x).toBeGreaterThanOrEqual(0)
    expect(x).toBeLessThanOrEqual(0.75 + 1e-9)
  }
})

test('겹치는 부분만 남는다', () => {
  const a = land(BASE, 0.4)!
  expect(a.x).toBeCloseTo(0.4, 10)
  expect(a.w).toBeCloseTo(0.3, 10)
  const b = land(BASE, 0.15)!
  expect(b.x).toBeCloseTo(0.3, 10)
  expect(b.w).toBeCloseTo(0.25, 10)
})

test('거의 딱 맞으면 폭이 줄지 않는다', () => {
  expect(land(BASE, BASE.x + SNAP / 2)).toEqual(BASE)
  expect(land(BASE, BASE.x - SNAP / 2)).toEqual(BASE)
  expect(land(BASE, BASE.x + SNAP * 2)!.w).toBeLessThan(BASE.w)
})

test('겹치지 않으면 null', () => {
  const top = { x: 0.3, w: 0.2 }
  expect(land(top, 0.5)).toBeNull()
  expect(land(top, 0.05)).toBeNull()
  expect(land(top, 0.7)).toBeNull()
  expect(land(top, 0.45)).not.toBeNull()
})

test('문구', () => {
  expect(recordText({ piece: piece[0], floors: 7 })).toBe('7층')
  expect(whyText({ piece: piece[0], floors: 2 })).toBe('2층으로 가장 낮음')
})
