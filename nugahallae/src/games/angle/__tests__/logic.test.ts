import { test, expect } from 'vitest'
import {
  CX,
  CY,
  RADIUS,
  angleFromPoint,
  errorOf,
  makeRecord,
  makeTargets,
  recordText,
  tipOf,
  toLocal,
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

test('목표는 15~165도 5도 단위 두 개, 서로 30도 이상 차이', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const [a, b] = makeTargets(seeded(seed))
    for (const t of [a, b]) {
      expect(t).toBeGreaterThanOrEqual(15)
      expect(t).toBeLessThanOrEqual(165)
      expect(t % 5).toBe(0)
    }
    expect(Math.abs(a - b)).toBeGreaterThanOrEqual(30)
  }
  expect(makeTargets(() => 0)).toEqual([15, 45])
  expect(makeTargets(() => 0.5)).toEqual([90, 120])
  expect(makeTargets(() => 0.9999)).toEqual([165, 135])
})

test('점 → 각도: 오른쪽 0도, 위 90도, 왼쪽 180도, 기준선 아래는 끝에 붙는다', () => {
  expect(angleFromPoint(CX + 100, CY)).toBe(0)
  expect(angleFromPoint(CX, CY - 100)).toBe(90)
  expect(angleFromPoint(CX - 100, CY)).toBe(180)
  expect(angleFromPoint(CX + 50, CY - 50)).toBe(45)
  expect(angleFromPoint(CX - 50, CY - 50)).toBe(135)
  expect(angleFromPoint(CX + 30, CY + 40)).toBe(0)
  expect(angleFromPoint(CX - 30, CY + 40)).toBe(180)
})

test('각도 → 바늘 끝, 다시 각도로 돌아온다', () => {
  expect(tipOf(0)).toEqual({ x: CX + RADIUS, y: CY })
  const t = tipOf(37.5)
  expect(angleFromPoint(t.x, t.y)).toBe(37.5)
})

test('화면 좌표 → 그림 좌표(크기를 모르면 그대로)', () => {
  expect(toLocal(undefined, 12, 34)).toEqual({ x: 12, y: 34 })
  expect(toLocal({ left: 0, top: 0, width: 0, height: 0 }, 12, 34)).toEqual({ x: 12, y: 34 })
  expect(toLocal({ left: 10, top: 20, width: 160, height: 98 }, 90, 69)).toEqual({ x: 160, y: 98 })
})

test('오차와 기록 문구', () => {
  expect(errorOf(100, 90)).toBe(10)
  expect(errorOf(88.6, 90)).toBe(1.4)
  const r = makeRecord(pieces[0], [1.4, 10])
  expect(r.total).toBe(11.4)
  expect(recordText(r)).toBe('오차 합 11.4도')
  expect(whyText(r)).toBe('오차 합 11.4도, 가장 큼')
})
